# Admin Session Management Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a system-wide, user-grouped Admin Session Management console on the Admin Users page (`/admin/users` → Sessions tab) with single-device, per-user, and platform-wide emergency sign-out, audit logging, and self-lockout protection.

**Architecture:** Extend `SessionService` with admin-level listing (active + retained history) and revocation methods that enforce current-session protection and write audit events; expose 4 admin-only REST endpoints under `/api/admin/sessions` with profile enrichment and user grouping; build modular `shadcn/ui`-compliant frontend components (`SessionMetricsStrip`, `SessionRevokeModal`, `AdminSessionManagementPanel`) wired into `AdminUsersPage`.

**Tech Stack:** Express 5 · TypeScript · Vitest · Supabase Admin SDK · React 19 · Tailwind CSS v4 · shadcn/ui · Testing Library

**Spec:** `docs/superpowers/specs/2026-12-02-admin-session-management-design.md`

## Global Constraints

- Follow `DESIGN.md` strictly: `shadcn/ui` primitives (`Card`, `Table`, `Badge`, `Button`, `Input`, `NativeSelect`, `AlertDialog`, `Alert`, `Skeleton`, `Tabs`, `Textarea`), 8pt spacing grid (`gap-4`, `p-4`, `p-6`, `size-8`), semantic tokens (`text-on-surface`, `text-on-surface-variant`, `bg-surface`, `border-outline`, `bg-primary`), zero arbitrary Tailwind pixel values, and zero `design-guardrails/*` lint warnings.
- Never expose `token` or `tokenHash` in any API response or DTO.
- Never allow an admin to revoke their own current session (`sessionId === currentSessionId`), enforced on both frontend and backend.
- Keep existing personal `SessionManagementPanel.jsx` untouched.
- Optional `reason` text is trimmed and capped at 200 characters on both frontend and backend.
- After modifying code files, run `graphify update .` to keep the knowledge graph current.

---

### Task 1: Backend `SessionService` Admin Methods

**Files:**
- Modify: `backend/src/services/session.service.ts` (append admin methods and DTO type before `export default SessionService`)
- Test: `backend/tests/services/session-admin.test.ts`

**Interfaces:**
- Consumes: Existing `SessionService.createSession`, `SessionService.revokeSessionAsync`, `SessionService.isUserOnline`, `AuditService.recordEvent`, `supabaseAdmin`, `isSupabaseConfigured`.
- Produces:
  - `export type AdminSessionStatus = 'active' | 'revoked' | 'expired';`
  - `export interface AdminSessionRecord { id: string; userId: string; role: string; status: AdminSessionStatus; createdAt: number; lastActiveAt: number; idleExpiresAt: number; absoluteExpiresAt: number; lastHeartbeatAt?: number; revokedAt?: number; revokeReason?: string; userAgent: string; ipAddress: string; }`
  - `SessionService.listAllSessionsAsync(nowMs?: number): Promise<AdminSessionRecord[]>`
  - `SessionService.revokeSessionAsAdminAsync(options: { sessionId: string; actorId: string; currentSessionId?: string; reasonNote?: string; nowMs?: number }): Promise<{ ok: boolean; code?: 'CANNOT_REVOKE_CURRENT_SESSION' | 'SESSION_NOT_FOUND' | 'ALREADY_REVOKED'; targetUserId?: string }>`
  - `SessionService.revokeAllUserSessionsAsAdminAsync(options: { targetUserId: string; actorId: string; excludeSessionId?: string; reasonNote?: string; nowMs?: number }): Promise<{ revokedCount: number; preservedCurrentSession: boolean }>`
  - `SessionService.revokeAllSessionsExceptAsync(options: { excludeSessionId: string; actorId: string; reasonNote?: string; nowMs?: number }): Promise<{ revokedCount: number; affectedUsersCount: number }>`

- [ ] **Step 1: Write the failing test**

Create `backend/tests/services/session-admin.test.ts`:

```ts
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { SessionService } from '../../src/services/session.service';
import { AuditService } from '../../src/services/audit.service';

describe('SessionService admin methods', () => {
  const now = Date.now();

  beforeEach(() => {
    SessionService.resetForTesting();
    vi.restoreAllMocks();
  });

  it('listAllSessionsAsync returns active, revoked, and expired sessions without token or tokenHash', async () => {
    const active = SessionService.createSession({
      userId: 'usr-agent-1',
      role: 'agent',
      token: 'secret-token-1',
      userAgent: 'Mozilla/5.0 Chrome/120',
      ipAddress: '10.0.0.1',
      nowMs: now,
    });
    const toRevoke = SessionService.createSession({
      userId: 'usr-client-1',
      role: 'client',
      token: 'secret-token-2',
      userAgent: 'Mozilla/5.0 Safari/17',
      ipAddress: '10.0.0.2',
      nowMs: now - 5 * 60 * 1000,
    });
    SessionService.revokeSession(toRevoke.id, 'usr-client-1', 'user_logout', now - 2 * 60 * 1000);

    // Expired idle session (client idle = 60m)
    const expired = SessionService.createSession({
      userId: 'usr-broker-1',
      role: 'broker',
      token: 'secret-token-3',
      nowMs: now - 45 * 60 * 1000,
    });

    const list = await SessionService.listAllSessionsAsync(now);
    const byId = new Map(list.map((s) => [s.id, s]));

    expect(byId.get(active.id)?.status).toBe('active');
    expect(byId.get(toRevoke.id)?.status).toBe('revoked');
    expect(byId.get(toRevoke.id)?.revokeReason).toBe('user_logout');
    expect(byId.get(expired.id)?.status).toBe('expired');

    for (const item of list) {
      expect((item as any).token).toBeUndefined();
      expect((item as any).tokenHash).toBeUndefined();
    }
  });

  it('revokeSessionAsAdminAsync blocks revoking currentSessionId', async () => {
    const adminSession = SessionService.createSession({
      userId: 'usr-admin-1',
      role: 'admin',
      token: 'admin-token',
      nowMs: now,
    });

    const result = await SessionService.revokeSessionAsAdminAsync({
      sessionId: adminSession.id,
      actorId: 'usr-admin-1',
      currentSessionId: adminSession.id,
      reasonNote: 'accidental click',
      nowMs: now,
    });

    expect(result).toEqual({ ok: false, code: 'CANNOT_REVOKE_CURRENT_SESSION' });
    expect(SessionService.validateSession(adminSession.id, now).valid).toBe(true);
  });

  it('revokeSessionAsAdminAsync revokes another user session and records audit event', async () => {
    const auditSpy = vi.spyOn(AuditService, 'recordEvent').mockResolvedValue(undefined as any);
    const target = SessionService.createSession({
      userId: 'usr-agent-1',
      role: 'agent',
      token: 'agent-token',
      nowMs: now,
    });

    const result = await SessionService.revokeSessionAsAdminAsync({
      sessionId: target.id,
      actorId: 'usr-admin-1',
      currentSessionId: 'some-admin-session',
      reasonNote: 'Lost laptop',
      nowMs: now,
    });

    expect(result).toEqual({ ok: true, targetUserId: 'usr-agent-1' });
    expect(SessionService.validateSession(target.id, now).valid).toBe(false);
    expect(auditSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        eventType: 'auth.admin_session_revoked',
        actorId: 'usr-admin-1',
        targetId: target.id,
        reason: 'Lost laptop',
      })
    );
  });

  it('revokeAllUserSessionsAsAdminAsync revokes all user sessions except excludeSessionId', async () => {
    const s1 = SessionService.createSession({ userId: 'usr-admin-1', role: 'admin', token: 't1', nowMs: now });
    const s2 = SessionService.createSession({ userId: 'usr-admin-1', role: 'admin', token: 't2', nowMs: now });
    const s3 = SessionService.createSession({ userId: 'usr-agent-1', role: 'agent', token: 't3', nowMs: now });

    const res = await SessionService.revokeAllUserSessionsAsAdminAsync({
      targetUserId: 'usr-admin-1',
      actorId: 'usr-admin-1',
      excludeSessionId: s1.id,
      reasonNote: 'Sign out other devices',
      nowMs: now,
    });

    expect(res).toEqual({ revokedCount: 1, preservedCurrentSession: true });
    expect(SessionService.validateSession(s1.id, now).valid).toBe(true);
    expect(SessionService.validateSession(s2.id, now).valid).toBe(false);
    expect(SessionService.validateSession(s3.id, now).valid).toBe(true);
  });

  it('revokeAllSessionsExceptAsync revokes every active session across all users except current admin session', async () => {
    const adminCurrent = SessionService.createSession({ userId: 'usr-admin-1', role: 'admin', token: 'a1', nowMs: now });
    const adminOther = SessionService.createSession({ userId: 'usr-admin-1', role: 'admin', token: 'a2', nowMs: now });
    const agent = SessionService.createSession({ userId: 'usr-agent-1', role: 'agent', token: 'g1', nowMs: now });
    const client = SessionService.createSession({ userId: 'usr-client-1', role: 'client', token: 'c1', nowMs: now });

    const res = await SessionService.revokeAllSessionsExceptAsync({
      excludeSessionId: adminCurrent.id,
      actorId: 'usr-admin-1',
      reasonNote: 'Emergency reset',
      nowMs: now,
    });

    expect(res).toEqual({ revokedCount: 3, affectedUsersCount: 3 });
    expect(SessionService.validateSession(adminCurrent.id, now).valid).toBe(true);
    expect(SessionService.validateSession(adminOther.id, now).valid).toBe(false);
    expect(SessionService.validateSession(agent.id, now).valid).toBe(false);
    expect(SessionService.validateSession(client.id, now).valid).toBe(false);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd backend; npx vitest run tests/services/session-admin.test.ts`
Expected: FAIL with `SessionService.listAllSessionsAsync is not a function`.

- [ ] **Step 3: Implement the admin methods in `backend/src/services/session.service.ts`**

Add the exported types near `SessionListDTO` in `backend/src/services/session.service.ts`:

```ts
export type AdminSessionStatus = 'active' | 'revoked' | 'expired';

export interface AdminSessionRecord {
  id: string;
  userId: string;
  role: string;
  status: AdminSessionStatus;
  createdAt: number;
  lastActiveAt: number;
  idleExpiresAt: number;
  absoluteExpiresAt: number;
  lastHeartbeatAt?: number;
  revokedAt?: number;
  revokeReason?: string;
  userAgent: string;
  ipAddress: string;
}
```

Add the four static methods inside `SessionService` (right before the closing `}` of `class SessionService`):

```ts
  /**
   * List all active and retained ended/expired sessions across all users for Admin Session Management.
   * Guarantees zero raw token or tokenHash exposure.
   */
  public static async listAllSessionsAsync(nowMs: number = Date.now()): Promise<AdminSessionRecord[]> {
    this.reloadFromPersistence();
    if (isSupabaseConfigured && supabaseAdmin) {
      try {
        const cutoffIso = new Date(nowMs - SESSION_RETENTION_MS).toISOString();
        const { data } = await supabaseAdmin
          .from('user_sessions')
          .select('*')
          .or(`revoked_at.is.null,revoked_at.gte.${cutoffIso}`)
          .order('last_active_at', { ascending: false })
          .limit(1000);
        if (Array.isArray(data)) {
          for (const row of data) {
            if (row?.id && !sessionsById.has(row.id)) {
              const record = this.mapDbRowToRecord(row);
              sessionsById.set(record.id, record);
              if (record.tokenHash) sessionsByTokenHash.set(record.tokenHash, record);
            }
          }
        }
      } catch {
        // Fallback to local persisted store
      }
    }

    const results: AdminSessionRecord[] = [];
    for (const session of sessionsById.values()) {
      if (this.isExpiredBeyondRetention(session, nowMs)) continue;
      let status: AdminSessionStatus = 'active';
      if (session.revokedAt) {
        status = 'revoked';
      } else if (nowMs >= session.absoluteExpiresAt || nowMs >= session.idleExpiresAt) {
        status = 'expired';
      }
      results.push({
        id: session.id,
        userId: session.userId,
        role: session.role,
        status,
        createdAt: session.createdAt,
        lastActiveAt: session.lastActiveAt,
        idleExpiresAt: session.idleExpiresAt,
        absoluteExpiresAt: session.absoluteExpiresAt,
        lastHeartbeatAt: session.lastHeartbeatAt,
        revokedAt: session.revokedAt,
        revokeReason: session.revokeReason,
        userAgent: session.userAgent || 'Unknown Device',
        ipAddress: session.ipAddress || 'Unavailable',
      });
    }

    return results;
  }

  /**
   * Admin revocation of a single session with self-lockout protection and audit logging.
   */
  public static async revokeSessionAsAdminAsync(options: {
    sessionId: string;
    actorId: string;
    currentSessionId?: string;
    reasonNote?: string;
    nowMs?: number;
  }): Promise<{
    ok: boolean;
    code?: 'CANNOT_REVOKE_CURRENT_SESSION' | 'SESSION_NOT_FOUND' | 'ALREADY_REVOKED';
    targetUserId?: string;
  }> {
    const { sessionId, actorId, currentSessionId, reasonNote, nowMs = Date.now() } = options;
    if (currentSessionId && sessionId === currentSessionId) {
      return { ok: false, code: 'CANNOT_REVOKE_CURRENT_SESSION' };
    }

    const target = await this.getSessionByIdAsync(sessionId);
    if (!target) {
      return { ok: false, code: 'SESSION_NOT_FOUND' };
    }
    if (target.revokedAt) {
      return { ok: false, code: 'ALREADY_REVOKED', targetUserId: target.userId };
    }

    const revoked = await this.revokeSessionAsync(
      { sessionId, reason: 'admin_action', nowMs },
      undefined,
      undefined,
      nowMs
    );
    if (!revoked) {
      return { ok: false, code: 'ALREADY_REVOKED', targetUserId: target.userId };
    }

    const sanitizedNote = reasonNote?.trim().slice(0, 200) || undefined;
    void AuditService.recordEvent({
      eventType: 'auth.admin_session_revoked',
      actorId,
      actorType: 'human',
      targetType: 'user_session',
      targetId: sessionId,
      outcome: 'success',
      reason: sanitizedNote || 'admin_action',
      newValues: {
        targetUserId: target.userId,
        revokeReason: 'admin_action',
        ...(sanitizedNote ? { reasonNote: sanitizedNote } : {}),
      },
    });

    return { ok: true, targetUserId: target.userId };
  }

  /**
   * Admin revocation of all active sessions for a specific user, optionally preserving one session.
   */
  public static async revokeAllUserSessionsAsAdminAsync(options: {
    targetUserId: string;
    actorId: string;
    excludeSessionId?: string;
    reasonNote?: string;
    nowMs?: number;
  }): Promise<{ revokedCount: number; preservedCurrentSession: boolean }> {
    const { targetUserId, actorId, excludeSessionId, reasonNote, nowMs = Date.now() } = options;
    this.reloadFromPersistence();

    let count = 0;
    let preservedCurrentSession = false;

    for (const session of sessionsById.values()) {
      if (session.userId !== targetUserId || session.revokedAt) continue;
      if (nowMs >= session.absoluteExpiresAt || nowMs >= session.idleExpiresAt) continue;
      if (excludeSessionId && session.id === excludeSessionId) {
        preservedCurrentSession = true;
        continue;
      }
      session.revokedAt = nowMs;
      session.revokeReason = 'admin_action';
      session.updatedAt = nowMs;
      count++;
      void this.syncSessionToDatabase(session);
    }

    if (!preservedCurrentSession) {
      presenceStore.delete(targetUserId);
    }
    this.saveToPersistence();

    if (isSupabaseConfigured && supabaseAdmin && targetUserId) {
      try {
        const isoNow = new Date(nowMs).toISOString();
        let query = supabaseAdmin
          .from('user_sessions')
          .update({
            revoked_at: isoNow,
            revoke_reason: 'admin_action',
            updated_at: isoNow,
          })
          .eq('user_id', targetUserId)
          .is('revoked_at', null);
        if (excludeSessionId) {
          query = query.neq('id', excludeSessionId);
        }
        const { data } = await query.select('id');
        if (Array.isArray(data) && data.length > count) {
          count = data.length;
        }
      } catch {
        // Local count preserved
      }
    }

    const sanitizedNote = reasonNote?.trim().slice(0, 200) || undefined;
    void AuditService.recordEvent({
      eventType: 'auth.admin_user_sessions_revoked',
      actorId,
      actorType: 'human',
      targetType: 'user_sessions',
      targetId: targetUserId,
      outcome: 'success',
      reason: sanitizedNote || 'admin_action',
      newValues: {
        revokedCount: count,
        preservedCurrentSession,
        ...(sanitizedNote ? { reasonNote: sanitizedNote } : {}),
      },
    });

    return { revokedCount: count, preservedCurrentSession };
  }

  /**
   * Emergency platform-wide revocation of all active sessions except the calling admin's session.
   */
  public static async revokeAllSessionsExceptAsync(options: {
    excludeSessionId: string;
    actorId: string;
    reasonNote?: string;
    nowMs?: number;
  }): Promise<{ revokedCount: number; affectedUsersCount: number }> {
    const { excludeSessionId, actorId, reasonNote, nowMs = Date.now() } = options;
    this.reloadFromPersistence();

    let count = 0;
    const affectedUsers = new Set<string>();
    let preservedUserId: string | undefined;

    for (const session of sessionsById.values()) {
      if (session.revokedAt) continue;
      if (nowMs >= session.absoluteExpiresAt || nowMs >= session.idleExpiresAt) continue;
      if (session.id === excludeSessionId) {
        preservedUserId = session.userId;
        continue;
      }
      session.revokedAt = nowMs;
      session.revokeReason = 'admin_action';
      session.updatedAt = nowMs;
      count++;
      affectedUsers.add(session.userId);
      void this.syncSessionToDatabase(session);
    }

    for (const uid of affectedUsers) {
      if (uid !== preservedUserId) {
        presenceStore.delete(uid);
      }
    }
    this.saveToPersistence();

    if (isSupabaseConfigured && supabaseAdmin) {
      try {
        const isoNow = new Date(nowMs).toISOString();
        const { data } = await supabaseAdmin
          .from('user_sessions')
          .update({
            revoked_at: isoNow,
            revoke_reason: 'admin_action',
            updated_at: isoNow,
          })
          .neq('id', excludeSessionId)
          .is('revoked_at', null)
          .select('id, user_id');
        if (Array.isArray(data) && data.length > count) {
          count = data.length;
          for (const row of data) {
            if (row?.user_id) affectedUsers.add(row.user_id);
          }
        }
      } catch {
        // Local count preserved
      }
    }

    const sanitizedNote = reasonNote?.trim().slice(0, 200) || undefined;
    void AuditService.recordEvent({
      eventType: 'auth.admin_all_sessions_revoked',
      actorId,
      actorType: 'human',
      targetType: 'user_sessions',
      targetId: 'all_users',
      outcome: 'success',
      reason: sanitizedNote || 'admin_action',
      newValues: {
        revokedCount: count,
        affectedUsersCount: affectedUsers.size,
        ...(sanitizedNote ? { reasonNote: sanitizedNote } : {}),
      },
    });

    return { revokedCount: count, affectedUsersCount: affectedUsers.size };
  }
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd backend; npx vitest run tests/services/session-admin.test.ts`
Expected: PASS (5 tests passing).

- [ ] **Step 5: Commit**

```powershell
git add backend/src/services/session.service.ts backend/tests/services/session-admin.test.ts
git commit -m "feat(sessions): add admin listing and revocation methods to SessionService"
```

---

### Task 2: Backend Admin Sessions Controller & Routes

**Files:**
- Modify: `backend/src/controllers/admin.controller.ts`
- Modify: `backend/src/routes/admin.routes.ts`
- Test: `backend/tests/controllers/admin-sessions.test.ts`

**Interfaces:**
- Consumes: `SessionService.listAllSessionsAsync`, `SessionService.revokeSessionAsAdminAsync`, `SessionService.revokeAllUserSessionsAsAdminAsync`, `SessionService.revokeAllSessionsExceptAsync`, `SessionService.isUserOnline`, `invalidateAuthCache`.
- Produces HTTP endpoints on `/api/admin`:
  - `GET /api/admin/sessions?search=&role=&status=active|online|history|all&page=1&limit=10`
  - `DELETE /api/admin/sessions/:sessionId` (optional body `{ reason?: string }`)
  - `POST /api/admin/sessions/users/:userId/revoke-all` (optional body `{ reason?: string }`)
  - `POST /api/admin/sessions/revoke-all` (optional body `{ reason?: string }`)

- [ ] **Step 1: Write the failing test**

Create `backend/tests/controllers/admin-sessions.test.ts`:

```ts
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { AdminController } from '../../src/controllers/admin.controller';
import { SessionService } from '../../src/services/session.service';
import { requireRole } from '../../src/middleware/role.middleware';

function createMockRes() {
  const res: any = {
    statusCode: 200,
    body: null,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(payload: any) {
      this.body = payload;
      return this;
    },
  };
  return res;
}

describe('AdminController session management', () => {
  const now = Date.now();

  beforeEach(() => {
    SessionService.resetForTesting();
    vi.restoreAllMocks();
  });

  it('requireRole([admin]) rejects non-admin roles with 403', () => {
    const middleware = requireRole(['admin']);
    const req: any = { user: { id: 'usr-agent-1', role: 'agent' } };
    const res = createMockRes();
    const next = vi.fn();

    middleware(req, res, next);
    expect(res.statusCode).toBe(403);
    expect(next).not.toHaveBeenCalled();
  });

  it('listSessions groups sessions by user, computes stats, and filters by role and status', async () => {
    const adminSess = SessionService.createSession({
      userId: 'usr-admin-1',
      role: 'admin',
      token: 'admin-tok',
      userAgent: 'Mozilla/5.0 (Windows NT 10.0) Chrome/124.0',
      ipAddress: '127.0.0.1',
      nowMs: now,
    });
    SessionService.createSession({
      userId: 'usr-agent-1',
      role: 'agent',
      token: 'agent-tok-1',
      userAgent: 'Mozilla/5.0 (Macintosh) Safari/17.0',
      ipAddress: '10.0.0.5',
      nowMs: now,
    });
    const agentRevoked = SessionService.createSession({
      userId: 'usr-agent-1',
      role: 'agent',
      token: 'agent-tok-2',
      nowMs: now - 10_000,
    });
    SessionService.revokeSession(agentRevoked.id, 'usr-agent-1', 'user_logout', now - 5_000);

    const req: any = {
      user: { id: 'usr-admin-1', role: 'admin' },
      sessionId: adminSess.id,
      query: { status: 'active', role: 'all', page: '1', limit: '10' },
    };
    const res = createMockRes();

    await AdminController.listSessions(req, res);

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.stats.activeSessions).toBe(2);
    expect(res.body.data.stats.signedInUsers).toBe(2);
    expect(res.body.data.stats.endedSessions).toBe(1);
    expect(res.body.data.stats.revocableActiveSessions).toBe(1);
    expect(res.body.data.groups).toHaveLength(2);

    // Filter by role=agent
    const reqAgent: any = {
      ...req,
      query: { status: 'all', role: 'agent', page: '1', limit: '10' },
    };
    const resAgent = createMockRes();
    await AdminController.listSessions(reqAgent, resAgent);
    expect(resAgent.body.data.groups).toHaveLength(1);
    expect(resAgent.body.data.groups[0].userId).toBe('usr-agent-1');
    expect(resAgent.body.data.groups[0].sessions).toHaveLength(2);
  });

  it('revokeSession rejects revoking own current session with 400', async () => {
    const adminSess = SessionService.createSession({
      userId: 'usr-admin-1',
      role: 'admin',
      token: 'admin-tok',
      nowMs: now,
    });

    const req: any = {
      user: { id: 'usr-admin-1', role: 'admin' },
      sessionId: adminSess.id,
      params: { sessionId: adminSess.id },
      body: { reason: 'test' },
    };
    const res = createMockRes();

    await AdminController.revokeSession(req, res);
    expect(res.statusCode).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('revokeSession revokes target device and returns 200', async () => {
    const adminSess = SessionService.createSession({ userId: 'usr-admin-1', role: 'admin', token: 'a1', nowMs: now });
    const agentSess = SessionService.createSession({ userId: 'usr-agent-1', role: 'agent', token: 'g1', nowMs: now });

    const req: any = {
      user: { id: 'usr-admin-1', role: 'admin' },
      sessionId: adminSess.id,
      params: { sessionId: agentSess.id },
      body: { reason: 'Suspicious login' },
    };
    const res = createMockRes();

    await AdminController.revokeSession(req, res);
    expect(res.statusCode).toBe(200);
    expect(res.body.data.revoked).toBe(true);
    expect(SessionService.validateSession(agentSess.id, now).valid).toBe(false);
  });

  it('revokeUserSessions revokes all active sessions for target user', async () => {
    const adminSess = SessionService.createSession({ userId: 'usr-admin-1', role: 'admin', token: 'a1', nowMs: now });
    SessionService.createSession({ userId: 'usr-agent-1', role: 'agent', token: 'g1', nowMs: now });
    SessionService.createSession({ userId: 'usr-agent-1', role: 'agent', token: 'g2', nowMs: now });

    const req: any = {
      user: { id: 'usr-admin-1', role: 'admin' },
      sessionId: adminSess.id,
      params: { userId: 'usr-agent-1' },
      body: { reason: 'Employee offboarded' },
    };
    const res = createMockRes();

    await AdminController.revokeUserSessions(req, res);
    expect(res.statusCode).toBe(200);
    expect(res.body.data.revokedCount).toBe(2);
  });

  it('revokeAllSessions revokes everyone except caller current session', async () => {
    const adminSess = SessionService.createSession({ userId: 'usr-admin-1', role: 'admin', token: 'a1', nowMs: now });
    SessionService.createSession({ userId: 'usr-agent-1', role: 'agent', token: 'g1', nowMs: now });
    SessionService.createSession({ userId: 'usr-client-1', role: 'client', token: 'c1', nowMs: now });

    const req: any = {
      user: { id: 'usr-admin-1', role: 'admin' },
      sessionId: adminSess.id,
      body: { reason: 'Security incident' },
    };
    const res = createMockRes();

    await AdminController.revokeAllSessions(req, res);
    expect(res.statusCode).toBe(200);
    expect(res.body.data.revokedCount).toBe(2);
    expect(SessionService.validateSession(adminSess.id, now).valid).toBe(true);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd backend; npx vitest run tests/controllers/admin-sessions.test.ts`
Expected: FAIL with `AdminController.listSessions is not a function`.

- [ ] **Step 3: Implement controller methods in `backend/src/controllers/admin.controller.ts` and mount routes in `backend/src/routes/admin.routes.ts`**

Add these 4 static methods to `AdminController` in `backend/src/controllers/admin.controller.ts`:

```ts
  /**
   * GET /api/admin/sessions
   * System-wide session overview grouped by user with KPI summary, search, filters, and pagination
   */
  public static async listSessions(req: AuthenticatedRequest, res: Response<ApiResponse>): Promise<void> {
    try {
      const page = Math.max(1, parseInt(String(req.query.page || '1'), 10) || 1);
      const limit = Math.min(50, Math.max(1, parseInt(String(req.query.limit || '10'), 10) || 10));
      const search = String(req.query.search || '').trim().toLowerCase();
      const roleFilter = String(req.query.role || 'all').trim().toLowerCase();
      const statusFilter = String(req.query.status || 'active').trim().toLowerCase();
      const currentSessionId = req.sessionId;
      const currentUserId = req.user?.id;
      const nowMs = Date.now();

      const allSessions = await SessionService.listAllSessionsAsync(nowMs);
      const userIds = Array.from(new Set(allSessions.map((s) => s.userId)));

      // Enrich user profiles
      const profileMap = new Map<string, { fullName: string; email: string; role?: string }>();
      if (isSupabaseConfigured && supabaseAdmin && userIds.length > 0) {
        try {
          const { data: profiles } = await supabaseAdmin
            .from('profiles')
            .select('id, full_name, email, role')
            .in('id', userIds);
          if (Array.isArray(profiles)) {
            for (const p of profiles) {
              profileMap.set(p.id, {
                fullName: p.full_name || p.email || 'Unknown User',
                email: p.email || 'Unavailable',
                role: p.role,
              });
            }
          }
        } catch {
          // Graceful fallback if profile lookup fails
        }
      } else {
        const mockDirectory: Record<string, { fullName: string; email: string; role: string }> = {
          'usr-admin-1': { fullName: 'System Administrator', email: 'admin@pt.com', role: 'admin' },
          'usr-broker-1': { fullName: 'Principal Broker', email: 'broker@pt.com', role: 'broker' },
          'usr-agent-1': { fullName: 'Licensed Agent Vance', email: 'agent@pt.com', role: 'agent' },
          'usr-client-1': { fullName: 'Investor Clara', email: 'client@pt.com', role: 'client' },
        };
        for (const [uid, info] of Object.entries(mockDirectory)) {
          profileMap.set(uid, info);
        }
      }

      // Compute platform-wide KPI stats before filtering
      let activeSessions = 0;
      let endedSessions = 0;
      let revocableActiveSessions = 0;
      const signedInUserSet = new Set<string>();
      const onlineUserSet = new Set<string>();

      for (const s of allSessions) {
        if (s.status === 'active') {
          activeSessions++;
          signedInUserSet.add(s.userId);
          if (s.id !== currentSessionId) {
            revocableActiveSessions++;
          }
          if (SessionService.isUserOnline(s.userId, nowMs)) {
            onlineUserSet.add(s.userId);
          }
        } else {
          endedSessions++;
        }
      }

      // Group sessions by user
      const groupMap = new Map<string, any>();
      for (const s of allSessions) {
        let group = groupMap.get(s.userId);
        if (!group) {
          const prof = profileMap.get(s.userId);
          group = {
            userId: s.userId,
            fullName: prof?.fullName || `User ${s.userId.slice(0, 8)}`,
            email: prof?.email || 'Unavailable',
            role: (prof?.role || s.role || 'client').toLowerCase(),
            isCurrentUser: Boolean(currentUserId && s.userId === currentUserId),
            isOnline: SessionService.isUserOnline(s.userId, nowMs),
            activeCount: 0,
            revocableActiveCount: 0,
            endedCount: 0,
            lastActiveAt: 0,
            sessions: [],
          };
          groupMap.set(s.userId, group);
        }

        const isCurrent = Boolean(currentSessionId && s.id === currentSessionId);
        if (s.status === 'active') {
          group.activeCount++;
          if (!isCurrent) group.revocableActiveCount++;
        } else {
          group.endedCount++;
        }
        if (s.lastActiveAt > group.lastActiveAt) {
          group.lastActiveAt = s.lastActiveAt;
        }

        group.sessions.push({
          id: s.id,
          isCurrent,
          status: s.status,
          role: s.role,
          userAgent: s.userAgent,
          ipAddress: s.ipAddress,
          createdAt: s.createdAt,
          lastActiveAt: s.lastActiveAt,
          idleExpiresAt: s.idleExpiresAt,
          absoluteExpiresAt: s.absoluteExpiresAt,
          revokedAt: s.revokedAt,
          revokeReason: s.revokeReason,
        });
      }

      // Sort sessions inside each group: current first, then active by lastActiveAt desc, then ended desc
      let groups = Array.from(groupMap.values()).map((g) => {
        g.sessions.sort((a: any, b: any) => {
          if (a.isCurrent !== b.isCurrent) return a.isCurrent ? -1 : 1;
          if ((a.status === 'active') !== (b.status === 'active')) {
            return a.status === 'active' ? -1 : 1;
          }
          return (b.lastActiveAt || 0) - (a.lastActiveAt || 0);
        });
        return g;
      });

      // Apply filters
      if (roleFilter && roleFilter !== 'all') {
        groups = groups.filter((g) => g.role === roleFilter);
      }
      if (statusFilter === 'active') {
        groups = groups.filter((g) => g.activeCount > 0);
      } else if (statusFilter === 'online') {
        groups = groups.filter((g) => g.activeCount > 0 && g.isOnline);
      } else if (statusFilter === 'history') {
        groups = groups.filter((g) => g.endedCount > 0);
      }
      if (search) {
        groups = groups.filter(
          (g) =>
            g.fullName.toLowerCase().includes(search) ||
            g.email.toLowerCase().includes(search) ||
            g.userId.toLowerCase().includes(search)
        );
      }

      // Sort groups: online first, then active count desc, then most recent activity
      groups.sort((a, b) => {
        if (a.isOnline !== b.isOnline) return a.isOnline ? -1 : 1;
        if ((a.activeCount > 0) !== (b.activeCount > 0)) return a.activeCount > 0 ? -1 : 1;
        return b.lastActiveAt - a.lastActiveAt;
      });

      const total = groups.length;
      const totalPages = Math.max(1, Math.ceil(total / limit));
      const safePage = Math.min(page, totalPages);
      const offset = (safePage - 1) * limit;
      const paginatedGroups = groups.slice(offset, offset + limit);

      res.status(200).json({
        success: true,
        data: {
          stats: {
            activeSessions,
            onlineUsers: onlineUserSet.size,
            signedInUsers: signedInUserSet.size,
            endedSessions,
            revocableActiveSessions,
          },
          groups: paginatedGroups,
          total,
          page: safePage,
          limit,
          totalPages,
        },
        message: 'Admin sessions retrieved successfully.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err.message || 'Failed to load sessions.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * DELETE /api/admin/sessions/:sessionId
   * Revoke a single session for any user (blocks revoking own current session)
   */
  public static async revokeSession(req: AuthenticatedRequest, res: Response<ApiResponse>): Promise<void> {
    try {
      const sessionId = String(req.params.sessionId || '').trim();
      const reasonNote = typeof req.body?.reason === 'string' ? req.body.reason.trim().slice(0, 200) : undefined;
      const actorId = req.user?.id || 'unknown-admin';

      const result = await SessionService.revokeSessionAsAdminAsync({
        sessionId,
        actorId,
        currentSessionId: req.sessionId,
        reasonNote,
      });

      if (!result.ok) {
        if (result.code === 'CANNOT_REVOKE_CURRENT_SESSION') {
          res.status(400).json({
            success: false,
            error: 'You cannot sign out your own current session from here.',
            timestamp: new Date().toISOString(),
          });
          return;
        }
        if (result.code === 'ALREADY_REVOKED') {
          res.status(409).json({
            success: false,
            error: 'This session has already ended or been signed out.',
            timestamp: new Date().toISOString(),
          });
          return;
        }
        res.status(404).json({
          success: false,
          error: 'Session not found.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      if (result.targetUserId) {
        invalidateAuthCache(result.targetUserId);
      }

      res.status(200).json({
        success: true,
        data: {
          sessionId,
          targetUserId: result.targetUserId,
          revoked: true,
        },
        message: 'Session signed out successfully.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err.message || 'Failed to sign out session.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * POST /api/admin/sessions/users/:userId/revoke-all
   * Revoke all active sessions for a specific user (preserving caller's current session if self)
   */
  public static async revokeUserSessions(req: AuthenticatedRequest, res: Response<ApiResponse>): Promise<void> {
    try {
      const targetUserId = String(req.params.userId || '').trim();
      const reasonNote = typeof req.body?.reason === 'string' ? req.body.reason.trim().slice(0, 200) : undefined;
      const actorId = req.user?.id || 'unknown-admin';
      const excludeSessionId = targetUserId === actorId ? req.sessionId : undefined;

      const result = await SessionService.revokeAllUserSessionsAsAdminAsync({
        targetUserId,
        actorId,
        excludeSessionId,
        reasonNote,
      });

      invalidateAuthCache(targetUserId);

      res.status(200).json({
        success: true,
        data: {
          userId: targetUserId,
          revokedCount: result.revokedCount,
          preservedCurrentSession: result.preservedCurrentSession,
        },
        message:
          result.revokedCount > 0
            ? `Signed out ${result.revokedCount} active session(s).`
            : 'No other active sessions found for this user.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err.message || 'Failed to sign out user sessions.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * POST /api/admin/sessions/revoke-all
   * Emergency revocation of all active sessions across the platform except caller's current session
   */
  public static async revokeAllSessions(req: AuthenticatedRequest, res: Response<ApiResponse>): Promise<void> {
    try {
      const reasonNote = typeof req.body?.reason === 'string' ? req.body.reason.trim().slice(0, 200) : undefined;
      const actorId = req.user?.id || 'unknown-admin';
      const currentSessionId = req.sessionId || '';

      const result = await SessionService.revokeAllSessionsExceptAsync({
        excludeSessionId: currentSessionId,
        actorId,
        reasonNote,
      });

      invalidateAuthCache();

      res.status(200).json({
        success: true,
        data: {
          revokedCount: result.revokedCount,
          affectedUsersCount: result.affectedUsersCount,
        },
        message:
          result.revokedCount > 0
            ? `Signed out ${result.revokedCount} active session(s) across ${result.affectedUsersCount} user(s).`
            : 'No other active sessions to sign out.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err.message || 'Failed to sign out all users.',
        timestamp: new Date().toISOString(),
      });
    }
  }
```

Update `backend/src/routes/admin.routes.ts` to mount the 4 routes:

```ts
router.get('/sessions', AdminController.listSessions);
router.post('/sessions/revoke-all', AdminController.revokeAllSessions);
router.post('/sessions/users/:userId/revoke-all', AdminController.revokeUserSessions);
router.delete('/sessions/:sessionId', AdminController.revokeSession);
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd backend; npx vitest run tests/controllers/admin-sessions.test.ts`
Expected: PASS (6 tests passing).

- [ ] **Step 5: Commit**

```powershell
git add backend/src/controllers/admin.controller.ts backend/src/routes/admin.routes.ts backend/tests/controllers/admin-sessions.test.ts
git commit -m "feat(admin): add system-wide session management endpoints"
```

---

### Task 3: Frontend `userAgentParser` Utility & `adminSessionService`

**Files:**
- Create: `frontend/src/utils/userAgentParser.js`
- Create: `frontend/src/services/adminSessionService.js`
- Test: `frontend/tests/utils/userAgentParser.test.js`

**Interfaces:**
- Consumes: `frontend/src/services/apiClient.js`.
- Produces:
  - `parseUserAgent(ua: string): { browser: string; os: string; label: string }`
  - `formatRevokeReason(reason?: string): string`
  - `adminSessionService.listSessions(params?: { search?, role?, status?, page?, limit? }): Promise<object>`
  - `adminSessionService.revokeSession(sessionId: string, reason?: string): Promise<object>`
  - `adminSessionService.revokeUserSessions(userId: string, reason?: string): Promise<object>`
  - `adminSessionService.revokeAllSessions(reason?: string): Promise<object>`

- [ ] **Step 1: Write the failing test**

Create `frontend/tests/utils/userAgentParser.test.js`:

```js
import { describe, it, expect } from 'vitest';
import { parseUserAgent, formatRevokeReason } from '../../src/utils/userAgentParser';

describe('parseUserAgent', () => {
  it('parses Chrome on Windows', () => {
    const res = parseUserAgent(
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36'
    );
    expect(res).toEqual({ browser: 'Chrome', os: 'Windows', label: 'Chrome on Windows' });
  });

  it('parses Edge on Windows before Chrome', () => {
    const res = parseUserAgent(
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0.0.0 Safari/537.36 Edg/124.0.0.0'
    );
    expect(res.label).toBe('Edge on Windows');
  });

  it('parses Safari on iOS', () => {
    const res = parseUserAgent(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 Version/17.4 Mobile/15E148 Safari/604.1'
    );
    expect(res.label).toBe('Safari on iOS');
  });

  it('falls back cleanly for empty or unknown strings', () => {
    expect(parseUserAgent('').label).toBe('Unknown Device');
    expect(parseUserAgent('Unknown Device').label).toBe('Unknown Device');
  });
});

describe('formatRevokeReason', () => {
  it('maps known revoke codes to readable labels', () => {
    expect(formatRevokeReason('admin_action')).toBe('Admin sign-out');
    expect(formatRevokeReason('user_logout')).toBe('Signed out');
    expect(formatRevokeReason('inactivity_timeout')).toBe('Timed out (idle)');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd frontend; npx vitest run tests/utils/userAgentParser.test.js`
Expected: FAIL because `userAgentParser.js` does not exist yet.

- [ ] **Step 3: Implement `frontend/src/utils/userAgentParser.js` and `frontend/src/services/adminSessionService.js`**

Create `frontend/src/utils/userAgentParser.js`:

```js
export function parseUserAgent(rawUa = '') {
  const ua = String(rawUa || '').trim();
  if (!ua || ua === 'Unknown Device') {
    return { browser: 'Unknown Browser', os: 'Unknown OS', label: 'Unknown Device' };
  }

  let browser = 'Web Browser';
  if (/Edg\//i.test(ua)) browser = 'Edge';
  else if (/OPR\/|Opera/i.test(ua)) browser = 'Opera';
  else if (/Firefox\//i.test(ua)) browser = 'Firefox';
  else if (/Chrome\//i.test(ua) && !/Chromium/i.test(ua)) browser = 'Chrome';
  else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = 'Safari';

  let os = '';
  if (/iPhone|iPad|iPod/i.test(ua)) os = 'iOS';
  else if (/Android/i.test(ua)) os = 'Android';
  else if (/Windows/i.test(ua)) os = 'Windows';
  else if (/Mac OS X|Macintosh/i.test(ua)) os = 'macOS';
  else if (/Linux/i.test(ua)) os = 'Linux';

  const label = os ? `${browser} on ${os}` : browser;
  return { browser, os: os || 'Unknown OS', label };
}

const REASON_LABELS = {
  user_logout: 'Signed out',
  user_manual_revoke: 'Removed by user',
  password_reset: 'Password reset',
  inactivity_timeout: 'Timed out (idle)',
  absolute_timeout: 'Session expired',
  all_device_revocation: 'All devices signed out',
  account_disabled: 'Account suspended',
  admin_action: 'Admin sign-out',
};

export function formatRevokeReason(reason) {
  if (!reason) return 'Ended';
  return REASON_LABELS[reason] || String(reason).replace(/_/g, ' ');
}
```

Create `frontend/src/services/adminSessionService.js`:

```js
import apiClient from './apiClient';

export const adminSessionService = {
  async listSessions({ search, role, status, page = 1, limit = 10 } = {}) {
    const res = await apiClient.get('/admin/sessions', {
      params: {
        search: search?.trim() || undefined,
        role: role && role !== 'all' ? role : undefined,
        status: status || 'active',
        page,
        limit,
      },
    });
    return res?.data || res;
  },

  async revokeSession(sessionId, reason) {
    const cleanReason = reason?.trim().slice(0, 200) || undefined;
    const res = await apiClient.delete(`/admin/sessions/${encodeURIComponent(sessionId)}`, {
      data: cleanReason ? { reason: cleanReason } : {},
    });
    return res?.data || res;
  },

  async revokeUserSessions(userId, reason) {
    const cleanReason = reason?.trim().slice(0, 200) || undefined;
    const res = await apiClient.post(`/admin/sessions/users/${encodeURIComponent(userId)}/revoke-all`, {
      ...(cleanReason ? { reason: cleanReason } : {}),
    });
    return res?.data || res;
  },

  async revokeAllSessions(reason) {
    const cleanReason = reason?.trim().slice(0, 200) || undefined;
    const res = await apiClient.post('/admin/sessions/revoke-all', {
      ...(cleanReason ? { reason: cleanReason } : {}),
    });
    return res?.data || res;
  },
};

export default adminSessionService;
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd frontend; npx vitest run tests/utils/userAgentParser.test.js`
Expected: PASS (5 tests passing).

- [ ] **Step 5: Commit**

```powershell
git add frontend/src/utils/userAgentParser.js frontend/src/services/adminSessionService.js frontend/tests/utils/userAgentParser.test.js
git commit -m "feat(frontend): add userAgentParser helper and adminSessionService"
```

---

### Task 4: Frontend `SessionMetricsStrip` & `SessionRevokeModal` Components

**Files:**
- Create: `frontend/src/components/auth/SessionMetricsStrip.jsx`
- Create: `frontend/src/components/auth/SessionRevokeModal.jsx`
- Test: `frontend/tests/components/auth/SessionRevokeModal.test.jsx`

**Interfaces:**
- Consumes: `@/components/ui/card`, `@/components/ui/skeleton`, `@/components/ui/alert-dialog`, `@/components/ui/textarea`, `@/components/ui/label`, `lucide-react`.
- Produces:
  - `SessionMetricsStrip({ stats, loading, activeStatus, onSelectStatus })`
  - `SessionRevokeModal({ open, mode, target, submitting, onConfirm, onCancel })` where `mode` is `'single' | 'user' | 'all'`.

- [ ] **Step 1: Write the failing test**

Create `frontend/tests/components/auth/SessionRevokeModal.test.jsx`:

```jsx
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import SessionRevokeModal from '../../../src/components/auth/SessionRevokeModal';

describe('SessionRevokeModal', () => {
  it('renders single device confirmation and submits optional reason', () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();

    render(
      <SessionRevokeModal
        open
        mode="single"
        target={{ userName: 'Agent Vance', deviceLabel: 'Chrome on Windows', ipAddress: '10.0.0.5' }}
        submitting={false}
        onConfirm={onConfirm}
        onCancel={onCancel}
      />
    );

    expect(screen.getByText(/Sign Out Device/i)).toBeInTheDocument();
    expect(screen.getByText(/Agent Vance/i)).toBeInTheDocument();

    const reasonInput = screen.getByLabelText(/Reason/i);
    fireEvent.change(reasonInput, { target: { value: 'Lost laptop' } });
    fireEvent.click(screen.getByRole('button', { name: /Confirm Sign Out/i }));

    expect(onConfirm).toHaveBeenCalledWith('Lost laptop');
  });

  it('renders emergency all-users warning noting current session stays active', () => {
    render(
      <SessionRevokeModal
        open
        mode="all"
        target={{ revocableCount: 12 }}
        submitting={false}
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />
    );

    expect(screen.getByText(/Sign Out All Users/i)).toBeInTheDocument();
    expect(screen.getByText(/12 active session/i)).toBeInTheDocument();
    expect(screen.getByText(/your current session will remain signed in/i)).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd frontend; npx vitest run tests/components/auth/SessionRevokeModal.test.jsx`
Expected: FAIL because `SessionRevokeModal.jsx` does not exist yet.

- [ ] **Step 3: Implement `SessionMetricsStrip.jsx` and `SessionRevokeModal.jsx`**

Create `frontend/src/components/auth/SessionMetricsStrip.jsx`:

```jsx
import React from 'react';
import { Monitor, Radio, Users, History } from 'lucide-react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/utils/cn';

export default function SessionMetricsStrip({
  stats,
  loading,
  activeStatus,
  onSelectStatus,
}) {
  const cards = [
    {
      id: 'active',
      title: 'Active Sessions',
      value: stats?.activeSessions ?? 0,
      footer: 'Devices currently signed in',
      icon: Monitor,
      iconBg: 'bg-teal-50 text-primary',
      targetStatus: 'active',
    },
    {
      id: 'online',
      title: 'Online Right Now',
      value: stats?.onlineUsers ?? 0,
      footer: 'Active in the last minute',
      icon: Radio,
      iconBg: 'bg-emerald-50 text-emerald-700',
      targetStatus: 'online',
    },
    {
      id: 'users',
      title: 'Signed-In Users',
      value: stats?.signedInUsers ?? 0,
      footer: 'Unique accounts active',
      icon: Users,
      iconBg: 'bg-blue-50 text-blue-700',
      targetStatus: 'active',
    },
    {
      id: 'history',
      title: 'Ended / History',
      value: stats?.endedSessions ?? 0,
      footer: 'Revoked or expired (24h)',
      icon: History,
      iconBg: 'bg-slate-100 text-slate-600',
      targetStatus: 'history',
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map((card) => {
        const Icon = card.icon;
        const isSelected = activeStatus === card.targetStatus && card.id !== 'users';
        return (
          <Card
            key={card.id}
            role="button"
            tabIndex={0}
            onClick={() => onSelectStatus?.(card.targetStatus)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onSelectStatus?.(card.targetStatus);
              }
            }}
            className={cn(
              'cursor-pointer transition-colors hover:border-primary/40 gap-1',
              isSelected && 'border-primary ring-1 ring-primary/20'
            )}
          >
            <CardHeader className="flex flex-row items-center justify-between px-4 pt-2 pb-0">
              <span className="text-xs font-medium uppercase tracking-wider text-on-surface-variant">
                {card.title}
              </span>
              <span className={cn('size-8 rounded-lg flex items-center justify-center', card.iconBg)}>
                <Icon className="size-4" />
              </span>
            </CardHeader>
            <CardContent className="px-4 pb-2 pt-0">
              {loading ? (
                <Skeleton className="h-7 w-14 my-1" />
              ) : (
                <div className="text-2xl font-bold text-on-surface tabular-nums">
                  {card.value}
                </div>
              )}
              <p className="text-xs text-on-surface-variant mt-1">{card.footer}</p>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
```

Create `frontend/src/components/auth/SessionRevokeModal.jsx`:

```jsx
import React, { useState, useEffect } from 'react';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from '@/components/ui/alert-dialog';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';

export default function SessionRevokeModal({
  open,
  mode,
  target,
  submitting,
  onConfirm,
  onCancel,
}) {
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (open) setReason('');
  }, [open, mode, target]);

  const getCopy = () => {
    if (mode === 'all') {
      const count = target?.revocableCount ?? 0;
      return {
        title: 'Sign Out All Users',
        description: `This will immediately end ${count} active session${count === 1 ? '' : 's'} across all accounts. Your current session will remain signed in.`,
        confirmLabel: submitting ? 'Signing Out All...' : 'Confirm Sign Out All',
      };
    }
    if (mode === 'user') {
      const count = target?.revocableCount ?? 0;
      const selfNote = target?.isCurrentUser
        ? ' Your current device will stay signed in.'
        : '';
      return {
        title: `Sign Out All Devices for ${target?.userName || 'User'}`,
        description: `This will immediately end ${count} active session${count === 1 ? '' : 's'} for ${target?.userName || 'this user'}.${selfNote}`,
        confirmLabel: submitting ? 'Signing Out...' : 'Confirm Sign Out',
      };
    }
    return {
      title: 'Sign Out Device',
      description: `Sign out ${target?.userName || 'this user'} from ${target?.deviceLabel || 'this device'} (${target?.ipAddress || 'Unknown IP'})? They will need to log in again.`,
      confirmLabel: submitting ? 'Signing Out...' : 'Confirm Sign Out',
    };
  };

  const copy = getCopy();

  return (
    <AlertDialog open={open} onOpenChange={(nextOpen) => { if (!nextOpen && !submitting) onCancel?.(); }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{copy.title}</AlertDialogTitle>
          <AlertDialogDescription>{copy.description}</AlertDialogDescription>
        </AlertDialogHeader>

        <div className="space-y-2 py-2">
          <Label htmlFor="session-revoke-reason" className="text-xs font-medium text-on-surface">
            Reason (optional, saved to audit log)
          </Label>
          <Textarea
            id="session-revoke-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value.slice(0, 200))}
            placeholder="e.g., Lost device, routine security check..."
            rows={2}
            disabled={submitting}
          />
        </div>

        <AlertDialogFooter>
          <AlertDialogCancel disabled={submitting} onClick={onCancel}>
            Cancel
          </AlertDialogCancel>
          <AlertDialogAction
            disabled={submitting}
            onClick={(e) => {
              e.preventDefault();
              onConfirm?.(reason.trim());
            }}
          >
            {copy.confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
```

- [ ] **Step 4: Run test & lint to verify they pass**

Run: `cd frontend; npx vitest run tests/components/auth/SessionRevokeModal.test.jsx`
Run: `cd frontend; npx eslint src/components/auth/SessionMetricsStrip.jsx src/components/auth/SessionRevokeModal.jsx`
Expected: PASS (2 tests passing, 0 lint warnings/errors).

- [ ] **Step 5: Commit**

```powershell
git add frontend/src/components/auth/SessionMetricsStrip.jsx frontend/src/components/auth/SessionRevokeModal.jsx frontend/tests/components/auth/SessionRevokeModal.test.jsx
git commit -m "feat(frontend): add SessionMetricsStrip and SessionRevokeModal components"
```

---

### Task 5: Frontend `AdminSessionManagementPanel` (Grouped Expandable Table)

**Files:**
- Create: `frontend/src/components/auth/AdminSessionManagementPanel.jsx`
- Modify: `frontend/src/components/auth/index.js` (export `AdminSessionManagementPanel`)
- Test: `frontend/tests/components/auth/AdminSessionManagementPanel.test.jsx`

**Interfaces:**
- Consumes: `adminSessionService`, `parseUserAgent`, `formatRevokeReason`, `SessionMetricsStrip`, `SessionRevokeModal`, `shadcn/ui` (`Card`, `Table`, `Badge`, `Button`, `Input`, `NativeSelect`, `Alert`, `Skeleton`).
- Produces: `AdminSessionManagementPanel()` component rendered in `AdminUsersPage`.

- [ ] **Step 1: Write the failing test**

Create `frontend/tests/components/auth/AdminSessionManagementPanel.test.jsx`:

```jsx
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import AdminSessionManagementPanel from '../../../src/components/auth/AdminSessionManagementPanel';
import { adminSessionService } from '../../../src/services/adminSessionService';

vi.mock('../../../src/services/adminSessionService', () => ({
  adminSessionService: {
    listSessions: vi.fn(),
    revokeSession: vi.fn(),
    revokeUserSessions: vi.fn(),
    revokeAllSessions: vi.fn(),
  },
}));

const MOCK_RESPONSE = {
  stats: {
    activeSessions: 3,
    onlineUsers: 2,
    signedInUsers: 2,
    endedSessions: 1,
    revocableActiveSessions: 2,
  },
  groups: [
    {
      userId: 'usr-admin-1',
      fullName: 'System Administrator',
      email: 'admin@pt.com',
      role: 'admin',
      isCurrentUser: true,
      isOnline: true,
      activeCount: 1,
      revocableActiveCount: 0,
      endedCount: 0,
      lastActiveAt: Date.now(),
      sessions: [
        {
          id: 'sess-admin-current',
          isCurrent: true,
          status: 'active',
          role: 'admin',
          userAgent: 'Mozilla/5.0 (Windows NT 10.0) Chrome/124.0',
          ipAddress: '127.0.0.1',
          createdAt: Date.now() - 60_000,
          lastActiveAt: Date.now(),
          idleExpiresAt: Date.now() + 1_800_000,
          absoluteExpiresAt: Date.now() + 36_000_000,
        },
      ],
    },
    {
      userId: 'usr-agent-1',
      fullName: 'Agent Vance',
      email: 'agent@pt.com',
      role: 'agent',
      isCurrentUser: false,
      isOnline: true,
      activeCount: 2,
      revocableActiveCount: 2,
      endedCount: 1,
      lastActiveAt: Date.now() - 5_000,
      sessions: [
        {
          id: 'sess-agent-1',
          isCurrent: false,
          status: 'active',
          role: 'agent',
          userAgent: 'Mozilla/5.0 (Macintosh) Safari/17.0',
          ipAddress: '10.0.0.5',
          createdAt: Date.now() - 300_000,
          lastActiveAt: Date.now() - 5_000,
          idleExpiresAt: Date.now() + 1_500_000,
          absoluteExpiresAt: Date.now() + 30_000_000,
        },
      ],
    },
  ],
  total: 2,
  page: 1,
  limit: 10,
  totalPages: 1,
};

describe('AdminSessionManagementPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    adminSessionService.listSessions.mockResolvedValue(MOCK_RESPONSE);
    adminSessionService.revokeSession.mockResolvedValue({ revoked: true });
  });

  it('renders grouped users, expands a user row to show devices, and revokes a device via modal', async () => {
    render(<AdminSessionManagementPanel />);

    expect(await screen.findByText('Agent Vance')).toBeInTheDocument();
    expect(screen.getByText('System Administrator')).toBeInTheDocument();

    // Expand Agent Vance row
    fireEvent.click(screen.getByRole('button', { name: /Expand sessions for Agent Vance/i }));
    expect(await screen.findByText('Safari on macOS')).toBeInTheDocument();
    expect(screen.getByText(/10\.0\.0\.5/)).toBeInTheDocument();

    // Click Sign Out on that device
    fireEvent.click(screen.getByRole('button', { name: /^Sign Out$/i }));
    expect(await screen.findByText(/Sign Out Device/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Confirm Sign Out/i }));

    await waitFor(() => {
      expect(adminSessionService.revokeSession).toHaveBeenCalledWith('sess-agent-1', '');
    });
  });

  it('never renders a Sign Out button for the admin current device', async () => {
    render(<AdminSessionManagementPanel />);
    expect(await screen.findByText('System Administrator')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Expand sessions for System Administrator/i }));
    expect(await screen.findByText('Current Device')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Sign Out$/i })).not.toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd frontend; npx vitest run tests/components/auth/AdminSessionManagementPanel.test.jsx`
Expected: FAIL because `AdminSessionManagementPanel.jsx` does not exist yet.

- [ ] **Step 3: Implement `AdminSessionManagementPanel.jsx` and export from `index.js`**

Create `frontend/src/components/auth/AdminSessionManagementPanel.jsx`:

```jsx
import React, { useState, useEffect, useCallback } from 'react';
import {
  Search,
  RefreshCw,
  LogOut,
  ChevronDown,
  ChevronRight,
  Monitor,
  ShieldAlert,
  ChevronLeft,
} from 'lucide-react';
import { adminSessionService } from '@/services/adminSessionService';
import { parseUserAgent, formatRevokeReason } from '@/utils/userAgentParser';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import SessionMetricsStrip from './SessionMetricsStrip';
import SessionRevokeModal from './SessionRevokeModal';

function formatRelativeTime(timestamp) {
  if (!timestamp) return 'Unknown';
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return new Date(timestamp).toLocaleDateString();
}

export default function AdminSessionManagementPanel() {
  const [stats, setStats] = useState(null);
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('active');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [expandedUserIds, setExpandedUserIds] = useState(() => new Set());
  const [feedback, setFeedback] = useState(null);

  const [modal, setModal] = useState({
    open: false,
    mode: 'single',
    target: null,
  });
  const [submitting, setSubmitting] = useState(false);

  const loadSessions = useCallback(async () => {
    try {
      setLoading(true);
      const data = await adminSessionService.listSessions({
        search,
        role: roleFilter,
        status: statusFilter,
        page,
        limit: 10,
      });
      setStats(data?.stats || null);
      setGroups(data?.groups || []);
      setTotal(data?.total ?? 0);
      setTotalPages(data?.totalPages ?? 1);
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Failed to load sessions.' });
    } finally {
      setLoading(false);
    }
  }, [search, roleFilter, statusFilter, page]);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  const toggleExpand = (userId) => {
    setExpandedUserIds((prev) => {
      const next = new Set(prev);
      if (next.has(userId)) next.delete(userId);
      else next.add(userId);
      return next;
    });
  };

  const handleResetFilters = () => {
    setSearch('');
    setRoleFilter('all');
    setStatusFilter('active');
    setPage(1);
  };

  const handleConfirmRevoke = async (reason) => {
    try {
      setSubmitting(true);
      setFeedback(null);
      if (modal.mode === 'single' && modal.target?.sessionId) {
        await adminSessionService.revokeSession(modal.target.sessionId, reason);
        setFeedback({ type: 'success', message: `Signed out ${modal.target.userName} from ${modal.target.deviceLabel}.` });
      } else if (modal.mode === 'user' && modal.target?.userId) {
        const res = await adminSessionService.revokeUserSessions(modal.target.userId, reason);
        setFeedback({
          type: 'success',
          message: `Signed out ${res?.revokedCount ?? 0} active device(s) for ${modal.target.userName}.`,
        });
      } else if (modal.mode === 'all') {
        const res = await adminSessionService.revokeAllSessions(reason);
        setFeedback({
          type: 'success',
          message: `Signed out ${res?.revokedCount ?? 0} active session(s) across ${res?.affectedUsersCount ?? 0} user(s).`,
        });
      }
      setModal({ open: false, mode: 'single', target: null });
      await loadSessions();
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Failed to sign out session.' });
      setModal({ open: false, mode: 'single', target: null });
      await loadSessions();
    } finally {
      setSubmitting(false);
    }
  };

  const hasActiveFilters = Boolean(search.trim()) || roleFilter !== 'all' || statusFilter !== 'active';

  return (
    <div className="space-y-6">
      <SessionMetricsStrip
        stats={stats}
        loading={loading && !stats}
        activeStatus={statusFilter}
        onSelectStatus={(nextStatus) => {
          setStatusFilter(nextStatus);
          setPage(1);
        }}
      />

      {feedback && (
        <Alert variant={feedback.type === 'error' ? 'destructive' : 'default'}>
          <AlertDescription>{feedback.message}</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardContent className="p-4 space-y-4">
          {/* Filter & Action Toolbar */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex flex-col sm:flex-row sm:items-center gap-2 flex-1">
              <div className="relative flex-1 max-w-sm">
                <Search className="size-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <Input
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search user name or email..."
                  className="pl-9"
                  aria-label="Search sessions by user"
                />
              </div>

              <NativeSelect
                value={roleFilter}
                onChange={(e) => {
                  setRoleFilter(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter by role"
              >
                <NativeSelectOption value="all">All Roles</NativeSelectOption>
                <NativeSelectOption value="admin">Admin</NativeSelectOption>
                <NativeSelectOption value="broker">Broker</NativeSelectOption>
                <NativeSelectOption value="agent">Agent</NativeSelectOption>
                <NativeSelectOption value="client">Client</NativeSelectOption>
              </NativeSelect>

              <NativeSelect
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter by session status"
              >
                <NativeSelectOption value="active">Active</NativeSelectOption>
                <NativeSelectOption value="online">Online Now</NativeSelectOption>
                <NativeSelectOption value="history">Ended / History</NativeSelectOption>
                <NativeSelectOption value="all">All Sessions</NativeSelectOption>
              </NativeSelect>
            </div>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={loadSessions}
                disabled={loading}
              >
                <RefreshCw className={`size-4 ${loading ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </Button>

              <Button
                type="button"
                variant="destructive"
                size="sm"
                disabled={loading || !stats?.revocableActiveSessions}
                onClick={() =>
                  setModal({
                    open: true,
                    mode: 'all',
                    target: { revocableCount: stats?.revocableActiveSessions ?? 0 },
                  })
                }
              >
                <ShieldAlert className="size-4" />
                <span>Sign Out All Users</span>
              </Button>
            </div>
          </div>

          {/* Grouped User Table */}
          {loading ? (
            <div className="space-y-2 py-4">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : groups.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <p className="text-sm font-medium text-on-surface">No sessions found</p>
              <p className="text-xs text-on-surface-variant">
                No user sessions match your current search or filter settings.
              </p>
              {hasActiveFilters && (
                <Button type="button" variant="outline" size="sm" onClick={handleResetFilters}>
                  Clear Filters
                </Button>
              )}
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10" />
                  <TableHead>User</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Presence</TableHead>
                  <TableHead>Devices</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {groups.map((group) => {
                  const isExpanded = expandedUserIds.has(group.userId);
                  return (
                    <React.Fragment key={group.userId}>
                      <TableRow>
                        <TableCell>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={`Expand sessions for ${group.fullName}`}
                            aria-expanded={isExpanded}
                            onClick={() => toggleExpand(group.userId)}
                          >
                            {isExpanded ? (
                              <ChevronDown className="size-4" />
                            ) : (
                              <ChevronRight className="size-4" />
                            )}
                          </Button>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-sm text-on-surface">{group.fullName}</span>
                            {group.isCurrentUser && (
                              <Badge variant="secondary">You</Badge>
                            )}
                          </div>
                          <div className="text-xs text-on-surface-variant">{group.email}</div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="capitalize">
                            {group.role}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {group.isOnline && group.activeCount > 0 ? (
                            <span className="inline-flex items-center gap-2 text-xs font-medium text-emerald-700">
                              <span className="size-2 rounded-full bg-emerald-500" />
                              Online now
                            </span>
                          ) : (
                            <span className="text-xs text-on-surface-variant">
                              {group.lastActiveAt ? `Last active ${formatRelativeTime(group.lastActiveAt)}` : 'No recent activity'}
                            </span>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Badge variant={group.activeCount > 0 ? 'default' : 'secondary'}>
                              {group.activeCount} active
                            </Badge>
                            {group.endedCount > 0 && (
                              <span className="text-xs text-on-surface-variant">
                                {group.endedCount} ended
                              </span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={group.revocableActiveCount === 0}
                            onClick={() =>
                              setModal({
                                open: true,
                                mode: 'user',
                                target: {
                                  userId: group.userId,
                                  userName: group.fullName,
                                  revocableCount: group.revocableActiveCount,
                                  isCurrentUser: group.isCurrentUser,
                                },
                              })
                            }
                          >
                            <LogOut className="size-4" />
                            <span>Sign Out All Devices</span>
                          </Button>
                        </TableCell>
                      </TableRow>

                      {isExpanded && (
                        <TableRow className="bg-surface-variant/40 hover:bg-surface-variant/40">
                          <TableCell colSpan={6} className="p-4">
                            <div className="space-y-2">
                              {group.sessions.map((session) => {
                                const parsed = parseUserAgent(session.userAgent);
                                return (
                                  <div
                                    key={session.id}
                                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg border border-outline bg-surface p-4"
                                  >
                                    <div className="space-y-1">
                                      <div className="flex flex-wrap items-center gap-2">
                                        <Monitor className="size-4 text-on-surface-variant" />
                                        <span className="text-sm font-medium text-on-surface" title={session.userAgent}>
                                          {parsed.label}
                                        </span>
                                        {session.isCurrent ? (
                                          <Badge variant="default">Current Device</Badge>
                                        ) : session.status === 'active' ? (
                                          <Badge variant="secondary">Active</Badge>
                                        ) : session.status === 'revoked' ? (
                                          <Badge variant="destructive">
                                            Revoked · {formatRevokeReason(session.revokeReason)}
                                          </Badge>
                                        ) : (
                                          <Badge variant="outline">Expired</Badge>
                                        )}
                                      </div>
                                      <div className="flex flex-wrap gap-4 text-xs text-on-surface-variant">
                                        <span>IP: {session.ipAddress || 'Unavailable'}</span>
                                        <span>Started: {new Date(session.createdAt).toLocaleString()}</span>
                                        <span>Last active: {formatRelativeTime(session.lastActiveAt)}</span>
                                        {session.status === 'active' && session.idleExpiresAt && (
                                          <span>Idle expires: {new Date(session.idleExpiresAt).toLocaleTimeString()}</span>
                                        )}
                                      </div>
                                    </div>

                                    {session.status === 'active' && !session.isCurrent && (
                                      <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={() =>
                                          setModal({
                                            open: true,
                                            mode: 'single',
                                            target: {
                                              sessionId: session.id,
                                              userName: group.fullName,
                                              deviceLabel: parsed.label,
                                              ipAddress: session.ipAddress,
                                            },
                                          })
                                        }
                                      >
                                        Sign Out
                                      </Button>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </TableCell>
                        </TableRow>
                      )}
                    </React.Fragment>
                  );
                })}
              </TableBody>
            </Table>
          )}

          {/* Pagination Footer */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-2 border-t border-outline">
              <span className="text-xs text-on-surface-variant">
                Showing page {page} of {totalPages} ({total} users)
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft className="size-4" />
                  <span>Previous</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  <span>Next</span>
                  <ChevronRight className="size-4" />
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <SessionRevokeModal
        open={modal.open}
        mode={modal.mode}
        target={modal.target}
        submitting={submitting}
        onConfirm={handleConfirmRevoke}
        onCancel={() => setModal({ open: false, mode: 'single', target: null })}
      />
    </div>
  );
}
```

Export `AdminSessionManagementPanel` in `frontend/src/components/auth/index.js`:

```js
export { default as AdminSessionManagementPanel } from './AdminSessionManagementPanel';
```

- [ ] **Step 4: Run test & lint to verify they pass**

Run: `cd frontend; npx vitest run tests/components/auth/AdminSessionManagementPanel.test.jsx`
Run: `cd frontend; npx eslint src/components/auth/AdminSessionManagementPanel.jsx src/components/auth/index.js`
Expected: PASS (2 tests passing, 0 lint warnings/errors).

- [ ] **Step 5: Commit**

```powershell
git add frontend/src/components/auth/AdminSessionManagementPanel.jsx frontend/src/components/auth/index.js frontend/tests/components/auth/AdminSessionManagementPanel.test.jsx
git commit -m "feat(frontend): add grouped AdminSessionManagementPanel"
```

---

### Task 6: Wire into `AdminUsersPage` & Final Verification

**Files:**
- Modify: `frontend/src/pages/portals/super-admin/AdminUsersPage.jsx`

**Interfaces:**
- Consumes: `AdminSessionManagementPanel`, `RolePermissionEditor`, `@/components/ui/tabs`.
- Produces: Updated `/admin/users` page with `shadcn/ui` `Tabs` switching between **Users & Roles** and **Active Sessions**.

- [ ] **Step 1: Update `frontend/src/pages/portals/super-admin/AdminUsersPage.jsx`**

Replace the contents of `frontend/src/pages/portals/super-admin/AdminUsersPage.jsx`:

```jsx
import React, { useState } from 'react';
import {
  RolePermissionEditor,
  AdminSessionManagementPanel,
} from '../../../components/auth';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Users, Monitor } from 'lucide-react';

export default function AdminUsersPage() {
  const [activeTab, setActiveTab] = useState('users');

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <div className="flex justify-end">
          <TabsList>
            <TabsTrigger value="users" className="gap-2">
              <Users className="size-4" />
              <span>Users &amp; Roles</span>
            </TabsTrigger>
            <TabsTrigger value="sessions" className="gap-2">
              <Monitor className="size-4" />
              <span>Active Sessions</span>
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="users">
          <RolePermissionEditor />
        </TabsContent>

        <TabsContent value="sessions">
          <AdminSessionManagementPanel />
        </TabsContent>
      </Tabs>
    </div>
  );
}
```

- [ ] **Step 2: Run full verification suite (backend tests, frontend tests, frontend lint, graphify update)**

Run: `cd backend; npx vitest run tests/services/session-admin.test.ts tests/controllers/admin-sessions.test.ts`
Run: `cd frontend; npx vitest run tests/utils/userAgentParser.test.js tests/components/auth/SessionRevokeModal.test.jsx tests/components/auth/AdminSessionManagementPanel.test.jsx`
Run: `cd frontend; npm run lint`
Run: `graphify update .`
Expected: All tests PASS, 0 `design-guardrails/*` warnings on all created/edited files, knowledge graph updated.

- [ ] **Step 3: Commit**

```powershell
git add frontend/src/pages/portals/super-admin/AdminUsersPage.jsx
git commit -m "feat(admin): wire AdminSessionManagementPanel into AdminUsersPage"
```

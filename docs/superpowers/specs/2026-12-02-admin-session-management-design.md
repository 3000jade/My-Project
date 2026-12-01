# Admin Session Management Design Spec

**Date:** 2026-12-02  
**Status:** Approved for Spec Review  
**Scope:** System-wide session management on the Admin Users page (`/admin/users` → Sessions tab)

---

## 1. Goal & Scope

Upgrade the **Active Sessions** tab on `/admin/users` (`AdminUsersPage.jsx`) from a personal-only device list into a full **Admin Session Management** console. Administrators can oversee all user logins across the platform (Clients, Agents, Brokers, and Admins), view active and recently ended/revoked session history grouped by user, and force sign-out at the single-device, per-user, or platform-wide level with full audit logging and self-lockout protection.

**Out of scope:**
- Creating a separate `/admin/profile` page (kept out of scope per requirements).
- Replacing or breaking the existing personal `SessionManagementPanel.jsx` (preserved as-is for self-service use).
- Changing session timeout durations (`IDLE_TIMEOUT_MS`, `ABSOLUTE_TIMEOUT_MS`) or authentication token formats.

---

## 2. User Experience & Screen Layout

The **Sessions** tab in `AdminUsersPage.jsx` renders `AdminSessionManagementPanel` using `DESIGN.md` tokens, `shadcn/ui` primitives (`Card`, `Table`, `Badge`, `Button`, `Input`, `NativeSelect`, `AlertDialog`, `Alert`, `Skeleton`), and `@/components/ui/layout/LayoutPrimitives` (`SectionStack`, `BentoGrid`).

### 2.1 Top Summary Strip (`SessionMetricsStrip`)
Four clickable summary cards in a 4-column responsive grid (matching `UserMetricsStrip` spacing: compact KPI cards, `size-8` icon box, `gap-4` grid gutter):
1. **Active Sessions** — Total non-revoked, non-expired sessions across all users. Clicking sets status filter to `active`.
2. **Online Right Now** — Count of users with an active heartbeat within `PRESENCE_TTL_MS` (60s). Clicking sets status filter to `online`.
3. **Signed-In Users** — Unique user accounts with at least one active session. Clicking sets status filter to `active`.
4. **Ended / History** — Count of revoked or expired sessions retained within the 24-hour retention window. Clicking sets status filter to `history`.

### 2.2 Search, Filter & Emergency Action Bar
- **Search Input:** Filters grouped users by full name or email (case-insensitive).
- **Role Filter:** `All Roles`, `Admin`, `Broker`, `Agent`, `Client`.
- **Status Filter:** `Active` (default), `Online Now`, `Ended / History`, `All`.
- **Refresh Button:** Re-fetches summary stats and grouped sessions.
- **Sign Out All Users Button:** Destructive button on the right (disabled when there are 0 other active sessions). Always excludes the calling admin's current session.

### 2.3 Grouped User Table (Expandable Rows)
Each top-level row represents **one user** (paginated, default 10 users per page):
- **Expand Toggle + User Identity:** Chevron button, full name, email, role badge, and a subtle `"You"` badge if the row is the currently signed-in admin.
- **Presence / Activity:** Live green dot + `"Online now"` when `isOnline` is true; otherwise relative `"Last active Xm ago"` (or `"No active sessions"` for history-only rows).
- **Session Counts:** Badge showing active device count (e.g., `2 active`) and optional muted count of ended sessions (e.g., `1 ended`).
- **Row Action:** `"Sign Out All Devices"` button for that user.
  - Enabled whenever the user has at least one revocable active session (excluding the admin's own current session).
  - If the row is the admin's own account and they have other devices signed in, the action revokes all of their *other* devices while preserving their current session.
  - Disabled if the user has no revocable active sessions.

Expanding a user row reveals a nested device list for that user, showing each session (ordered: current session first, then active sessions by most recent activity, then ended/revoked history):
- **Device & Network:** Friendly parsed browser/OS label (e.g., `"Chrome on Windows"`, parsed via `parseUserAgent()`) + raw string tooltip + IP address.
- **Status Badge:**
  - `Current Device` (emerald badge) — the admin's own current session; no revoke button shown.
  - `Active` (emerald badge) — active non-current session.
  - `Revoked` (red/neutral badge) — includes revoke reason label (e.g., `Admin action`, `User logout`, `All-device revocation`).
  - `Expired` (amber/neutral badge) — idle or absolute timeout reached.
- **Timestamps:** Started at, Last active, and Expires at (or Ended at for history rows).
- **Device Action:** `"Sign Out"` button on every active non-current session.

### 2.4 Confirmation Popup (`SessionRevokeModal`)
Uses `shadcn/ui` `AlertDialog` for all three destructive actions:
1. **Single Device Sign-Out:** Names the user and device/IP being signed out.
2. **User All-Device Sign-Out:** Names the user and number of active devices being ended (noting if the admin's own current device will be kept).
3. **Emergency Sign Out All Users:** Clearly states the count of active sessions across all users that will be ended and confirms the admin's own current session will stay active.

Every dialog includes an optional **Reason** text input (max 200 chars, e.g., `"Lost device"`, `"Security audit"`) that is sent to the backend and stored in the audit log.

---

## 3. Backend Architecture & API Contract

All new endpoints are mounted on `backend/src/routes/admin.routes.ts`, which already enforces `requireAuth` and `requireRole(['admin'])` globally across all admin routes.

### 3.1 `SessionService` Extensions (`backend/src/services/session.service.ts`)
Add four focused methods while keeping existing methods intact:
1. `listAllSessionsAsync(options?: { nowMs?: number }): Promise<AdminSessionRecord[]>`
   - Hydrates recent records from Supabase `public.user_sessions` (when configured) and merges with `reloadFromPersistence()` local store, deduplicating by session `id`.
   - Computes derived status for each record: `'active' | 'revoked' | 'expired'` (where `'expired'` means `!revokedAt && (nowMs >= idleExpiresAt || nowMs >= absoluteExpiresAt)`).
   - Never returns `token` or `tokenHash` in DTOs.
2. `revokeSessionAsAdminAsync(options: { sessionId: string; actorId: string; currentSessionId?: string; reasonNote?: string; nowMs?: number })`
   - Rejects with `{ ok: false, code: 'CANNOT_REVOKE_CURRENT_SESSION' }` if `sessionId === currentSessionId`.
   - Rejects with `{ ok: false, code: 'SESSION_NOT_FOUND' }` or `'ALREADY_REVOKED'` if missing or already revoked.
   - Calls `revokeSessionAsync` with `reason: 'admin_action'` (no ownership restriction since actor is verified admin).
   - Calls `invalidateAuthCache(target.userId)` for immediate enforcement.
   - Writes an `AuditService.recordEvent` entry (`eventType: 'auth.admin_session_revoked'`, `actorId`, `targetType: 'user_session'`, `targetId: sessionId`, `reason: reasonNote || 'admin_action'`, `newValues: { targetUserId, revokeReason: 'admin_action', reasonNote }`).
3. `revokeAllUserSessionsAsAdminAsync(options: { targetUserId: string; actorId: string; excludeSessionId?: string; reasonNote?: string; nowMs?: number })`
   - Revokes all active sessions for `targetUserId` except `excludeSessionId` (if provided, e.g., when an admin revokes their own other devices).
   - Updates Supabase `user_sessions` (excluding `excludeSessionId` when set) and local persistence.
   - Calls `invalidateAuthCache(targetUserId)`.
   - Writes an `AuditService.recordEvent` entry (`eventType: 'auth.admin_user_sessions_revoked'`).
4. `revokeAllSessionsExceptAsync(options: { excludeSessionId: string; actorId: string; reasonNote?: string; nowMs?: number })`
   - Revokes every active session across all users where `session.id !== excludeSessionId`.
   - Updates Supabase `user_sessions` (`.neq('id', excludeSessionId).is('revoked_at', null)`) and local persistence.
   - Calls `invalidateAuthCache()` (full auth cache clear) so every revoked user is immediately challenged on their next request.
   - Writes an `AuditService.recordEvent` entry (`eventType: 'auth.admin_all_sessions_revoked'`).

### 3.2 Admin Endpoints (`backend/src/controllers/admin.controller.ts` & `admin.routes.ts`)

| Method & Path | Purpose | Request Params / Body | Response Shape (`data`) |
| :--- | :--- | :--- | :--- |
| `GET /api/admin/sessions` | Summary KPIs + paginated user-grouped sessions | Query: `search`, `role`, `status` (`active` \| `online` \| `history` \| `all`), `page` (default `1`), `limit` (default `10`, max `50`) | `{ stats: { activeSessions, onlineUsers, signedInUsers, endedSessions, revocableActiveSessions }, groups: UserSessionGroup[], total, page, limit, totalPages }` |
| `DELETE /api/admin/sessions/:sessionId` | Revoke one session for any user | Body (optional): `{ reason?: string }` | `{ sessionId, targetUserId, revoked: true }` |
| `POST /api/admin/sessions/users/:userId/revoke-all` | Revoke all active sessions for one user | Body (optional): `{ reason?: string }` | `{ userId, revokedCount, preservedCurrentSession: boolean }` |
| `POST /api/admin/sessions/revoke-all` | Emergency revoke all active sessions except caller's current session | Body (optional): `{ reason?: string }` | `{ revokedCount, affectedUsersCount }` |

**`UserSessionGroup` shape:**
```ts
{
  userId: string;
  fullName: string;
  email: string;
  role: 'admin' | 'broker' | 'agent' | 'client';
  isCurrentUser: boolean;
  isOnline: boolean;
  activeCount: number;
  revocableActiveCount: number;
  endedCount: number;
  lastActiveAt: number;
  sessions: Array<{
    id: string;
    isCurrent: boolean;
    status: 'active' | 'revoked' | 'expired';
    role: string;
    userAgent: string;
    ipAddress: string;
    createdAt: number;
    lastActiveAt: number;
    idleExpiresAt: number;
    absoluteExpiresAt: number;
    revokedAt?: number;
    revokeReason?: string;
  }>;
}
```

**Profile Enrichment:**
- When Supabase is configured, `AdminController.listSessions` fetches matching user profiles (`id, full_name, email, role`) from `public.profiles` for the user IDs present in the session list.
- When running in local dev without Supabase (`!isSupabaseConfigured`), it falls back to the mock user directory in `AdminController` (and graceful `"Unknown User"` fallback if a synthetic test ID is present).

---

## 4. Frontend Module Structure

| File | Responsibility |
| :--- | :--- |
| `frontend/src/services/adminSessionService.js` | API client wrapper for the 4 `/admin/sessions` endpoints. |
| `frontend/src/utils/userAgentParser.js` | Pure helper converting raw `userAgent` strings into concise labels (e.g., `"Chrome on Windows"`, `"Safari on iOS"`). |
| `frontend/src/components/auth/SessionMetricsStrip.jsx` | 4 clickable KPI summary cards following `DESIGN.md` compact KPI spacing. |
| `frontend/src/components/auth/SessionRevokeModal.jsx` | `AlertDialog`-based confirmation modal with optional reason textarea for single-device, per-user, and platform-wide revocation. |
| `frontend/src/components/auth/AdminSessionManagementPanel.jsx` | Main Sessions tab container: filter bar, grouped expandable user table, pagination, empty/error states, and modal coordination. |
| `frontend/src/pages/portals/super-admin/AdminUsersPage.jsx` | Render `AdminSessionManagementPanel` in the Sessions tab (and update tab styling to `shadcn/ui` `Tabs` / design-guardrail compliant markup if needed). |

---

## 5. Error Handling & Edge Cases

- **Self-lockout protection:** Both UI (no Sign Out button on `isCurrent === true`; per-user button disabled when `revocableActiveCount === 0`) and server (`400 Bad Request` with clear message if `sessionId === req.sessionId`).
- **Already revoked / expired race condition:** If a session ends between page load and clicking Sign Out, the backend returns `409 Conflict` (or `404 Not Found`), and the frontend displays a calm feedback banner and refreshes the list automatically.
- **Reason sanitization:** Optional `reason` text is trimmed and capped at 200 characters on both frontend and backend.
- **Empty & loading states:** Skeleton loaders while fetching; friendly empty state with a one-click `"Clear Filters"` button when filters match zero groups.

---

## 6. Verification & Testing Plan

1. **Backend Automated Tests (`backend/src/__tests__/admin-sessions.test.ts`):**
   - Non-admin roles (`client`, `agent`, `broker`) receive `403 Forbidden` on all 4 endpoints.
   - `GET /api/admin/sessions` accurately groups multiple devices per user, computes all 4 KPI counts, filters by `search`, `role`, and `status` (`active`, `online`, `history`, `all`), paginates cleanly, and never leaks `token` or `tokenHash`.
   - `DELETE /api/admin/sessions/:sessionId` revokes target user's session, records audit event with optional reason, invalidates auth cache, and blocks revoking the admin's own current session (`400`).
   - `POST /api/admin/sessions/users/:userId/revoke-all` revokes all active sessions for target user, preserves admin's current session if admin targets themselves, and records audit event.
   - `POST /api/admin/sessions/revoke-all` revokes all active sessions across all users except the calling admin's current session, and records audit event.
2. **Frontend Automated Tests (`frontend/src/components/auth/__tests__/AdminSessionManagementPanel.test.jsx`):**
   - Renders summary cards and grouped user rows; expanding a row reveals individual devices with parsed browser labels.
   - Clicking KPI cards and filters triggers refreshed queries.
   - Clicking Sign Out / Sign Out All opens `SessionRevokeModal`, submits optional reason, updates list, and shows confirmation feedback.
   - Current device never renders a revoke button.
3. **Lint & Build Verification:**
   - Run `npm run lint` in `frontend/` and verify zero `design-guardrails/*` warnings on all created/edited files.
   - Run backend and frontend test suites and confirm all pass.

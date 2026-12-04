# Email Login Lockout (5 Attempts / 15 Minutes) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Lock sign-in for a specific email address for 15 minutes after 5 consecutive wrong password attempts, with a live countdown and clear error messaging on the login page.

**Architecture:** Enforce the 5-attempt / 15-minute lockout on the backend as the single source of truth via a focused `LoginLockoutService` (in-memory `Map` keyed by normalized email, matching `OtpService`'s pattern), integrate it into `AuthController.login`, and surface remaining attempts + a live lockout countdown in `smartAuthHelpers.js` and `SmartAuthFlow.jsx`.

**Tech Stack:** Express 5 · TypeScript · Vitest (`backend`) · React 19 · Tailwind CSS v4 · shadcn/ui (`frontend`)

**Spec:** User request — *"Lock an email for 15 minutes after 5 wrong attempts."*

## Global Constraints

- Exact threshold: **5 consecutive failed password attempts** triggers a **15-minute (900-second) lock** for that normalized email (`email.trim().toLowerCase()`).
- Lockout is enforced on the backend before `AuthService.signIn` runs, so locked emails cannot bypass lockout by refreshing the page or switching IPs.
- Suspended accounts (`403`) and missing/malformed inputs (`400`) must **not** increment failed password attempts.
- A successful sign-in immediately clears the failed-attempt counter for that email.
- Frontend UI must follow `DESIGN.md` semantic tokens and `shadcn/ui` primitives, pass `npx --prefix frontend eslint` with 0 `design-guardrails/*` warnings, and use `tabular-nums` for the countdown timer.
- Keep `backend/src/services/loginLockout.service.ts` minimal (no database migration needed for single-process backend; document the single-process limit with a `shortcut:` comment).

---

## File Structure

| File | Action | Responsibility |
| :--- | :--- | :--- |
| `backend/src/services/loginLockout.service.ts` | Create | Track per-email failed login attempts, enforce 5-attempt / 15-minute lockout, auto-prune expired entries |
| `backend/tests/services/loginLockout.service.test.ts` | Create | Unit tests for counting, locking on 5th attempt, auto-unlock after 15 minutes, and clearing on success |
| `backend/src/controllers/auth.controller.ts` | Modify (`login`, lines 93–125) | Check lockout before `AuthService.signIn`, clear on success, record failure on wrong password, return `429` with `ACCOUNT_LOCKED` + `retryAfterSeconds` or `401` with `remainingAttempts` |
| `frontend/src/components/auth/smart-auth/smartAuthHelpers.js` | Modify (`classifyLoginError`, lines 199–271) | Classify `ACCOUNT_LOCKED` responses (extracting `retryAfterSeconds`) and show `remainingAttempts` on `401` credential failures |
| `frontend/src/components/auth/SmartAuthFlow.jsx` | Modify (`handleLogin` + alert/button) | Display remaining attempts or live `mm:ss` lockout countdown, disable Sign In while locked, clear countdown if email changes |

---

### Task 1: Backend `LoginLockoutService`

**Files:**
- Create: `backend/src/services/loginLockout.service.ts`
- Test: `backend/tests/services/loginLockout.service.test.ts`

**Interfaces:**
- Consumes: none
- Produces:
  - `LoginLockoutService.checkLockout(email: string, now?: number): { locked: boolean; attempts: number; retryAfterSeconds: number }`
  - `LoginLockoutService.recordFailedAttempt(email: string, now?: number): { locked: boolean; attempts: number; remainingAttempts: number; retryAfterSeconds: number }`
  - `LoginLockoutService.clearAttempts(email: string): void`
  - `LoginLockoutService.resetForTesting(): void`

- [ ] **Step 1: Write the failing unit tests**

Create `backend/tests/services/loginLockout.service.test.ts`:

```ts
import { describe, it, expect, beforeEach } from 'vitest';
import { LoginLockoutService } from '../../src/services/loginLockout.service';

describe('LoginLockoutService', () => {
  const email = 'Client@Example.com';
  const baseTime = 1_700_000_000_000;

  beforeEach(() => {
    LoginLockoutService.resetForTesting();
  });

  it('tracks failed attempts case-insensitively and locks for 15 minutes on the 5th failure', () => {
    for (let i = 1; i <= 4; i++) {
      const res = LoginLockoutService.recordFailedAttempt(email, baseTime + i * 1000);
      expect(res.locked).toBe(false);
      expect(res.attempts).toBe(i);
      expect(res.remainingAttempts).toBe(5 - i);
      expect(res.retryAfterSeconds).toBe(0);
    }

    const fifth = LoginLockoutService.recordFailedAttempt('  client@example.com ', baseTime + 5000);
    expect(fifth.locked).toBe(true);
    expect(fifth.attempts).toBe(5);
    expect(fifth.remainingAttempts).toBe(0);
    expect(fifth.retryAfterSeconds).toBe(900);

    const status = LoginLockoutService.checkLockout(email, baseTime + 65_000);
    expect(status.locked).toBe(true);
    expect(status.retryAfterSeconds).toBe(840);
  });

  it('automatically unlocks after 15 minutes and resets attempt count', () => {
    for (let i = 0; i < 5; i++) {
      LoginLockoutService.recordFailedAttempt(email, baseTime);
    }

    const afterLock = LoginLockoutService.checkLockout(email, baseTime + 15 * 60 * 1000);
    expect(afterLock.locked).toBe(false);
    expect(afterLock.attempts).toBe(0);
    expect(afterLock.retryAfterSeconds).toBe(0);

    const freshFail = LoginLockoutService.recordFailedAttempt(email, baseTime + 15 * 60 * 1000 + 1000);
    expect(freshFail.locked).toBe(false);
    expect(freshFail.attempts).toBe(1);
    expect(freshFail.remainingAttempts).toBe(4);
  });

  it('clears failed attempts on successful login', () => {
    LoginLockoutService.recordFailedAttempt(email, baseTime);
    LoginLockoutService.recordFailedAttempt(email, baseTime + 1000);
    LoginLockoutService.clearAttempts(email);

    const status = LoginLockoutService.checkLockout(email, baseTime + 2000);
    expect(status.locked).toBe(false);
    expect(status.attempts).toBe(0);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx --prefix backend vitest run tests/services/loginLockout.service.test.ts`
Expected: FAIL with module not found (`loginLockout.service`).

- [ ] **Step 3: Implement `LoginLockoutService`**

Create `backend/src/services/loginLockout.service.ts`:

```ts
interface LockoutRecord {
  attempts: number;
  lockedUntil: number | null;
  lastAttemptAt: number;
}

export class LoginLockoutService {
  // shortcut: In-memory map assumes a single backend process. Move to Redis/Supabase before horizontal scaling.
  private static records: Map<string, LockoutRecord> = new Map();
  private static readonly MAX_ATTEMPTS = 5;
  private static readonly LOCKOUT_MS = 15 * 60 * 1000; // 15 minutes
  private static readonly ATTEMPT_WINDOW_MS = 15 * 60 * 1000; // reset stale attempts after 15 min idle

  private static normalize(email: string): string {
    return String(email || '').trim().toLowerCase();
  }

  public static checkLockout(
    email: string,
    now = Date.now()
  ): { locked: boolean; attempts: number; retryAfterSeconds: number } {
    const key = this.normalize(email);
    if (!key) return { locked: false, attempts: 0, retryAfterSeconds: 0 };

    const rec = this.records.get(key);
    if (!rec) return { locked: false, attempts: 0, retryAfterSeconds: 0 };

    if (rec.lockedUntil !== null) {
      if (now < rec.lockedUntil) {
        return {
          locked: true,
          attempts: rec.attempts,
          retryAfterSeconds: Math.ceil((rec.lockedUntil - now) / 1000),
        };
      }
      this.records.delete(key);
      return { locked: false, attempts: 0, retryAfterSeconds: 0 };
    }

    if (now - rec.lastAttemptAt >= this.ATTEMPT_WINDOW_MS) {
      this.records.delete(key);
      return { locked: false, attempts: 0, retryAfterSeconds: 0 };
    }

    return { locked: false, attempts: rec.attempts, retryAfterSeconds: 0 };
  }

  public static recordFailedAttempt(
    email: string,
    now = Date.now()
  ): { locked: boolean; attempts: number; remainingAttempts: number; retryAfterSeconds: number } {
    const key = this.normalize(email);
    if (!key) {
      return { locked: false, attempts: 0, remainingAttempts: this.MAX_ATTEMPTS, retryAfterSeconds: 0 };
    }

    const current = this.checkLockout(key, now);
    if (current.locked) {
      return {
        locked: true,
        attempts: current.attempts,
        remainingAttempts: 0,
        retryAfterSeconds: current.retryAfterSeconds,
      };
    }

    const nextAttempts = current.attempts + 1;
    const isNowLocked = nextAttempts >= this.MAX_ATTEMPTS;
    const lockedUntil = isNowLocked ? now + this.LOCKOUT_MS : null;

    this.records.set(key, {
      attempts: nextAttempts,
      lockedUntil,
      lastAttemptAt: now,
    });

    return {
      locked: isNowLocked,
      attempts: nextAttempts,
      remainingAttempts: Math.max(0, this.MAX_ATTEMPTS - nextAttempts),
      retryAfterSeconds: isNowLocked ? Math.ceil(this.LOCKOUT_MS / 1000) : 0,
    };
  }

  public static clearAttempts(email: string): void {
    const key = this.normalize(email);
    if (key) this.records.delete(key);
  }

  public static resetForTesting(): void {
    this.records.clear();
  }
}

export default LoginLockoutService;
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx --prefix backend vitest run tests/services/loginLockout.service.test.ts`
Expected: PASS (3/3 tests).

---

### Task 2: Wire `LoginLockoutService` into `AuthController.login`

**Files:**
- Modify: `backend/src/controllers/auth.controller.ts` (imports + `login` method, lines 93–125)
- Test: `backend/tests/services/loginLockout.service.test.ts` (or a new controller test `backend/tests/controllers/auth-lockout.test.ts`)

**Interfaces:**
- Consumes: `LoginLockoutService.checkLockout`, `recordFailedAttempt`, `clearAttempts`
- Produces:
  - `POST /api/auth/login` responses:
    - Locked (`429`, `Retry-After: <seconds>`):
      `{ success: false, error: 'Too many failed sign-in attempts. Please wait 15 minutes before trying again.', data: { code: 'ACCOUNT_LOCKED', retryAfterSeconds }, timestamp }`
    - Wrong password before lock (`401`):
      `{ success: false, error: err.message || 'Invalid credentials.', data: { remainingAttempts }, timestamp }`

- [ ] **Step 1: Write failing controller test**

Create `backend/tests/controllers/auth-lockout.test.ts`:

```ts
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { AuthController } from '../../src/controllers/auth.controller';
import { AuthService } from '../../src/services/auth.service';
import { LoginLockoutService } from '../../src/services/loginLockout.service';

function createRes() {
  const headers: Record<string, string> = {};
  const res: any = {
    statusCode: 200,
    body: null,
    headers,
    setHeader(k: string, v: string) { headers[k] = v; },
    status(c: number) { this.statusCode = c; return this; },
    json(b: any) { this.body = b; return this; },
  };
  return res;
}

describe('AuthController.login per-email lockout', () => {
  beforeEach(() => {
    LoginLockoutService.resetForTesting();
    vi.restoreAllMocks();
  });

  it('locks email with 429 on 5th failed login and blocks 6th attempt without calling AuthService.signIn', async () => {
    const signInSpy = vi.spyOn(AuthService, 'signIn').mockRejectedValue(new Error('Invalid login credentials'));
    const req: any = { body: { email: 'user@example.com', password: 'wrong' }, headers: {}, ip: '127.0.0.1' };

    for (let i = 1; i <= 4; i++) {
      const res = createRes();
      await AuthController.login(req, res);
      expect(res.statusCode).toBe(401);
      expect(res.body.data.remainingAttempts).toBe(5 - i);
    }

    const res5 = createRes();
    await AuthController.login(req, res5);
    expect(res5.statusCode).toBe(429);
    expect(res5.body.data.code).toBe('ACCOUNT_LOCKED');
    expect(res5.body.data.retryAfterSeconds).toBe(900);

    const res6 = createRes();
    await AuthController.login(req, res6);
    expect(res6.statusCode).toBe(429);
    expect(signInSpy).toHaveBeenCalledTimes(5);
  });

  it('clears failed attempts after a successful login', async () => {
    vi.spyOn(AuthService, 'signIn')
      .mockRejectedValueOnce(new Error('Invalid login credentials'))
      .mockResolvedValueOnce({ user: { id: 'u1', email: 'user@example.com', role: 'client' }, token: 't1' });

    const req: any = { body: { email: 'user@example.com', password: 'pw' }, headers: {}, ip: '127.0.0.1' };
    await AuthController.login(req, createRes());
    const okRes = createRes();
    await AuthController.login(req, okRes);

    expect(okRes.statusCode).toBe(200);
    expect(LoginLockoutService.checkLockout('user@example.com').attempts).toBe(0);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx --prefix backend vitest run tests/controllers/auth-lockout.test.ts`
Expected: FAIL (statusCode is 401 on 5th attempt, `res.body.data` is undefined).

- [ ] **Step 3: Update `AuthController.login`**

Import `LoginLockoutService` in `backend/src/controllers/auth.controller.ts` and update `login`:

```ts
  public static async login(req: Request, res: Response<ApiResponse>): Promise<void> {
    try {
      const { email, password } = req.body;

      if (!email || !password) {
        res.status(400).json({
          success: false,
          error: 'Email and password are required.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const lockStatus = LoginLockoutService.checkLockout(email);
      if (lockStatus.locked) {
        res.setHeader('Retry-After', String(lockStatus.retryAfterSeconds));
        res.status(429).json({
          success: false,
          error: 'Too many failed sign-in attempts. This email is temporarily locked for 15 minutes.',
          data: {
            code: 'ACCOUNT_LOCKED',
            retryAfterSeconds: lockStatus.retryAfterSeconds,
          },
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const authData = await AuthService.signIn(email, password, {
        userAgent: (req.headers?.['user-agent'] as string) || 'Unknown Device',
        ipAddress: req.ip || (req.headers?.['x-forwarded-for'] as string) || 'Unavailable',
      });

      LoginLockoutService.clearAttempts(email);

      res.status(200).json({
        success: true,
        data: authData,
        message: 'Authentication successful.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      const isSuspended = String(err?.message || '').toLowerCase().includes('suspended');
      if (isSuspended) {
        res.status(403).json({
          success: false,
          error: err.message || 'Account is suspended.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const attemptResult = LoginLockoutService.recordFailedAttempt(req.body?.email);
      if (attemptResult.locked) {
        res.setHeader('Retry-After', String(attemptResult.retryAfterSeconds));
        res.status(429).json({
          success: false,
          error: 'Too many failed sign-in attempts. This email is temporarily locked for 15 minutes.',
          data: {
            code: 'ACCOUNT_LOCKED',
            retryAfterSeconds: attemptResult.retryAfterSeconds,
          },
          timestamp: new Date().toISOString(),
        });
        return;
      }

      res.status(401).json({
        success: false,
        error: err.message || 'Invalid credentials.',
        data: { remainingAttempts: attemptResult.remainingAttempts },
        timestamp: new Date().toISOString(),
      });
    }
  }
```

- [ ] **Step 4: Run controller tests & backend TypeScript check**

Run: `npx --prefix backend vitest run tests/services/loginLockout.service.test.ts tests/controllers/auth-lockout.test.ts`
Expected: PASS (5/5 tests).

---

### Task 3: Frontend Error Classification & Live Countdown in `SmartAuthFlow`

**Files:**
- Modify: `frontend/src/components/auth/smart-auth/smartAuthHelpers.js` (`classifyLoginError`, lines 199–271)
- Modify: `frontend/src/components/auth/SmartAuthFlow.jsx` (state, countdown `useEffect`, `handleLogin` catch, alert/button)

**Interfaces:**
- Consumes: `err.data.data.code === 'ACCOUNT_LOCKED'`, `err.data.data.retryAfterSeconds`, `err.data.data.remainingAttempts`
- Produces:
  - `classifyLoginError(err)` returns `{ kind: 'locked', title, message, retryAfterSeconds, countsTowardLockout: false }` when locked, and appends remaining attempts to the `credentials` message when `remainingAttempts` is a number.

- [ ] **Step 1: Update `classifyLoginError` in `smartAuthHelpers.js`**

Add the `ACCOUNT_LOCKED` check before the generic `status === 429` check, and read `remainingAttempts` in the default `credentials` return:

```js
  const errorData = err?.data?.data || err?.data;
  if (errorData?.code === 'ACCOUNT_LOCKED') {
    const retryAfterSeconds = Math.max(1, Number(errorData.retryAfterSeconds) || 900);
    return {
      kind: 'locked',
      title: 'Account temporarily locked',
      message: 'Too many wrong password attempts. Wait for the timer to finish or reset your password.',
      retryAfterSeconds,
      countsTowardLockout: false,
    };
  }
```

And in the `credentials` fallback at the bottom of `classifyLoginError`:

```js
  const remainingAttempts =
    typeof errorData?.remainingAttempts === 'number' ? errorData.remainingAttempts : null;

  return {
    kind: 'credentials',
    title: 'Incorrect sign-in details',
    message:
      remainingAttempts !== null
        ? `That email or password didn't match. ${remainingAttempts} attempt${remainingAttempts === 1 ? '' : 's'} left before a 15-minute lock.`
        : "That email or password didn't match. Try again or reset your password.",
    countsTowardLockout: true,
  };
```

- [ ] **Step 2: Add live lockout countdown to `SmartAuthFlow.jsx`**

1. Add state: `const [lockoutSeconds, setLockoutSeconds] = useState(0);`
2. Add a 1-second `useEffect` countdown when `lockoutSeconds > 0` (clears `authFeedback` when it reaches `0`).
3. In `handleLogin` `catch (err)`:
   - If `classified.kind === 'locked'`, set `setLockoutSeconds(classified.retryAfterSeconds)` and set `showResetLink: true`.
4. Format remaining time as `MM:SS` (`tabular-nums`) inside `AlertDescription` when `lockoutSeconds > 0`, and disable the submit `Button` when `isSubmitting || loginSuccess || lockoutSeconds > 0`.
5. When `emailInput` changes in `onChange`, reset `if (lockoutSeconds > 0) setLockoutSeconds(0);` so switching to a different email isn't blocked.

- [ ] **Step 3: Verify with ESLint + frontend build + unit assertion**

Run:
1. `npx --prefix frontend eslint frontend/src/components/auth/SmartAuthFlow.jsx frontend/src/components/auth/smart-auth/smartAuthHelpers.js`
   Expected: 0 errors, 0 warnings.
2. `npm --prefix frontend run build`
   Expected: exit code 0.
3. Node assertion checking `classifyLoginError({ status: 429, data: { data: { code: 'ACCOUNT_LOCKED', retryAfterSeconds: 900 } } })` returns `kind: 'locked'` and `retryAfterSeconds: 900`, and `classifyLoginError({ status: 401, data: { data: { remainingAttempts: 2 } } })` includes `2 attempts left`.

---

### Task 4: End-to-End Verification & Cleanup

- [ ] **Step 1: Verify backend lockout + frontend build together**

Run:
```powershell
npx --prefix backend vitest run tests/services/loginLockout.service.test.ts tests/controllers/auth-lockout.test.ts
npm --prefix frontend run build
```

- [ ] **Step 2: Update graphify knowledge graph**

Run: `graphify update .`

- [ ] **Step 3: Commit & push when user confirms**

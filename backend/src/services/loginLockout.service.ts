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

import { Request, Response, NextFunction } from 'express';
import { User } from '@supabase/supabase-js';
import { supabase, supabaseAdmin, isSupabaseConfigured } from '../config/supabase';
import { SessionService } from '../services/session.service';
import type { ApiResponse } from '../types/api';

export interface AuthenticatedRequest extends Request {
  user?: User;
  sessionId?: string;
}

const AUTH_CACHE_TTL_MS = 30 * 1000; // 30-second short TTL cache to avoid 2 Supabase HTTP calls per request
const AUTH_CACHE_MAX_ENTRIES = 5000;
const AUTH_CACHE_PRUNE_INTERVAL_MS = 5 * 60 * 1000;
const authUserCache = new Map<string, { user: any; expiresAt: number }>();

const pruneTimer = setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of authUserCache.entries()) {
    if (now >= entry.expiresAt) {
      authUserCache.delete(key);
    }
  }
}, AUTH_CACHE_PRUNE_INTERVAL_MS);
if (typeof pruneTimer.unref === 'function') {
  pruneTimer.unref();
}

function setAuthCacheEntry(tokenHash: string, user: any): void {
  if (authUserCache.size >= AUTH_CACHE_MAX_ENTRIES) {
    const now = Date.now();
    for (const [key, entry] of authUserCache.entries()) {
      if (now >= entry.expiresAt) authUserCache.delete(key);
    }
    if (authUserCache.size >= AUTH_CACHE_MAX_ENTRIES) {
      const oldestKey = authUserCache.keys().next().value;
      if (oldestKey) authUserCache.delete(oldestKey);
    }
  }
  authUserCache.set(tokenHash, { user: { ...user }, expiresAt: Date.now() + AUTH_CACHE_TTL_MS });
}

export function invalidateAuthCache(userId?: string): void {
  if (!userId) {
    authUserCache.clear();
    return;
  }
  for (const [key, entry] of authUserCache.entries()) {
    if (entry.user?.id === userId) {
      authUserCache.delete(key);
    }
  }
}

/**
 * Middleware that requires a valid Supabase Bearer token in the Authorization header
 * and enforces server-side session revocation and idle/absolute expiry (SESSION-01, SESSION-02).
 */
export const requireAuth = async (
  req: AuthenticatedRequest,
  res: Response<ApiResponse>,
  next: NextFunction
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({
        success: false,
        error: 'Unauthorized: Missing or malformed Bearer token.',
        timestamp: new Date().toISOString(),
      });
      return;
    }

    const token = authHeader.split(' ')[1];
    const isHeartbeat = String(req.headers['x-session-heartbeat'] || '').toLowerCase() === 'true';

    // Session must be tracked in SessionService; reject untracked tokens (SM-24)
    const existingSession = await SessionService.getSessionAsync(token);
    if (!existingSession) {
      res.status(401).json({
        success: false,
        error: 'Unauthorized: Session not found or expired. Please log in again.',
        timestamp: new Date().toISOString(),
      });
      return;
    }

    const check = await SessionService.validateSessionAsync(token, Date.now(), isHeartbeat);
    if (!check.valid) {
      res.status(401).json({
        success: false,
        error: `Unauthorized: ${check.reason || 'Session expired or revoked.'}`,
        timestamp: new Date().toISOString(),
      });
      return;
    }

    const tokenHash = existingSession.tokenHash || SessionService.hashToken(token);
    const cached = authUserCache.get(tokenHash);
    if (cached && Date.now() < cached.expiresAt) {
      if (existingSession.userId !== cached.user.id) {
        res.status(401).json({
          success: false,
          error: 'Unauthorized: Session identity mismatch.',
          timestamp: new Date().toISOString(),
        });
        return;
      }
      if (String(cached.user.verification_status || '').toUpperCase() === 'SUSPENDED') {
        res.status(403).json({
          success: false,
          error: 'Forbidden: Account is suspended.',
          timestamp: new Date().toISOString(),
        });
        return;
      }
      req.user = { ...cached.user };
      next();
      return;
    }

    if (!isSupabaseConfigured && process.env.NODE_ENV !== 'production' && token.startsWith('dev-mock-jwt-token-')) {
      const role = existingSession.role || token.replace('dev-mock-jwt-token-', '') || 'client';
      req.user = {
        id: existingSession.userId,
        email: `${role}@pt.com`,
        role,
        user_metadata: { role, full_name: 'Development User' },
        app_metadata: { role },
        verification_status: 'VERIFIED',
      } as any;
      next();
      return;
    }

    const { data, error } = await supabase.auth.getUser(token);

    if (error || !data.user) {
      res.status(401).json({
        success: false,
        error: `Unauthorized: ${error?.message || 'Invalid or expired session.'}`,
        timestamp: new Date().toISOString(),
      });
      return;
    }

    // Authoritative profile loading from database
    const { data: profile, error: profileErr } = await supabaseAdmin
      .from('profiles')
      .select('id, role, full_name, email, verification_status, supervising_broker_id')
      .eq('id', data.user.id)
      .single();

    if (profileErr || !profile) {
      res.status(503).json({
        success: false,
        error: 'Service Unavailable: Unable to load authoritative profile.',
        timestamp: new Date().toISOString(),
      });
      return;
    }

    // Invariant: Verify session ownership matches authenticated Supabase user
    if (existingSession.userId !== data.user.id) {
      res.status(401).json({
        success: false,
        error: 'Unauthorized: Session identity mismatch.',
        timestamp: new Date().toISOString(),
      });
      return;
    }

    if (String(profile.verification_status || '').toUpperCase() === 'SUSPENDED') {
      await SessionService.disableUserAccountAsync(data.user.id, 'account_disabled');
      invalidateAuthCache(data.user.id);
      res.status(403).json({
        success: false,
        error: 'Forbidden: Account is suspended.',
        timestamp: new Date().toISOString(),
      });
      return;
    }

    const role = profile.role || 'client';

    const userObj = data.user as any;
    userObj.role = role;
    userObj.profile = profile;
    userObj.supervising_broker_id = profile.supervising_broker_id || null;
    userObj.workspaceBrokerId =
      role === 'broker' ? profile.id : role === 'agent' ? (profile.supervising_broker_id || null) : null;
    userObj.fullName = profile.full_name || data.user.user_metadata?.full_name || profile.email?.split('@')[0] || 'User';
    userObj.verification_status = profile.verification_status;
    setAuthCacheEntry(tokenHash, userObj);
    req.user = userObj;
    next();
  } catch (err: any) {
    const isProd = process.env.NODE_ENV === 'production';
    res.status(500).json({
      success: false,
      error: `Authentication failed: ${isProd ? 'Internal server error' : (err.message || 'Internal server error')}`,
      timestamp: new Date().toISOString(),
    });
  }
};

/**
 * Middleware that attaches user to req if a valid token is provided,
 * but does not reject requests without tokens (allows guest access).
 */
export const optionalAuth = async (
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;

    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.split(' ')[1];
      const existingSession = await SessionService.getSessionAsync(token);
      if (!existingSession) {
        next();
        return;
      }
      const check = await SessionService.validateSessionAsync(token, Date.now(), false);
      if (!check.valid) {
        next();
        return;
      }

      const { data } = await supabase.auth.getUser(token);
      if (data?.user) {
        const { data: profile } = await supabaseAdmin
          .from('profiles')
          .select('id, role, full_name, email, verification_status, supervising_broker_id')
          .eq('id', data.user.id)
          .single();

        const userObj = data.user as any;
        const role = profile?.role || 'client';
        userObj.role = role;
        userObj.profile = profile;
        userObj.supervising_broker_id = profile?.supervising_broker_id || null;
        userObj.workspaceBrokerId =
          role === 'broker' ? profile?.id : role === 'agent' ? (profile?.supervising_broker_id || null) : null;
        userObj.verification_status = profile?.verification_status;
        req.user = userObj;
      }
    }
  } catch {
    // Silently continue for optional auth
  }
  next();
};

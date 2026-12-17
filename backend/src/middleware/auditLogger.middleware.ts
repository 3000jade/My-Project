import { Request, Response, NextFunction } from 'express';
import { AuditService, auditRequestContext } from '../services/audit.service';

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const SKIP_PREFIXES = ['/health', '/audit-events', '/chat', '/maps', '/valuations', '/drive', '/mail', '/whatsapp'];
const SKIP_EXACT = new Set([
  '/auth/refresh',
  '/auth/extend-session',
  '/auth/check-email',
  '/auth/verify-email',
  '/auth/register-otp/resend',
  '/agents/me/presence',
  '/agents/presence',
]);

const MODULE_MAP: Record<string, string> = {
  auth: 'auth',
  admin: 'admin',
  properties: 'property',
  cms: 'cms',
  branches: 'branch',
  'data-management': 'data_management',
  inquiries: 'inquiry',
  agents: 'agent',
  'agent-credentials': 'agent',
  clients: 'client',
  invitations: 'invitation',
  appointments: 'appointment',
  profile: 'profile',
  notifications: 'notification',
  sales: 'sale',
  'sales-admin': 'sales_admin',
};

const UUID_OR_ID_SEGMENT = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$|^[a-z]+-\d+/i;

function resolveEventType(method: string, cleanPath: string, moduleName: string, statusCode: number): string {
  const lowerPath = cleanPath.toLowerCase();

  if (moduleName === 'auth') {
    if (lowerPath.includes('/login')) return statusCode < 400 ? 'auth.login' : 'auth.login_denied';
    if (lowerPath.includes('/logout')) return 'auth.logout';
    if (lowerPath.includes('/register-agent')) return 'agent.registered';
    if (
      lowerPath === '/auth/register' ||
      lowerPath.includes('/register-otp/complete') ||
      lowerPath.includes('/register-otp/verify') ||
      lowerPath.includes('/google')
    ) {
      return 'auth.account_created';
    }
    if (lowerPath.includes('/password')) return 'auth.password_updated';
  }

  if (method === 'POST') return `${moduleName}.created`;
  if (method === 'DELETE') return `${moduleName}.deleted`;
  return `${moduleName}.updated`;
}

function extractTargetId(segments: string[], body: Record<string, any> | undefined, fallback: string): string {
  for (let i = 1; i < segments.length; i++) {
    if (UUID_OR_ID_SEGMENT.test(segments[i])) {
      return segments[i];
    }
  }
  const bodyId = body?.id || body?.propertyId || body?.inquiryId || body?.email || body?.section_key;
  if (bodyId && typeof bodyId === 'string') return bodyId;
  return segments[segments.length - 1] || fallback;
}

export function auditLoggerMiddleware(req: Request, res: Response, next: NextFunction): void {
  if (!MUTATING_METHODS.has(req.method)) {
    next();
    return;
  }

  const cleanPath = (req.path || '').replace(/\/+$/, '') || '/';
  if (
    SKIP_EXACT.has(cleanPath.toLowerCase()) ||
    SKIP_PREFIXES.some((prefix) => cleanPath.toLowerCase().startsWith(prefix))
  ) {
    next();
    return;
  }

  const ctx = { recorded: false };

  auditRequestContext.run(ctx, () => {
    res.on('finish', () => {
      if (ctx.recorded) return;

      const segments = cleanPath.split('/').filter(Boolean);
      const rawModule = (segments[0] || 'system').toLowerCase();
      const moduleName = MODULE_MAP[rawModule] || rawModule.replace(/-/g, '_');
      const user = (req as any).user;
      const body = req.body && typeof req.body === 'object' ? req.body : undefined;
      const statusCode = res.statusCode || 200;

      const outcome: 'success' | 'failure' | 'denied' =
        statusCode < 400 ? 'success' : statusCode === 401 || statusCode === 403 ? 'denied' : 'failure';

      const actorName =
        user?.user_metadata?.full_name ||
        user?.full_name ||
        user?.name ||
        body?.fullName ||
        body?.full_name ||
        body?.name ||
        user?.email ||
        body?.email ||
        (user?.id ? 'Staff User' : 'Guest Visitor');

      const eventType = resolveEventType(req.method, cleanPath, moduleName, statusCode);
      const targetId = extractTargetId(segments, body, moduleName);

      // Build compact sanitized payload (only primitive summary fields to avoid bloated logs)
      const compactValues: Record<string, any> = {};
      if (body) {
        for (const [key, val] of Object.entries(body)) {
          if (val === undefined || val === null) continue;
          if (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean') {
            compactValues[key] = typeof val === 'string' && val.length > 200 ? `${val.slice(0, 200)}…` : val;
          }
        }
      }

      void AuditService.recordEvent({
        eventType,
        actorId: user?.id || null,
        actorName: String(actorName),
        actorType: user?.id ? 'human' : 'guest',
        actorRole: user?.role || (user?.id ? 'user' : 'guest'),
        brokerageId: user?.broker_id || user?.brokerageId || '',
        targetType: moduleName,
        targetId: String(targetId),
        outcome,
        reason: `${req.method} ${cleanPath}`,
        newValues: Object.keys(compactValues).length > 0 ? compactValues : undefined,
      }).catch(() => {
        // Never disrupt finished HTTP responses
      });
    });

    next();
  });
}

export default auditLoggerMiddleware;

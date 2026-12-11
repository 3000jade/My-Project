import http, { IncomingMessage } from 'http';
import { WebSocketServer } from 'ws';
import { supabaseAdmin, isSupabaseConfigured } from '../config/supabase';
import { SessionService } from './session.service';
import { InquiryService } from './inquiry.service';
import { verifyLiveChatToken } from '../controllers/chatLive.controller';
import {
  subscribeInquiryStream,
  subscribeVisitorInquiryStream,
} from '../utils/inquiryStream';
import logger from '../utils/logger';

const ALLOWED_PORTAL_ROLES = new Set(['client', 'agent', 'broker', 'sales_admin']);

let wss: WebSocketServer | null = null;

interface ResolvedSocketUser {
  id: string;
  role: string;
  email?: string;
}

function parseQuery(req: IncomingMessage): URLSearchParams {
  try {
    return new URL(req.url || '/', 'http://localhost').searchParams;
  } catch {
    return new URLSearchParams();
  }
}

function extractBearerToken(req: IncomingMessage, params: URLSearchParams): string | null {
  const fromQuery = params.get('authToken') || params.get('token');
  if (fromQuery && fromQuery.trim()) return fromQuery.trim();

  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return bearer;
  }
  return null;
}

async function resolveAuthenticatedUser(token: string | null): Promise<ResolvedSocketUser | null> {
  if (!token) return null;

  try {
    const sessionCheck = await SessionService.validateSessionAsync(token);
    if (sessionCheck.valid && sessionCheck.session?.userId) {
      const userId = String(sessionCheck.session.userId);
      const role = String(sessionCheck.session.role || 'client').toLowerCase();
      let email: string | undefined;
      if (isSupabaseConfigured) {
        const { data: profile } = await supabaseAdmin
          .from('profiles')
          .select('email, role')
          .eq('id', userId)
          .maybeSingle();
        if (profile?.email) email = String(profile.email);
        if (profile?.role) {
          return { id: userId, role: String(profile.role).toLowerCase(), email };
        }
      }
      return { id: userId, role, email };
    }
  } catch {
    // Fall through to Supabase JWT validation
  }

  if (!isSupabaseConfigured) return null;

  try {
    const { data, error } = await supabaseAdmin.auth.getUser(token);
    if (error || !data?.user?.id) return null;

    const userId = String(data.user.id);
    const { data: profile } = await supabaseAdmin
      .from('profiles')
      .select('role')
      .eq('id', userId)
      .maybeSingle();

    const role = String(
      profile?.role || data.user.user_metadata?.role || 'client'
    ).toLowerCase();

    return {
      id: userId,
      role,
      email: data.user.email || undefined,
    };
  } catch {
    return null;
  }
}

export function initInquiriesWebSocket(server: http.Server): WebSocketServer {
  if (wss) return wss;

  wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', async (req, socket, head) => {
    let pathname = '/';
    try {
      pathname = new URL(req.url || '/', 'http://localhost').pathname;
    } catch {
      pathname = '/';
    }

    if (pathname !== '/ws/inquiries') {
      return;
    }

    const params = parseQuery(req);
    const inquiryId = params.get('inquiryId')?.trim() || '';

    // Mode 1: Visitor / single-inquiry live chat socket (homepage ChatWidget)
    if (inquiryId) {
      const guestToken = params.get('token')?.trim() || '';
      let authorized = false;

      if (guestToken && verifyLiveChatToken(guestToken, inquiryId).valid) {
        authorized = true;
      } else {
        const authToken = extractBearerToken(req, params);
        const user = await resolveAuthenticatedUser(authToken);
        if (user) {
          try {
            const inq = await InquiryService.getInquiryById(inquiryId, user.role, user.id, user.email);
            authorized = Boolean(inq);
          } catch {
            authorized = false;
          }
        }
      }

      if (!authorized) {
        socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
        socket.destroy();
        return;
      }

      wss?.handleUpgrade(req, socket, head, (ws) => {
        subscribeVisitorInquiryStream(inquiryId, ws);
      });
      return;
    }

    // Mode 2: Authenticated portal socket (Client, Agent, Broker, Sales Admin)
    const token = extractBearerToken(req, params);
    const user = await resolveAuthenticatedUser(token);
    if (!user || !ALLOWED_PORTAL_ROLES.has(user.role)) {
      socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
      socket.destroy();
      return;
    }

    let clientInquiryIds: Set<string> | undefined;
    if (user.role === 'client') {
      try {
        const list = await InquiryService.getMyInquiries(user.id, user.email);
        clientInquiryIds = new Set(list.map((i: any) => String(i.id)));
      } catch {
        clientInquiryIds = new Set();
      }
    }

    wss?.handleUpgrade(req, socket, head, (ws) => {
      subscribeInquiryStream(user.id, user.role, ws, clientInquiryIds, user.email);
    });
  });

  logger.info('WebSocket server initialized at /ws/inquiries');
  return wss;
}

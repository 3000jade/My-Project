import http, { IncomingMessage } from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import { supabaseAdmin, isSupabaseConfigured } from '../config/supabase';
import logger from '../utils/logger';

export interface AdminUsersChangedEvent {
  type: 'users:changed';
  action: string;
  userId?: string;
  role?: string;
  timestamp: string;
}

const connectedAdminClients = new Set<WebSocket>();
let wss: WebSocketServer | null = null;

function extractToken(req: IncomingMessage): string | null {
  try {
    const url = new URL(req.url || '/', 'http://localhost');
    const queryToken = url.searchParams.get('token');
    if (queryToken && queryToken.trim()) {
      return queryToken.trim();
    }
  } catch {
    // Ignore malformed URL
  }

  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return bearer;
  }

  return null;
}

async function authorizeAdminSocket(token: string | null): Promise<boolean> {
  if (!token) return false;

  if (!isSupabaseConfigured) {
    return true;
  }

  try {
    const { data, error } = await supabaseAdmin.auth.getUser(token);
    if (error || !data?.user?.id) return false;

    const { data: profile } = await supabaseAdmin
      .from('profiles')
      .select('role')
      .eq('id', data.user.id)
      .maybeSingle();

    return profile?.role === 'admin';
  } catch {
    return false;
  }
}

export function registerAdminClient(socket: WebSocket): void {
  connectedAdminClients.add(socket);
  socket.on('close', () => {
    connectedAdminClients.delete(socket);
  });
  socket.on('error', () => {
    connectedAdminClients.delete(socket);
  });
}

export function broadcastAdminUsersChanged(
  payload: Omit<AdminUsersChangedEvent, 'type' | 'timestamp'>
): number {
  const event: AdminUsersChangedEvent = {
    type: 'users:changed',
    action: payload.action,
    userId: payload.userId,
    role: payload.role,
    timestamp: new Date().toISOString(),
  };
  const serialized = JSON.stringify(event);

  let sentCount = 0;
  for (const client of Array.from(connectedAdminClients)) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(serialized);
      sentCount += 1;
    } else if (client.readyState === WebSocket.CLOSED || client.readyState === WebSocket.CLOSING) {
      connectedAdminClients.delete(client);
    }
  }
  return sentCount;
}

export function clearAdminClientsForTest(): void {
  connectedAdminClients.clear();
}

export function initAdminUsersWebSocket(server: http.Server): WebSocketServer {
  if (wss) return wss;

  wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', async (req, socket, head) => {
    let pathname = '/';
    try {
      pathname = new URL(req.url || '/', 'http://localhost').pathname;
    } catch {
      pathname = '/';
    }

    if (pathname !== '/ws/admin-users') {
      return;
    }

    const token = extractToken(req);
    const authorized = await authorizeAdminSocket(token);
    if (!authorized) {
      socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
      socket.destroy();
      return;
    }

    wss?.handleUpgrade(req, socket, head, (ws) => {
      registerAdminClient(ws);
      ws.send(JSON.stringify({ type: 'connected', timestamp: new Date().toISOString() }));
    });
  });

  logger.info('WebSocket server initialized at /ws/admin-users');
  return wss;
}

import WebSocket from 'ws';
import { AgentPresenceService } from '../services/agentPresence.service';

export interface StreamSubscriber {
  id: string;
  userId: string;
  role: string;
  socket: WebSocket;
  inquiryIds?: Set<string>;
  email?: string;
}

export interface InquiryStreamPayload {
  inquiryId: string;
  agentId?: string | null;
  previousAgentId?: string | null;
  clientId?: string | null;
  clientEmail?: string | null;
  [key: string]: unknown;
}

// shortcut: in-memory WebSocket registry assumes single Node instance; upgrade to Redis pub/sub when scaling horizontally
const subscribers = new Map<string, StreamSubscriber>();
const visitorSubscribers = new Map<string, Set<WebSocket>>();

const VISITOR_SAFE_EVENTS = new Set([
  'message',
  'inquiry:message',
  'inquiry:typing',
  'inquiry:session',
  'inquiry:status',
  'agent_reassigned',
  'fallback_offline',
  'chat_closed',
  'presence',
]);

function sendFrame(socket: WebSocket, frame: string): boolean {
  if (socket.readyState !== WebSocket.OPEN) return false;
  try {
    socket.send(frame);
    return true;
  } catch {
    return false;
  }
}

export function publishPresenceEvent(payload: {
  role: 'agent' | 'client';
  agentId?: string;
  inquiryId?: string;
  online: boolean;
}): void {
  const frame = JSON.stringify({ event: 'presence', data: payload });
  for (const [id, sub] of subscribers.entries()) {
    if (!sendFrame(sub.socket, frame) && sub.socket.readyState !== WebSocket.CONNECTING) {
      subscribers.delete(id);
    }
  }
  if (payload.role === 'agent') {
    for (const subs of visitorSubscribers.values()) {
      for (const socket of subs) {
        if (!sendFrame(socket, frame) && socket.readyState !== WebSocket.CONNECTING) {
          subs.delete(socket);
        }
      }
    }
  }
}

export function shouldDeliverInquiryEvent(
  subscriber: Pick<StreamSubscriber, 'userId' | 'role' | 'inquiryIds' | 'email'>,
  payload: InquiryStreamPayload,
  event?: string
): boolean {
  if (subscriber.role === 'broker' || subscriber.role === 'sales_admin') {
    return true;
  }
  if (subscriber.role === 'agent') {
    const uid = String(subscriber.userId);
    const matchesCurrent = Boolean(payload.agentId && String(payload.agentId) === uid);
    const matchesPrevious = Boolean(payload.previousAgentId && String(payload.previousAgentId) === uid);
    return matchesCurrent || matchesPrevious;
  }
  if (subscriber.role === 'client') {
    if (event && !VISITOR_SAFE_EVENTS.has(event)) return false;
    const matchesId = Boolean(payload.inquiryId && subscriber.inquiryIds?.has(String(payload.inquiryId)));
    const matchesClientId = Boolean(payload.clientId && String(payload.clientId) === String(subscriber.userId));
    const matchesClientEmail = Boolean(
      payload.clientEmail &&
      subscriber.email &&
      String(payload.clientEmail).trim().toLowerCase() === String(subscriber.email).trim().toLowerCase()
    );
    return matchesId || matchesClientId || matchesClientEmail;
  }
  return false;
}

export function subscribeInquiryStream(
  userId: string,
  role: string,
  socket: WebSocket,
  inquiryIds?: Set<string>,
  email?: string
): () => void {
  const id = `${userId}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  sendFrame(socket, JSON.stringify({ event: 'connected', data: { ok: true } }));

  const subscriber: StreamSubscriber = { id, userId, role, socket, inquiryIds, email };
  subscribers.set(id, subscriber);
  if (role === 'agent') {
    AgentPresenceService.setStreamConnected(userId, true);
    publishPresenceEvent({
      role: 'agent',
      agentId: userId,
      online: AgentPresenceService.isOnline(userId),
    });
  }

  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    clearInterval(heartbeat);
    subscribers.delete(id);
    if (role === 'agent') {
      AgentPresenceService.setStreamConnected(userId, false);
      publishPresenceEvent({
        role: 'agent',
        agentId: userId,
        online: AgentPresenceService.isOnline(userId),
      });
    }
  };

  const heartbeat = setInterval(() => {
    if (socket.readyState !== WebSocket.OPEN) {
      cleanup();
      return;
    }
    try {
      socket.ping?.();
    } catch {
      cleanup();
    }
  }, 25000);

  socket.on?.('close', cleanup);
  socket.on?.('error', cleanup);

  return cleanup;
}

export function subscribeVisitorInquiryStream(inquiryId: string, socket: WebSocket): () => void {
  sendFrame(socket, JSON.stringify({ event: 'connected', data: { ok: true, inquiryId } }));

  if (!visitorSubscribers.has(inquiryId)) {
    visitorSubscribers.set(inquiryId, new Set());
  }
  visitorSubscribers.get(inquiryId)!.add(socket);
  AgentPresenceService.setClientStreamConnected(inquiryId, true);
  publishPresenceEvent({
    role: 'client',
    inquiryId,
    online: AgentPresenceService.isClientOnline(inquiryId),
  });

  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    clearInterval(heartbeat);
    const set = visitorSubscribers.get(inquiryId);
    if (set) {
      set.delete(socket);
      if (set.size === 0) {
        visitorSubscribers.delete(inquiryId);
      }
    }
    AgentPresenceService.setClientStreamConnected(inquiryId, false);
    publishPresenceEvent({
      role: 'client',
      inquiryId,
      online: AgentPresenceService.isClientOnline(inquiryId),
    });
  };

  const heartbeat = setInterval(() => {
    if (socket.readyState !== WebSocket.OPEN) {
      cleanup();
      return;
    }
    try {
      socket.ping?.();
    } catch {
      cleanup();
    }
  }, 25000);

  socket.on?.('close', cleanup);
  socket.on?.('error', cleanup);

  return cleanup;
}

export function publishVisitorInquiryEvent(
  inquiryId: string,
  event: string,
  payload: Record<string, unknown>
): void {
  const subs = visitorSubscribers.get(inquiryId);
  if (!subs || subs.size === 0) return;
  const frame = JSON.stringify({ event, data: payload });
  for (const socket of subs) {
    if (!sendFrame(socket, frame) && socket.readyState !== WebSocket.CONNECTING) {
      subs.delete(socket);
    }
  }
}

export function publishInquiryEvent(event: string, payload: InquiryStreamPayload): void {
  const frame = JSON.stringify({ event, data: payload });
  for (const [id, sub] of subscribers.entries()) {
    if (!shouldDeliverInquiryEvent(sub, payload, event)) continue;
    if (!sendFrame(sub.socket, frame) && sub.socket.readyState !== WebSocket.CONNECTING) {
      subscribers.delete(id);
    }
  }

  if (payload.inquiryId && VISITOR_SAFE_EVENTS.has(event)) {
    publishVisitorInquiryEvent(String(payload.inquiryId), event, payload);
  }
}

export function getInquiryStreamSubscriberCount(): number {
  return subscribers.size;
}

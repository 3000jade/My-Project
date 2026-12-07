import { useEffect, useRef, useState } from 'react';
import apiClient from '../services/apiClient';
import { inquiryService } from '../services/inquiryService';

/**
 * Subscribes to staff SSE stream (/inquiries/stream) for client typing events
 * and exposes typingByInquiryId + handleTypingChange.
 */
export function useStaffInquiryTyping(options = {}) {
  const [typingByInquiryId, setTypingByInquiryId] = useState({});
  const timersRef = useRef({});
  const callbacksRef = useRef(options);
  callbacksRef.current = options;

  useEffect(() => {
    if (typeof window === 'undefined' || typeof fetch !== 'function') return undefined;

    const readAuthToken = () => {
      try {
        return (
          (typeof sessionStorage !== 'undefined' && sessionStorage.getItem('cp_auth_token')) ||
          (typeof localStorage !== 'undefined' && localStorage.getItem('cp_auth_token')) ||
          null
        );
      } catch {
        return null;
      }
    };

    const rawBase = String(apiClient.defaults?.baseURL || '/api').replace(/\/+$/, '');
    let disposed = false;
    let activeController = null;
    let reconnectTimer = null;

    const clearTyping = (id) => {
      if (timersRef.current[id]) {
        clearTimeout(timersRef.current[id]);
        delete timersRef.current[id];
      }
      setTypingByInquiryId((prev) => {
        if (!prev[id]) return prev;
        const next = { ...prev };
        delete next[id];
        return next;
      });
    };

    const scheduleReconnect = () => {
      if (disposed) return;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      reconnectTimer = setTimeout(() => {
        connect();
      }, 3000);
    };

    const connect = () => {
      if (disposed) return;
      const token = readAuthToken();
      if (!token) {
        scheduleReconnect();
        return;
      }

      if (activeController) {
        activeController.abort();
      }
      const controller = new AbortController();
      activeController = controller;

      fetch(`${rawBase}/inquiries/stream`, {
        headers: { Authorization: `Bearer ${token}` },
        signal: controller.signal,
      })
        .then(async (res) => {
          if (!res.ok || !res.body) {
            scheduleReconnect();
            return;
          }
          const reader = res.body.getReader();
          const decoder = new TextDecoder();
          let buffer = '';
          let currentEvent = 'message';
          while (!disposed) {
            const { value, done } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split('\n');
            buffer = lines.pop() || '';
            for (const rawLine of lines) {
              const line = rawLine.trimEnd();
              if (line.startsWith('event:')) {
                currentEvent = line.slice(6).trim();
              } else if (line.startsWith('data:')) {
                try {
                  const payload = JSON.parse(line.slice(5).trim());
                  if (currentEvent === 'presence') {
                    callbacksRef.current?.onPresence?.(payload);
                    continue;
                  }
                  const targetId = payload?.inquiryId ? String(payload.inquiryId) : null;
                  if (!targetId) continue;

                  if (currentEvent === 'inquiry:typing' && payload.senderRole === 'client') {
                    if (payload.isTyping) {
                      const label = payload.senderName || 'Client';
                      setTypingByInquiryId((prev) => ({ ...prev, [targetId]: label }));
                      if (timersRef.current[targetId]) clearTimeout(timersRef.current[targetId]);
                      timersRef.current[targetId] = setTimeout(() => clearTyping(targetId), 3000);
                    } else {
                      clearTyping(targetId);
                    }
                  } else if (currentEvent === 'inquiry:message') {
                    if (payload?.message?.sender === 'client') {
                      clearTyping(targetId);
                    }
                    callbacksRef.current?.onMessage?.(payload);
                  } else if (currentEvent === 'inquiry:assigned') {
                    callbacksRef.current?.onInquiryAssigned?.(payload);
                  } else if (currentEvent === 'agent_reassigned') {
                    callbacksRef.current?.onAgentReassigned?.(payload);
                  } else if (currentEvent === 'inquiry:broker_invited') {
                    callbacksRef.current?.onBrokerInvited?.(payload);
                  } else if (currentEvent === 'inquiry:broker_joined') {
                    callbacksRef.current?.onBrokerJoined?.(payload);
                  } else if (currentEvent === 'inquiry:status') {
                    callbacksRef.current?.onStatusChange?.(payload);
                  }
                } catch {
                  // Ignore malformed SSE lines
                }
              }
            }
          }
          scheduleReconnect();
        })
        .catch(() => {
          scheduleReconnect();
        });
    };

    connect();

    const timersSnapshot = timersRef.current;
    return () => {
      disposed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (activeController) activeController.abort();
      Object.values(timersSnapshot).forEach(clearTimeout);
    };
  }, []);

  const handleTypingChange = (inquiryId, isTyping) => {
    inquiryService.sendTyping(inquiryId, isTyping);
  };

  return { typingByInquiryId, handleTypingChange };
}

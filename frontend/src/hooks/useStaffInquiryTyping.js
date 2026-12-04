import { useEffect, useRef, useState } from 'react';
import apiClient from '../services/apiClient';
import { inquiryService } from '../services/inquiryService';

/**
 * Subscribes to staff SSE stream (/inquiries/stream) for client typing events
 * and exposes typingByInquiryId + handleTypingChange.
 */
export function useStaffInquiryTyping() {
  const [typingByInquiryId, setTypingByInquiryId] = useState({});
  const timersRef = useRef({});

  useEffect(() => {
    if (typeof window === 'undefined' || typeof fetch !== 'function') return undefined;
    const token = typeof localStorage !== 'undefined' ? localStorage.getItem('cp_auth_token') : null;
    if (!token) return undefined;

    const rawBase = String(apiClient.defaults?.baseURL || '/api').replace(/\/+$/, '');
    const controller = new AbortController();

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

    fetch(`${rawBase}/inquiries/stream`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok || !res.body) return;
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let currentEvent = 'message';
        while (true) {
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
                } else if (currentEvent === 'inquiry:message' && payload?.message?.sender === 'client') {
                  clearTyping(targetId);
                }
              } catch {
                // Ignore malformed SSE lines
              }
            }
          }
        }
      })
      .catch(() => {});

    const timersSnapshot = timersRef.current;
    return () => {
      controller.abort();
      Object.values(timersSnapshot).forEach(clearTimeout);
    };
  }, []);

  const handleTypingChange = (inquiryId, isTyping) => {
    inquiryService.sendTyping(inquiryId, isTyping);
  };

  return { typingByInquiryId, handleTypingChange };
}

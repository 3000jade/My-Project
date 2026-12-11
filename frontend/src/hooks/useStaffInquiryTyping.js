import { useEffect, useRef, useState } from 'react';
import { connectInquiriesSocket } from '../services/inquiriesSocket';
import { inquiryService } from '../services/inquiryService';

/**
 * Subscribes to the staff WebSocket (/ws/inquiries) for live typing,
 * messages, assignments, broker joins, chat closes, presence, and status changes.
 */
export function useStaffInquiryTyping(options = {}) {
  const [typingByInquiryId, setTypingByInquiryId] = useState({});
  const timersRef = useRef({});
  const callbacksRef = useRef(options);
  callbacksRef.current = options;

  useEffect(() => {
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

    const disconnect = connectInquiriesSocket({
      requireAuth: true,
      onEvent: (event, payload) => {
        if (!payload) return;
        if (event === 'presence') {
          callbacksRef.current?.onPresence?.(payload);
          return;
        }
        const targetId = payload?.inquiryId ? String(payload.inquiryId) : null;
        if (!targetId) return;

        const viewerRole = String(callbacksRef.current?.viewerRole || 'agent').toLowerCase();

        if (event === 'inquiry:typing') {
          const senderRole = String(payload.senderRole || '').toLowerCase();
          if (senderRole && senderRole === viewerRole) return;
          if (payload.isTyping) {
            const label =
              payload.senderName ||
              (senderRole === 'broker' ? 'Broker' : senderRole === 'agent' ? 'Agent' : 'Client');
            setTypingByInquiryId((prev) => ({ ...prev, [targetId]: label }));
            if (timersRef.current[targetId]) clearTimeout(timersRef.current[targetId]);
            timersRef.current[targetId] = setTimeout(() => clearTyping(targetId), 3000);
          } else {
            clearTyping(targetId);
          }
        } else if (event === 'inquiry:message' || event === 'message') {
          const msgSender = String(payload?.message?.sender || '').toLowerCase();
          if (msgSender && msgSender !== viewerRole) {
            clearTyping(targetId);
          }
          callbacksRef.current?.onMessage?.(payload);
        } else if (event === 'chat_closed') {
          clearTyping(targetId);
          callbacksRef.current?.onChatClosed?.(payload);
        } else if (event === 'inquiry:assigned') {
          callbacksRef.current?.onInquiryAssigned?.(payload);
        } else if (event === 'agent_reassigned') {
          callbacksRef.current?.onAgentReassigned?.(payload);
        } else if (event === 'inquiry:broker_invited') {
          callbacksRef.current?.onBrokerInvited?.(payload);
        } else if (event === 'inquiry:broker_joined') {
          callbacksRef.current?.onBrokerJoined?.(payload);
        } else if (event === 'inquiry:status') {
          callbacksRef.current?.onStatusChange?.(payload);
        }
      },
    });

    const timersSnapshot = timersRef.current;
    return () => {
      disconnect();
      Object.values(timersSnapshot).forEach(clearTimeout);
    };
  }, []);

  const handleTypingChange = (inquiryId, isTyping) => {
    inquiryService.sendTyping(inquiryId, isTyping);
  };

  return { typingByInquiryId, handleTypingChange };
}

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useParams } from 'react-router-dom';
import { AlertCircle } from 'lucide-react';
import PageHeader from '../../../components/dashboard/PageHeader';
import InquiryFilterToolbar, {
  sortInquiriesByDate,
} from '../../../components/inquiries/InquiryFilterToolbar';
import InquiryInboxSplitView from '../../../components/inquiries/InquiryInboxSplitView';
import { TableSkeleton } from '../../../components/dashboard/skeletons';
import {
  Alert,
  AlertDescription,
  AlertTitle,
  ShadcnButton as Button,
  Toaster,
  useToast,
} from '../../../components/ui';
import { resolveInquirySessionStatus } from '../../../components/inquiries/InquiryConversationPanel';
import { clientUserService } from '../../../services/clientUserService';
import { chatService } from '../../../services/chatService';
import { inquiryService } from '../../../services/inquiryService';

export default function ClientInquiries() {
  const { id: routeInquiryId } = useParams();
  const { toast } = useToast();
  const [inquiries, setInquiries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const [activeInquiryId, setActiveInquiryId] = useState(routeInquiryId || null);
  const [typingByInquiryId, setTypingByInquiryId] = useState({});
  const typingTimersRef = useRef({});
  const inquiriesRef = useRef(inquiries);
  useEffect(() => {
    inquiriesRef.current = inquiries;
  }, [inquiries]);
  const loadInquiriesRef = useRef(null);

  const handleSendReply = async (inquiryId, text, attachments = []) => {
    setSendingReply(true);
    const requestId = `req-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const optimisticMsg = {
      id: `msg-${Date.now()}`,
      requestId,
      sender: 'client',
      sender_name: 'You',
      timestamp: 'Just now',
      content: text,
      attachments,
      delivery_status: 'sent',
    };

    try {
      const result = await clientUserService.addInquiryMessage(inquiryId, text, attachments, requestId);
      const savedMsg = result?.message || null;
      const committedMsg = {
        ...optimisticMsg,
        ...(savedMsg?.id ? { id: savedMsg.id } : {}),
        ...(savedMsg?.requestId ? { requestId: savedMsg.requestId } : {}),
        ...(savedMsg?.timestamp ? { timestamp: savedMsg.timestamp } : {}),
      };
      const submissionAtt = (attachments || []).find((a) => a?.type === 'inquiry_form_submission');
      const submittedFd = submissionAtt?.formData || {};
      setInquiries((prev) =>
        prev.map((inq) => {
          if (String(inq.id) !== String(inquiryId)) return inq;
          const existing = Array.isArray(inq.messages) ? inq.messages : [];
          const alreadyExists = existing.some(
            (m) =>
              (committedMsg.id && m.id && String(m.id) === String(committedMsg.id)) ||
              (committedMsg.requestId && m.requestId && String(m.requestId) === String(committedMsg.requestId))
          );
          return {
            ...inq,
            ...(submittedFd.fullName ? { client_name: submittedFd.fullName } : {}),
            ...(submittedFd.email ? { client_email: submittedFd.email } : {}),
            ...(submittedFd.mobile ? { client_phone: submittedFd.mobile } : {}),
            ...(submittedFd.scheduleDate ? { preferred_date: submittedFd.scheduleDate } : {}),
            ...(submittedFd.scheduleTime ? { preferred_time: submittedFd.scheduleTime } : {}),
            ...(submissionAtt?.formType === 'reservation' ? { status: 'RESERVED' } : {}),
            last_message: text,
            messages: alreadyExists ? existing : [...existing, committedMsg],
          };
        })
      );
    } catch (err) {
      toast({
        title: 'Message not sent',
        description: err?.response?.data?.error || err?.message || 'Unable to send your message. Please try again.',
        variant: 'destructive',
      });
      throw err;
    } finally {
      setSendingReply(false);
    }
  };

  const loadInquiries = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await clientUserService.getClientInquiries();
      setInquiries(Array.isArray(list) ? list : []);
    } catch (err) {
      setError(err.message || 'Failed to load your inquiries.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInquiriesRef.current = loadInquiries;
    loadInquiries();
  }, [loadInquiries]);

  useEffect(() => {
    if (typeof chatService.subscribeClientInquiriesStream !== 'function') {
      return;
    }
    const unsubscribe = chatService.subscribeClientInquiriesStream({
      onMessage: (payload) => {
        const msg = payload?.message;
        if (!msg) return;
        const targetId = String(payload.inquiryId || '');
        if (!targetId) return;
        if (msg.sender !== 'client') {
          if (typingTimersRef.current[targetId]) {
            clearTimeout(typingTimersRef.current[targetId]);
            delete typingTimersRef.current[targetId];
          }
          setTypingByInquiryId((prev) => {
            if (!prev[targetId]) return prev;
            const next = { ...prev };
            delete next[targetId];
            return next;
          });
        }
        const existsLocally = inquiriesRef.current.some((inq) => String(inq.id) === targetId);
        if (!existsLocally) {
          loadInquiriesRef.current?.();
          return;
        }
        setInquiries((prev) => {
          const targetIndex = prev.findIndex((inq) => String(inq.id) === targetId);
          if (targetIndex === -1) return prev;
          const inq = prev[targetIndex];
          const existing = Array.isArray(inq.messages) ? inq.messages : [];
          const nextSession =
            payload.chatSession ||
            (msg.sender === 'agent' || msg.sender === 'broker' || msg.sender === 'system'
              ? { ...(inq.chat_session || {}), status: 'ongoing' }
              : inq.chat_session);
          if (
            (msg.id && existing.some((m) => m.id && String(m.id) === String(msg.id))) ||
            (msg.requestId && existing.some((m) => m.requestId && String(m.requestId) === String(msg.requestId)))
          ) {
            return prev.map((item, idx) =>
              idx === targetIndex ? { ...item, chat_session: nextSession } : item
            );
          }
          const updated = {
            ...inq,
            chat_session: nextSession,
            updated_at: msg.created_at || msg.timestamp || new Date().toISOString(),
            last_message: msg.content || inq.last_message,
            messages: [...existing, msg],
          };
          const rest = prev.filter((_, idx) => idx !== targetIndex);
          return [updated, ...rest];
        });
      },
      onChatClosed: (payload) => {
        const targetId = String(payload?.inquiryId || '');
        if (!targetId) return;
        const msg = payload?.message || null;
        setInquiries((prev) =>
          prev.map((inq) => {
            if (String(inq.id) !== targetId) return inq;
            const existing = Array.isArray(inq.messages) ? inq.messages : [];
            const hasMsg = msg?.id && existing.some((m) => m.id && String(m.id) === String(msg.id));
            return {
              ...inq,
              chat_session: payload.chatSession || { ...(inq.chat_session || {}), status: 'ended' },
              ...(msg && !hasMsg ? { messages: [...existing, msg] } : {}),
            };
          })
        );
      },
      onTyping: (payload) => {
        if (!payload || payload.senderRole === 'client') return;
        const targetId = String(payload.inquiryId || '');
        if (!targetId) return;
        if (payload.isTyping) {
          const name = payload.senderName || 'Consultant';
          setTypingByInquiryId((prev) => ({ ...prev, [targetId]: name }));
          if (typingTimersRef.current[targetId]) clearTimeout(typingTimersRef.current[targetId]);
          typingTimersRef.current[targetId] = setTimeout(() => {
            setTypingByInquiryId((prev) => {
              if (!prev[targetId]) return prev;
              const next = { ...prev };
              delete next[targetId];
              return next;
            });
          }, 3000);
        } else {
          setTypingByInquiryId((prev) => {
            if (!prev[targetId]) return prev;
            const next = { ...prev };
            delete next[targetId];
            return next;
          });
        }
      },
      onAgentReassigned: (payload) => {
        const nextName = payload?.agent?.fullName || payload?.agent?.name;
        const targetId = String(payload?.inquiryId || '');
        if (!nextName || !targetId) return;
        setInquiries((prev) =>
          prev.map((inq) =>
            String(inq.id) === targetId ? { ...inq, agent_name: nextName } : inq
          )
        );
      },
      onPresence: (payload) => {
        if (!payload || payload.role !== 'agent' || !payload.agentId) return;
        setInquiries((prev) =>
          prev.map((inq) =>
            String(inq.agent_id || '') === String(payload.agentId)
              ? { ...inq, agent_online: Boolean(payload.online) }
              : inq
          )
        );
      },
      onStatusChange: (payload) => {
        const targetId = String(payload?.inquiryId || '');
        if (!targetId) return;
        setInquiries((prev) =>
          prev.map((inq) =>
            String(inq.id) === targetId
              ? {
                  ...inq,
                  ...(payload?.status ? { status: String(payload.status).toUpperCase() } : {}),
                  ...(payload?.preferred_date ? { preferred_date: payload.preferred_date } : {}),
                  updated_at: new Date().toISOString(),
                }
              : inq
          )
        );
      },
    });
    return () => unsubscribe?.();
  }, []);

  const activeInquiry = inquiries.find((i) => String(i.id) === String(activeInquiryId)) || null;
  const isActiveWaiting = activeInquiry && resolveInquirySessionStatus(activeInquiry) === 'waiting';

  useEffect(() => {
    if (!isActiveWaiting) return;
    const timer = setInterval(() => {
      clientUserService
        .getClientInquiries()
        .then((list) => {
          if (Array.isArray(list)) setInquiries(list);
        })
        .catch(() => {});
    }, 8000);
    return () => clearInterval(timer);
  }, [isActiveWaiting]);

  const filtered = inquiries.filter((inq) => {
    const propTitle = inq.property_title || '';
    const lastMsg = inq.last_message || '';
    const q = searchQuery.toLowerCase();
    return propTitle.toLowerCase().includes(q) || lastMsg.toLowerCase().includes(q);
  });

  const sorted = sortInquiriesByDate(filtered, 'newest');

  const handleResetFilters = () => {
    setSearchQuery('');
  };

  const filterToolbar = (
    <InquiryFilterToolbar
      searchValue={searchQuery}
      onSearchChange={setSearchQuery}
      searchPlaceholder="Search by property or message..."
      filters={[]}
      onResetFilters={handleResetFilters}
      layout="stacked"
    />
  );

  return (
    <div
      className="flex flex-col gap-4 w-full min-w-0 max-w-full font-sans"
      data-testid="client-inquiries-portal"
    >
      <Toaster />
      <PageHeader title="My Inquiries" className="mb-0" />

      {error && (
        <Alert variant="destructive" className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <AlertCircle className="size-4 shrink-0" />
            <div>
              <AlertTitle>Inquiry Sync Error</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </div>
          </div>
          <Button
            type="button"
            size="sm"
            variant="destructive"
            onClick={loadInquiries}
            className="min-h-11 sm:min-h-9"
          >
            Retry
          </Button>
        </Alert>
      )}

      {loading ? (
        <TableSkeleton rows={5} />
      ) : (
        <InquiryInboxSplitView
          items={sorted}
          viewerRole="client"
          basePath="/client/inquiries"
          initialSelectedId={routeInquiryId || null}
          onSendReply={handleSendReply}
          sendingReply={sendingReply}
          typingByInquiryId={typingByInquiryId}
          onTypingChange={(id, isTyping) => inquiryService.sendTyping?.(id, isTyping)}
          onResetFilters={handleResetFilters}
          filterToolbar={filterToolbar}
          onSelectInquiry={setActiveInquiryId}
        />
      )}
    </div>
  );
}

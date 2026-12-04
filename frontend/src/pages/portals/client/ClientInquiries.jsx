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
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('newest');
  const [sendingReply, setSendingReply] = useState(false);
  const [activeInquiryId, setActiveInquiryId] = useState(routeInquiryId || null);
  const [typingByInquiryId, setTypingByInquiryId] = useState({});
  const typingTimersRef = useRef({});

  const handleSendReply = async (inquiryId, text, attachments = []) => {
    setSendingReply(true);
    const optimisticMsg = {
      id: `msg-${Date.now()}`,
      sender: 'client',
      sender_name: 'You',
      timestamp: 'Just now',
      content: text,
      attachments,
      delivery_status: 'sent',
    };

    try {
      await clientUserService.addInquiryMessage(inquiryId, text);
      setInquiries((prev) =>
        prev.map((inq) =>
          String(inq.id) === String(inquiryId)
            ? {
                ...inq,
                last_message: text,
                messages: [...(inq.messages || []), optimisticMsg],
              }
            : inq
        )
      );
    } catch (err) {
      toast({
        title: 'Message not sent',
        description: err?.response?.data?.error || err?.message || 'Unable to send your message. Please try again.',
        variant: 'destructive',
      });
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
    loadInquiries();
  }, [loadInquiries]);

  useEffect(() => {
    if (!activeInquiryId || typeof chatService.subscribeLiveChat !== 'function') return;
    const unsubscribe = chatService.subscribeLiveChat(activeInquiryId, null, {
      onMessage: (payload) => {
        const msg = payload?.message;
        if (!msg) return;
        const targetId = String(payload.inquiryId || activeInquiryId);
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
        setInquiries((prev) =>
          prev.map((inq) => {
            if (String(inq.id) !== targetId) return inq;
            const existing = Array.isArray(inq.messages) ? inq.messages : [];
            const nextSession =
              payload.chatSession ||
              (msg.sender === 'agent' || msg.sender === 'broker' || msg.sender === 'system'
                ? { ...(inq.chat_session || {}), status: 'ongoing' }
                : inq.chat_session);
            if (msg.id && existing.some((m) => m.id === msg.id)) {
              return { ...inq, chat_session: nextSession };
            }
            return {
              ...inq,
              chat_session: nextSession,
              last_message: msg.content || inq.last_message,
              messages: [...existing, msg],
            };
          })
        );
      },
      onTyping: (payload) => {
        if (!payload || payload.senderRole === 'client') return;
        const targetId = String(payload.inquiryId || activeInquiryId);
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
        if (!nextName) return;
        setInquiries((prev) =>
          prev.map((inq) =>
            String(inq.id) === String(activeInquiryId) ? { ...inq, agent_name: nextName } : inq
          )
        );
      },
    });
    return () => unsubscribe?.();
  }, [activeInquiryId]);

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
    const matchesSearch = propTitle.toLowerCase().includes(q) || lastMsg.toLowerCase().includes(q);
    const matchesStatus = statusFilter === 'ALL' || (inq.status || '').toUpperCase() === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const sorted = sortInquiriesByDate(filtered, sortBy);

  const handleResetFilters = () => {
    setSearchQuery('');
    setStatusFilter('ALL');
    setSortBy('newest');
  };

  const filterToolbar = (
    <InquiryFilterToolbar
      searchValue={searchQuery}
      onSearchChange={setSearchQuery}
      searchPlaceholder="Search by property or message..."
      filters={[
        {
          label: 'Status',
          value: statusFilter,
          onChange: setStatusFilter,
          placeholder: 'ALL',
          options: [
            { label: 'ALL', value: 'ALL' },
            { label: 'NEW', value: 'NEW' },
            { label: 'ASSIGNED', value: 'ASSIGNED' },
            { label: 'SCHEDULED', value: 'SCHEDULED' },
            { label: 'RESOLVED', value: 'RESOLVED' },
          ],
        },
      ]}
      sortBy={sortBy}
      onSortChange={setSortBy}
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

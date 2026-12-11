import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Building2, Clock } from 'lucide-react';
import StatusBadge from '../../../components/dashboard/StatusBadge';
import InquiryOverviewShell from '../../../components/inquiries/InquiryOverviewShell';
import { sortInquiriesByDate } from '../../../components/inquiries/InquiryFilterToolbar';
import InquiryConversationPanel, {
  resolveInquirySessionStatus,
} from '../../../components/inquiries/InquiryConversationPanel';
import { useToast } from '../../../components/ui';
import { inquiryService } from '../../../services/inquiryService';
import { useStaffInquiryTyping } from '../../../hooks/useStaffInquiryTyping';
import { useAuth } from '../../../context/AuthContext';

function isWaitingOverOneMinute(inq, nowMs) {
  if (!inq || inq.business_status === 'inactive') return false;
  const rawStatus = String(inq.status || '').toUpperCase();
  if (rawStatus === 'RESOLVED' || rawStatus === 'CLOSED') return false;
  const msgs = Array.isArray(inq.messages) ? inq.messages : [];
  const nonSystemMsgs = msgs.filter((m) => m?.sender !== 'system');
  if (nonSystemMsgs.length === 0) {
    const createdMs = new Date(inq.created_at || inq.createdAt || 0).getTime();
    return !Number.isNaN(createdMs) && createdMs > 0 && nowMs - createdMs >= 60_000;
  }
  const lastMsg = nonSystemMsgs[nonSystemMsgs.length - 1];
  if (lastMsg?.sender !== 'client') return false;
  const lastMs = new Date(
    lastMsg.timestamp || lastMsg.created_at || inq.updated_at || inq.created_at || 0
  ).getTime();
  return !Number.isNaN(lastMs) && lastMs > 0 && nowMs - lastMs >= 60_000;
}

export default function AgentInquiries() {
  const { id: routeInquiryId } = useParams();
  const navigate = useNavigate();
  let user = null;
  try {
    user = useAuth()?.user || null;
  } catch {
    user = null;
  }
  const { toast } = useToast();
  const effectiveAgentId = user?.id || 'agent-1';

  const [inquiries, setInquiries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('newest');
  const [sendingReply, setSendingReply] = useState(false);
  const [connectingSession, setConnectingSession] = useState(false);
  const [invitingBroker, setInvitingBroker] = useState(false);
  const [reassignedByInquiryId, setReassignedByInquiryId] = useState({});
  const [nowTick, setNowTick] = useState(() => Date.now());
  const reassignTimersRef = useRef({});

  useEffect(() => {
    const id = setInterval(() => setNowTick(Date.now()), 15_000);
    return () => clearInterval(id);
  }, []);
  const loadInquiriesRef = useRef(null);
  const inquiriesRef = useRef(inquiries);
  useEffect(() => {
    inquiriesRef.current = inquiries;
  }, [inquiries]);

  const handleInquiryAssigned = useCallback(
    (payload) => {
      if (payload?.agentId && String(payload.agentId) === String(effectiveAgentId)) {
        toast({
          title: 'New Client Chat',
          description: payload?.clientName
            ? `${payload.clientName} started a new inquiry chat.`
            : 'A new client inquiry has been assigned to you.',
        });
        loadInquiriesRef.current?.();
      }
    },
    [effectiveAgentId, toast]
  );

  const handleAgentReassigned = useCallback(
    (payload) => {
      const targetId = payload?.inquiryId ? String(payload.inquiryId) : null;
      if (!targetId) return;

      if (payload?.previousAgentId && String(payload.previousAgentId) === String(effectiveAgentId)) {
        if (reassignTimersRef.current[targetId]) {
          reassignTimersRef.current[targetId].forEach(clearTimeout);
        }
        setReassignedByInquiryId((prev) => ({
          ...prev,
          [targetId]: {
            newAgentName: payload?.agent?.name || null,
            fadingOut: false,
          },
        }));

        const fadeTimer = setTimeout(() => {
          setReassignedByInquiryId((prev) =>
            prev[targetId] ? { ...prev, [targetId]: { ...prev[targetId], fadingOut: true } } : prev
          );
        }, 4500);

        const removeTimer = setTimeout(() => {
          setInquiries((prev) => prev.filter((inq) => String(inq.id) !== targetId));
          setReassignedByInquiryId((prev) => {
            const next = { ...prev };
            delete next[targetId];
            return next;
          });
          delete reassignTimersRef.current[targetId];
        }, 5000);

        reassignTimersRef.current[targetId] = [fadeTimer, removeTimer];
        return;
      }

      if (payload?.agentId && String(payload.agentId) === String(effectiveAgentId)) {
        loadInquiriesRef.current?.();
      }
    },
    [effectiveAgentId]
  );

  const handleIncomingMessage = useCallback(
    (payload) => {
      const targetId = payload?.inquiryId ? String(payload.inquiryId) : null;
      const msg = payload?.message;
      if (!targetId || !msg) return;

      const submissionAtt = (Array.isArray(msg.attachments) ? msg.attachments : []).find(
        (a) => a?.type === 'inquiry_form_submission'
      );
      const submittedFd = submissionAtt?.formData || {};

      const currentMatch = inquiriesRef.current.find((inq) => String(inq.id) === targetId);
      if (!currentMatch) {
        if (msg.sender !== 'system' && msg.sender !== 'agent') {
          toast({
            title: `New message from ${msg.sender_name || 'Client'}`,
            description: String(msg.content || 'Sent an attachment.').slice(0, 100),
          });
        }
        loadInquiriesRef.current?.();
        return;
      }

      const existingMsgs = Array.isArray(currentMatch.messages) ? currentMatch.messages : [];
      const isDuplicateIncoming =
        (msg.id && existingMsgs.some((m) => m.id && String(m.id) === String(msg.id))) ||
        (msg.requestId &&
          existingMsgs.some((m) => m.requestId && String(m.requestId) === String(msg.requestId)));
      if (!isDuplicateIncoming && msg.sender !== 'system' && msg.sender !== 'agent') {
        toast({
          title: `New message from ${msg.sender_name || currentMatch.client_name || 'Client'}`,
          description: String(msg.content || 'Sent an attachment.').slice(0, 100),
        });
      }

      const currentMsgs = Array.isArray(currentMatch.messages) ? currentMatch.messages : [];
      const alreadyHasMsg =
        (msg.id && currentMsgs.some((m) => m.id && String(m.id) === String(msg.id))) ||
        (msg.requestId && currentMsgs.some((m) => m.requestId && String(m.requestId) === String(msg.requestId)));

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
          ...(submittedFd.fullName ? { client_name: submittedFd.fullName } : {}),
          ...(submittedFd.email ? { client_email: submittedFd.email } : {}),
          ...(submittedFd.mobile ? { client_phone: submittedFd.mobile } : {}),
          ...(submittedFd.scheduleDate ? { preferred_date: submittedFd.scheduleDate } : {}),
          ...(submittedFd.scheduleTime ? { preferred_time: submittedFd.scheduleTime } : {}),
          chat_session: nextSession,
          updated_at: msg.created_at || msg.timestamp || new Date().toISOString(),
          last_message: msg.content || inq.last_message,
          ...(payload.operationalStatus ? { operational_status: payload.operationalStatus } : {}),
          messages: [...existing, msg],
        };
        const rest = prev.filter((_, idx) => idx !== targetIndex);
        return [updated, ...rest];
      });

      if (!alreadyHasMsg && msg.sender === 'client') {
        const senderLabel = submittedFd.fullName || currentMatch.client_name || msg.sender_name || 'Client';
        toast({
          title: `New message from ${senderLabel}`,
          description: String(msg.content || 'Sent an attachment').slice(0, 90),
        });
      }
    },
    [toast]
  );

  const handleChatClosed = useCallback((payload) => {
    const targetId = payload?.inquiryId ? String(payload.inquiryId) : null;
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
  }, []);

  const handleBrokerJoined = useCallback((payload) => {
    const targetId = payload?.inquiryId ? String(payload.inquiryId) : null;
    if (!targetId) return;
    setInquiries((prev) =>
      prev.map((inq) =>
        String(inq.id) === targetId
          ? { ...inq, broker_invite: payload.brokerInvite || { status: 'joined' } }
          : inq
      )
    );
  }, []);

  const handlePresence = useCallback((payload) => {
    if (!payload) return;
    if (payload.role === 'client' && payload.inquiryId) {
      setInquiries((prev) =>
        prev.map((inq) =>
          String(inq.id) === String(payload.inquiryId)
            ? { ...inq, client_online: Boolean(payload.online) }
            : inq
        )
      );
    } else if (payload.role === 'agent' && payload.agentId) {
      setInquiries((prev) =>
        prev.map((inq) =>
          String(inq.agent_id || '') === String(payload.agentId)
            ? { ...inq, agent_online: Boolean(payload.online) }
            : inq
        )
      );
    }
  }, []);

  const handleStatusChange = useCallback((payload) => {
    const targetId = payload?.inquiryId ? String(payload.inquiryId) : null;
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
  }, []);

  const { typingByInquiryId, handleTypingChange } = useStaffInquiryTyping({
    viewerRole: 'agent',
    onInquiryAssigned: handleInquiryAssigned,
    onAgentReassigned: handleAgentReassigned,
    onPresence: handlePresence,
    onStatusChange: handleStatusChange,
    onMessage: handleIncomingMessage,
    onBrokerJoined: handleBrokerJoined,
    onChatClosed: handleChatClosed,
  });

  const handleInviteBroker = async (inquiryId) => {
    setInvitingBroker(true);
    try {
      const updated = await inquiryService.inviteBroker(inquiryId);
      setInquiries((prev) =>
        prev.map((inq) =>
          String(inq.id) === String(inquiryId)
            ? { ...inq, broker_invite: updated?.broker_invite || { status: 'invited' } }
            : inq
        )
      );
      toast({
        title: 'Broker Invited',
        description: 'Your managing broker was notified to join this conversation.',
      });
    } catch (err) {
      toast({
        title: 'Could not invite broker',
        description: err?.response?.data?.error || err?.message || 'Unable to send invite.',
        variant: 'destructive',
      });
    } finally {
      setInvitingBroker(false);
    }
  };

  useEffect(() => {
    const timersMap = reassignTimersRef.current;
    return () => {
      Object.values(timersMap).flat().forEach(clearTimeout);
    };
  }, []);

  const handleConnectSession = async (inquiryId) => {
    setConnectingSession(true);
    try {
      const res = await inquiryService.connectChatSession(inquiryId);
      setInquiries((prev) =>
        prev.map((inq) =>
          String(inq.id) === String(inquiryId)
            ? {
                ...inq,
                status: inq.status === 'NEW' || inq.status === 'ASSIGNED' ? 'CONTACTED' : inq.status,
                chat_session: res?.chatSession || { status: 'ongoing' },
                messages: res?.systemMessage
                  ? [...(inq.messages || []), res.systemMessage]
                  : inq.messages,
              }
            : inq
        )
      );
      toast({ title: 'Connected', description: 'Live inquiry session started with the client.' });
    } catch (err) {
      toast({
        title: 'Could not connect',
        description: err?.response?.data?.error || err?.message || 'Unable to start session.',
        variant: 'destructive',
      });
    } finally {
      setConnectingSession(false);
    }
  };

  const handleSendReply = async (inquiryId, text, attachments = []) => {
    setSendingReply(true);
    const requestId = `req-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const optimisticMsg = {
      id: `msg-${Date.now()}`,
      requestId,
      sender: 'agent',
      sender_name: user?.name || 'Assigned Consultant',
      timestamp: 'Just now',
      content: text,
      attachments,
      delivery_status: 'sent',
    };

    try {
      const saved = await inquiryService.addMessage(inquiryId, text, requestId, attachments);
      const committedMsg = {
        ...optimisticMsg,
        ...(saved?.id ? { id: saved.id } : {}),
        ...(saved?.requestId ? { requestId: saved.requestId } : {}),
        ...(saved?.timestamp ? { timestamp: saved.timestamp } : {}),
      };
      setInquiries((prev) =>
        prev.map((inq) => {
          if (String(inq.id) !== String(inquiryId)) return inq;
          const existing = Array.isArray(inq.messages) ? inq.messages : [];
          if (
            (committedMsg.id && existing.some((m) => m.id && String(m.id) === String(committedMsg.id))) ||
            (committedMsg.requestId && existing.some((m) => m.requestId && String(m.requestId) === String(committedMsg.requestId)))
          ) {
            return { ...inq, last_message: text };
          }
          return {
            ...inq,
            last_message: text,
            chat_session: { ...(inq.chat_session || {}), status: 'ongoing' },
            messages: [...existing, committedMsg],
          };
        })
      );
    } catch (err) {
      toast({
        title: 'Reply failed',
        description: err?.response?.data?.error || err?.message || 'Could not send reply.',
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
      const data = await inquiryService.getInquiries({ agentId: effectiveAgentId });
      setInquiries(Array.isArray(data) ? data : []);
    } catch (err) {
      const msg = err.message || 'Failed to retrieve inquiries.';
      setError(msg);
      toast({ title: 'Inquiry Sync Error', description: msg, variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  }, [effectiveAgentId, toast]);

  loadInquiriesRef.current = loadInquiries;

  useEffect(() => {
    loadInquiries();
  }, [loadInquiries]);

  const totalCount = inquiries.length;
  const activeCount = inquiries.filter((i) => i.business_status !== 'inactive').length;
  const waitingOneMinCount = inquiries.filter((i) =>
    isWaitingOverOneMinute(i, nowTick)
  ).length;
  const inactiveCount = inquiries.filter((i) => i.business_status === 'inactive').length;
  const needsReplyCount = inquiries.filter(
    (i) =>
      i.business_status !== 'inactive' &&
      ((i.status || '').toUpperCase() === 'NEW' ||
        (i.status || '').toUpperCase() === 'REOPENED' ||
        i.operational_status === 'awaiting_agent' ||
        i.operational_status === 'overdue')
  ).length;

  const filtered = inquiries.filter((inq) => {
    const clientName = inq.client_name || '';
    const propertyTitle = inq.property_title || '';
    const message = inq.last_message || '';
    const matchesSearch =
      clientName.toLowerCase().includes(search.toLowerCase()) ||
      propertyTitle.toLowerCase().includes(search.toLowerCase()) ||
      message.toLowerCase().includes(search.toLowerCase());
    const rawStatus = (inq.status || '').toUpperCase();
    const sessionStatus = resolveInquirySessionStatus(inq);
    let matchesStatus = true;
    if (statusFilter === 'AWAITING_RESPONSE') {
      matchesStatus =
        sessionStatus === 'waiting' &&
        rawStatus !== 'RESOLVED' &&
        rawStatus !== 'CLOSED' &&
        rawStatus !== 'SCHEDULED' &&
        rawStatus !== 'RESERVED';
    } else if (statusFilter === 'IN_PROGRESS') {
      matchesStatus =
        (sessionStatus === 'ongoing' || rawStatus === 'ASSIGNED' || rawStatus === 'CONTACTED') &&
        rawStatus !== 'SCHEDULED' &&
        rawStatus !== 'RESERVED' &&
        rawStatus !== 'RESOLVED' &&
        rawStatus !== 'CLOSED';
    } else if (statusFilter === 'CLOSED') {
      matchesStatus =
        rawStatus === 'RESOLVED' || rawStatus === 'CLOSED' || sessionStatus === 'ended';
    } else if (statusFilter !== 'ALL') {
      matchesStatus = rawStatus === statusFilter.toUpperCase();
    }

    let matchesTab = true;
    if (activeTab === 'ACTIVE') matchesTab = inq.business_status !== 'inactive';
    else if (activeTab === 'WAITING_1M') matchesTab = isWaitingOverOneMinute(inq, nowTick);
    else if (activeTab === 'INACTIVE') matchesTab = inq.business_status === 'inactive';
    else if (activeTab === 'NEEDS_REPLY') {
      matchesTab =
        inq.business_status !== 'inactive' &&
        ((inq.status || '').toUpperCase() === 'NEW' ||
          (inq.status || '').toUpperCase() === 'REOPENED' ||
          inq.operational_status === 'awaiting_agent' ||
          inq.operational_status === 'overdue');
    }

    return matchesSearch && matchesStatus && matchesTab;
  });

  const sorted = sortInquiriesByDate(filtered, sortBy);

  const columns = [
    {
      header: 'Client & Inbound Date',
      render: (row) => (
        <div className="min-w-0">
          <p className="font-semibold text-on-surface text-sm truncate">{row.client_name}</p>
          <p className="text-xs text-on-surface-variant truncate">{row.client_email || row.client_phone}</p>
          <span className="text-xs text-on-surface-variant tabular-nums">
            <Clock className="inline size-3 mr-1" />
            {row.created_at}
          </span>
        </div>
      ),
    },
    {
      header: 'Property',
      render: (row) => (
        <div className="min-w-0">
          <p className="font-semibold text-primary text-sm truncate flex items-center gap-1.5">
            <Building2 className="size-3.5 shrink-0" />
            <span className="truncate">{row.property_title}</span>
          </p>
          <p className="text-xs text-on-surface-variant line-clamp-1 mt-0.5">{row.last_message}</p>
        </div>
      ),
    },
    {
      header: 'Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
  ];

  return (
    <InquiryOverviewShell
      testId="agent-inquiries-portal"
      title="Assigned Inquiries"
      subtitle="Respond to client inquiries, connect to live sessions, and manage your assigned leads."
      onRefresh={loadInquiries}
      loading={loading}
      error={error ? `Failed to load inquiries: ${error}` : null}
      tabsTestId="agent-queue-tabs"
      queueTabs={[
        { value: 'ALL', label: `All (${totalCount})` },
        { value: 'NEEDS_REPLY', label: `Needs Reply (${needsReplyCount})` },
        { value: 'ACTIVE', label: `Active (${activeCount})` },
        { value: 'WAITING_1M', label: `Needs Reply (${waitingOneMinCount})` },
        { value: 'INACTIVE', label: `Inactive (${inactiveCount})` },
      ]}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      searchValue={search}
      onSearchChange={setSearch}
      searchPlaceholder="Search client name, property, or keywords..."
      filters={[
        {
          label: 'Status',
          value: statusFilter,
          onChange: setStatusFilter,
          placeholder: 'All Statuses',
          options: [
            { label: 'All Statuses', value: 'ALL' },
            { label: 'Scheduled', value: 'SCHEDULED' },
            { label: 'Reserved', value: 'RESERVED' },
            { label: 'Closed', value: 'CLOSED' },
          ],
        },
      ]}
      sortBy={sortBy}
      onSortChange={setSortBy}
      onResetFilters={() => {
        setSearch('');
        setActiveTab('ALL');
        setStatusFilter('ALL');
        setSortBy('newest');
      }}
      items={sorted}
      columns={columns}
      basePath="/agent/inquiries"
      viewerRole="agent"
      initialSelectedId={routeInquiryId || null}
      onSelectInquiry={(id) => navigate(`/agent/inquiries/${id}`)}
      defaultViewMode="split"
      onSendReply={handleSendReply}
      sendingReply={sendingReply}
      onConnectSession={handleConnectSession}
      connectingSession={connectingSession}
      typingByInquiryId={typingByInquiryId}
      onTypingChange={handleTypingChange}
      reassignedByInquiryId={reassignedByInquiryId}
      onInviteBroker={handleInviteBroker}
      invitingBroker={invitingBroker}
      onOpenItem={(row) => navigate(`/agent/inquiries/${row.id}`)}
      renderQuickView={(inq) => (
        <InquiryConversationPanel
          inquiry={inq}
          viewerRole="agent"
          propertyLinkTo={`/agent/properties/${inq.property_id}`}
          propertyLinkLabel="View property"
          onSendReply={(text, attachments) => handleSendReply(inq.id, text, attachments)}
          sendingReply={sendingReply}
          onConnectSession={handleConnectSession}
          connectingSession={connectingSession}
        />
      )}
    />
  );
}

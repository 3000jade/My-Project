import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Building2, Clock } from 'lucide-react';
import StatusBadge from '../../../components/dashboard/StatusBadge';
import InquiryOverviewShell from '../../../components/inquiries/InquiryOverviewShell';
import { sortInquiriesByDate } from '../../../components/inquiries/InquiryFilterToolbar';
import InquiryConversationPanel from '../../../components/inquiries/InquiryConversationPanel';
import { useToast } from '../../../components/ui';
import { useAuth } from '../../../context/AuthContext';
import { inquiryService } from '../../../services/inquiryService';
import { useStaffInquiryTyping } from '../../../hooks/useStaffInquiryTyping';
import { agentService } from '../../../services/agentService';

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

export default function BrokerInquiries({ scope = 'overview' }) {
  const navigate = useNavigate();
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const { toast } = useToast();
  const isOverviewScope = scope === 'overview';
  const isTeamScope = scope === 'team';
  const initialSelectedId = id || searchParams.get('inquiry') || null;

  const [inquiries, setInquiries] = useState([]);
  const [agents, setAgents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [agentFilter, setAgentFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('newest');
  const [sendingReply, setSendingReply] = useState(false);
  const [connectingSession, setConnectingSession] = useState(false);
  const [joiningBroker, setJoiningBroker] = useState(false);
  const [nowTick, setNowTick] = useState(() => Date.now());
  const loadInquiriesRef = useRef(null);

  useEffect(() => {
    const id = setInterval(() => setNowTick(Date.now()), 15_000);
    return () => clearInterval(id);
  }, []);
  const inquiriesRef = useRef(inquiries);
  useEffect(() => {
    inquiriesRef.current = inquiries;
  }, [inquiries]);

  const handleIncomingMessage = useCallback((payload) => {
    const targetId = payload?.inquiryId ? String(payload.inquiryId) : null;
    const msg = payload?.message;
    if (!targetId || !msg) return;

    const currentMatch = inquiriesRef.current.find((inq) => String(inq.id) === targetId);
    if (!currentMatch) {
      if (msg.sender !== 'system' && msg.sender !== 'broker') {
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
    if (!isDuplicateIncoming && msg.sender !== 'system' && msg.sender !== 'broker') {
      toast({
        title: `New message from ${msg.sender_name || currentMatch.client_name || 'Client'}`,
        description: String(msg.content || 'Sent an attachment.').slice(0, 100),
      });
    }

    const submissionAtt = (Array.isArray(msg.attachments) ? msg.attachments : []).find(
      (a) => a?.type === 'inquiry_form_submission'
    );
    const submittedFd = submissionAtt?.formData || {};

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
  }, []);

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
          ? {
              ...inq,
              broker_invite: payload.brokerInvite || { status: 'joined' },
              ...(payload.chatSession ? { chat_session: payload.chatSession } : {}),
            }
          : inq
      )
    );
  }, []);

  const handleInquiryAssignmentChange = useCallback(() => {
    loadInquiriesRef.current?.();
  }, []);

  const handleBrokerInvited = useCallback(
    (payload) => {
      const targetId = payload?.inquiryId ? String(payload.inquiryId) : null;
      if (!targetId) return;
      setInquiries((prev) => {
        const exists = prev.some((inq) => String(inq.id) === targetId);
        if (!exists) return prev;
        return prev.map((inq) =>
          String(inq.id) === targetId
            ? { ...inq, broker_invite: payload.brokerInvite || { status: 'invited' } }
            : inq
        );
      });
      toast({
        title: 'Broker Invited to Chat',
        description: `${payload?.brokerInvite?.invitedByName || 'An agent'} invited you to join ${payload?.clientName || 'a client'}'s conversation.`,
      });
    },
    [toast]
  );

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
    viewerRole: 'broker',
    onMessage: handleIncomingMessage,
    onBrokerInvited: handleBrokerInvited,
    onBrokerJoined: handleBrokerJoined,
    onInquiryAssigned: handleInquiryAssignmentChange,
    onAgentReassigned: handleInquiryAssignmentChange,
    onChatClosed: handleChatClosed,
    onPresence: handlePresence,
    onStatusChange: handleStatusChange,
  });

  const handleJoinBroker = async (inquiryId) => {
    setJoiningBroker(true);
    try {
      const res = await inquiryService.joinBrokerChat(inquiryId);
      setInquiries((prev) =>
        prev.map((inq) =>
          String(inq.id) === String(inquiryId)
            ? {
                ...inq,
                broker_invite: res?.inquiry?.brokerInvite || { status: 'joined' },
                chat_session: res?.inquiry?.chatSession || { status: 'ongoing' },
                messages: res?.systemMessage
                  ? [...(inq.messages || []), res.systemMessage]
                  : inq.messages,
              }
            : inq
        )
      );
      toast({ title: 'Joined 3-Way Chat', description: 'You are now live in the conversation.' });
    } catch (err) {
      toast({
        title: 'Could not join chat',
        description: err?.response?.data?.error || err?.message || 'Unable to join.',
        variant: 'destructive',
      });
    } finally {
      setJoiningBroker(false);
    }
  };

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
    const brokerDisplayName =
      user?.full_name ||
      user?.fullName ||
      user?.profile?.full_name ||
      user?.name ||
      'Managing Broker';
    const optimisticMsg = {
      id: `msg-${Date.now()}`,
      requestId,
      sender: 'broker',
      sender_name: brokerDisplayName,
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
        ...(saved?.sender_name ? { sender_name: saved.sender_name } : {}),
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
      const [data, agentList] = await Promise.all([
        inquiryService.getInquiries(),
        agentService.getAgents().catch(() => []),
      ]);
      setInquiries(Array.isArray(data) ? data : []);
      setAgents(Array.isArray(agentList) ? agentList : []);
    } catch (err) {
      const msg = err.message || 'Failed to load firm inquiries.';
      setError(msg);
      toast({ title: 'Inquiry Sync Error', description: msg, variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadInquiriesRef.current = loadInquiries;
    loadInquiries();
  }, [loadInquiries]);

  const handleInquiryUpdated = useCallback((updated) => {
    if (!updated?.id) return;
    setInquiries((prev) =>
      prev.map((inq) => (String(inq.id) === String(updated.id) ? { ...inq, ...updated } : inq))
    );
  }, []);

  const scopedInquiries = inquiries.filter((inq) => {
    if (isOverviewScope) return true;
    if (initialSelectedId && String(inq.id) === String(initialSelectedId)) return true;
    const hasAgent = Boolean(inq.agent_id);
    const isSelf = hasAgent && user?.id && String(inq.agent_id) === String(user.id);
    return isTeamScope ? hasAgent && !isSelf : !hasAgent || isSelf;
  });

  const totalCount = scopedInquiries.length;
  const activeCount = scopedInquiries.filter((i) => i.business_status !== 'inactive').length;
  const waitingOneMinCount = scopedInquiries.filter((i) =>
    isWaitingOverOneMinute(i, nowTick)
  ).length;
  const inactiveCount = scopedInquiries.filter((i) => i.business_status === 'inactive').length;
  const unassignedCount = scopedInquiries.filter((i) => i.operational_status === 'unassigned' || !i.agent_id).length;

  const filtered = scopedInquiries.filter((inq) => {
    const clientName = inq.client_name || '';
    const propertyTitle = inq.property_title || '';
    const message = inq.last_message || '';
    const matchesSearch =
      clientName.toLowerCase().includes(search.toLowerCase()) ||
      propertyTitle.toLowerCase().includes(search.toLowerCase()) ||
      message.toLowerCase().includes(search.toLowerCase());

    const matchesStatus =
      statusFilter === 'ALL' || (inq.status || '').toUpperCase() === statusFilter.toUpperCase();
    const matchesAgent = agentFilter === 'ALL' || inq.agent_id === agentFilter;

    let matchesTab = true;
    if (activeTab === 'ACTIVE') matchesTab = inq.business_status !== 'inactive';
    else if (activeTab === 'WAITING_1M') matchesTab = isWaitingOverOneMinute(inq, nowTick);
    else if (activeTab === 'INACTIVE') matchesTab = inq.business_status === 'inactive';
    else if (activeTab === 'UNASSIGNED') matchesTab = inq.operational_status === 'unassigned' || !inq.agent_id;

    return matchesSearch && matchesStatus && matchesAgent && matchesTab;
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
            Ref: {row.reference_code || row.id}
          </span>
        </div>
      ),
    },
    {
      header: 'Property Interested',
      render: (row) => (
        <div className="min-w-0">
          <p className="font-semibold text-primary text-sm truncate max-w-52 inline-flex items-center gap-1.5">
            <Building2 className="size-3.5 shrink-0" />
            <span className="truncate">{row.property_title || 'General Inquiry'}</span>
          </p>
          <p className="text-xs text-on-surface-variant tabular-nums">{row.property_price}</p>
        </div>
      ),
    },
    {
      header: 'Latest Message',
      render: (row) => (
        <p className="text-xs text-on-surface-variant line-clamp-2 max-w-xs">
          {row.last_message ? `“${row.last_message}”` : 'No messages yet'}
        </p>
      ),
    },
    {
      header: 'Assigned Consultant',
      render: (row) => (
        <span className={`text-xs font-medium ${row.agent_name ? 'text-on-surface' : 'text-amber-700 font-semibold'}`}>
          {row.agent_name || 'Unassigned'}
        </span>
      ),
    },
    {
      header: 'Received',
      render: (row) => (
        <span className="inline-flex items-center gap-1 text-xs text-on-surface-variant tabular-nums">
          <Clock className="size-3.5 shrink-0" />
          <span>{row.created_at || 'Recent'}</span>
        </span>
      ),
    },
    {
      header: 'Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
  ];

  return (
    <InquiryOverviewShell
      key={scope}
      testId={
        isOverviewScope
          ? 'broker-inquiries-overview-portal'
          : isTeamScope
            ? 'broker-team-inquiries-portal'
            : 'broker-inquiries-portal'
      }
      title={
        isOverviewScope
          ? 'Inquiries Overview'
          : isTeamScope
            ? 'Team Inquiries'
            : 'My Inquiries'
      }
      subtitle={
        isOverviewScope
          ? 'Monitor all firm inquiries, track agent assignments, and enforce response SLAs.'
          : isTeamScope
            ? 'Oversee client inquiries assigned to your agents in a live split-view inbox.'
            : 'Handle direct and unassigned client inquiries in a live split-view inbox.'
      }
      defaultViewMode={isOverviewScope ? 'table' : 'split'}
      initialSelectedId={initialSelectedId}
      onRefresh={loadInquiries}
      loading={loading}
      error={error ? `Failed to load firm inquiries: ${error}` : null}
      tabsTestId="broker-queue-tabs"
      queueTabs={[
        { value: 'ALL', label: `All (${totalCount})` },
        { value: 'ACTIVE', label: `Active (${activeCount})` },
        { value: 'WAITING_1M', label: `Needs Reply (${waitingOneMinCount})` },
        ...(!isTeamScope ? [{ value: 'UNASSIGNED', label: `Unassigned (${unassignedCount})` }] : []),
        { value: 'INACTIVE', label: `Inactive (${inactiveCount})` },
      ]}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      searchValue={search}
      onSearchChange={setSearch}
      searchPlaceholder="Search client name, property, or inquiry snippet..."
      filters={[
        {
          label: 'Status',
          value: statusFilter,
          onChange: setStatusFilter,
          placeholder: 'All Statuses',
          options: [
            { label: 'All Statuses', value: 'ALL' },
            { label: 'New', value: 'NEW' },
            { label: 'Assigned', value: 'ASSIGNED' },
            { label: 'Resolved', value: 'RESOLVED' },
            { label: 'Reopened', value: 'REOPENED' },
          ],
        },
        ...(isOverviewScope || isTeamScope
          ? [
              {
                label: 'Consultant',
                value: agentFilter,
                onChange: setAgentFilter,
                placeholder: 'All Agents',
                options: [
                  { label: 'All Agents', value: 'ALL' },
                  ...agents.map((a) => ({ label: a.name || a.fullName, value: a.id })),
                ],
              },
            ]
          : []),
      ]}
      sortBy={sortBy}
      onSortChange={setSortBy}
      onResetFilters={() => {
        setSearch('');
        setStatusFilter('ALL');
        setAgentFilter('ALL');
        setActiveTab('ALL');
        setSortBy('newest');
      }}
      items={sorted}
      columns={columns}
      basePath="/broker/inquiries"
      viewerRole="broker"
      onSendReply={handleSendReply}
      sendingReply={sendingReply}
      onConnectSession={handleConnectSession}
      connectingSession={connectingSession}
      typingByInquiryId={typingByInquiryId}
      onTypingChange={handleTypingChange}
      onJoinBroker={handleJoinBroker}
      joiningBroker={joiningBroker}
      onInquiryUpdated={handleInquiryUpdated}
      onOpenItem={(row) => {
        const hasOtherAgent = Boolean(row.agent_id) && (!user?.id || String(row.agent_id) !== String(user.id));
        const targetRoute = hasOtherAgent ? '/broker/inquiries/team' : '/broker/inquiries/my';
        navigate(`${targetRoute}?inquiry=${encodeURIComponent(row.id)}`);
      }}
      renderQuickView={(inq) => (
        <InquiryConversationPanel
          inquiry={inq}
          viewerRole="broker"
          propertyLinkTo={inq.property_id ? `/broker/properties/${inq.property_id}/edit` : null}
          propertyLinkLabel="Edit property"
          onConnectSession={handleConnectSession}
          connectingSession={connectingSession}
        />
      )}
    />
  );
}

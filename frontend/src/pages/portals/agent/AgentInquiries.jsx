import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Building2, Clock } from 'lucide-react';
import StatusBadge from '../../../components/dashboard/StatusBadge';
import InquiryOverviewShell from '../../../components/inquiries/InquiryOverviewShell';
import { sortInquiriesByDate } from '../../../components/inquiries/InquiryFilterToolbar';
import InquiryConversationPanel from '../../../components/inquiries/InquiryConversationPanel';
import { useToast } from '../../../components/ui';
import { inquiryService } from '../../../services/inquiryService';
import { useStaffInquiryTyping } from '../../../hooks/useStaffInquiryTyping';
import { useAuth } from '../../../context/AuthContext';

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
  const { typingByInquiryId, handleTypingChange } = useStaffInquiryTyping();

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
      sender: 'agent',
      sender_name: user?.name || 'Assigned Consultant',
      timestamp: 'Just now',
      content: text,
      attachments,
      delivery_status: 'sent',
    };

    try {
      await inquiryService.addMessage(inquiryId, text, requestId, attachments);
      setInquiries((prev) =>
        prev.map((inq) =>
          String(inq.id) === String(inquiryId)
            ? {
                ...inq,
                last_message: text,
                chat_session: { ...(inq.chat_session || {}), status: 'ongoing' },
                messages: [...(inq.messages || []), optimisticMsg],
              }
            : inq
        )
      );
      toast({ title: 'Reply sent', description: 'Your message was added to the conversation.' });
    } catch (err) {
      toast({
        title: 'Reply failed',
        description: err?.response?.data?.error || err?.message || 'Could not send reply.',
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

  useEffect(() => {
    loadInquiries();
  }, [loadInquiries]);

  const totalCount = inquiries.length;
  const activeCount = inquiries.filter((i) => i.business_status !== 'inactive').length;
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
    const matchesStatus =
      statusFilter === 'ALL' || (inq.status || '').toUpperCase() === statusFilter.toUpperCase();

    let matchesTab = true;
    if (activeTab === 'ACTIVE') matchesTab = inq.business_status !== 'inactive';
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
            { label: 'New', value: 'NEW' },
            { label: 'Assigned', value: 'ASSIGNED' },
            { label: 'Scheduled', value: 'SCHEDULED' },
            { label: 'Resolved', value: 'RESOLVED' },
            { label: 'Reopened', value: 'REOPENED' },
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
      defaultViewMode={routeInquiryId ? 'split' : 'table'}
      onSendReply={handleSendReply}
      sendingReply={sendingReply}
      onConnectSession={handleConnectSession}
      connectingSession={connectingSession}
      typingByInquiryId={typingByInquiryId}
      onTypingChange={handleTypingChange}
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

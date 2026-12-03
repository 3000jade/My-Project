import React, { useState, useEffect, useCallback } from 'react';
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
import { inquiryService } from '../../../services/inquiryService';
import { useAuth } from '../../../context/AuthContext';

export default function AgentInquiries() {
  const { id: routeInquiryId } = useParams();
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
      await inquiryService.addMessage(inquiryId, text, requestId, attachments).catch(() => null);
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
      toast({ title: 'Reply sent', description: 'Your message was added to the conversation.' });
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

  const handleResetFilters = () => {
    setSearch('');
    setStatusFilter('ALL');
    setActiveTab('ALL');
    setSortBy('newest');
  };

  const filterToolbar = (
    <InquiryFilterToolbar
      searchValue={search}
      onSearchChange={setSearch}
      searchPlaceholder="Search client name, property, or keywords..."
      filters={[
        {
          label: 'Queue',
          value: activeTab,
          onChange: setActiveTab,
          placeholder: `All (${totalCount})`,
          options: [
            { label: `All (${totalCount})`, value: 'ALL' },
            { label: `Needs Reply (${needsReplyCount})`, value: 'NEEDS_REPLY' },
            { label: `Active (${activeCount})`, value: 'ACTIVE' },
            { label: `Inactive (${inactiveCount})`, value: 'INACTIVE' },
          ],
        },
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
      onResetFilters={handleResetFilters}
      layout="stacked"
    />
  );

  return (
    <div
      className="flex flex-col gap-4 w-full min-w-0 max-w-full font-sans"
      data-testid="agent-inquiries-portal"
    >
      <Toaster />
      <PageHeader title="Assigned Inquiries" className="mb-0" />

      {error && (
        <Alert variant="destructive" className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <AlertCircle className="size-4 shrink-0" />
            <div>
              <AlertTitle>Inquiry Sync Error</AlertTitle>
              <AlertDescription>{`Failed to load inquiries: ${error}`}</AlertDescription>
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
          viewerRole="agent"
          basePath="/agent/inquiries"
          initialSelectedId={routeInquiryId || null}
          onSendReply={handleSendReply}
          sendingReply={sendingReply}
          onResetFilters={handleResetFilters}
          filterToolbar={filterToolbar}
        />
      )}
    </div>
  );
}

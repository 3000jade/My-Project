import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Calendar,
  Check,
  Inbox,
  Mail,
  PanelRightOpen,
  Phone,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { inquiryService } from '@/services/inquiryService';
import StatusBadge from '../dashboard/StatusBadge';
import InquiryConversationPanel, { resolveInquirySessionStatus } from './InquiryConversationPanel';
import AgentInquiryQuickActionPanel from './AgentInquiryQuickActionPanel';
import TransactionStatusTracker, {
  resolveApprovalBadge,
  resolveInquiryTransactionType,
} from './TransactionStatusTracker';
import {
  Badge,
  Card,
  CardContent,
  ShadcnButton as Button,
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerDescription,
} from '../ui';
import { Avatar, AvatarFallback } from '../ui/avatar';
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  EmptyDescription,
} from '../ui/empty';

function formatThreadShortDate(iso) {
  if (!iso) return 'Recent';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return String(iso).slice(0, 10) || 'Recent';
  return parsed.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function getInitials(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'IN';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function formatWaitBadge(createdAt, viewerRole) {
  if (!createdAt) return 'Waiting';
  const start = new Date(createdAt).getTime();
  if (Number.isNaN(start)) return 'Waiting';
  const secs = Math.max(0, Math.floor((Date.now() - start) / 1000));
  if (viewerRole === 'agent') {
    const remaining = Math.max(0, 60 - secs);
    if (remaining <= 0) return 'Awaiting Response';
    const mins = Math.floor(remaining / 60);
    const remSecs = remaining % 60;
    return `Waiting ${mins}:${String(remSecs).padStart(2, '0')}`;
  }
  const mins = Math.floor(secs / 60);
  if (mins < 1) return 'Waiting <1m';
  if (mins < 60) return `Waiting ${mins}m`;
  const hrs = Math.floor(mins / 60);
  return `Waiting ${hrs}h`;
}

function resolveInboxLifecycleBadge(
  item,
  threadSessionStatus,
  viewerRole,
  reassignedNotice,
  isBrokerInvited
) {
  if (reassignedNotice) {
    return {
      label: 'Moved',
      pillClass: 'bg-slate-200 text-slate-700 border border-slate-300',
      dotClass: 'bg-slate-500',
    };
  }
  if (isBrokerInvited) {
    return {
      label: 'Broker Invited',
      pillClass: 'bg-teal-50 text-primary border border-primary/30',
      dotClass: 'bg-primary',
    };
  }

  const status = String(item?.status || '').toUpperCase();

  if (status === 'RESOLVED' || status === 'CLOSED' || threadSessionStatus === 'ended') {
    return {
      label: 'Closed',
      pillClass: 'bg-slate-100 text-slate-600 border border-slate-200',
      dotClass: 'bg-slate-400',
    };
  }
  if (status === 'RESERVED') {
    return {
      label: 'Reserved',
      pillClass: 'bg-teal-50 text-primary border border-primary/30',
      dotClass: 'bg-primary',
    };
  }
  if (status === 'SCHEDULED') {
    return {
      label: 'Scheduled',
      pillClass: 'bg-blue-50 text-blue-700 border border-blue-200',
      dotClass: 'bg-blue-500',
    };
  }
  if (status === 'REOPENED') {
    return {
      label: 'Reopened',
      pillClass: 'bg-amber-50 text-amber-700 border border-amber-200',
      dotClass: 'bg-amber-500',
    };
  }
  if (threadSessionStatus === 'waiting') {
    return {
      label: viewerRole !== 'client' ? formatWaitBadge(item.created_at, viewerRole) : 'Waiting',
      pillClass: 'bg-amber-50 text-amber-700 border border-amber-200',
      dotClass: 'bg-amber-500',
    };
  }
  if (threadSessionStatus === 'ongoing' || status === 'ASSIGNED') {
    return {
      label: 'In Progress',
      pillClass: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
      dotClass: 'bg-emerald-500',
    };
  }

  return {
    label: 'New',
    pillClass: 'bg-amber-50 text-amber-700 border border-amber-200',
    dotClass: 'bg-amber-500',
  };
}

export default function InquiryInboxSplitView({
  items = [],
  viewerRole = 'agent',
  basePath = '/inquiries',
  initialSelectedId = null,
  onSendReply,
  sendingReply = false,
  onConnectSession,
  connectingSession = false,
  typingByInquiryId = {},
  onTypingChange,
  onResetFilters,
  filterToolbar = null,
  onSelectInquiry,
  reassignedByInquiryId = {},
  onInviteBroker,
  invitingBroker = false,
  onJoinBroker,
  joiningBroker = false,
}) {
  const [selectedId, setSelectedId] = useState(initialSelectedId || items[0]?.id || null);
  const [mobileShowChat, setMobileShowChat] = useState(Boolean(initialSelectedId));
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [visibleLimit, setVisibleLimit] = useState(100);
  const [, setTick] = useState(0);
  const [clientTimeline, setClientTimeline] = useState({
    inquiryId: null,
    events: [],
    appointments: [],
    loading: false,
  });

  useEffect(() => {
    if (viewerRole !== 'agent') return undefined;
    const hasWaiting = items.some((i) => resolveInquirySessionStatus(i) === 'waiting');
    if (!hasWaiting) return undefined;
    const interval = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(interval);
  }, [items, viewerRole]);

  useEffect(() => {
    if (initialSelectedId) {
      setSelectedId(initialSelectedId);
      setMobileShowChat(true);
    }
  }, [initialSelectedId]);

  useEffect(() => {
    if (items.length === 0) {
      setSelectedId(null);
      return;
    }
    const stillExists = items.some((i) => String(i.id) === String(selectedId));
    if (!stillExists) {
      setSelectedId(items[0].id);
    }
  }, [items, selectedId]);

  const getLatestActivityMs = (item) => {
    const msgs = Array.isArray(item?.messages) ? item.messages : [];
    const lastMsg = msgs[msgs.length - 1];
    const candidates = [
      lastMsg?.timestamp,
      lastMsg?.created_at,
      item?.updated_at,
      item?.updatedAt,
      item?.created_at,
      item?.createdAt,
    ];
    for (const raw of candidates) {
      if (!raw) continue;
      const ms = new Date(raw).getTime();
      if (!Number.isNaN(ms)) return ms;
    }
    return 0;
  };

  const prioritizedItems = [...items].sort((a, b) => {
    if (viewerRole === 'broker') {
      const aInv = a.broker_invite?.status === 'invited' ? 0 : 1;
      const bInv = b.broker_invite?.status === 'invited' ? 0 : 1;
      if (aInv !== bInv) return aInv - bInv;
    }
    const timeDiff = getLatestActivityMs(b) - getLatestActivityMs(a);
    if (timeDiff !== 0) return timeDiff;
    if (viewerRole !== 'client') {
      const aWait = resolveInquirySessionStatus(a) === 'waiting' ? 0 : 1;
      const bWait = resolveInquirySessionStatus(b) === 'waiting' ? 0 : 1;
      return aWait - bWait;
    }
    return 0;
  });

  const visibleItems = prioritizedItems.slice(0, visibleLimit);
  const remainingCount = Math.max(0, prioritizedItems.length - visibleItems.length);

  const selectedInquiry =
    prioritizedItems.find((i) => String(i.id) === String(selectedId)) || prioritizedItems[0] || null;

  useEffect(() => {
    onSelectInquiry?.(selectedInquiry?.id || null);
  }, [selectedInquiry?.id, onSelectInquiry]);

  const selectedMsgCount = Array.isArray(selectedInquiry?.messages)
    ? selectedInquiry.messages.length
    : 0;

  useEffect(() => {
    if (!selectedInquiry?.id) return undefined;
    let cancelled = false;
    const targetId = selectedInquiry.id;
    setClientTimeline((prev) => ({ ...prev, inquiryId: targetId, loading: true }));

    inquiryService
      .getTimeline(targetId)
      .then((res) => {
        if (cancelled) return;
        setClientTimeline({
          inquiryId: targetId,
          events: Array.isArray(res?.events) ? res.events : [],
          appointments: Array.isArray(res?.appointments) ? res.appointments : [],
          reservationKyc: res?.reservationKyc || null,
          loading: false,
        });
      })
      .catch(() => {
        if (cancelled) return;
        setClientTimeline({
          inquiryId: targetId,
          events: [],
          appointments: [],
          reservationKyc: null,
          loading: false,
        });
      });

    return () => {
      cancelled = true;
    };
  }, [selectedInquiry?.id, selectedInquiry?.status, selectedInquiry?.updated_at, selectedMsgCount]);

  const handleSelectThread = (item) => {
    setSelectedId(item.id);
    setMobileShowChat(true);
    onSelectInquiry?.(item.id);
  };

  const handleToggleInspector = () => {
    if (typeof window !== 'undefined' && window.innerWidth < 1280) {
      setMobileDrawerOpen((prev) => !prev);
    } else {
      setInspectorOpen((prev) => !prev);
    }
  };

  const propertyLinkTo = selectedInquiry
    ? viewerRole === 'broker'
      ? `/broker/properties/${selectedInquiry.property_id}/edit`
      : viewerRole === 'agent'
        ? `/agent/properties/${selectedInquiry.property_id}`
        : `/properties/${selectedInquiry.property_id}`
    : null;

  const renderInspectorContent = (inq) => {
    if (!inq) return null;
    const isCurrentTimeline = String(clientTimeline.inquiryId) === String(inq.id);
    const linkedAppointments = isCurrentTimeline ? clientTimeline.appointments : [];
    const linkedReservationKyc = isCurrentTimeline ? clientTimeline.reservationKyc || null : null;
    const timelineLoading = clientTimeline.loading && isCurrentTimeline;

    if (viewerRole === 'agent' || viewerRole === 'broker') {
      return (
        <div className="flex flex-col gap-3">
          <TransactionStatusTracker
            inquiry={inq}
            appointments={linkedAppointments}
            reservationKyc={linkedReservationKyc}
            loading={timelineLoading}
            collapsible
            defaultExpanded
          />
          <AgentInquiryQuickActionPanel
            inquiry={inq}
            viewerRole={viewerRole}
            propertyLinkTo={propertyLinkTo}
            onSendReply={
              onSendReply ? (text, attachments) => onSendReply(inq.id, text, attachments) : undefined
            }
            sendingReply={sendingReply}
          />
          {viewerRole === 'broker' && (
            <Button asChild variant="outline" className="w-full min-h-11">
              <Link to={`${basePath}/${inq.id}`}>
                <span>Open Full Workspace</span>
                <ArrowRight data-icon="inline-end" />
              </Link>
            </Button>
          )}
        </div>
      );
    }
    if (viewerRole === 'client') {
      const txType = resolveInquiryTransactionType(
        inq,
        linkedAppointments,
        linkedReservationKyc
      );
      const primaryAppointment = linkedAppointments[0] || null;
      const scheduleBadge = resolveApprovalBadge(primaryAppointment?.status);
      const hasLinkedProperty = Boolean(inq.property_id && inq.property_title);
      const hasSchedule =
        txType === 'schedule' ||
        Boolean(primaryAppointment) ||
        String(inq.status || '').toUpperCase() === 'SCHEDULED' ||
        Boolean(inq.preferred_date);

      return (
        <div className="flex flex-col gap-4">
          {/* Reservation Status Tracker (only renders for Reservation inquiries) */}
          <TransactionStatusTracker
            inquiry={inq}
            appointments={linkedAppointments}
            reservationKyc={linkedReservationKyc}
            loading={timelineLoading}
          />

          {/* Scheduling Summary (only for Scheduling inquiries / appointments) */}
          {hasSchedule && txType !== 'reservation' && (
            <div className="rounded-xl border border-outline bg-surface p-4 flex flex-col gap-2.5 text-sm">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                  <Calendar className="size-4 text-primary shrink-0" />
                  <span>Scheduling</span>
                </div>
                {(scheduleBadge || primaryAppointment?.status) && (
                  <Badge
                    variant="outline"
                    className={`text-xs normal-case tracking-normal ${scheduleBadge === 'Approved'
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : scheduleBadge === 'Rejected'
                        ? 'bg-red-50 text-red-700 border-red-200'
                        : scheduleBadge === 'Pending Review'
                          ? 'bg-amber-50 text-amber-800 border-amber-200'
                          : 'bg-blue-50 text-blue-700 border-blue-200'
                      }`}
                  >
                    {scheduleBadge || String(primaryAppointment.status).replace(/_/g, ' ')}
                  </Badge>
                )}
              </div>
              {primaryAppointment ? (
                <div className="flex flex-col gap-1 text-on-surface">
                  <p className="font-semibold tabular-nums">
                    {primaryAppointment.date || inq.preferred_date || 'Scheduled'}
                    {primaryAppointment.time ? ` at ${primaryAppointment.time}` : ''}
                  </p>
                  {primaryAppointment.type && (
                    <p className="text-xs text-on-surface-variant">
                      Format: {String(primaryAppointment.type).replace(/_/g, ' ')}
                    </p>
                  )}
                </div>
              ) : (
                <div className="flex flex-col gap-1 text-on-surface">
                  <p className="font-semibold">
                    {inq.preferred_date
                      ? `Viewing on ${inq.preferred_date}${inq.preferred_time ? ` at ${inq.preferred_time}` : ''}`
                      : 'Viewing schedule requested'}
                  </p>
                  <p className="text-xs text-on-surface-variant">
                    Check your conversation thread for meeting details.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* General inquiry fallback when no reservation, schedule, or linked property */}
          {txType === 'general' && !hasSchedule && !hasLinkedProperty && (
            <div className="rounded-xl border border-outline bg-surface p-4 flex flex-col gap-1.5 text-sm">
              <p className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                General Inquiry
              </p>
              <p className="text-xs text-on-surface-variant leading-relaxed">
                Reference <span className="font-semibold text-on-surface tabular-nums">{inq.reference_code || inq.id}</span>. Ask your specialist in chat when you are ready to schedule a viewing or reserve a property.
              </p>
            </div>
          )}

          {/* Linked Property (when attached) */}
          {hasLinkedProperty && (
            <div className="rounded-xl border border-outline bg-surface p-4 flex flex-col gap-2.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                Linked Property
              </p>
              <div className="flex items-start gap-2.5">
                <Building2 className="size-4 text-primary shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="font-semibold text-sm text-on-surface truncate">
                    {inq.property_title}
                  </p>
                  {inq.property_price && (
                    <p className="text-sm font-semibold text-primary tabular-nums">
                      {inq.property_price}
                    </p>
                  )}
                </div>
              </div>
              {propertyLinkTo && (
                <Button asChild variant="outline" size="sm" className="w-full min-h-11 mt-1 text-sm">
                  <Link to={propertyLinkTo}>
                    <span>View Listing</span>
                    <ArrowRight data-icon="inline-end" />
                  </Link>
                </Button>
              )}
            </div>
          )}
        </div>
      );
    }

    return (
      <div className="flex flex-col gap-4">
        {/* Contact / Consultant Identity */}
        <div className="flex items-center gap-3">
          <Avatar size="lg">
            <AvatarFallback className="bg-teal-100 text-primary font-semibold">
              {getInitials(inq.client_name)}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-on-surface text-sm truncate">
              {inq.client_name}
            </p>
            <div className="flex items-center gap-2 mt-1">
              <StatusBadge status={inq.status || 'NEW'} />
              <span className="text-xs text-on-surface-variant tabular-nums">
                {inq.reference_code || inq.id}
              </span>
            </div>
          </div>
        </div>

        <TransactionStatusTracker
          inquiry={inq}
          appointments={linkedAppointments}
          reservationKyc={linkedReservationKyc}
          loading={timelineLoading}
        />

        <div className="flex flex-col gap-2 rounded-lg border border-outline bg-background p-3 text-xs">
          <div className="flex items-center gap-2 text-on-surface-variant">
            <Mail className="size-3.5 shrink-0 text-primary" />
            <span className="truncate">{inq.client_email || 'No email provided'}</span>
          </div>
          <div className="flex items-center gap-2 text-on-surface-variant tabular-nums">
            <Phone className="size-3.5 shrink-0 text-primary" />
            <span className="truncate">{inq.client_phone || 'No phone provided'}</span>
          </div>
          {inq.agent_name && (
            <div className="flex items-center gap-2 text-on-surface-variant">
              <User className="size-3.5 shrink-0 text-primary" />
              <span className="truncate">Assigned: {inq.agent_name}</span>
            </div>
          )}
        </div>

        {/* Property Snapshot */}
        <div className="rounded-lg border border-outline bg-surface p-3 flex flex-col gap-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
            Property Snapshot
          </p>
          <div className="flex items-start gap-2">
            <Building2 className="size-4 text-primary shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="font-semibold text-sm text-on-surface truncate">
                {inq.property_title || 'Property Inquiry'}
              </p>
              <p className="text-xs font-semibold text-primary tabular-nums">
                {inq.property_price || 'Price upon request'}
              </p>
            </div>
          </div>
          {propertyLinkTo && (
            <Button asChild variant="outline" size="sm" className="w-full min-h-10 mt-1">
              <Link to={propertyLinkTo}>
                <span>View Listing</span>
                <ArrowRight data-icon="inline-end" />
              </Link>
            </Button>
          )}
        </div>

        {/* Tour / Next Steps Card */}
        {inq.status === 'SCHEDULED' && (
          <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 flex flex-col gap-1 text-xs text-blue-700">
            <div className="flex items-center gap-2 font-semibold">
              <Calendar className="size-4 shrink-0" />
              <span>Viewing Scheduled</span>
            </div>
            <p>
              {inq.preferred_date
                ? `Scheduled for ${inq.preferred_date}`
                : 'A viewing appointment is linked to this inquiry.'}
            </p>
          </div>
        )}

        {viewerRole !== 'client' && (inq.latest_ai_summary?.summary || inq.ai_summary) && (
          <div className="rounded-lg border border-outline bg-background p-3 flex flex-col gap-1.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-primary">
              <Sparkles className="size-3.5 shrink-0" />
              <span>Lead Summary</span>
            </div>
            <p className="text-xs text-on-surface-variant leading-relaxed">
              {inq.latest_ai_summary?.summary || inq.ai_summary}
            </p>
          </div>
        )}

        {viewerRole === 'broker' && (
          <Button asChild className="w-full h-11">
            <Link to={`${basePath}/${inq.id}`}>
              <span>Open Full Inquiry Workspace</span>
              <ArrowRight data-icon="inline-end" />
            </Link>
          </Button>
        )}
      </div>
    );
  };

  if (items.length === 0 && !filterToolbar) {
    return (
      <Card className="bg-surface border border-outline shadow-xs">
        <CardContent className="p-0">
          <Empty className="p-10">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Inbox />
              </EmptyMedia>
              <EmptyTitle>No inquiries found</EmptyTitle>
              <EmptyDescription>
                Try switching queue tabs or clearing your search and filters.
              </EmptyDescription>
            </EmptyHeader>
            {onResetFilters && (
              <Button type="button" onClick={onResetFilters} className="min-h-11 mt-2">
                Reset Filters
              </Button>
            )}
          </Empty>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <div
        data-testid="inquiry-split-shell"
        className="grid grid-cols-1 md:grid-cols-12 gap-0 items-stretch min-w-0 h-[calc(100dvh-12rem)] min-h-96 rounded-xl border border-outline bg-surface shadow-xs overflow-hidden md:divide-x md:divide-outline"
      >
        {/* Pane 1: Conversation Thread List */}
        <div
          className={`md:col-span-5 xl:col-span-3 bg-surface flex flex-col overflow-hidden min-w-0 h-full ${mobileShowChat ? 'hidden md:flex' : 'flex'
            }`}
        >
          <div className="px-4 py-2 min-h-11 border-b border-outline bg-background/70 flex items-center justify-between gap-2 shrink-0">
            <span className="text-xs font-bold uppercase tracking-wider text-on-surface">
              Conversations
            </span>
            <Badge
              variant="outline"
              className="bg-amber-50 text-amber-700 border-amber-200 font-semibold tabular-nums text-xs"
            >
              {prioritizedItems.length}
            </Badge>
          </div>
          {filterToolbar && (
            <div className="p-4 border-b border-outline bg-background/40 shrink-0">
              {filterToolbar}
            </div>
          )}
          <div
            data-lenis-prevent="true"
            className="p-2 flex flex-col gap-1 bg-surface flex-1 min-h-0 overflow-y-auto custom-scrollbar"
          >
            {items.length === 0 ? (
              <Empty className="p-6">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <Inbox />
                  </EmptyMedia>
                  <EmptyTitle>No inquiries found</EmptyTitle>
                  <EmptyDescription>
                    Try adjusting your search or filters above.
                  </EmptyDescription>
                </EmptyHeader>
                {onResetFilters && (
                  <Button type="button" onClick={onResetFilters} className="min-h-11 mt-2">
                    Reset Filters
                  </Button>
                )}
              </Empty>
            ) : visibleItems.map((item) => {
              const isSelected = String(item.id) === String(selectedInquiry?.id);
              const isUnread = (item.status || '').toUpperCase() === 'NEW';
              const threadSessionStatus = resolveInquirySessionStatus(item);
              const isBrokerInvited = viewerRole === 'broker' && item.broker_invite?.status === 'invited';
              const reassignedNotice = reassignedByInquiryId[String(item.id)] || null;
              const lifecycleBadge = resolveInboxLifecycleBadge(
                item,
                threadSessionStatus,
                viewerRole,
                reassignedNotice,
                isBrokerInvited
              );
              const displayTitle =
                viewerRole === 'client'
                  ? item.property_title || 'Property Inquiry'
                  : item.client_name || 'Client Inquiry';
              const displaySub =
                viewerRole === 'client'
                  ? item.agent_name || 'Awaiting consultant'
                  : item.property_title || 'General Inquiry';

              return (
                <Button
                  key={item.id}
                  type="button"
                  variant="ghost"
                  onClick={() => handleSelectThread(item)}
                  className={`relative overflow-hidden w-full shrink-0 h-auto text-left px-4 py-2 rounded-xl normal-case tracking-normal font-normal whitespace-normal transition-colors duration-200 min-h-11 flex items-start justify-start gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/30 ${reassignedNotice?.fadingOut ? 'opacity-0' : 'opacity-100'
                    } ${reassignedNotice
                      ? 'bg-slate-100/90'
                      : isSelected
                        ? 'bg-teal-50/90 hover:bg-teal-50'
                        : threadSessionStatus === 'waiting' && viewerRole !== 'client'
                          ? 'bg-amber-50/40 hover:bg-amber-50/60'
                          : 'bg-surface hover:bg-background/70'
                    }`}
                >
                  {isSelected && (
                    <span
                      data-testid="active-thread-rail"
                      aria-hidden="true"
                      className="absolute inset-y-0 left-0 w-1 bg-primary"
                    />
                  )}
                  <Avatar size={viewerRole === 'client' ? 'lg' : 'default'} className="mt-0.5 shrink-0">
                    <AvatarFallback
                      className={
                        isSelected
                          ? 'bg-primary text-white font-bold text-xs'
                          : 'bg-teal-100 text-primary font-semibold text-xs'
                      }
                    >
                      {getInitials(displayTitle)}
                    </AvatarFallback>
                  </Avatar>

                  <div className="min-w-0 flex-1 flex flex-col gap-1">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-sm text-on-surface truncate ${isSelected || isUnread ? 'font-bold' : 'font-semibold'
                          }`}
                      >
                        {displayTitle}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs text-on-surface-variant tabular-nums shrink-0">
                        {isUnread && (
                          <span
                            className="size-2 rounded-full bg-accent shrink-0"
                            aria-label="New unread inquiry"
                          />
                        )}
                        <span>{formatThreadShortDate(item.created_at)}</span>
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1 min-w-0">
                        <p className="text-xs font-medium text-primary truncate">{displaySub}</p>
                        {item.property_price && (
                          <span className="text-xs font-semibold text-on-surface tabular-nums shrink-0">
                            {item.property_price}
                          </span>
                        )}
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold shrink-0 ${lifecycleBadge.pillClass}`}
                      >
                        <span className={`size-1.5 rounded-full ${lifecycleBadge.dotClass}`} />
                        {lifecycleBadge.label}
                      </span>
                    </div>
                    {viewerRole === 'broker' && item.agent_name && (
                      <p className="text-xs text-on-surface-variant truncate">
                        Agent: <span className="font-medium text-on-surface">{item.agent_name}</span>
                      </p>
                    )}
                    <p
                      className={`text-xs line-clamp-1 ${isUnread ? 'text-on-surface font-medium' : 'text-on-surface-variant'
                        }`}
                    >
                      {reassignedNotice ? (
                        <span className="text-on-surface font-medium">
                          Client moved to a new agent
                        </span>
                      ) : typingByInquiryId[item.id] ? (
                        <span className="text-primary font-medium">Typing...</span>
                      ) : (
                        item.last_message || 'No messages yet'
                      )}
                    </p>
                  </div>
                </Button>
              );
            })}
            {remainingCount > 0 && (
              <div className="p-3 shrink-0">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setVisibleLimit((prev) => prev + 100)}
                  className="w-full min-h-11 rounded-xl text-xs font-semibold"
                >
                  Load more ({remainingCount} remaining)
                </Button>
              </div>
            )}
          </div>
        </div>

        {/* Pane 2: Active Chat Thread */}
        <div
          className={`min-w-0 min-h-0 overflow-hidden flex flex-col h-full md:col-span-7 ${inspectorOpen ? 'xl:col-span-6' : 'xl:col-span-9'
            } ${mobileShowChat ? 'flex' : 'hidden md:flex'}`}
        >
          {/* Mobile Back-to-List Bar */}
          <div
            data-testid="mobile-chat-bar"
            className="flex md:hidden items-center justify-between gap-2 px-4 py-2 border-b border-outline bg-surface shrink-0"
          >
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setMobileShowChat(false)}
              className="min-h-11 px-3 rounded-xl"
            >
              <ArrowLeft data-icon="inline-start" />
              <span>All Conversations</span>
            </Button>
            {selectedInquiry && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleToggleInspector}
                className="min-h-11 px-3 gap-2 rounded-xl"
              >
                <PanelRightOpen className="size-4" aria-hidden="true" />
                <span>Details</span>
              </Button>
            )}
          </div>

          <InquiryConversationPanel
            inquiry={selectedInquiry}
            viewerRole={viewerRole}
            propertyLinkTo={propertyLinkTo}
            propertyLinkLabel={viewerRole === 'broker' ? 'Edit property' : 'View property'}
            onSendReply={
              onSendReply && selectedInquiry
                ? (text, attachments) => onSendReply(selectedInquiry.id, text, attachments)
                : undefined
            }
            sendingReply={sendingReply}
            onConnectSession={onConnectSession}
            connectingSession={connectingSession}
            typingUser={selectedInquiry ? typingByInquiryId[selectedInquiry.id] : null}
            onTypingChange={onTypingChange}
            inspectorOpen={inspectorOpen}
            onToggleInspector={handleToggleInspector}
            hideHeader
            embedded
            reassignedNotice={
              selectedInquiry ? reassignedByInquiryId[String(selectedInquiry.id)] || null : null
            }
            onInviteBroker={onInviteBroker}
            invitingBroker={invitingBroker}
            onJoinBroker={onJoinBroker}
            joiningBroker={joiningBroker}
          />
        </div>

        {/* Pane 3: Desktop Collapsible Context Inspector */}
        {inspectorOpen && selectedInquiry && (
          <div className="hidden xl:flex xl:col-span-3 bg-surface flex-col overflow-hidden min-w-0 h-full">
            <div className="px-4 py-2 min-h-11 border-b border-outline bg-background/70 flex items-center justify-between gap-2 shrink-0">
              <span className="text-xs font-bold uppercase tracking-wider text-on-surface">
                {viewerRole === 'agent' || viewerRole === 'broker'
                  ? 'Quick Actions'
                  : 'Transaction Status'}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setInspectorOpen(false)}
                data-testid="close-inspector-btn"
                aria-label="Close details panel"
                className="min-h-11 min-w-11 rounded-full text-on-surface-variant hover:text-on-surface"
              >
                <X className="size-4" aria-hidden="true" />
              </Button>
            </div>
            <div className="p-4 flex-1 min-h-0 flex flex-col overflow-y-auto custom-scrollbar">
              {renderInspectorContent(selectedInquiry)}
            </div>
          </div>
        )}
      </div>

      {/* Mobile & Tablet Drawer for Context Inspector */}
      <Drawer open={mobileDrawerOpen} onOpenChange={setMobileDrawerOpen}>
        <DrawerContent className="bg-surface border-t border-outline">
          <DrawerHeader>
            <DrawerTitle>
              {viewerRole === 'agent' || viewerRole === 'broker'
                ? 'Quick Action Panel'
                : 'Transaction Status'}
            </DrawerTitle>
            <DrawerDescription>
              {selectedInquiry?.property_title || 'Property & contact details'}
            </DrawerDescription>
          </DrawerHeader>
          <div className="p-4 max-h-[80vh] overflow-y-auto">
            {renderInspectorContent(selectedInquiry)}
          </div>
        </DrawerContent>
      </Drawer>
    </>
  );
}

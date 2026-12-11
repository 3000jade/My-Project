import React, { useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Building2,
  Calendar,
  CalendarCheck,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  Mail,
  RefreshCw,
} from 'lucide-react';
import AuthContext from '@/context/AuthContext';
import { useDashboardHeaderTitle } from '@/components/dashboard/DashboardLayout';
import {
  BentoGrid,
  BentoMain,
  BentoRail,
  PageContainer,
  SectionStack,
} from '@/components/ui/layout/LayoutPrimitives';
import KpiCard from '@/components/ui/cards/KpiCard';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button, buttonVariants } from '@/components/ui/button';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';
import { ACTION_LABELS } from '@/constants/uiLabels';
import { computeAgentFallback, dashboardService } from '@/services/dashboardService';
import { cn } from '@/utils/cn';

const MAX_ATTENTION_ITEMS = 5;
const MAX_TOUR_ITEMS = 5;

const CLOSED_INQUIRY_STATUSES = new Set(['RESOLVED', 'CLOSED']);
const ACTIVE_TOUR_STATUSES = new Set(['REQUESTED', 'PENDING_APPROVAL', 'CONFIRMED']);

const INQUIRY_STATUS_META = {
  NEW: { label: 'New', dotClass: 'bg-primary', textClass: 'text-primary' },
  REOPENED: { label: 'Reopened', dotClass: 'bg-accent', textClass: 'text-accent' },
  CONTACTED: { label: 'Contacted', dotClass: 'bg-sky-500', textClass: 'text-sky-700' },
  IN_PROGRESS: { label: 'In Progress', dotClass: 'bg-sky-500', textClass: 'text-sky-700' },
  ASSIGNED: { label: 'Assigned', dotClass: 'bg-slate-400', textClass: 'text-on-surface-variant' },
};

const TOUR_STATUS_META = {
  REQUESTED: { label: 'Requested', dotClass: 'bg-amber-500', textClass: 'text-amber-700' },
  PENDING_APPROVAL: { label: 'Pending Approval', dotClass: 'bg-amber-500', textClass: 'text-amber-700' },
  CONFIRMED: { label: 'Confirmed', dotClass: 'bg-emerald-500', textClass: 'text-emerald-700' },
};

function isPendingAssignment(property) {
  const assignmentStatus = String(
    property?.assignment_status || property?.assignmentStatus || ''
  ).toUpperCase();
  const standardStatus = String(
    property?.standard_status || property?.standardStatus || ''
  ).toLowerCase();
  return assignmentStatus === 'PENDING_CONFIRMATION' || standardStatus === 'pending confirmation';
}

function getTimestamp(value) {
  if (!value) return 0;
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? 0 : parsed;
}

function formatRelativeTime(value) {
  const ts = getTimestamp(value);
  if (!ts) return '';
  const diffMs = Date.now() - ts;
  if (diffMs < 60_000) return 'Just now';
  const diffMins = Math.floor(diffMs / 60_000);
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 30) return `${diffDays}d ago`;
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Manila',
    month: 'short',
    day: 'numeric',
  }).format(new Date(ts));
}

function getTourSortKey(appointment) {
  const datePart = appointment?.appointment_date || appointment?.scheduled_date || '';
  const timePart = appointment?.appointment_time || appointment?.scheduled_time || '00:00';
  if (!datePart) return Number.MAX_SAFE_INTEGER;
  const iso = datePart.includes('T') ? datePart : `${datePart}T${timePart}`;
  const ts = Date.parse(iso);
  return Number.isNaN(ts) ? Number.MAX_SAFE_INTEGER : ts;
}

function formatTourSchedule(appointment) {
  const datePart = appointment?.appointment_date || appointment?.scheduled_date || '';
  const timePart = appointment?.appointment_time || appointment?.scheduled_time || '';
  if (!datePart) return 'Schedule pending';

  let dateLabel = datePart;
  const parsedDate = new Date(datePart.includes('T') ? datePart : `${datePart}T00:00:00`);
  if (!Number.isNaN(parsedDate.getTime())) {
    dateLabel = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Manila',
      month: 'short',
      day: 'numeric',
    }).format(parsedDate);
  }

  if (!timePart) return dateLabel;
  const [hourStr, minStr = '00'] = String(timePart).split(':');
  const hourNum = Number(hourStr);
  if (Number.isNaN(hourNum)) return `${dateLabel} · ${timePart}`;
  const period = hourNum >= 12 ? 'PM' : 'AM';
  const hour12 = hourNum % 12 || 12;
  return `${dateLabel} · ${hour12}:${minStr.slice(0, 2)} ${period}`;
}

function StatusDotLabel({ dotClass, textClass, label }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 text-xs font-semibold shrink-0', textClass)}>
      <span aria-hidden="true" className={cn('size-2 rounded-full', dotClass)} />
      <span>{label}</span>
    </span>
  );
}

function QueueSkeleton({ rows = 4 }) {
  return (
    <div className="divide-y divide-outline">
      {Array.from({ length: rows }).map((_, idx) => (
        <div key={idx} className="flex items-center justify-between gap-4 px-5 py-3.5">
          <div className="flex flex-col gap-2 min-w-0 flex-1">
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="h-4 w-56 max-w-full" />
          </div>
          <Skeleton className="h-4 w-14 shrink-0" />
        </div>
      ))}
    </div>
  );
}

export default function AgentDashboard() {
  useDashboardHeaderTitle('Dashboard');
  const navigate = useNavigate();
  const auth = useContext(AuthContext);
  const agentId = auth?.user?.id || '';

  const [summary, setSummary] = useState(() => computeAgentFallback(agentId));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      // shortcut: dashboardService caps agentProperties at 100; paginate if an agent exceeds 100 listings
      const data = await dashboardService.getDashboardSummary({
        role: 'agent',
        agentId: agentId || undefined,
      });
      setSummary(data || computeAgentFallback(agentId));
    } catch (err) {
      setError(err?.message || 'Unable to load your workspace right now.');
    } finally {
      setLoading(false);
    }
  }, [agentId]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const {
    newInquiriesCount,
    pendingAssignmentsCount,
    upcomingToursCount,
    activeListingsCount,
    attentionItems,
    upcomingTours,
  } = useMemo(() => {
    const metrics = summary?.metrics || {};
    const properties = Array.isArray(summary?.agentProperties) ? summary.agentProperties : [];
    const inquiries = Array.isArray(summary?.agentInquiries) ? summary.agentInquiries : [];
    const appointments = Array.isArray(summary?.agentAppointments) ? summary.agentAppointments : [];

    const pendingProperties = properties.filter(isPendingAssignment);

    const openInquiries = inquiries
      .filter((inq) => !CLOSED_INQUIRY_STATUSES.has(String(inq?.status || '').toUpperCase()))
      .sort((a, b) => {
        const aPriority = ['NEW', 'REOPENED'].includes(String(a?.status || '').toUpperCase()) ? 0 : 1;
        const bPriority = ['NEW', 'REOPENED'].includes(String(b?.status || '').toUpperCase()) ? 0 : 1;
        if (aPriority !== bPriority) return aPriority - bPriority;
        return getTimestamp(b?.updated_at || b?.created_at) - getTimestamp(a?.updated_at || a?.created_at);
      });

    const combinedAttention = [
      ...pendingProperties.map((prop) => ({
        key: `prop-${prop.id}`,
        kind: 'assignment',
        to: '/agent/properties',
        title: prop.title || prop.name || 'Assigned Listing',
        subtitle: prop.assigned_by_name || prop.assignedByName
          ? `Assigned by ${prop.assigned_by_name || prop.assignedByName}`
          : 'Waiting for your confirmation',
        meta: formatRelativeTime(prop.updated_at || prop.created_at),
        status: { label: 'Pending Assignment', dotClass: 'bg-amber-500', textClass: 'text-amber-700' },
      })),
      ...openInquiries.map((inq) => {
        const code = String(inq?.status || 'NEW').toUpperCase();
        return {
          key: `inq-${inq.id}`,
          kind: 'inquiry',
          to: inq.id ? `/agent/inquiries/${inq.id}` : '/agent/inquiries',
          title: inq.client_name || inq.clientName || 'Client Inquiry',
          subtitle: inq.property_title || inq.propertyTitle || 'General inquiry',
          meta: formatRelativeTime(inq.updated_at || inq.created_at),
          status: INQUIRY_STATUS_META[code] || {
            label: 'Active',
            dotClass: 'bg-slate-400',
            textClass: 'text-on-surface-variant',
          },
        };
      }),
    ].slice(0, MAX_ATTENTION_ITEMS);

    const activeTours = appointments
      .filter((apt) => ACTIVE_TOUR_STATUSES.has(String(apt?.status || '').toUpperCase()))
      .sort((a, b) => getTourSortKey(a) - getTourSortKey(b));

    const computedNewInquiries = typeof metrics.newInquiries === 'number'
      ? metrics.newInquiries
      : openInquiries.filter((inq) => String(inq?.status || '').toUpperCase() === 'NEW').length;

    const computedActiveListings = typeof metrics.availableProperties === 'number'
      ? metrics.availableProperties
      : properties.filter((p) => String(p?.status || '').toLowerCase() === 'available').length;

    return {
      newInquiriesCount: computedNewInquiries,
      pendingAssignmentsCount: pendingProperties.length,
      upcomingToursCount: activeTours.length,
      activeListingsCount: computedActiveListings,
      attentionItems: combinedAttention,
      upcomingTours: activeTours.slice(0, MAX_TOUR_ITEMS),
    };
  }, [summary]);

  return (
    <PageContainer variant="portal">
      <SectionStack gap="6">
        <div className="flex items-center justify-end">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={loadDashboard}
            disabled={loading}
            className="min-h-11 gap-2"
          >
            <RefreshCw className={cn('size-4', loading && 'animate-spin')} />
            <span>Refresh</span>
          </Button>
        </div>

        {error && (
          <Alert variant="destructive" className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="size-4 mt-0.5 shrink-0" />
              <div>
                <AlertTitle>Couldn&apos;t load your dashboard</AlertTitle>
                <AlertDescription>{error}</AlertDescription>
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={loadDashboard}
              className="min-h-11 shrink-0"
            >
              {ACTION_LABELS.retry}
            </Button>
          </Alert>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {loading ? (
            Array.from({ length: 4 }).map((_, idx) => (
              <Card key={idx} className="rounded-xl p-5 flex items-center justify-between gap-4">
                <div className="flex flex-col gap-2">
                  <Skeleton className="h-3.5 w-28" />
                  <Skeleton className="h-7 w-12" />
                </div>
                <Skeleton className="size-9 rounded-lg" />
              </Card>
            ))
          ) : (
            <>
              <KpiCard
                size="md"
                title="New Inquiries"
                value={newInquiriesCount}
                icon={Mail}
                tone="teal"
                onClick={() => navigate('/agent/inquiries')}
              />
              <KpiCard
                size="md"
                title="Pending Assignments"
                value={pendingAssignmentsCount}
                icon={ClipboardCheck}
                tone="amber"
                onClick={() => navigate('/agent/properties')}
              />
              <KpiCard
                size="md"
                title="Upcoming Tours"
                value={upcomingToursCount}
                icon={CalendarCheck}
                tone="sky"
                onClick={() => navigate('/agent/appointments')}
              />
              <KpiCard
                size="md"
                title="Active Listings"
                value={activeListingsCount}
                icon={Building2}
                tone="emerald"
                onClick={() => navigate('/agent/properties')}
              />
            </>
          )}
        </div>

        <BentoGrid>
          <BentoMain>
            <Card className="rounded-xl overflow-hidden py-0 gap-0">
              <CardHeader className="flex flex-row items-center justify-between gap-4 border-b border-outline px-5 py-4">
                <div className="flex items-center gap-2 min-w-0">
                  <CardTitle className="text-base font-semibold text-on-surface">
                    Needs Attention
                  </CardTitle>
                  {!loading && attentionItems.length > 0 && (
                    <span className="text-xs font-semibold text-on-surface-variant tabular-nums">
                      ({attentionItems.length})
                    </span>
                  )}
                </div>
                <Link
                  to="/agent/inquiries"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 rounded-sm shrink-0"
                >
                  <span>View all</span>
                  <ArrowRight className="size-3.5" />
                </Link>
              </CardHeader>

              <CardContent className="p-0">
                {loading ? (
                  <QueueSkeleton rows={4} />
                ) : attentionItems.length === 0 ? (
                  <Empty className="border-0 py-10 px-6">
                    <EmptyHeader>
                      <EmptyMedia variant="icon">
                        <CheckCircle2 className="size-5 text-primary" />
                      </EmptyMedia>
                      <EmptyTitle>All caught up</EmptyTitle>
                      <EmptyDescription>
                        No pending listing assignments or open client inquiries right now.
                      </EmptyDescription>
                    </EmptyHeader>
                    <EmptyContent>
                      <Link
                        to="/agent/properties"
                        className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'min-h-11')}
                      >
                        View Properties
                      </Link>
                    </EmptyContent>
                  </Empty>
                ) : (
                  <ul className="divide-y divide-outline">
                    {attentionItems.map((item) => (
                      <li key={item.key}>
                        <Link
                          to={item.to}
                          data-testid="attention-row"
                          className="flex items-center justify-between gap-4 px-5 py-3.5 transition-colors hover:bg-surface-variant/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/20"
                        >
                          <div className="flex flex-col gap-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                              <StatusDotLabel
                                dotClass={item.status.dotClass}
                                textClass={item.status.textClass}
                                label={item.status.label}
                              />
                              <span className="text-sm font-semibold text-on-surface truncate">
                                {item.title}
                              </span>
                            </div>
                            <p className="text-xs text-on-surface-variant truncate">
                              {item.subtitle}
                            </p>
                          </div>

                          <div className="flex items-center gap-2 shrink-0 text-xs text-on-surface-variant tabular-nums">
                            {item.meta && <span>{item.meta}</span>}
                            <ChevronRight className="size-4 text-on-surface-variant" aria-hidden="true" />
                          </div>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </BentoMain>

          <BentoRail>
            <Card className="rounded-xl overflow-hidden py-0 gap-0">
              <CardHeader className="flex flex-row items-center justify-between gap-4 border-b border-outline px-5 py-4">
                <CardTitle className="text-base font-semibold text-on-surface">
                  Upcoming Tours
                </CardTitle>
                <Link
                  to="/agent/appointments"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 rounded-sm shrink-0"
                >
                  <span>View all</span>
                  <ArrowRight className="size-3.5" />
                </Link>
              </CardHeader>

              <CardContent className="p-0">
                {loading ? (
                  <QueueSkeleton rows={3} />
                ) : upcomingTours.length === 0 ? (
                  <Empty className="border-0 py-10 px-6">
                    <EmptyHeader>
                      <EmptyMedia variant="icon">
                        <Calendar className="size-5 text-on-surface-variant" />
                      </EmptyMedia>
                      <EmptyTitle>No upcoming tours</EmptyTitle>
                      <EmptyDescription>
                        Requested and confirmed site visits will appear here.
                      </EmptyDescription>
                    </EmptyHeader>
                    <EmptyContent>
                      <Link
                        to="/agent/appointments"
                        className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'min-h-11')}
                      >
                        Open Appointments
                      </Link>
                    </EmptyContent>
                  </Empty>
                ) : (
                  <ul className="divide-y divide-outline">
                    {upcomingTours.map((tour) => {
                      const code = String(tour?.status || 'REQUESTED').toUpperCase();
                      const meta = TOUR_STATUS_META[code] || TOUR_STATUS_META.REQUESTED;
                      const clientName = tour.client_name || tour.clientName || 'Client';
                      const propertyTitle = tour.property_title || tour.propertyTitle || 'Property viewing';

                      return (
                        <li key={tour.id}>
                          <Link
                            to="/agent/appointments"
                            data-testid="tour-row"
                            className="flex items-center justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-surface-variant/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/20"
                          >
                            <div className="flex flex-col gap-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                                <span className="text-xs font-semibold text-on-surface tabular-nums">
                                  {formatTourSchedule(tour)}
                                </span>
                                <StatusDotLabel
                                  dotClass={meta.dotClass}
                                  textClass={meta.textClass}
                                  label={meta.label}
                                />
                              </div>
                              <p className="text-xs text-on-surface-variant truncate">
                                {clientName} · {propertyTitle}
                              </p>
                            </div>
                            <ChevronRight className="size-4 text-on-surface-variant shrink-0" aria-hidden="true" />
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </CardContent>
            </Card>
          </BentoRail>
        </BentoGrid>
      </SectionStack>
    </PageContainer>
  );
}

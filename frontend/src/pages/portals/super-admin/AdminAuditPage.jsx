import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  ShieldCheck,
  Search,
  Download,
  FileText,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Eye,
  Layers,
  X,
} from 'lucide-react';
import { Spinner } from '@/components/ui';
import KpiCard from '@/components/ui/cards/KpiCard';
import { PageContainer, SectionStack } from '@/components/ui/layout/LayoutPrimitives';
import DataTable from '../../../components/dashboard/DataTable';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from '@/components/ui/card';
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from '@/components/ui/table';
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from '@/components/ui/sheet';
import { auditService } from '../../../services/auditService';
import { cn } from '@/utils/cn';

const ACTION_LABEL_MAP = {
  'property.created': 'Property Created',
  'property.updated': 'Property Updated',
  'property.deleted': 'Property Deleted',
  'property.edit_approved': 'Property Edit Approved',
  'property.edit_rejected': 'Property Edit Rejected',
  'property.status_changed': 'Property Status Updated',
  'property.sold': 'Property Marked Sold',
  'inquiry.created': 'Inquiry Received',
  'inquiry.assigned': 'Inquiry Assigned',
  'inquiry.updated': 'Inquiry Updated',
  'inquiry.closed': 'Inquiry Closed',
  'agent.created': 'Agent Added',
  'agent.registered': 'Agent Registered',
  'agent.updated': 'Agent Updated',
  'agent.status_changed': 'Agent Status Updated',
  'agent.verified': 'Agent Verified',
  'admin.user_created': 'User Account Created',
  'admin.account_suspended': 'Account Suspended',
  'admin.user_email_updated': 'User Email Updated',
  'admin.user_branch_updated': 'User Branch Updated',
  'auth.account_created': 'New Account Registered',
  'auth.login': 'User Signed In',
  'auth.login_denied': 'Sign-In Blocked',
  'auth.logout': 'User Signed Out',
  'auth.password_updated': 'Password Updated',
  'appointment.created': 'Appointment Scheduled',
  'appointment.updated': 'Appointment Updated',
  'appointment.deleted': 'Appointment Removed',
  'client.created': 'Client Added',
  'client.updated': 'Client Updated',
  'client.deleted': 'Client Removed',
  'sale.created': 'Sale Recorded',
  'sale.updated': 'Sale Updated',
  'sale.deleted': 'Sale Removed',
  'cms.created': 'Website Content Added',
  'cms.updated': 'Website Content Updated',
  'cms.deleted': 'Website Content Deleted',
  'branch.created': 'Branch Created',
  'branch.updated': 'Branch Updated',
  'branch.deleted': 'Branch Removed',
  'profile.updated': 'Profile Updated',
  'audit.tamper_denied': 'Edit Attempt Blocked',
  'audit.exported': 'Activity Log Exported',
};

const ROLE_LABEL_MAP = {
  admin: 'Admin',
  super_admin: 'Admin',
  broker: 'Managing Broker',
  sales_admin: 'Sales Admin',
  agent: 'Agent',
  client: 'Client',
  human: 'Staff',
  system: 'System',
};

const TARGET_TYPE_LABEL_MAP = {
  property: 'Property',
  inquiry: 'Inquiry',
  agent: 'Agent',
  user: 'User Account',
  auth: 'Account',
  admin: 'Admin',
  profile: 'Profile',
  client: 'Client',
  sale: 'Sale',
  sales_admin: 'Sales Admin',
  appointment: 'Appointment',
  branch: 'Branch',
  cms: 'Website CMS',
  invitation: 'Invitation',
  notification: 'Notification',
  audit_event: 'Activity Record',
};

const FIELD_LABEL_MAP = {
  list_price: 'Listing Price',
  price: 'Price',
  standard_status: 'Status',
  status: 'Status',
  staging_notes: 'Notes',
  assigned_to: 'Assigned User ID',
  assigned_to_name: 'Assigned To',
  accreditation_status: 'Accreditation Status',
  valid_until: 'Valid Until',
  title: 'Title',
  description: 'Description',
  property_value: 'Property Value',
};

function toTitleCase(raw = '') {
  return String(raw)
    .replace(/[._-]+/g, ' ')
    .trim()
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function formatActionLabel(eventType) {
  if (!eventType) return 'System Activity';
  const key = String(eventType).toLowerCase();
  return ACTION_LABEL_MAP[key] || toTitleCase(key);
}

function formatRoleLabel(role, actorType) {
  const key = String(role || actorType || 'system').toLowerCase();
  return ROLE_LABEL_MAP[key] || toTitleCase(key);
}

function formatTargetType(targetType) {
  if (!targetType) return 'Record';
  const key = String(targetType).toLowerCase();
  return TARGET_TYPE_LABEL_MAP[key] || toTitleCase(key);
}

function formatOutcomeLabel(outcome) {
  const key = String(outcome || '').toLowerCase();
  if (key === 'success') return 'Completed';
  if (key === 'denied') return 'Blocked';
  return toTitleCase(key || 'Recorded');
}

function formatLocalDateTime(iso) {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  const datePart = date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  const timePart = date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
  return `${datePart} · ${timePart}`;
}

function formatFieldLabel(key) {
  const normalized = String(key || '').toLowerCase();
  return FIELD_LABEL_MAP[normalized] || toTitleCase(key);
}

function formatFieldValue(key, value) {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'number') {
    const lowerKey = String(key || '').toLowerCase();
    if (lowerKey.includes('price') || lowerKey.includes('value') || lowerKey.includes('amount')) {
      return `₱${value.toLocaleString('en-PH')}`;
    }
    return value.toLocaleString('en-PH');
  }
  if (typeof value === 'object') {
    return JSON.stringify(value);
  }
  const str = String(value);
  if (/^[a-z]+_[a-z_]+$/.test(str)) {
    return toTitleCase(str);
  }
  return str;
}

function buildDiffRows(previousValues, newValues) {
  const prev = previousValues && typeof previousValues === 'object' ? previousValues : {};
  const next = newValues && typeof newValues === 'object' ? newValues : {};
  const keys = Array.from(new Set([...Object.keys(prev), ...Object.keys(next)]));
  return keys.map((key) => ({
    key,
    label: formatFieldLabel(key),
    before: formatFieldValue(key, prev[key]),
    after: formatFieldValue(key, next[key]),
  }));
}

const PAGE_SIZE = 200;

export default function AdminAuditPage() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedOutcome, setSelectedOutcome] = useState('all');
  const [activeEvent, setActiveEvent] = useState(null);
  const [exporting, setExporting] = useState(false);
  const [exportNotice, setExportNotice] = useState(null);

  const fetchEvents = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await auditService.listAuditEvents({ limit: PAGE_SIZE, offset: 0 });
      if (Array.isArray(data)) {
        setEvents(data);
        setHasMore(data.length >= PAGE_SIZE);
      } else {
        setEvents([]);
        setHasMore(false);
      }
    } catch (err) {
      setError(err?.response?.data?.error || err?.message || 'Unable to load the activity log right now.');
    } finally {
      setLoading(false);
    }
  }, []);

  const handleLoadMore = useCallback(async () => {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    setError('');
    try {
      const batch = await auditService.listAuditEvents({ limit: PAGE_SIZE, offset: events.length });
      if (Array.isArray(batch) && batch.length > 0) {
        setEvents((prev) => {
          const seen = new Set(prev.map((item) => item.id));
          const unique = batch.filter((item) => !seen.has(item.id));
          return [...prev, ...unique];
        });
        setHasMore(batch.length >= PAGE_SIZE);
      } else {
        setHasMore(false);
      }
    } catch (err) {
      setError(err?.response?.data?.error || err?.message || 'Unable to load more activities.');
    } finally {
      setLoadingMore(false);
    }
  }, [events.length, hasMore, loadingMore]);

  useEffect(() => {
    fetchEvents();
  }, [fetchEvents]);

  const filteredEvents = useMemo(() => {
    return events.filter((e) => {
      if (selectedOutcome !== 'all' && e.outcome !== selectedOutcome) {
        return false;
      }
      if (selectedCategory !== 'all') {
        const et = String(e.eventType || '').toLowerCase();
        if (selectedCategory === 'property' && !et.startsWith('property.')) return false;
        if (selectedCategory === 'inquiry' && !et.startsWith('inquiry.')) return false;
        if (selectedCategory === 'appointment' && !et.startsWith('appointment.')) return false;
        if (selectedCategory === 'sales' && !et.startsWith('sale.') && !et.startsWith('sales_admin.') && !et.startsWith('client.')) return false;
        if (selectedCategory === 'agent' && !et.startsWith('agent.') && !et.startsWith('invitation.') && !et.startsWith('branch.')) return false;
        if (selectedCategory === 'cms' && !et.startsWith('cms.')) return false;
        if (
          selectedCategory === 'security' &&
          !et.startsWith('auth.') &&
          !et.startsWith('admin.') &&
          !et.startsWith('profile.') &&
          !et.startsWith('audit.')
        ) {
          return false;
        }
      }
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const actionLabel = formatActionLabel(e.eventType).toLowerCase();
        const matchesActor =
          e.actorName?.toLowerCase().includes(query) ||
          e.actorEmail?.toLowerCase().includes(query);
        const matchesTarget =
          e.targetTitle?.toLowerCase().includes(query) ||
          e.targetId?.toLowerCase().includes(query);
        const matchesCorr = e.correlationId?.toLowerCase().includes(query);
        const matchesEvent =
          e.eventType?.toLowerCase().includes(query) || actionLabel.includes(query);
        const matchesReason = e.reason?.toLowerCase().includes(query);
        if (!matchesActor && !matchesTarget && !matchesCorr && !matchesEvent && !matchesReason) {
          return false;
        }
      }
      return true;
    });
  }, [events, selectedCategory, selectedOutcome, searchQuery]);

  const totalCount = events.length;
  const propertyUpdatesCount = events.filter((e) => e.eventType?.startsWith('property.')).length;
  const blockedCount = events.filter((e) => e.outcome === 'denied').length;
  const hasActiveFilters = Boolean(searchQuery) || selectedCategory !== 'all' || selectedOutcome !== 'all';

  const activeDiffRows = useMemo(
    () => (activeEvent ? buildDiffRows(activeEvent.previousValues, activeEvent.newValues) : []),
    [activeEvent]
  );

  const handleExport = async () => {
    setExporting(true);
    try {
      const payload = await auditService.exportAuditEvents();
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `human-shelter-activity-log-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      setExportNotice({
        count: payload.count || events.length,
        timestamp: new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }),
      });
      setTimeout(() => setExportNotice(null), 5000);
    } catch (err) {
      setError(err?.response?.data?.error || err?.message || 'Unable to export the activity log.');
    } finally {
      setExporting(false);
    }
  };

  const columns = [
    {
      header: 'Date & Time',
      accessor: 'createdAt',
      render: (row) => (
        <span className="tabular-nums text-xs text-on-surface whitespace-nowrap">
          {formatLocalDateTime(row.createdAt)}
        </span>
      ),
    },
    {
      header: 'Action',
      accessor: 'eventType',
      render: (row) => {
        let badgeColor = 'bg-teal-50 text-primary border-teal-200';
        if (row.eventType?.startsWith('property.')) {
          badgeColor = 'bg-blue-50 text-blue-700 border-blue-200';
        }
        if (row.eventType?.startsWith('audit.') || row.eventType?.startsWith('auth.')) {
          badgeColor = 'bg-red-50 text-red-700 border-red-200';
        }
        if (row.eventType?.startsWith('agent.')) {
          badgeColor = 'bg-amber-50 text-amber-800 border-amber-200';
        }

        return (
          <span
            className={cn(
              'inline-flex items-center px-2.5 py-0.5 rounded-sm text-xs font-medium border whitespace-nowrap',
              badgeColor
            )}
          >
            {formatActionLabel(row.eventType)}
          </span>
        );
      },
    },
    {
      header: 'User',
      accessor: 'actorName',
      render: (row) => (
        <div className="flex flex-col min-w-0 max-w-xs">
          <span className="font-semibold text-sm text-on-surface truncate">
            {row.actorName || 'System'}
          </span>
          {row.actorEmail && (
            <span className="text-xs text-on-surface-variant truncate" title={row.actorEmail}>
              {row.actorEmail}
            </span>
          )}
          <span className="text-xs text-on-surface-variant/80">
            {formatRoleLabel(row.actorRole, row.actorType)}
          </span>
        </div>
      ),
    },
    {
      header: 'Affected Item',
      accessor: 'targetTitle',
      render: (row) => (
        <div className="flex flex-col max-w-sm min-w-0">
          <span className="text-sm font-medium text-on-surface truncate">
            {row.targetTitle || row.targetId || '—'}
          </span>
          <span className="text-xs text-on-surface-variant truncate">
            {formatTargetType(row.targetType)}
          </span>
        </div>
      ),
    },
    {
      header: 'Status',
      accessor: 'outcome',
      render: (row) => {
        const isSuccess = row.outcome === 'success';
        const isDenied = row.outcome === 'denied';

        return (
          <span
            className={cn(
              'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border whitespace-nowrap',
              isSuccess && 'bg-emerald-50 text-emerald-700 border-emerald-200',
              isDenied && 'bg-red-50 text-red-700 border-red-200',
              !isSuccess && !isDenied && 'bg-amber-50 text-amber-800 border-amber-200'
            )}
          >
            <span
              className={cn(
                'size-1.5 rounded-full',
                isSuccess && 'bg-emerald-500',
                isDenied && 'bg-red-500',
                !isSuccess && !isDenied && 'bg-amber-500'
              )}
              aria-hidden="true"
            />
            <span>{formatOutcomeLabel(row.outcome)}</span>
          </span>
        );
      },
    },
    {
      header: 'Details',
      accessor: 'id',
      className: 'text-right',
      render: (row) => (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => setActiveEvent(row)}
          className="h-9 gap-1.5 text-xs text-primary hover:text-primary-hover hover:bg-tertiary-container/40"
          aria-label={`View details for ${formatActionLabel(row.eventType)}`}
        >
          <Eye className="size-4" aria-hidden="true" />
          <span>View Details</span>
        </Button>
      ),
    },
  ];

  return (
    <PageContainer className="font-sans">
      <SectionStack gap="lg">
        {exportNotice && (
          <Alert variant="teal" className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
              <div>
                <AlertTitle>Activity Log Exported</AlertTitle>
                <AlertDescription>
                  Downloaded {exportNotice.count} activity records at {exportNotice.timestamp}.
                </AlertDescription>
              </div>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setExportNotice(null)}
              className="size-9 shrink-0"
              aria-label="Dismiss export notice"
            >
              <X className="size-4" aria-hidden="true" />
            </Button>
          </Alert>
        )}

        {error && (
          <Alert variant="destructive" className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
              <div>
                <AlertTitle>Could not load activity log</AlertTitle>
                <AlertDescription>{error}</AlertDescription>
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={fetchEvents}
              disabled={loading}
              className="h-11 px-4 shrink-0"
            >
              Retry
            </Button>
          </Alert>
        )}

        {/* 3-Card Summary Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <KpiCard
            variant="trend"
            title="Total Activities"
            value={totalCount}
            icon={ShieldCheck}
            footerText="All recorded system actions"
          />
          <KpiCard
            variant="trend"
            title="Property Updates"
            value={propertyUpdatesCount}
            icon={FileText}
            footerText="Listing edits, status, and price changes"
          />
          <KpiCard
            variant="action"
            title="Blocked Actions"
            value={blockedCount}
            statusLabel={blockedCount > 0 ? 'Flagged' : 'All Clear'}
            statusVariant={blockedCount > 0 ? 'destructive' : 'success'}
            footerText="Denied or unauthorized attempts"
          />
        </div>

        {/* Unified Full-Width Activity Log Card */}
        <Card
          data-testid="admin-audit-card"
          className="bg-surface border-outline shadow-none overflow-hidden"
        >
          <CardHeader className="p-5 sm:p-6 border-b border-outline flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex flex-col gap-1 min-w-0">
              <div className="flex items-center gap-2.5 flex-wrap">
                <CardTitle className="text-lg font-semibold text-on-surface">
                  Activity Log
                </CardTitle>
                <Badge variant="outline" className="tabular-nums text-xs font-medium">
                  Showing {filteredEvents.length} of {totalCount}
                </Badge>
              </div>
              <CardDescription className="text-sm text-on-surface-variant">
                Select View Details on any row to see what changed.
              </CardDescription>
            </div>

            <div className="flex items-center flex-wrap gap-2 shrink-0">
              <Button
                type="button"
                onClick={fetchEvents}
                disabled={loading}
                variant="outline"
                className="gap-2 h-11 px-4 border-outline text-on-surface hover:bg-background whitespace-nowrap"
                aria-label="Refresh activity log"
              >
                <RefreshCw
                  className={cn(
                    'size-4 text-on-surface-variant',
                    loading && 'motion-safe:animate-spin'
                  )}
                  aria-hidden="true"
                />
                <span>Refresh</span>
              </Button>

              <Button
                type="button"
                onClick={handleExport}
                loading={exporting}
                disabled={exporting}
                className="gap-2 h-11 px-4 bg-primary hover:bg-primary-hover text-white whitespace-nowrap"
                aria-label="Export activity log"
              >
                {!exporting && <Download className="size-4 text-white" aria-hidden="true" />}
                <span>{exporting ? 'Exporting...' : 'Export Log'}</span>
              </Button>
            </div>
          </CardHeader>

          {/* Inline Search & Filters */}
          <div className="p-4 sm:px-6 border-b border-outline bg-background/50 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="relative flex-1 min-w-0">
              <Search
                className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-on-surface-variant pointer-events-none"
                aria-hidden="true"
              />
              <Input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by name, email, property, action, or notes..."
                className="w-full h-11 pl-9 pr-10 rounded-lg border-outline bg-surface text-sm text-on-surface placeholder:text-on-surface-variant"
                aria-label="Search activity log"
              />
              {searchQuery && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-1 top-1/2 -translate-y-1/2 size-9 text-on-surface-variant hover:text-on-surface"
                  aria-label="Clear search"
                >
                  <X className="size-4" aria-hidden="true" />
                </Button>
              )}
            </div>

            <div className="flex items-center flex-wrap gap-2">
              <Select value={selectedCategory} onValueChange={setSelectedCategory}>
                <SelectTrigger
                  className="h-11 w-48 bg-surface border-outline text-sm text-on-surface"
                  aria-label="Filter by category"
                >
                  <SelectValue placeholder="All Categories" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Categories</SelectItem>
                  <SelectItem value="security">Accounts &amp; Security</SelectItem>
                  <SelectItem value="property">Properties</SelectItem>
                  <SelectItem value="inquiry">Inquiries &amp; Messages</SelectItem>
                  <SelectItem value="appointment">Appointments</SelectItem>
                  <SelectItem value="sales">Clients &amp; Sales</SelectItem>
                  <SelectItem value="agent">Agents &amp; Branches</SelectItem>
                  <SelectItem value="cms">Website CMS</SelectItem>
                </SelectContent>
              </Select>

              <Select value={selectedOutcome} onValueChange={setSelectedOutcome}>
                <SelectTrigger
                  className="h-11 w-40 bg-surface border-outline text-sm text-on-surface"
                  aria-label="Filter by status"
                >
                  <SelectValue placeholder="All Statuses" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Statuses</SelectItem>
                  <SelectItem value="success">Completed</SelectItem>
                  <SelectItem value="denied">Blocked</SelectItem>
                </SelectContent>
              </Select>

              {hasActiveFilters && (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedCategory('all');
                    setSelectedOutcome('all');
                  }}
                  className="h-11 px-3 text-sm text-on-surface-variant hover:text-on-surface"
                >
                  Reset
                </Button>
              )}
            </div>
          </div>

          <CardContent className="p-0">
            {loading ? (
              <div className="py-12">
                <Spinner centered size="lg" text="Loading activity log..." />
              </div>
            ) : (
              <>
                <DataTable
                  columns={columns}
                  data={filteredEvents}
                  keyField="id"
                  emptyMessage={
                    hasActiveFilters
                      ? 'No activities match your current filters.'
                      : 'No activities have been recorded yet.'
                  }
                />
                {hasMore && (
                  <div className="p-4 border-t border-outline flex flex-col sm:flex-row items-center justify-between gap-3 bg-background/40">
                    <span className="text-xs text-on-surface-variant tabular-nums">
                      Loaded {totalCount} activities so far
                    </span>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={handleLoadMore}
                      loading={loadingMore}
                      disabled={loadingMore}
                      className="h-11 px-5 gap-2 border-outline text-on-surface hover:bg-surface"
                    >
                      <span>{loadingMore ? 'Loading more...' : 'Load More Activities'}</span>
                    </Button>
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>

        {/* Activity Details Side Drawer */}
        <Sheet open={Boolean(activeEvent)} onOpenChange={(open) => !open && setActiveEvent(null)}>
          <SheetContent side="right" className="w-full sm:max-w-xl overflow-y-auto font-sans p-6">
            {activeEvent && (
              <div className="flex flex-col gap-6">
                <SheetHeader className="text-left gap-1.5 pb-4 border-b border-outline">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-medium text-primary bg-teal-50 px-2.5 py-0.5 rounded-sm border border-teal-200">
                      {formatActionLabel(activeEvent.eventType)}
                    </span>
                    <span
                      className={cn(
                        'px-2.5 py-0.5 rounded-full text-xs font-medium border',
                        activeEvent.outcome === 'success'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-red-50 text-red-700 border-red-200'
                      )}
                    >
                      {formatOutcomeLabel(activeEvent.outcome)}
                    </span>
                  </div>
                  <SheetTitle className="text-lg font-bold text-on-surface">
                    {activeEvent.targetTitle || formatActionLabel(activeEvent.eventType)}
                  </SheetTitle>
                  <SheetDescription className="text-xs text-on-surface-variant">
                    Record ID: <span className="text-on-surface">{activeEvent.id}</span>
                  </SheetDescription>
                </SheetHeader>

                {/* Activity Summary */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm bg-background p-4 rounded-lg border border-outline">
                  <div>
                    <span className="text-xs font-medium text-on-surface-variant block">
                      Performed By
                    </span>
                    <span className="font-semibold text-on-surface block mt-0.5">
                      {activeEvent.actorName || 'System'}
                    </span>
                    {activeEvent.actorEmail && (
                      <span className="text-xs text-on-surface-variant block truncate" title={activeEvent.actorEmail}>
                        {activeEvent.actorEmail}
                      </span>
                    )}
                    <span className="text-xs text-on-surface-variant block">
                      {formatRoleLabel(activeEvent.actorRole, activeEvent.actorType)}
                    </span>
                  </div>
                  <div>
                    <span className="text-xs font-medium text-on-surface-variant block">
                      Date &amp; Time
                    </span>
                    <span className="tabular-nums text-on-surface block mt-0.5">
                      {formatLocalDateTime(activeEvent.createdAt)}
                    </span>
                  </div>
                  <div>
                    <span className="text-xs font-medium text-on-surface-variant block">
                      Item Type
                    </span>
                    <span className="font-medium text-on-surface block mt-0.5">
                      {formatTargetType(activeEvent.targetType)}
                    </span>
                  </div>
                  <div>
                    <span className="text-xs font-medium text-on-surface-variant block">
                      Reference ID
                    </span>
                    <span
                      className="text-xs text-on-surface block mt-1 truncate"
                      title={activeEvent.correlationId || '—'}
                    >
                      {activeEvent.correlationId || '—'}
                    </span>
                  </div>
                </div>

                {/* Notes */}
                {activeEvent.reason && (
                  <div className="flex flex-col gap-2">
                    <h4 className="text-xs font-semibold text-on-surface-variant uppercase tracking-wider">
                      Notes
                    </h4>
                    <div className="p-4 bg-surface rounded-lg border border-outline text-sm text-on-surface leading-relaxed">
                      {activeEvent.reason}
                    </div>
                  </div>
                )}

                {/* Before vs. After Field Comparison */}
                <div className="flex flex-col gap-3">
                  <h4 className="text-xs font-semibold text-on-surface-variant uppercase tracking-wider flex items-center gap-1.5">
                    <Layers className="size-4 text-primary" aria-hidden="true" />
                    <span>What Changed</span>
                  </h4>

                  {activeDiffRows.length === 0 ? (
                    <p className="text-sm text-on-surface-variant p-4 bg-background rounded-lg border border-outline text-center">
                      No field changes were recorded for this activity.
                    </p>
                  ) : (
                    <div className="rounded-lg border border-outline overflow-hidden">
                      <Table>
                        <TableHeader>
                          <TableRow className="bg-background">
                            <TableHead className="text-xs font-semibold text-on-surface-variant">
                              Field
                            </TableHead>
                            <TableHead className="text-xs font-semibold text-on-surface-variant">
                              Before
                            </TableHead>
                            <TableHead className="text-xs font-semibold text-on-surface-variant">
                              After
                            </TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {activeDiffRows.map((row) => (
                            <TableRow key={row.key}>
                              <TableCell className="text-xs font-medium text-on-surface">
                                {row.label}
                              </TableCell>
                              <TableCell className="text-xs text-on-surface-variant tabular-nums">
                                {row.before}
                              </TableCell>
                              <TableCell className="text-xs font-medium text-emerald-700 tabular-nums">
                                {row.after}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                </div>
              </div>
            )}
          </SheetContent>
        </Sheet>
      </SectionStack>
    </PageContainer>
  );
}

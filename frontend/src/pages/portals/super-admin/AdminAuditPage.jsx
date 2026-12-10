import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  ShieldCheck,
  Search,
  Filter,
  Download,
  FileText,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Eye,
  Layers,
  X,
} from 'lucide-react';
import { Spinner } from '@/components/ui';
import KpiCard from '@/components/ui/cards/KpiCard';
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
  CardFooter,
} from '@/components/ui/card';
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

export default function AdminAuditPage() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedOutcome, setSelectedOutcome] = useState('all');
  const [activeEvent, setActiveEvent] = useState(null);
  const [exporting, setExporting] = useState(false);
  const [exportNotice, setExportNotice] = useState(null);

  const fetchEvents = useCallback(async () => {
    setLoading(true);
    try {
      const data = await auditService.listAuditEvents();
      if (Array.isArray(data)) {
        setEvents(data);
      }
    } catch (err) {
      console.warn('Failed to fetch audit events:', err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchEvents();
  }, [fetchEvents]);

  const filteredEvents = useMemo(() => {
    return events.filter((e) => {
      if (selectedOutcome !== 'all' && e.outcome !== selectedOutcome) {
        return false;
      }
      if (selectedCategory !== 'all') {
        if (selectedCategory === 'property' && !e.eventType?.startsWith('property.')) return false;
        if (selectedCategory === 'inquiry' && !e.eventType?.startsWith('inquiry.')) return false;
        if (selectedCategory === 'agent' && !e.eventType?.startsWith('agent.')) return false;
        if (
          selectedCategory === 'security' &&
          !e.eventType?.startsWith('auth.') &&
          !e.eventType?.startsWith('audit.')
        ) {
          return false;
        }
      }
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const matchesActor = e.actorName?.toLowerCase().includes(query);
        const matchesTarget =
          e.targetTitle?.toLowerCase().includes(query) ||
          e.targetId?.toLowerCase().includes(query);
        const matchesCorr = e.correlationId?.toLowerCase().includes(query);
        const matchesEvent = e.eventType?.toLowerCase().includes(query);
        const matchesReason = e.reason?.toLowerCase().includes(query);
        if (!matchesActor && !matchesTarget && !matchesCorr && !matchesEvent && !matchesReason) {
          return false;
        }
      }
      return true;
    });
  }, [events, selectedCategory, selectedOutcome, searchQuery]);

  const totalCount = events.length;
  const propertyMutationsCount = events.filter((e) => e.eventType?.startsWith('property.')).length;
  const denialsCount = events.filter((e) => e.outcome === 'denied').length;

  const handleExport = async () => {
    setExporting(true);
    try {
      const payload = await auditService.exportAuditEvents();
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `human-shelter-audit-export-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      setExportNotice({
        count: payload.count || events.length,
        timestamp: new Date().toLocaleTimeString(),
      });
      setTimeout(() => setExportNotice(null), 5000);
    } catch (err) {
      console.warn('Export failed:', err.message);
    } finally {
      setExporting(false);
    }
  };

  const columns = [
    {
      header: 'Timestamp (UTC)',
      accessor: 'createdAt',
      render: (row) => (
        <span className="font-sans tabular-nums text-xs text-on-surface">
          {row.createdAt ? new Date(row.createdAt).toISOString().replace('T', ' ').slice(0, 19) : '—'}
        </span>
      ),
    },
    {
      header: 'Event Type',
      accessor: 'eventType',
      render: (row) => {
        let badgeColor = 'bg-teal-50 text-primary border-teal-200';
        if (row.eventType?.startsWith('property.')) badgeColor = 'bg-blue-50 text-blue-700 border-blue-200';
        if (row.eventType?.startsWith('audit.') || row.eventType?.startsWith('auth.')) {
          badgeColor = 'bg-red-50 text-red-600 border-red-200';
        }
        if (row.eventType?.startsWith('agent.')) badgeColor = 'bg-amber-50 text-amber-700 border-amber-200';

        return (
          <span className={cn('px-2 py-0.5 rounded-sm text-xs font-medium border', badgeColor)}>
            {row.eventType}
          </span>
        );
      },
    },
    {
      header: 'Actor & Role',
      accessor: 'actorName',
      render: (row) => (
        <div className="flex flex-col">
          <span className="font-semibold text-xs text-on-surface">{row.actorName || 'System'}</span>
          <span className="text-xs text-on-surface-variant uppercase tracking-wider">
            {row.actorRole || row.actorType}
          </span>
        </div>
      ),
    },
    {
      header: 'Target Entity',
      accessor: 'targetTitle',
      render: (row) => (
        <div className="flex flex-col max-w-xs truncate">
          <span className="text-xs font-medium text-on-surface truncate">
            {row.targetTitle || row.targetId}
          </span>
          <span className="text-xs text-on-surface-variant truncate">
            {row.targetType} · {row.targetId}
          </span>
        </div>
      ),
    },
    {
      header: 'Outcome',
      accessor: 'outcome',
      render: (row) => {
        const isSuccess = row.outcome === 'success';
        const isDenied = row.outcome === 'denied';

        return (
          <span
            className={cn(
              'inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium border',
              isSuccess && 'bg-emerald-50 text-emerald-700 border-emerald-200',
              isDenied && 'bg-red-50 text-red-600 border-red-200',
              !isSuccess && !isDenied && 'bg-amber-50 text-amber-700 border-amber-200'
            )}
          >
            <span
              className={cn(
                'size-1.5 rounded-full',
                isSuccess && 'bg-emerald-500',
                isDenied && 'bg-red-500',
                !isSuccess && !isDenied && 'bg-amber-500'
              )}
            />
            <span className="capitalize">{row.outcome}</span>
          </span>
        );
      },
    },
    {
      header: 'Actions',
      accessor: 'id',
      className: 'text-right',
      render: (row) => (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => setActiveEvent(row)}
          className="gap-1.5 text-xs text-primary hover:text-primary-hover hover:bg-teal-50"
          aria-label={`Inspect event ${row.id}`}
        >
          <Eye className="size-4" />
          <span>Inspect</span>
        </Button>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-6 w-full min-w-0 max-w-full font-sans">
      {/* Top Action Bar */}
      <div className="flex items-center justify-end flex-wrap gap-2">
        <Button
          type="button"
          onClick={fetchEvents}
          disabled={loading}
          variant="outline"
          size="default"
          className="gap-2 h-11 border-outline hover:bg-background normal-case whitespace-nowrap"
          aria-label="Refresh audit log"
        >
          <RefreshCw className={cn('size-4 text-slate-600', loading && 'motion-safe:animate-spin')} />
          <span>Refresh</span>
        </Button>

        <Button
          type="button"
          onClick={handleExport}
          loading={exporting}
          className="gap-2 h-11 px-4 bg-primary hover:bg-primary-hover text-white cursor-pointer normal-case whitespace-nowrap"
          aria-label="Export compliance audit log"
        >
          {!exporting && <Download className="size-4 text-white" />}
          <span>{exporting ? 'Generating Bundle...' : 'Export Compliance Log'}</span>
        </Button>
      </div>

      {/* Export Confirmation Alert Banner */}
      {exportNotice && (
        <Alert variant="teal" className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="size-4 shrink-0" />
            <div>
              <AlertTitle>Compliance Bundle Generated</AlertTitle>
              <AlertDescription>
                Exported {exportNotice.count} immutable evidentiary records at {exportNotice.timestamp}.
              </AlertDescription>
            </div>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setExportNotice(null)}
            aria-label="Dismiss notice"
          >
            <X className="size-4" />
          </Button>
        </Alert>
      )}

      {/* Top KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          variant="trend"
          title="Total Evidentiary Records"
          value={totalCount}
          icon={ShieldCheck}
          footerText="100% append-only verified by PostgreSQL RLS"
        />
        <KpiCard
          variant="trend"
          title="Listing Mutations Reviewed"
          value={propertyMutationsCount}
          icon={FileText}
          footerText="Field-level JSON change diffs stored in audit log"
        />
        <KpiCard
          variant="action"
          title="Security & Tamper Denials"
          value={denialsCount}
          statusLabel={denialsCount > 0 ? 'Flagged' : 'Secure'}
          statusVariant={denialsCount > 0 ? 'destructive' : 'success'}
          footerText="Zero authorized record modification attempts allowed"
        />
        <KpiCard
          variant="progress"
          title="Filtered View"
          value={filteredEvents.length}
          progress={totalCount ? Math.round((filteredEvents.length / totalCount) * 100) : 0}
          targetLabel="Events matching active criteria"
        />
      </div>

      {/* Asymmetric 8/4 Bento Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 min-w-0 flex flex-col gap-4">
          <Card className="bg-surface border-outline shadow-xs">
            <CardContent className="p-4 flex flex-col gap-4">
              <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
                <div className="relative flex-1 min-w-0">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-slate-400 pointer-events-none" />
                  <Input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search by actor, property, inquiry, or correlation ID..."
                    className="w-full h-11 pl-9 pr-10 rounded-lg border-outline bg-background text-sm text-on-surface placeholder:text-slate-400"
                    aria-label="Filter audit events by keyword"
                  />
                  {searchQuery && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => setSearchQuery('')}
                      className="absolute right-1 top-1/2 -translate-y-1/2 size-9 text-slate-400 hover:text-slate-600"
                      aria-label="Clear search"
                    >
                      <X className="size-4" />
                    </Button>
                  )}
                </div>

                <div className="flex items-center flex-wrap gap-2">
                  <div className="flex items-center gap-1.5 text-xs text-on-surface-variant">
                    <Filter className="size-4 text-slate-400" />
                    <span>Category:</span>
                  </div>

                  <Select value={selectedCategory} onValueChange={setSelectedCategory}>
                    <SelectTrigger
                      className="h-11 w-52 bg-surface border-outline text-xs text-on-surface"
                      aria-label="Filter by event category"
                    >
                      <SelectValue placeholder="All Event Categories" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Event Categories</SelectItem>
                      <SelectItem value="property">Listing Mutations</SelectItem>
                      <SelectItem value="inquiry">Inquiries &amp; Comms</SelectItem>
                      <SelectItem value="agent">Agent Governance</SelectItem>
                      <SelectItem value="security">Security &amp; Sessions</SelectItem>
                    </SelectContent>
                  </Select>

                  <Select value={selectedOutcome} onValueChange={setSelectedOutcome}>
                    <SelectTrigger
                      className="h-11 w-36 bg-surface border-outline text-xs text-on-surface"
                      aria-label="Filter by outcome"
                    >
                      <SelectValue placeholder="All Outcomes" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Outcomes</SelectItem>
                      <SelectItem value="success">Success Only</SelectItem>
                      <SelectItem value="denied">Denied Only</SelectItem>
                    </SelectContent>
                  </Select>

                  {(searchQuery || selectedCategory !== 'all' || selectedOutcome !== 'all') && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setSearchQuery('');
                        setSelectedCategory('all');
                        setSelectedOutcome('all');
                      }}
                      className="text-xs text-slate-500 hover:text-on-surface h-11 px-3"
                    >
                      Reset
                    </Button>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between text-xs text-on-surface-variant pt-2 border-t border-outline">
                <span>
                  Displaying {filteredEvents.length} of {totalCount} records
                </span>
                <span className="font-medium">Strict Immutability Guard: ACTIVE</span>
              </div>
            </CardContent>
          </Card>

          {loading ? (
            <Spinner centered size="lg" text="Loading audit event trail..." />
          ) : (
            <Card
              data-testid="admin-audit-card"
              className="bg-surface border-outline shadow-xs overflow-hidden"
            >
              <CardHeader className="pb-4 border-b border-outline flex flex-row items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base font-bold text-on-surface">
                    Evidentiary Event Ledger
                  </CardTitle>
                  <CardDescription className="text-xs text-on-surface-variant">
                    Click Inspect on any row to view state changes.
                  </CardDescription>
                </div>
                <Badge variant="outline" className="tabular-nums text-xs">
                  {filteredEvents.length} events
                </Badge>
              </CardHeader>
              <CardContent className="p-0">
                <DataTable
                  columns={columns}
                  data={filteredEvents}
                  keyField="id"
                  emptyMessage="No audit events matched your search or facet filters."
                />
              </CardContent>
            </Card>
          )}
        </div>

        <div className="lg:col-span-4 min-w-0 flex flex-col gap-6">
          <Card className="bg-surface border-outline shadow-xs">
            <CardHeader className="pb-4 border-b border-outline">
              <CardTitle className="text-base font-bold text-on-surface">
                Category Breakdown
              </CardTitle>
              <CardDescription className="text-xs text-on-surface-variant">
                Quick filter by audit domain
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-4 flex flex-col gap-2">
              {[
                {
                  key: 'property',
                  label: 'Listing Mutations',
                  count: events.filter((e) => e.eventType?.startsWith('property.')).length,
                },
                {
                  key: 'inquiry',
                  label: 'Inquiries & Comms',
                  count: events.filter((e) => e.eventType?.startsWith('inquiry.')).length,
                },
                {
                  key: 'agent',
                  label: 'Agent Governance',
                  count: events.filter((e) => e.eventType?.startsWith('agent.')).length,
                },
                {
                  key: 'security',
                  label: 'Security & Sessions',
                  count: events.filter(
                    (e) => e.eventType?.startsWith('auth.') || e.eventType?.startsWith('audit.')
                  ).length,
                },
              ].map((cat) => (
                <Button
                  key={cat.key}
                  type="button"
                  variant="outline"
                  onClick={() => setSelectedCategory(selectedCategory === cat.key ? 'all' : cat.key)}
                  className={cn(
                    'flex items-center justify-between w-full h-12 px-4 rounded-lg border transition-colors text-left cursor-pointer',
                    selectedCategory === cat.key
                      ? 'border-primary bg-teal-50/50 hover:bg-teal-50'
                      : 'border-outline hover:bg-background'
                  )}
                >
                  <span className="text-sm font-medium text-on-surface">{cat.label}</span>
                  <Badge variant="outline" className="tabular-nums">
                    {cat.count}
                  </Badge>
                </Button>
              ))}
            </CardContent>
            <CardFooter className="pt-4 border-t border-outline flex items-start gap-2 text-xs text-on-surface-variant">
              <ShieldCheck className="size-4 text-primary shrink-0 mt-0.5" />
              <span>Records are append-only and protected by database row-level security.</span>
            </CardFooter>
          </Card>
        </div>
      </div>

      {/* Mutation Diff Inspection Side Drawer */}
      <Sheet open={Boolean(activeEvent)} onOpenChange={(open) => !open && setActiveEvent(null)}>
        <SheetContent side="right" className="w-full sm:max-w-xl overflow-y-auto font-sans p-6">
          {activeEvent && (
            <div className="flex flex-col gap-6">
              <SheetHeader className="text-left gap-1 pb-4 border-b border-outline">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-primary bg-teal-50 px-2 py-0.5 rounded-sm border border-teal-200">
                    {activeEvent.eventType}
                  </span>
                  <span
                    className={cn(
                      'px-2 py-0.5 rounded-full text-xs font-semibold uppercase',
                      activeEvent.outcome === 'success'
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-red-50 text-red-600'
                    )}
                  >
                    {activeEvent.outcome}
                  </span>
                </div>
                <SheetTitle className="text-lg font-bold text-on-surface">
                  {activeEvent.targetTitle || activeEvent.eventType}
                </SheetTitle>
                <SheetDescription className="text-xs text-on-surface-variant">
                  Event ID: <span className="text-slate-700">{activeEvent.id}</span>
                </SheetDescription>
              </SheetHeader>

              {/* Event Metadata Ledger */}
              <div className="grid grid-cols-2 gap-4 text-xs bg-background p-4 rounded-lg border border-outline">
                <div>
                  <span className="text-on-surface-variant block text-xs uppercase tracking-wider">
                    Actor
                  </span>
                  <span className="font-semibold text-on-surface">
                    {activeEvent.actorName || 'System'}
                  </span>
                  <span className="text-xs text-slate-500 block">
                    Role: {activeEvent.actorRole || activeEvent.actorType}
                  </span>
                </div>
                <div>
                  <span className="text-on-surface-variant block text-xs uppercase tracking-wider">
                    Timestamp (UTC)
                  </span>
                  <span className="tabular-nums text-slate-700 block">
                    {activeEvent.createdAt ? new Date(activeEvent.createdAt).toISOString() : '—'}
                  </span>
                </div>
                <div>
                  <span className="text-on-surface-variant block text-xs uppercase tracking-wider">
                    Target Type
                  </span>
                  <span className="font-semibold text-on-surface capitalize">
                    {activeEvent.targetType}
                  </span>
                </div>
                <div>
                  <span className="text-on-surface-variant block text-xs uppercase tracking-wider">
                    Correlation ID
                  </span>
                  <span
                    className="text-xs text-slate-700 block truncate"
                    title={activeEvent.correlationId}
                  >
                    {activeEvent.correlationId}
                  </span>
                </div>
              </div>

              {/* Written Reason / Administrative Rationale */}
              {activeEvent.reason && (
                <div className="flex flex-col gap-2">
                  <h4 className="text-xs font-semibold text-on-surface uppercase tracking-wider">
                    Administrative Stated Rationale
                  </h4>
                  <div className="p-4 bg-surface rounded-lg border border-outline text-xs text-on-surface leading-relaxed">
                    {activeEvent.reason}
                  </div>
                </div>
              )}

              {/* Stacked Old vs New Data Diffs */}
              <div className="flex flex-col gap-4">
                <h4 className="text-xs font-semibold text-on-surface uppercase tracking-wider flex items-center gap-1.5">
                  <Layers className="size-4 text-primary" />
                  <span>Entity State Mutation Ledger</span>
                </h4>

                {!activeEvent.previousValues && !activeEvent.newValues ? (
                  <p className="text-xs text-on-surface-variant italic p-4 bg-slate-50 rounded-lg text-center">
                    No field-level mutation diff recorded for this security event.
                  </p>
                ) : (
                  <div className="flex flex-col gap-4">
                    {activeEvent.previousValues && (
                      <div className="flex flex-col gap-1">
                        <span className="text-xs font-semibold text-red-600 flex items-center gap-1">
                          <XCircle className="size-4" />
                          <span>Previous State (Before Mutation)</span>
                        </span>
                        <pre className="p-4 bg-red-50 text-red-900 rounded-lg border border-red-200 text-xs overflow-x-auto">
                          {JSON.stringify(activeEvent.previousValues, null, 2)}
                        </pre>
                      </div>
                    )}

                    {activeEvent.newValues && (
                      <div className="flex flex-col gap-1">
                        <span className="text-xs font-semibold text-emerald-700 flex items-center gap-1">
                          <CheckCircle2 className="size-4" />
                          <span>Committed State (After Mutation)</span>
                        </span>
                        <pre className="p-4 bg-emerald-50 text-emerald-900 rounded-lg border border-emerald-200 text-xs overflow-x-auto">
                          {JSON.stringify(activeEvent.newValues, null, 2)}
                        </pre>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Search,
  ClipboardCheck,
  Clock,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  ShieldCheck,
  Eye,
} from 'lucide-react';
import { SectionStack, BentoGrid, BentoMain, BentoRail } from '@/components/ui/layout/LayoutPrimitives';
import KpiCard from '@/components/ui/cards/KpiCard';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Toaster, useToast } from '@/components/ui/toast';
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  EmptyDescription,
} from '@/components/ui/empty';
import { ACTION_LABELS } from '@/constants/uiLabels';
import { formatPhpCurrency, salesAdminService } from '@/services/salesAdminService';
import ReservationReviewSheet from './components/ReservationReviewSheet';
import { formatRelativeHours, formatShortDate, getReviewStatusMeta } from './components/reservationStatusConfig';

export default function SalesAdminTransactions() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { toast } = useToast();

  const initialStatus = searchParams.get('status') || 'ALL';
  const [statusTab, setStatusTab] = useState(initialStatus);
  const [searchTerm, setSearchTerm] = useState('');
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedTx, setSelectedTx] = useState(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  const loadTransactions = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const list = await salesAdminService.listTransactions();
      setTransactions(Array.isArray(list) ? list : []);
    } catch (err) {
      setError(err?.response?.data?.error || err.message || 'Unable to load reservation transactions.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTransactions();
  }, [loadTransactions]);

  // Deep-link ?review=<id> opens the Review Sheet automatically
  useEffect(() => {
    const reviewId = searchParams.get('review');
    if (reviewId && transactions.length > 0) {
      const found = transactions.find((t) => t.id === reviewId);
      if (found) {
        setSelectedTx(found);
        setSheetOpen(true);
      }
    }
  }, [searchParams, transactions]);

  const counts = useMemo(() => {
    return {
      all: transactions.length,
      pending: transactions.filter((t) => t.review_status === 'pending_review').length,
      revision: transactions.filter((t) => t.review_status === 'needs_revision').length,
      approved: transactions.filter((t) => t.review_status === 'approved').length,
      rejected: transactions.filter((t) => t.review_status === 'rejected').length,
    };
  }, [transactions]);

  const filtered = useMemo(() => {
    return transactions.filter((t) => {
      if (statusTab !== 'ALL' && t.review_status !== statusTab) return false;
      if (searchTerm.trim()) {
        const q = searchTerm.trim().toLowerCase();
        return (
          t.client_name.toLowerCase().includes(q) ||
          t.property_title.toLowerCase().includes(q) ||
          t.agent_name.toLowerCase().includes(q) ||
          t.payment_reference_no.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [transactions, statusTab, searchTerm]);

  const slaStats = useMemo(() => {
    const pendingList = transactions.filter((t) => t.review_status === 'pending_review');
    const overdueCount = pendingList.filter(
      (t) => Date.now() - new Date(t.submitted_at).getTime() > 48 * 3600 * 1000
    ).length;
    const withinSlaPct =
      pendingList.length > 0
        ? Math.round(((pendingList.length - overdueCount) / pendingList.length) * 100)
        : 100;
    return { pendingCount: pendingList.length, overdueCount, withinSlaPct };
  }, [transactions]);

  const handleOpenReview = (tx) => {
    setSelectedTx(tx);
    setSheetOpen(true);
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set('review', tx.id);
      return next;
    });
  };

  const handleSheetChange = (open) => {
    setSheetOpen(open);
    if (!open) {
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        next.delete('review');
        return next;
      });
    }
  };

  const handleReviewed = (updated, decision) => {
    setTransactions((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    const label =
      decision === 'approved'
        ? 'Reservation Approved'
        : decision === 'needs_revision'
        ? 'Revision Requested'
        : 'Reservation Rejected';
    toast({
      title: label,
      description: `${updated.client_name} (${updated.property_title}) has been updated and the agent was notified.`,
    });
  };

  return (
    <SectionStack gap="6" data-testid="sales-admin-transactions">
      <Toaster />

      {/* Summary KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          size="md"
          title="Pending Review"
          value={counts.pending}
          icon={Clock}
          statusVariant="coral"
          description="Awaiting Sales Admin decision"
        />
        <KpiCard
          size="md"
          title="Needs Revision"
          value={counts.revision}
          icon={AlertTriangle}
          statusVariant="warning"
          description="Returned to agent for fixes"
        />
        <KpiCard
          size="md"
          title="Approved"
          value={counts.approved}
          icon={CheckCircle2}
          statusVariant="success"
          description="Verified KYC & payment proof"
        />
        <KpiCard
          size="md"
          title="Rejected"
          value={counts.rejected}
          icon={XCircle}
          statusVariant="destructive"
          description="Declined or unverified proof"
        />
      </div>

      {/* Main 8/4 Bento Grid */}
      <BentoGrid>
        <BentoMain>
          <Card className="bg-surface border border-outline rounded-xl shadow-xs">
            <CardHeader className="flex flex-col gap-4 pb-4 border-b border-outline">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <CardTitle className="text-lg font-semibold">
                    Client Reservation Ledger
                  </CardTitle>
                  <CardDescription>
                    Select any reservation to inspect KYC details and payment proof
                  </CardDescription>
                </div>
                <div className="relative w-full sm:w-72">
                  <Search className="size-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2" />
                  <Input
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Search client, property, reference..."
                    className="pl-9 h-10 bg-surface border-outline"
                  />
                </div>
              </div>

              <Tabs value={statusTab} onValueChange={setStatusTab}>
                <TabsList className="flex flex-wrap h-auto gap-1">
                  <TabsTrigger value="ALL">All ({counts.all})</TabsTrigger>
                  <TabsTrigger value="pending_review">Pending ({counts.pending})</TabsTrigger>
                  <TabsTrigger value="needs_revision">Needs Revision ({counts.revision})</TabsTrigger>
                  <TabsTrigger value="approved">Approved ({counts.approved})</TabsTrigger>
                  <TabsTrigger value="rejected">Rejected ({counts.rejected})</TabsTrigger>
                </TabsList>
              </Tabs>
            </CardHeader>

            <CardContent className="p-0">
              {loading ? (
                <div className="p-6 flex flex-col gap-3">
                  {[0, 1, 2, 3].map((i) => (
                    <Skeleton key={i} className="h-12 w-full" />
                  ))}
                </div>
              ) : error ? (
                <div className="p-6">
                  <Alert variant="destructive">
                    <AlertDescription className="flex items-center justify-between gap-4">
                      <span>{error}</span>
                      <Button type="button" variant="outline" size="sm" onClick={loadTransactions}>
                        {ACTION_LABELS.retry}
                      </Button>
                    </AlertDescription>
                  </Alert>
                </div>
              ) : filtered.length === 0 ? (
                <div className="p-8">
                  <Empty>
                    <EmptyHeader>
                      <EmptyMedia variant="icon">
                        <ClipboardCheck className="size-6 text-primary" />
                      </EmptyMedia>
                      <EmptyTitle>No reservations match your filter</EmptyTitle>
                      <EmptyDescription>
                        Try clearing your search or switching to another status tab.
                      </EmptyDescription>
                    </EmptyHeader>
                  </Empty>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader className="bg-surface-variant">
                      <TableRow>
                        <TableHead>Client</TableHead>
                        <TableHead>Property</TableHead>
                        <TableHead>Reservation Fee</TableHead>
                        <TableHead>Agent</TableHead>
                        <TableHead>Submitted</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filtered.map((tx) => {
                        const meta = getReviewStatusMeta(tx.review_status);
                        return (
                          <TableRow
                            key={tx.id}
                            className="cursor-pointer hover:bg-surface-variant/50"
                            onClick={() => handleOpenReview(tx)}
                          >
                            <TableCell>
                              <div className="flex flex-col">
                                <span className="text-sm font-semibold text-on-surface">
                                  {tx.client_name}
                                </span>
                                <span className="text-xs text-on-surface-variant tabular-nums">
                                  Ref: {tx.payment_reference_no}
                                </span>
                              </div>
                            </TableCell>
                            <TableCell>
                              <div className="flex flex-col">
                                <span className="text-sm font-medium text-on-surface">
                                  {tx.property_title}
                                </span>
                                <span className="text-xs text-on-surface-variant">
                                  {tx.property_location}
                                </span>
                              </div>
                            </TableCell>
                            <TableCell className="tabular-nums font-medium text-on-surface">
                              {formatPhpCurrency(tx.reservation_fee_amount)}
                            </TableCell>
                            <TableCell className="text-sm text-on-surface-variant">
                              {tx.agent_name}
                            </TableCell>
                            <TableCell className="text-xs text-on-surface-variant tabular-nums">
                              <div>{formatShortDate(tx.submitted_at)}</div>
                              <div>{formatRelativeHours(tx.submitted_at)}</div>
                            </TableCell>
                            <TableCell>
                              <span className="inline-flex items-center gap-2 text-xs font-semibold">
                                <span className={`size-2 rounded-full ${meta.dotClass}`} aria-hidden="true" />
                                <span className={meta.textClass}>{meta.label}</span>
                              </span>
                            </TableCell>
                            <TableCell className="text-right">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleOpenReview(tx);
                                }}
                                className="h-9"
                              >
                                <Eye className="size-4 mr-1.5" />
                                <span>Review</span>
                              </Button>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </BentoMain>

        {/* Secondary Rail */}
        <BentoRail>
          <Card className="bg-surface border border-outline rounded-xl shadow-xs">
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-semibold">
                Review Queue Health
              </CardTitle>
              <CardDescription>48-hour verification SLA target</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4 pt-2">
              <div className="flex items-center justify-between text-sm">
                <span className="text-on-surface-variant">Within 48h SLA</span>
                <span className="font-semibold text-on-surface tabular-nums">
                  {slaStats.withinSlaPct}%
                </span>
              </div>
              <Progress
                value={slaStats.withinSlaPct}
                className="h-2 bg-surface-variant [&>div]:bg-primary"
              />
              <div className="flex items-center justify-between text-xs text-on-surface-variant pt-1">
                <span>Waiting &gt; 48 hours</span>
                <span className="font-semibold text-[#DC2626] tabular-nums">
                  {slaStats.overdueCount} item{slaStats.overdueCount === 1 ? '' : 's'}
                </span>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-surface border border-outline rounded-xl shadow-xs">
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <ShieldCheck className="size-4 text-primary" />
                <span>Compliance Checklist</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3 text-sm text-on-surface-variant pt-2">
              <div className="flex items-start gap-2">
                <span className="size-2 rounded-full bg-primary mt-1.5 shrink-0" />
                <span>Verify full-frame, readable Government ID matches legal name.</span>
              </div>
              <div className="flex items-start gap-2">
                <span className="size-2 rounded-full bg-primary mt-1.5 shrink-0" />
                <span>Confirm TIN format and declared source of funds.</span>
              </div>
              <div className="flex items-start gap-2">
                <span className="size-2 rounded-full bg-primary mt-1.5 shrink-0" />
                <span>Match payment reference number against uploaded deposit slip.</span>
              </div>
              <div className="flex items-start gap-2">
                <span className="size-2 rounded-full bg-primary mt-1.5 shrink-0" />
                <span>Check SPA contact details if a representative signed.</span>
              </div>
            </CardContent>
          </Card>
        </BentoRail>
      </BentoGrid>

      <ReservationReviewSheet
        transaction={selectedTx}
        open={sheetOpen}
        onOpenChange={handleSheetChange}
        onReviewed={handleReviewed}
      />
    </SectionStack>
  );
}

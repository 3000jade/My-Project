import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Search,
  ClipboardCheck,
  Eye,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { useDashboardHeaderTitle } from '@/components/dashboard/DashboardLayout';
import { PageContainer, SectionStack } from '@/components/ui/layout/LayoutPrimitives';
import { Card, CardContent } from '@/components/ui/card';
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Spinner } from '@/components/ui/spinner';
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
  useDashboardHeaderTitle('Transactions');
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
  const [stageModalOpen, setStageModalOpen] = useState(false);
  const [stageInquiryId, setStageInquiryId] = useState('');
  const [stageType, setStageType] = useState('downpayment');
  const [stageAmount, setStageAmount] = useState('');
  const [stageInstructions, setStageInstructions] = useState('');
  const [creatingStage, setCreatingStage] = useState(false);
  const [stageError, setStageError] = useState('');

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

  useEffect(() => {
    const onFocus = () => {
      loadTransactions();
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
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

  const uniqueInquiries = useMemo(() => {
    const seen = new Map();
    for (const tx of transactions) {
      if (tx.inquiry_id && !seen.has(tx.inquiry_id)) {
        seen.set(tx.inquiry_id, {
          inquiryId: tx.inquiry_id,
          label: `${tx.client_name} — ${tx.property_title}`,
        });
      }
    }
    return Array.from(seen.values());
  }, [transactions]);

  const handleCreateStage = async () => {
    if (!stageInquiryId) {
      setStageError('Please select a client reservation first.');
      return;
    }
    if (!Number(stageAmount) || Number(stageAmount) <= 0) {
      setStageError('Please enter an amount greater than zero.');
      return;
    }
    setStageError('');
    setCreatingStage(true);
    try {
      await salesAdminService.createStageTransaction({
        inquiryId: stageInquiryId,
        paymentStage: stageType,
        amount: Number(stageAmount),
        instructions: stageInstructions.trim(),
      });
      setStageModalOpen(false);
      setStageAmount('');
      setStageInstructions('');
      toast({
        title: 'Payment Stage Added',
        description: 'The new payment transaction has been added to the ledger and sent to the client.',
      });
      await loadTransactions();
    } catch (err) {
      setStageError(err?.response?.data?.error || err?.message || 'Unable to add payment stage.');
    } finally {
      setCreatingStage(false);
    }
  };

  const handleReviewed = (updated, decision) => {
    if (updated) {
      setTransactions((prev) =>
        prev.map((t) =>
          t.id === updated.id ||
          (t.inquiry_id === updated.inquiry_id &&
            (t.payment_stage || 'reservation_fee') === (updated.payment_stage || 'reservation_fee'))
            ? updated
            : t
        )
      );
    }
    const label =
      decision === 'approved'
        ? 'Payment Receipt Confirmed'
        : decision === 'needs_revision'
        ? 'Revision Requested'
        : decision === 'refund_approved'
        ? 'Refund Approved'
        : decision === 'refund_declined'
        ? 'Refund Declined'
        : 'Reservation Rejected';
    toast({
      title: label,
      description:
        decision === 'approved'
          ? `${updated?.client_name || 'Client'} (${updated?.property_title || 'Property'}) payment is confirmed. Broker can now reserve the listing and pull it off the market.`
          : `${updated?.client_name || 'Client'} (${updated?.property_title || 'Property'}) has been updated and the team was notified.`,
    });
    loadTransactions();
  };

  return (
    <PageContainer variant="portal">
      <Toaster />
      <SectionStack gap="5" data-testid="sales-admin-transactions">
        {/* Clean Filter & Action Toolbar */}
        <Card className="bg-surface border border-outline shadow-xs">
          <CardContent className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 flex-wrap">
              {[
                { key: 'ALL', label: `All (${counts.all})` },
                { key: 'pending_review', label: `Pending (${counts.pending})` },
                { key: 'approved', label: `Approved (${counts.approved})` },
                { key: 'rejected', label: `Rejected (${counts.rejected})` },
              ].map((tab) => (
                <Button
                  key={tab.key}
                  type="button"
                  size="sm"
                  variant={statusTab === tab.key ? 'default' : 'outline'}
                  onClick={() => setStatusTab(tab.key)}
                  className="min-h-10 px-3 text-xs font-semibold tabular-nums"
                >
                  {tab.label}
                </Button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <div className="relative flex-1 sm:w-64">
                <Search className="size-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <Input
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search client, property, ref..."
                  aria-label="Search transactions"
                  className="pl-9 h-10 bg-surface border-outline text-sm"
                />
              </div>
              <Button
                type="button"
                size="sm"
                disabled={uniqueInquiries.length === 0}
                onClick={() => {
                  setStageError('');
                  setStageInquiryId(uniqueInquiries[0]?.inquiryId || '');
                  setStageModalOpen(true);
                }}
                className="min-h-10 gap-1.5 shrink-0"
              >
                <Plus className="size-4" aria-hidden="true" />
                <span>Add Payment Stage</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={loadTransactions}
                disabled={loading}
                className="min-h-10 gap-1.5 shrink-0"
              >
                <RefreshCw className={loading ? 'size-4 animate-spin' : 'size-4'} aria-hidden="true" />
                <span>Refresh</span>
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Full-Width Reservation Ledger */}
        <Card className="bg-surface border border-outline shadow-xs overflow-hidden">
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
                                <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                                  <Badge variant="outline" className="text-xs font-medium py-0 px-1.5">
                                    {tx.stage_label || 'Reservation Fee'}
                                  </Badge>
                                  <span
                                    className={`text-xs font-medium ${
                                      (tx.receipts?.length || (tx.proof_of_payment_url ? 1 : 0)) > 0
                                        ? 'text-emerald-700'
                                        : 'text-amber-700'
                                    }`}
                                  >
                                    {(() => {
                                      const count =
                                        tx.receipts?.length || (tx.proof_of_payment_url ? 1 : 0);
                                      if (count === 0) return 'No Receipt';
                                      return count === 1
                                        ? '1 Receipt Attached'
                                        : `${count} Receipts Attached`;
                                    })()}
                                  </span>
                                  {tx.refund_request && (
                                    <Badge
                                      variant="outline"
                                      className={
                                        tx.refund_request.status === 'approved'
                                          ? 'text-xs bg-emerald-50 text-emerald-700 border-emerald-200 py-0 px-1.5'
                                          : tx.refund_request.status === 'declined'
                                          ? 'text-xs bg-red-50 text-red-700 border-red-200 py-0 px-1.5'
                                          : 'text-xs bg-amber-50 text-amber-800 border-amber-200 py-0 px-1.5'
                                      }
                                    >
                                      {tx.refund_request.status === 'approved'
                                        ? 'Refund Approved'
                                        : tx.refund_request.status === 'declined'
                                        ? 'Refund Declined'
                                        : 'Refund Requested'}
                                    </Badge>
                                  )}
                                </div>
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

      <ReservationReviewSheet
        transaction={selectedTx}
        open={sheetOpen}
        onOpenChange={handleSheetChange}
        onReviewed={handleReviewed}
      />

      {/* Add Payment Stage Modal */}
      <Dialog open={stageModalOpen} onOpenChange={setStageModalOpen}>
        <DialogContent className="w-11/12 max-w-md bg-surface border border-outline">
          <DialogHeader>
            <DialogTitle className="text-lg font-semibold text-on-surface">
              Add Payment Stage Transaction
            </DialogTitle>
            <DialogDescription className="text-xs text-on-surface-variant">
              Issue a Downpayment, Balance, or Installment invoice under an existing client reservation.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3.5 py-1">
            {stageError && (
              <Alert variant="destructive">
                <AlertDescription className="text-xs">{stageError}</AlertDescription>
              </Alert>
            )}
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="sa-stage-inquiry" className="text-xs font-medium">
                Client Reservation
              </Label>
              <NativeSelect
                id="sa-stage-inquiry"
                value={stageInquiryId}
                onChange={(e) => setStageInquiryId(e.target.value)}
                className="h-11 bg-background border-outline text-sm"
              >
                {uniqueInquiries.map((opt) => (
                  <NativeSelectOption key={opt.inquiryId} value={opt.inquiryId}>
                    {opt.label}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="sa-stage-type" className="text-xs font-medium">
                  Payment Stage
                </Label>
                <NativeSelect
                  id="sa-stage-type"
                  value={stageType}
                  onChange={(e) => setStageType(e.target.value)}
                  className="h-11 bg-background border-outline text-sm"
                >
                  <NativeSelectOption value="downpayment">Downpayment</NativeSelectOption>
                  <NativeSelectOption value="installment">Installment Payment</NativeSelectOption>
                  <NativeSelectOption value="balance">Balance Payment</NativeSelectOption>
                  <NativeSelectOption value="reservation_fee">Additional Reservation Fee</NativeSelectOption>
                </NativeSelect>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="sa-stage-amount" className="text-xs font-medium">
                  Amount Due (PHP)
                </Label>
                <Input
                  id="sa-stage-amount"
                  type="number"
                  min="1"
                  step="any"
                  value={stageAmount}
                  onChange={(e) => setStageAmount(e.target.value)}
                  placeholder="250000"
                  className="h-11 bg-background border-outline text-sm tabular-nums"
                />
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="sa-stage-note" className="text-xs font-medium">
                Payment Note (Optional)
              </Label>
              <Textarea
                id="sa-stage-note"
                value={stageInstructions}
                onChange={(e) => setStageInstructions(e.target.value)}
                placeholder="Add due date or bank transfer instructions for the client..."
                rows={2}
                className="bg-background border-outline text-sm"
              />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={creatingStage}
              onClick={() => setStageModalOpen(false)}
              className="min-h-11"
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={creatingStage}
              onClick={handleCreateStage}
              className="min-h-11 gap-2"
            >
              {creatingStage && <Spinner className="size-4" />}
              <span>{creatingStage ? 'Creating...' : 'Create Transaction'}</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      </SectionStack>
    </PageContainer>
  );
}

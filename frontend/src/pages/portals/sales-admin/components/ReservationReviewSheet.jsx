import React, { useState, useEffect, useRef } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  FileCheck2,
  UserCheck,
  CreditCard,
  ExternalLink,
  Building2,
  Upload,
} from 'lucide-react';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from '@/components/ui/sheet';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Separator } from '@/components/ui/separator';
import { Spinner } from '@/components/ui/spinner';
import { formatPhpCurrency, salesAdminService } from '@/services/salesAdminService';
import { formatShortDate, getReviewStatusMeta } from './reservationStatusConfig';

function DetailRow({ label, value }) {
  return (
    <div className="flex flex-col gap-1 min-w-0">
      <span className="text-xs font-medium uppercase tracking-wider text-on-surface-variant">
        {label}
      </span>
      <span className="text-sm font-medium text-on-surface break-words">
        {value || '—'}
      </span>
    </div>
  );
}

export default function ReservationReviewSheet({
  transaction,
  open,
  onOpenChange,
  onReviewed,
}) {
  const [note, setNote] = useState('');
  const [invoiceRef, setInvoiceRef] = useState('');
  const [amountTransacted, setAmountTransacted] = useState('');
  const [receiptUrl, setReceiptUrl] = useState('');
  const [receiptName, setReceiptName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmRejectOpen, setConfirmRejectOpen] = useState(false);
  const receiptInputRef = useRef(null);

  useEffect(() => {
    if (transaction) {
      setNote(transaction.review_decision_reason || transaction.broker_note || '');
      setInvoiceRef(
        transaction.payment_reference_no && transaction.payment_reference_no !== '—'
          ? transaction.payment_reference_no
          : ''
      );
      setAmountTransacted(
        transaction.reservation_fee_amount ? String(transaction.reservation_fee_amount) : ''
      );
      setReceiptUrl(transaction.proof_of_payment_url || '');
      setReceiptName(transaction.proof_of_payment_name || '');
      setErrorMsg('');
    }
  }, [transaction]);

  if (!transaction) return null;

  const statusMeta = getReviewStatusMeta(transaction.review_status);

  const handleReceiptUpload = (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setErrorMsg('Receipt file must be 5 MB or smaller.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      setReceiptUrl(reader.result);
      setReceiptName(file.name);
      setErrorMsg('');
    };
    reader.readAsDataURL(file);
  };

  const handleDecision = async (decision) => {
    if ((decision === 'needs_revision' || decision === 'rejected') && note.trim().length < 5) {
      setErrorMsg('Please enter a clear reason (at least 5 characters) so the agent and client know what to fix.');
      return;
    }

    setErrorMsg('');
    setSubmitting(true);
    try {
      const updated = await salesAdminService.reviewTransaction(transaction.id, {
        decision,
        note: note.trim(),
        paymentReferenceNo: invoiceRef.trim(),
        reservationFeeAmount: Number(amountTransacted || 0),
        proofOfPaymentUrl: receiptUrl,
        proofOfPaymentName: receiptName,
      });
      setConfirmRejectOpen(false);
      if (onReviewed) {
        onReviewed(updated, decision);
      }
      onOpenChange(false);
    } catch (err) {
      setErrorMsg(err?.response?.data?.error || err.message || 'Unable to save review decision.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent
          side="right"
          className="w-full sm:max-w-2xl p-0 flex flex-col bg-background border-l border-outline"
        >
          <SheetHeader className="px-6 py-4 bg-surface border-b border-outline shrink-0">
            <div className="flex items-center justify-between gap-4 pr-8">
              <div className="min-w-0">
                <SheetTitle className="text-xl font-semibold text-on-surface truncate">
                  {transaction.client_name}
                </SheetTitle>
                <SheetDescription className="text-sm text-on-surface-variant truncate">
                  {transaction.property_title} · Submitted {formatShortDate(transaction.submitted_at)}
                </SheetDescription>
              </div>
              <span className="inline-flex items-center gap-2 text-xs font-semibold shrink-0">
                <span className={`size-2 rounded-full ${statusMeta.dotClass}`} aria-hidden="true" />
                <span className={statusMeta.textClass}>{statusMeta.label}</span>
              </span>
            </div>
          </SheetHeader>

          <div className="flex-1 overflow-y-auto p-6 flex flex-col gap-6">
            {errorMsg && (
              <Alert variant="destructive">
                <AlertDescription>{errorMsg}</AlertDescription>
              </Alert>
            )}

            {/* Payment Proof & Property Summary */}
            <Card className="bg-surface border border-outline rounded-xl shadow-xs">
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-semibold flex items-center gap-2">
                  <CreditCard className="size-4 text-primary" />
                  <span>Reservation Payment Proof</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                {transaction.review_status === 'approved' && (
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50/80 p-3 flex flex-col gap-1 text-xs text-emerald-900">
                    <div className="flex items-center gap-1.5 font-semibold">
                      <CheckCircle2 className="size-4 text-emerald-700 shrink-0" />
                      <span>
                        Verified by {transaction.reviewed_by_name || 'Sales Admin'}
                      </span>
                    </div>
                    {transaction.reviewed_at && (
                      <span className="text-emerald-800 tabular-nums">
                        {new Date(transaction.reviewed_at).toLocaleString('en-PH', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                          hour: 'numeric',
                          minute: '2-digit',
                        })}
                      </span>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="flex flex-col gap-1">
                    <Label htmlFor="sa-amount-transacted" className="text-xs font-medium uppercase tracking-wider text-on-surface-variant">
                      Amount Transacted (PHP)
                    </Label>
                    <Input
                      id="sa-amount-transacted"
                      type="number"
                      min="0"
                      step="any"
                      value={amountTransacted}
                      onChange={(e) => setAmountTransacted(e.target.value)}
                      placeholder="50000"
                      className="h-9 text-sm tabular-nums"
                    />
                  </div>
                  <DetailRow
                    label="Property Value"
                    value={formatPhpCurrency(transaction.property_value)}
                  />
                  <div className="flex flex-col gap-1">
                    <Label htmlFor="sa-invoice-ref" className="text-xs font-medium uppercase tracking-wider text-on-surface-variant">
                      Invoice Number
                    </Label>
                    <Input
                      id="sa-invoice-ref"
                      value={invoiceRef}
                      onChange={(e) => setInvoiceRef(e.target.value)}
                      placeholder="INV-2026-00142"
                      className="h-9 text-sm tabular-nums"
                    />
                  </div>
                </div>

                <Separator />

                <Input
                  ref={receiptInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  onChange={handleReceiptUpload}
                  className="sr-only"
                />

                {receiptUrl ? (
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-xs font-medium text-on-surface-variant truncate">
                        {receiptName || 'Uploaded Payment Receipt'}
                      </span>
                      <div className="flex items-center gap-3">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => receiptInputRef.current?.click()}
                          className="h-8 text-xs gap-1.5"
                        >
                          <Upload className="size-3.5" />
                          <span>Replace</span>
                        </Button>
                        <a
                          href={receiptUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                        >
                          <span>Open Full Image</span>
                          <ExternalLink className="size-3.5" />
                        </a>
                      </div>
                    </div>
                    <img
                      src={receiptUrl}
                      alt="Reservation payment proof"
                      className="w-full max-h-56 object-contain rounded-lg border border-outline bg-surface-variant"
                    />
                  </div>
                ) : (
                  <div className="flex flex-col gap-2">
                    <Alert>
                      <AlertDescription>
                        No payment receipt image has been attached to this reservation yet.
                      </AlertDescription>
                    </Alert>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => receiptInputRef.current?.click()}
                      className="min-h-10 gap-2 border-dashed"
                    >
                      <Upload className="size-4 text-primary" />
                      <span>Upload Receipt Screenshot</span>
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Client Identity & Civil Status */}
            <Card className="bg-surface border border-outline rounded-xl shadow-xs">
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-semibold flex items-center gap-2">
                  <UserCheck className="size-4 text-primary" />
                  <span>Client Identity &amp; Civil Status</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <DetailRow
                  label="Full Legal Name"
                  value={[
                    transaction.legal_first_name,
                    transaction.legal_middle_name,
                    transaction.legal_last_name,
                    transaction.suffix,
                  ]
                    .filter(Boolean)
                    .join(' ')}
                />
                <DetailRow label="Civil Status" value={transaction.civil_status} />
                <DetailRow label="Date of Birth" value={formatShortDate(transaction.date_of_birth)} />
                <DetailRow label="Nationality" value={transaction.nationality} />
                <DetailRow label="Email Address" value={transaction.client_email} />
                <DetailRow label="Mobile Number" value={transaction.client_phone} />
                {transaction.spouse_full_name && (
                  <DetailRow label="Spouse Name" value={transaction.spouse_full_name} />
                )}
              </CardContent>
            </Card>

            {/* Tax, IDs & Income */}
            <Card className="bg-surface border border-outline rounded-xl shadow-xs">
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-semibold flex items-center gap-2">
                  <FileCheck2 className="size-4 text-primary" />
                  <span>Tax IDs &amp; Source of Funds</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <DetailRow label="TIN" value={transaction.tin} />
                <DetailRow
                  label="Primary Government ID"
                  value={`${transaction.gov_id_type_1 || 'ID'} · ${transaction.gov_id_number_1 || '—'}`}
                />
                {transaction.gov_id_number_2 && (
                  <DetailRow
                    label="Secondary Government ID"
                    value={`${transaction.gov_id_type_2 || 'ID'} · ${transaction.gov_id_number_2}`}
                  />
                )}
                <DetailRow label="Occupation" value={transaction.occupation} />
                <DetailRow label="Employer" value={transaction.employer_name} />
                <DetailRow
                  label="Gross Monthly Income"
                  value={formatPhpCurrency(transaction.gross_monthly_income)}
                />
                <DetailRow label="Source of Funds" value={transaction.source_of_funds} />
                <DetailRow label="Permanent Address" value={transaction.permanent_address} />
              </CardContent>
            </Card>

            {/* Agent & Representative */}
            <Card className="bg-surface border border-outline rounded-xl shadow-xs">
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-semibold flex items-center gap-2">
                  <Building2 className="size-4 text-primary" />
                  <span>Assigned Agent &amp; Representative</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <DetailRow label="Assigned Agent" value={transaction.agent_name} />
                <DetailRow label="Property Location" value={transaction.property_location} />
                {transaction.representative_name && (
                  <>
                    <DetailRow label="Authorized Representative" value={transaction.representative_name} />
                    <DetailRow label="Representative Contact" value={transaction.representative_contact} />
                  </>
                )}
              </CardContent>
            </Card>

            {/* Review Decision Note */}
            <div className="flex flex-col gap-2">
              <Label htmlFor="review-decision-note" className="text-sm font-semibold text-on-surface">
                Review Note or Reason
              </Label>
              <Textarea
                id="review-decision-note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Write a clear note for the agent and client (required if requesting revision or rejecting)..."
                rows={3}
                className="bg-surface border-outline"
              />
            </div>
          </div>

          {/* Sticky Decision Footer */}
          <div className="px-6 py-4 bg-surface border-t border-outline flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={submitting}
                onClick={() => setConfirmRejectOpen(true)}
                className="h-11 border-red-200 text-red-600 hover:bg-red-50"
              >
                <XCircle className="size-4 mr-2" />
                <span>Reject</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={submitting}
                onClick={() => handleDecision('needs_revision')}
                className="h-11 border-amber-200 text-amber-700 hover:bg-amber-50"
              >
                <AlertTriangle className="size-4 mr-2" />
                <span>Request Revision</span>
              </Button>
            </div>

            <Button
              type="button"
              disabled={submitting}
              onClick={() => handleDecision('approved')}
              className="h-11 px-6 bg-primary hover:bg-primary-hover text-white"
            >
              {submitting ? (
                <Spinner className="size-4 mr-2" />
              ) : (
                <CheckCircle2 className="size-4 mr-2" />
              )}
              <span>Approve Reservation</span>
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      <Dialog open={confirmRejectOpen} onOpenChange={setConfirmRejectOpen}>
        <DialogContent className="bg-surface border-outline">
          <DialogHeader>
            <DialogTitle>Reject Reservation Transaction?</DialogTitle>
            <DialogDescription>
              This will mark {transaction.client_name}&apos;s reservation for {transaction.property_title} as rejected and notify the assigned agent.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setConfirmRejectOpen(false)}
              className="h-11"
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={submitting}
              onClick={() => handleDecision('rejected')}
              className="h-11"
            >
              {submitting ? <Spinner className="size-4 mr-2" /> : null}
              <span>Confirm Rejection</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

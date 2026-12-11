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
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Spinner } from '@/components/ui/spinner';
import { formatPhpCurrency, salesAdminService } from '@/services/salesAdminService';
import { formatShortDate, getReviewStatusMeta } from './reservationStatusConfig';

function DetailRow({ label, value, highlight = false, tabular = false }) {
  return (
    <div className="flex flex-col gap-0.5 min-w-0">
      <span className="text-xs font-medium text-on-surface-variant">
        {label}
      </span>
      <span
        className={`text-sm break-words ${
          highlight ? 'font-bold text-primary' : 'font-semibold text-on-surface'
        } ${tabular ? 'tabular-nums' : ''}`}
      >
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
  const [receiptList, setReceiptList] = useState([]);
  const [receiptLoadError, setReceiptLoadError] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmRejectOpen, setConfirmRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [refundNote, setRefundNote] = useState('');
  const [refundSubmitting, setRefundSubmitting] = useState(false);
  const receiptInputRef = useRef(null);

  useEffect(() => {
    if (transaction) {
      const existingNote = transaction.review_decision_reason || transaction.broker_note || '';
      setNote(existingNote);
      setRejectReason(existingNote);
      setRefundNote(transaction.refund_request?.decisionNote || '');
      setInvoiceRef(
        transaction.payment_reference_no && transaction.payment_reference_no !== '—'
          ? transaction.payment_reference_no
          : ''
      );
      setAmountTransacted(
        transaction.reservation_fee_amount ? String(transaction.reservation_fee_amount) : ''
      );
      const initialReceipts = Array.isArray(transaction.receipts) && transaction.receipts.length > 0
        ? transaction.receipts
        : transaction.proof_of_payment_url
        ? [
            {
              url: transaction.proof_of_payment_url,
              name: transaction.proof_of_payment_name || 'Uploaded Payment Receipt',
              paymentReferenceNo: transaction.payment_reference_no,
            },
          ]
        : [];
      setReceiptList(initialReceipts);
      setReceiptUrl(initialReceipts[0]?.url || '');
      setReceiptName(initialReceipts[0]?.name || '');
      setReceiptLoadError(false);
      setErrorMsg('');
    }
  }, [transaction]);

  if (!transaction) return null;

  const statusMeta = getReviewStatusMeta(transaction.review_status);

  const handleReceiptUpload = (event) => {
    const files = Array.from(event.target.files || []);
    event.target.value = '';
    if (files.length === 0) return;
    for (const file of files) {
      if (file.size > 5 * 1024 * 1024) {
        setErrorMsg(`"${file.name}" is larger than 5 MB. Each receipt file must be 5 MB or smaller.`);
        continue;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result !== 'string') return;
        const nextItem = {
          url: reader.result,
          name: file.name,
          paymentReferenceNo: invoiceRef.trim() || undefined,
          submittedAt: new Date().toISOString(),
        };
        setReceiptList((prev) => {
          const merged = [...prev, nextItem];
          setReceiptUrl(merged[0]?.url || '');
          setReceiptName(merged[0]?.name || '');
          return merged;
        });
        setReceiptLoadError(false);
        setErrorMsg('');
      };
      reader.readAsDataURL(file);
    }
  };

  const handleRemoveReceipt = (idx) => {
    setReceiptList((prev) => {
      const next = prev.filter((_, i) => i !== idx);
      setReceiptUrl(next[0]?.url || '');
      setReceiptName(next[0]?.name || '');
      return next;
    });
  };

  const handleDecision = async (decision, overrideNote) => {
    const finalNote = (overrideNote !== undefined ? overrideNote : note).trim();
    if ((decision === 'needs_revision' || decision === 'rejected') && finalNote.length < 5) {
      setErrorMsg('Please enter a clear reason (at least 5 characters) so the agent and client know what to fix.');
      return;
    }

    setErrorMsg('');
    setSubmitting(true);
    try {
      const sanitizedReceipts = receiptList
        .filter((r) => r && r.url)
        .map((r) => ({
          url: r.url,
          name: r.name || 'Payment Receipt',
          ...(r.paymentReferenceNo ? { paymentReferenceNo: String(r.paymentReferenceNo) } : {}),
          ...(r.amount ? { amount: Number(r.amount) } : {}),
          ...(r.submittedAt ? { submittedAt: String(r.submittedAt) } : {}),
        }));
      const updated = await salesAdminService.reviewTransaction(transaction.id, {
        decision,
        note: finalNote,
        paymentReferenceNo: invoiceRef.trim(),
        reservationFeeAmount: Number(amountTransacted || 0),
        proofOfPaymentUrl: sanitizedReceipts[0]?.url || receiptUrl || undefined,
        proofOfPaymentName: sanitizedReceipts[0]?.name || receiptName || undefined,
        receipts: sanitizedReceipts,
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

  const handleRefundDecision = async (decision) => {
    if (decision === 'declined' && refundNote.trim().length < 5) {
      setErrorMsg('Please enter a clear reason (at least 5 characters) when declining a refund request.');
      return;
    }
    setErrorMsg('');
    setRefundSubmitting(true);
    try {
      const updated = await salesAdminService.reviewRefund(transaction.id, {
        decision,
        note: refundNote.trim(),
      });
      if (onReviewed && updated) {
        onReviewed(updated, decision === 'approved' ? 'refund_approved' : 'refund_declined');
      }
    } catch (err) {
      setErrorMsg(err?.response?.data?.error || err.message || 'Unable to process refund decision.');
    } finally {
      setRefundSubmitting(false);
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent
          data-lenis-prevent="true"
          className="w-11/12 max-w-3xl max-h-[90svh] p-0 gap-0 flex flex-col overflow-hidden bg-background border border-outline"
        >
          <DialogHeader className="px-6 py-4 bg-surface border-b border-outline shrink-0">
            <div className="flex items-center justify-between gap-4 pr-8">
              <div className="min-w-0 text-left">
                <DialogTitle className="text-xl font-semibold text-on-surface truncate">
                  {transaction.client_name}
                </DialogTitle>
                <DialogDescription className="text-sm text-on-surface-variant truncate">
                  {transaction.property_title} · Submitted {formatShortDate(transaction.submitted_at)}
                </DialogDescription>
              </div>
              <span className="inline-flex items-center gap-2 text-xs font-semibold shrink-0">
                <span className={`size-2 rounded-full ${statusMeta.dotClass}`} aria-hidden="true" />
                <span className={statusMeta.textClass}>{statusMeta.label}</span>
              </span>
            </div>
          </DialogHeader>

          <div
            data-lenis-prevent="true"
            className="flex-1 min-h-0 overflow-y-auto overscroll-contain custom-scrollbar bg-surface divide-y divide-outline"
          >
            {/* 1. Property Details & Reservation Summary (Read-Only Preview) */}
            <section className="p-6 flex flex-col gap-4">
              <h3 className="text-sm font-semibold text-on-surface flex items-center gap-2">
                <Building2 className="size-4 text-primary shrink-0" aria-hidden="true" />
                <span>Property &amp; Reservation Summary</span>
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <DetailRow label="Property Name" value={transaction.property_title} />
                <DetailRow label="Property Type" value={transaction.property_type} />
                <DetailRow label="Location" value={transaction.property_location} />
                <DetailRow
                  label="Property Value"
                  value={formatPhpCurrency(transaction.property_value)}
                  tabular
                />
                <DetailRow
                  label="Amount Transacted"
                  value={formatPhpCurrency(
                    Number(amountTransacted || transaction.reservation_fee_amount || 0)
                  )}
                  highlight
                  tabular
                />
                <DetailRow
                  label="Payment Reference Number"
                  value={invoiceRef || transaction.payment_reference_no || '—'}
                  tabular
                />
                <DetailRow label="Assigned Agent" value={transaction.agent_name} />
                <DetailRow label="Payment Stage" value={transaction.stage_label || 'Reservation Fee'} />
              </div>
            </section>

            {/* 2. Payment Proof Receipts */}
            <section className="p-6 flex flex-col gap-4">
              <h3 className="text-sm font-semibold text-on-surface flex items-center gap-2">
                <CreditCard className="size-4 text-primary shrink-0" aria-hidden="true" />
                <span>Reservation Payment Proof</span>
              </h3>

              {transaction.review_status !== 'approved' && (
                <div
                  className={`rounded-lg border p-3 flex items-center gap-2 text-xs ${
                    receiptUrl
                      ? 'border-emerald-200 bg-emerald-50/70 text-emerald-900'
                      : 'border-amber-200 bg-amber-50/80 text-amber-900'
                  }`}
                >
                  {receiptUrl ? (
                    <CheckCircle2 className="size-4 text-emerald-700 shrink-0" />
                  ) : (
                    <AlertTriangle className="size-4 text-amber-700 shrink-0" />
                  )}
                  <span className="font-medium">
                    {receiptUrl
                      ? `Receipt uploaded (${invoiceRef || 'Ref pending'}) — ready for verification.`
                      : 'Client has not uploaded a receipt screenshot yet.'}
                  </span>
                </div>
              )}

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

              <Input
                ref={receiptInputRef}
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp,application/pdf"
                onChange={handleReceiptUpload}
                className="sr-only"
              />

              {receiptList.length > 0 ? (
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-xs font-semibold text-on-surface">
                      {receiptList.length === 1
                        ? '1 Payment Receipt Attached'
                        : `${receiptList.length} Payment Receipts Attached`}
                    </span>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => receiptInputRef.current?.click()}
                      className="h-9 text-xs gap-1.5"
                    >
                      <Upload className="size-3.5" />
                      <span>Add Receipts</span>
                    </Button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {receiptList.map((item, idx) => {
                      const isPdf =
                        String(item.url).startsWith('data:application/pdf') ||
                        String(item.url).toLowerCase().endsWith('.pdf');
                      return (
                        <div
                          key={`${item.name || 'receipt'}-${idx}`}
                          className="rounded-lg border border-outline bg-background p-2.5 flex flex-col gap-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-medium text-on-surface truncate">
                              {item.name || `Receipt ${idx + 1}`}
                            </span>
                            <div className="flex items-center gap-2 shrink-0">
                              <a
                                href={item.url}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                              >
                                <span>Open</span>
                                <ExternalLink className="size-3" />
                              </a>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                aria-label={`Remove ${item.name || `receipt ${idx + 1}`}`}
                                onClick={() => handleRemoveReceipt(idx)}
                                className="size-7 text-on-surface-variant hover:text-destructive"
                              >
                                <Trash2 className="size-3.5" />
                              </Button>
                            </div>
                          </div>
                          {isPdf ? (
                            <iframe
                              title={`Reservation payment receipt PDF ${idx + 1}`}
                              src={item.url}
                              className="w-full h-44 rounded-md border border-outline bg-surface"
                            />
                          ) : receiptLoadError ? (
                            <Alert>
                              <AlertDescription className="text-xs">
                                Unable to preview inline. Click &ldquo;Open&rdquo; above.
                              </AlertDescription>
                            </Alert>
                          ) : (
                            <img
                              src={item.url}
                              alt={item.name || `Reservation payment proof ${idx + 1}`}
                              onError={() => setReceiptLoadError(true)}
                              className="w-full h-44 object-contain rounded-md border border-outline bg-surface"
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  <p className="text-xs text-on-surface-variant">
                    No payment receipt image has been attached to this reservation yet.
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => receiptInputRef.current?.click()}
                    className="w-fit min-h-10 gap-2 border-dashed"
                  >
                    <Upload className="size-4 text-primary" />
                    <span>Upload Receipt Screenshots</span>
                  </Button>
                </div>
              )}
            </section>

            {/* 3. Client Refund Request (if submitted) */}
            {transaction.refund_request && (
              <section className="p-6 flex flex-col gap-4 bg-amber-50/30">
                <h3 className="text-sm font-semibold flex items-center gap-2 text-amber-900">
                  <RotateCcw className="size-4 text-amber-700 shrink-0" aria-hidden="true" />
                  <span>
                    Client Refund Request ·{' '}
                    {transaction.refund_request.status === 'approved'
                      ? 'Approved'
                      : transaction.refund_request.status === 'declined'
                      ? 'Declined'
                      : 'Pending Decision'}
                  </span>
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <DetailRow
                    label="Requested Refund Amount"
                    value={formatPhpCurrency(transaction.refund_request.amount)}
                    tabular
                  />
                  <DetailRow label="Payout Channel" value={transaction.refund_request.payoutMethod} />
                  <DetailRow label="Account Name" value={transaction.refund_request.accountName} />
                  <DetailRow label="Account Number" value={transaction.refund_request.accountNumber} tabular />
                </div>
                <DetailRow label="Client Reason" value={transaction.refund_request.reason} />
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="sa-refund-note" className="text-xs font-medium">
                    Refund Decision Note (required when declining)
                  </Label>
                  <Textarea
                    id="sa-refund-note"
                    value={refundNote}
                    onChange={(e) => setRefundNote(e.target.value)}
                    placeholder="Add refund processing timeline or reason for declining..."
                    rows={2}
                    className="bg-surface border-outline text-sm"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={refundSubmitting}
                    onClick={() => handleRefundDecision('declined')}
                    className="min-h-10 border-red-200 text-red-600 hover:bg-red-50"
                  >
                    <span>Decline Refund</span>
                  </Button>
                  <Button
                    type="button"
                    disabled={refundSubmitting}
                    onClick={() => handleRefundDecision('approved')}
                    className="min-h-10"
                  >
                    {refundSubmitting && <Spinner className="size-4 mr-1.5" />}
                    <span>Approve Refund</span>
                  </Button>
                </div>
              </section>
            )}

            {/* 4. Client Identity & Civil Status */}
            <section className="p-6 flex flex-col gap-4">
              <h3 className="text-sm font-semibold text-on-surface flex items-center gap-2">
                <UserCheck className="size-4 text-primary shrink-0" aria-hidden="true" />
                <span>Client Identity &amp; Civil Status</span>
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                <DetailRow label="Date of Birth" value={formatShortDate(transaction.date_of_birth)} tabular />
                <DetailRow label="Nationality" value={transaction.nationality} />
                <DetailRow label="Email Address" value={transaction.client_email} />
                <DetailRow label="Mobile Number" value={transaction.client_phone} tabular />
                {transaction.spouse_full_name && (
                  <DetailRow label="Spouse Name" value={transaction.spouse_full_name} />
                )}
              </div>
            </section>

            {/* 5. Tax, IDs & Income */}
            <section className="p-6 flex flex-col gap-4">
              <h3 className="text-sm font-semibold text-on-surface flex items-center gap-2">
                <FileCheck2 className="size-4 text-primary shrink-0" aria-hidden="true" />
                <span>Tax IDs &amp; Source of Funds</span>
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <DetailRow label="TIN" value={transaction.tin} tabular />
                <DetailRow
                  label="Primary Government ID"
                  value={`${transaction.gov_id_type_1 || 'ID'} · ${transaction.gov_id_number_1 || '—'}`}
                  tabular
                />
                {transaction.gov_id_number_2 && (
                  <DetailRow
                    label="Secondary Government ID"
                    value={`${transaction.gov_id_type_2 || 'ID'} · ${transaction.gov_id_number_2}`}
                    tabular
                  />
                )}
                <DetailRow label="Occupation" value={transaction.occupation} />
                <DetailRow label="Employer" value={transaction.employer_name} />
                <DetailRow
                  label="Gross Monthly Income"
                  value={formatPhpCurrency(transaction.gross_monthly_income)}
                  tabular
                />
                <DetailRow label="Source of Funds" value={transaction.source_of_funds} />
                <DetailRow label="Permanent Address" value={transaction.permanent_address} />
                {transaction.representative_name && (
                  <>
                    <DetailRow label="Authorized Representative" value={transaction.representative_name} />
                    <DetailRow label="Representative Contact" value={transaction.representative_contact} tabular />
                  </>
                )}
              </div>
            </section>
          </div>

          {/* Sticky Decision Footer */}
          <div className="px-6 py-4 bg-surface border-t border-outline flex flex-col gap-3 shrink-0">
            {errorMsg && (
              <Alert variant="destructive">
                <AlertDescription className="text-xs">{errorMsg}</AlertDescription>
              </Alert>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={submitting}
                onClick={() => {
                  setErrorMsg('');
                  setConfirmRejectOpen(true);
                }}
                className="h-11 border-red-200 text-red-600 hover:bg-red-50"
              >
                <XCircle className="size-4 mr-2" />
                <span>Reject</span>
              </Button>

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
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={confirmRejectOpen} onOpenChange={setConfirmRejectOpen}>
        <DialogContent className="bg-surface border-outline">
          <DialogHeader>
            <DialogTitle>Reject Reservation Transaction?</DialogTitle>
            <DialogDescription>
              This will mark {transaction.client_name}&apos;s {transaction.stage_label || 'reservation'} for {transaction.property_title} as rejected and notify the client and team.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2 py-1">
            {errorMsg && (
              <Alert variant="destructive">
                <AlertDescription className="text-xs">{errorMsg}</AlertDescription>
              </Alert>
            )}
            <Label htmlFor="sa-reject-reason" className="text-xs font-medium">
              Rejection Reason (required, at least 5 characters)
            </Label>
            <Textarea
              id="sa-reject-reason"
              value={rejectReason}
              onChange={(e) => {
                setRejectReason(e.target.value);
                setNote(e.target.value);
              }}
              placeholder="Explain why this payment receipt is being rejected..."
              rows={3}
              className="bg-background border-outline text-sm"
            />
          </div>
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
              disabled={submitting || rejectReason.trim().length < 5}
              onClick={() => handleDecision('rejected', rejectReason)}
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

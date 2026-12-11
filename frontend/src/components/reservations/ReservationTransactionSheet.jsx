import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookmarkCheck,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  FileCheck2,
  Mail,
  Phone,
  Receipt,
  RotateCcw,
  ShieldCheck,
  User,
} from 'lucide-react';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/toast';
import TransactionStatusTracker, {
  resolveReservationStage,
} from '@/components/inquiries/TransactionStatusTracker';
import MarkSoldModal from '@/components/properties/MarkSoldModal';
import ReservationInvoiceModal from './ReservationInvoiceModal';
import { inquiryService } from '@/services/inquiryService';
import propertyService from '@/services/propertyService';

const REVIEW_BADGE = {
  approved: { label: 'Broker Approved', variant: 'success' },
  needs_revision: { label: 'Needs Revision', variant: 'destructive' },
  pending_review: { label: 'Pending Review', variant: 'secondary' },
};

export function getReservationStageMeta(inquiry = null, reservationKyc = null) {
  if (!inquiry && !reservationKyc) return null;
  const kyc = reservationKyc || inquiry?.reservationKyc || null;
  const statusUpper = String(inquiry?.status || '').toUpperCase();
  const msgs = Array.isArray(inquiry?.messages) ? inquiry.messages : [];
  const hasChatReservation = msgs.some((m) =>
    (Array.isArray(m?.attachments) ? m.attachments : []).some(
      (a) =>
        a?.type === 'reservation_invoice' ||
        ((a?.type === 'inquiry_form' ||
          a?.type === 'inquiry_form_submission' ||
          a?.type === 'inquiry_form_approval') &&
          a?.formType === 'reservation')
    )
  );
  const hasReservation =
    statusUpper === 'RESERVED' ||
    hasChatReservation ||
    Boolean(kyc?.reviewStatus || kyc?.review_status || kyc?.legalFirstName || kyc?.legal_first_name);

  if (!hasReservation) return null;

  const { activeIndex, reviewBadge } = resolveReservationStage(inquiry || {}, kyc);
  if (activeIndex >= 3) {
    return {
      stage: 'completed',
      step: 4,
      label: 'Reserved & Closed',
      className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    };
  }
  if (reviewBadge === 'Approved') {
    return {
      stage: 'approved',
      step: 3,
      label: 'Reservation Approved',
      className: 'bg-tertiary-container text-on-tertiary-container border-primary/30',
    };
  }
  if (reviewBadge === 'Rejected') {
    return {
      stage: 'needs_revision',
      step: 3,
      label: 'Needs Revision',
      className: 'bg-red-50 text-red-700 border-red-200',
    };
  }
  if (activeIndex >= 2) {
    return {
      stage: 'review',
      step: 3,
      label: 'In Broker Review',
      className: 'bg-amber-50 text-amber-800 border-amber-200',
    };
  }
  if (activeIndex >= 1) {
    return {
      stage: 'kyc_submitted',
      step: 2,
      label: 'KYC Submitted',
      className: 'bg-blue-50 text-blue-700 border-blue-200',
    };
  }
  return {
    stage: 'initiated',
    step: 1,
    label: 'Reservation Initiated',
    className: 'bg-surface-variant text-on-surface border-outline',
  };
}

export default function ReservationTransactionSheet({
  open = false,
  onOpenChange,
  inquiry = null,
  appointment = null,
  role = 'broker',
  onUpdated,
}) {
  const { toast } = useToast();
  const [brokerNote, setBrokerNote] = useState('');
  const [reviewing, setReviewing] = useState(false);
  const [reserving, setReserving] = useState(false);
  const [markSoldOpen, setMarkSoldOpen] = useState(false);
  const [invoiceModalOpen, setInvoiceModalOpen] = useState(false);

  const kyc = inquiry?.reservationKyc || null;
  const reviewStatus = kyc?.reviewStatus || kyc?.review_status || '';
  const isBroker = role === 'broker';
  const isStaff = role === 'broker' || role === 'agent';

  useEffect(() => {
    setBrokerNote(kyc?.brokerNote || kyc?.broker_note || '');
  }, [inquiry?.id, kyc?.brokerNote, kyc?.broker_note]);

  if (!inquiry && !appointment) return null;

  const clientName =
    [kyc?.legalFirstName, kyc?.legalLastName].filter(Boolean).join(' ').trim() ||
    inquiry?.client_name ||
    appointment?.client_name ||
    'Client';
  const clientEmail = inquiry?.client_email || appointment?.client_email || '';
  const clientPhone = inquiry?.client_phone || appointment?.client_phone || '';
  const propertyId = inquiry?.property_id || appointment?.property_id || '';
  const propertyTitle =
    inquiry?.property_title || appointment?.property_title || 'Property Reservation';
  const propertyPrice = inquiry?.property_price || '';
  const refCode = inquiry?.reference_code || (inquiry?.id ? `INQ-${String(inquiry.id).slice(0, 6).toUpperCase()}` : '');
  const stageMeta = getReservationStageMeta(inquiry, kyc);
  const reviewBadge = REVIEW_BADGE[reviewStatus] || null;
  const inquiryPath =
    role === 'broker'
      ? `/broker/inquiries/${inquiry?.id}`
      : role === 'agent'
        ? `/agent/inquiries/${inquiry?.id}`
        : `/client/inquiries`;

  const handleReview = async (nextStatus) => {
    if (!inquiry?.id || reviewing) return;
    if (nextStatus === 'needs_revision' && !brokerNote.trim()) {
      toast({
        title: 'Broker note required',
        description: 'Add a brief note explaining what needs revision before submitting.',
        variant: 'destructive',
      });
      return;
    }

    setReviewing(true);
    try {
      await inquiryService.reviewReservationKyc(inquiry.id, {
        status: nextStatus,
        brokerNote: brokerNote.trim(),
      });
      toast({
        title: nextStatus === 'approved' ? 'Reservation Approved' : 'Revision Requested',
        description:
          nextStatus === 'approved'
            ? `Approved reservation package for ${clientName}.`
            : `Sent revision request for ${clientName}.`,
      });
      onUpdated?.();
    } catch (err) {
      toast({
        title: 'Review update failed',
        description: err?.response?.data?.error || err?.message || 'Unable to save review decision.',
        variant: 'destructive',
      });
    } finally {
      setReviewing(false);
    }
  };

  const handleReserveProperty = async () => {
    if (!propertyId || reserving) return;
    setReserving(true);
    try {
      await propertyService.reserveProperty(propertyId);
      toast({
        title: 'Property Reserved & Pulled Off Market',
        description: `"${propertyTitle}" is now marked Reserved and removed from public listings.`,
      });
      onUpdated?.();
    } catch (err) {
      toast({
        title: 'Could not reserve property',
        description: err?.response?.data?.error || err?.message || 'Unable to reserve listing.',
        variant: 'destructive',
      });
    } finally {
      setReserving(false);
    }
  };

  const markSoldProperty = propertyId
    ? {
        id: propertyId,
        title: propertyTitle,
        price: propertyPrice,
        client_name: clientName,
      }
    : null;

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent
          side="right"
          data-testid="reservation-transaction-sheet"
          className="w-full sm:max-w-xl bg-surface border-l border-outline overflow-y-auto p-6 flex flex-col gap-5 font-sans"
        >
          <SheetHeader className="space-y-2 pr-6">
            <div className="flex items-center gap-2 flex-wrap">
              <div className="size-9 rounded-lg bg-tertiary-container text-primary flex items-center justify-center shrink-0">
                <BookmarkCheck className="size-4" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <SheetTitle className="text-lg font-bold text-on-surface truncate">
                  Reservation Transaction
                </SheetTitle>
                <SheetDescription className="text-xs text-on-surface-variant truncate">
                  {propertyTitle}
                  {refCode ? ` · ${refCode}` : ''}
                </SheetDescription>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap pt-1">
              {stageMeta && (
                <Badge variant="outline" className={`text-xs font-semibold ${stageMeta.className}`}>
                  Step {stageMeta.step} of 4 · {stageMeta.label}
                </Badge>
              )}
              {reviewBadge && (
                <Badge variant={reviewBadge.variant} className="text-xs">
                  {reviewBadge.label}
                </Badge>
              )}
            </div>
          </SheetHeader>

          <Separator className="bg-outline" />

          {/* 4-Stage Reservation Progress Stepper */}
          {inquiry && (
            <TransactionStatusTracker
              inquiry={inquiry}
              appointments={appointment ? [appointment] : []}
              reservationKyc={kyc}
              viewerRole={role}
              defaultExpanded
            />
          )}

          {/* Linked Appointment Strip */}
          {appointment && (
            <div className="rounded-xl border border-outline bg-background p-4 flex flex-col gap-2 text-xs">
              <span className="font-semibold uppercase tracking-wider text-on-surface-variant">
                Linked Viewing Schedule
              </span>
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="flex items-center gap-2 font-semibold text-on-surface tabular-nums">
                  <Calendar className="size-4 text-primary shrink-0" aria-hidden="true" />
                  <span>
                    {appointment.appointment_date} at {appointment.appointment_time}
                  </span>
                </span>
                <Badge variant="outline" className="text-xs">
                  {appointment.appointment_type || 'Site Visit'}
                </Badge>
              </div>
              {appointment.notes && (
                <p className="text-xs text-on-surface-variant leading-relaxed">
                  {appointment.notes}
                </p>
              )}
            </div>
          )}

          {/* Buyer & Property Reservation Ledger */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-xl border border-outline bg-background p-4 flex flex-col gap-2 text-xs">
              <span className="font-semibold uppercase tracking-wider text-on-surface-variant">
                Buyer Profile
              </span>
              <div className="flex items-center gap-2 text-sm font-semibold text-on-surface">
                <User className="size-4 text-primary shrink-0" aria-hidden="true" />
                <span className="truncate">{clientName}</span>
              </div>
              {clientEmail && (
                <div className="flex items-center gap-2 text-on-surface-variant">
                  <Mail className="size-3.5 text-primary shrink-0" aria-hidden="true" />
                  <span className="truncate">{clientEmail}</span>
                </div>
              )}
              {clientPhone && (
                <div className="flex items-center gap-2 text-on-surface-variant tabular-nums">
                  <Phone className="size-3.5 text-primary shrink-0" aria-hidden="true" />
                  <span>{clientPhone}</span>
                </div>
              )}
            </div>

            <div className="rounded-xl border border-outline bg-background p-4 flex flex-col gap-2 text-xs">
              <span className="font-semibold uppercase tracking-wider text-on-surface-variant">
                Property &amp; Compliance
              </span>
              <div className="flex items-start gap-2 text-sm font-semibold text-on-surface">
                <Building2 className="size-4 text-primary shrink-0 mt-0.5" aria-hidden="true" />
                <span className="line-clamp-2">{propertyTitle}</span>
              </div>
              {propertyPrice && (
                <p className="text-sm font-bold text-primary tabular-nums">{propertyPrice}</p>
              )}
              <div className="flex items-center gap-1.5 text-on-surface-variant">
                <FileCheck2 className="size-3.5 text-primary shrink-0" aria-hidden="true" />
                <span>
                  {kyc
                    ? `KYC: ${kyc.civilStatus || kyc.civil_status || 'Submitted'} · ${kyc.sourceOfFunds || kyc.source_of_funds || 'Verified'}`
                    : 'Awaiting buyer KYC submission'}
                </span>
              </div>
            </div>
          </div>

          {!isBroker && (kyc?.brokerNote || kyc?.broker_note) && (
            <Alert className="border-outline bg-background">
              <AlertDescription className="text-xs leading-relaxed">
                <strong>Broker Note:</strong> {kyc.brokerNote || kyc.broker_note}
              </AlertDescription>
            </Alert>
          )}

          {/* Stage 3: Broker Review Controls */}
          {isBroker && kyc && (
            <div
              className="rounded-xl border border-outline bg-background p-4 flex flex-col gap-3"
              data-testid="reservation-tx-broker-review"
            >
              <div className="flex items-center gap-2">
                <ShieldCheck className="size-4 text-primary shrink-0" aria-hidden="true" />
                <span className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                  Broker Compliance Decision
                </span>
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="reservation-tx-broker-note" className="text-xs font-medium">
                  Review Note (required when requesting revision)
                </Label>
                <Textarea
                  id="reservation-tx-broker-note"
                  value={brokerNote}
                  onChange={(e) => setBrokerNote(e.target.value)}
                  placeholder="Add compliance remarks or missing document notes..."
                  rows={2}
                  className="text-sm resize-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  disabled={reviewing}
                  onClick={() => handleReview('approved')}
                  className="min-h-11 flex-1 text-sm"
                >
                  {reviewing ? (
                    <Spinner className="size-4 mr-1.5" />
                  ) : (
                    <CheckCircle2 data-icon="inline-start" />
                  )}
                  <span>Approve Reservation</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={reviewing}
                  onClick={() => handleReview('needs_revision')}
                  className="min-h-11 text-sm"
                >
                  <RotateCcw data-icon="inline-start" />
                  <span>Request Revision</span>
                </Button>
              </div>
            </div>
          )}

          {/* Stage 4: Finalization & Quick Navigation */}
          {isBroker && propertyId && (
            <Alert className={reviewStatus === 'approved' ? 'border-emerald-200 bg-emerald-50/70' : 'border-outline bg-background'}>
              <AlertDescription className="text-xs leading-relaxed">
                {reviewStatus === 'approved'
                  ? 'Payment receipt confirmed by Sales Admin. You can now reserve this property and pull it off the public market.'
                  : 'Waiting for Sales Admin to confirm the payment receipt before you can reserve and pull this property off the market.'}
              </AlertDescription>
            </Alert>
          )}

          <div className="mt-auto pt-4 border-t border-outline flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {kyc && (
                <Button
                  type="button"
                  variant={role === 'client' && reviewStatus !== 'approved' ? 'default' : 'outline'}
                  onClick={() => setInvoiceModalOpen(true)}
                  className="min-h-11 text-xs font-semibold gap-1.5"
                >
                  <Receipt className="size-3.5" aria-hidden="true" />
                  <span>
                    {role === 'client' && reviewStatus !== 'approved'
                      ? 'Invoice & Upload Receipt'
                      : 'View Invoice'}
                  </span>
                </Button>
              )}
              {isStaff && propertyId && (
                <>
                  <Button
                    type="button"
                    variant={isBroker && reviewStatus === 'approved' ? 'default' : 'outline'}
                    disabled={reserving || (isBroker && reviewStatus !== 'approved')}
                    title={
                      isBroker && reviewStatus !== 'approved'
                        ? 'Waiting for Sales Admin to confirm the payment receipt.'
                        : undefined
                    }
                    onClick={handleReserveProperty}
                    className="min-h-11 text-xs font-semibold"
                  >
                    {reserving ? (
                      <Spinner className="size-3.5 mr-1.5" />
                    ) : (
                      <Clock className="size-3.5 mr-1.5" aria-hidden="true" />
                    )}
                    <span>Reserve &amp; Pull Off Market</span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setMarkSoldOpen(true)}
                    className="min-h-11 text-xs font-semibold"
                  >
                    <CheckCircle2 className="size-3.5 mr-1.5 text-primary" aria-hidden="true" />
                    <span>Mark Sold</span>
                  </Button>
                </>
              )}
            </div>

            {inquiry?.id && (
              <Button
                asChild
                variant={isBroker && (kyc || reviewStatus === 'approved') ? 'outline' : 'default'}
                className="min-h-11 text-xs font-semibold"
              >
                <Link to={inquiryPath}>
                  <span>Open Inquiry</span>
                  <ArrowRight data-icon="inline-end" />
                </Link>
              </Button>
            )}
          </div>
        </SheetContent>
      </Sheet>

      <ReservationInvoiceModal
        open={invoiceModalOpen}
        onOpenChange={setInvoiceModalOpen}
        inquiry={inquiry}
        kyc={kyc}
        viewerRole={role}
        onReceiptSubmitted={async (receiptData) => {
          if (inquiry?.id && inquiryService.addMessage && receiptData?.paymentReferenceNo) {
            const reqId = `rcpt-${receiptData.invoiceNumber || inquiry.id}-${Date.now()}`;
            await inquiryService.addMessage(
              inquiry.id,
              `Uploaded payment receipt (${receiptData.paymentReferenceNo}).`,
              reqId,
              [
                {
                  type: 'reservation_invoice_receipt',
                  id: reqId,
                  ...receiptData,
                },
              ]
            );
          }
          onUpdated?.();
        }}
      />

      <MarkSoldModal
        isOpen={markSoldOpen}
        onClose={() => setMarkSoldOpen(false)}
        property={markSoldProperty}
        onSuccess={() => {
          setMarkSoldOpen(false);
          toast({
            title: 'Sale Recorded',
            description: `"${propertyTitle}" marked as Sold.`,
          });
          onUpdated?.();
        }}
      />
    </>
  );
}

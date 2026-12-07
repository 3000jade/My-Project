import React, { useState } from 'react';
import {
  BookmarkCheck,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  FileCheck2,
  Loader2,
  XCircle,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

const RESERVATION_STEPS = [
  {
    key: 'initiated',
    label: 'Reservation Initiated',
    icon: BookmarkCheck,
    defaultDetail: 'Reservation form shared with client.',
  },
  {
    key: 'kyc_submitted',
    label: 'KYC & Details Submitted',
    icon: FileCheck2,
    defaultDetail: 'Buyer KYC details and verified ID received.',
  },
  {
    key: 'review',
    label: 'Broker / Sales Admin Review',
    icon: Clock,
    defaultDetail: 'Reservation package under compliance review.',
  },
  {
    key: 'completed',
    label: 'Completed / Closed',
    icon: CheckCircle2,
    defaultDetail: 'Reservation finalized and inquiry closed.',
  },
];

export function resolveApprovalBadge(statusValue) {
  const s = String(statusValue || '').toLowerCase();
  if (!s) return null;
  if (s === 'approved' || s === 'confirmed' || s === 'completed') {
    return 'Approved';
  }
  if (s === 'rejected' || s === 'cancelled' || s === 'needs_revision' || s === 'declined') {
    return 'Rejected';
  }
  if (s.includes('pending')) {
    return 'Pending Review';
  }
  return null;
}

export function resolveInquiryTransactionType(
  inquiry = {},
  appointments = [],
  reservationKyc = null
) {
  const status = String(inquiry?.status || '').toUpperCase();
  const messages = Array.isArray(inquiry?.messages) ? inquiry.messages : [];

  let hasScheduleForm = false;
  let hasReservationForm = false;

  messages.forEach((m) => {
    const atts = Array.isArray(m?.attachments) ? m.attachments : [];
    atts.forEach((a) => {
      if (a?.type === 'inquiry_form' || a?.type === 'inquiry_form_submission') {
        if (a.formType === 'reservation') hasReservationForm = true;
        if (a.formType === 'schedule') hasScheduleForm = true;
      }
    });
  });

  if (
    status === 'RESERVED' ||
    Boolean(reservationKyc?.reviewStatus) ||
    hasReservationForm
  ) {
    return 'reservation';
  }

  if (
    status === 'SCHEDULED' ||
    Boolean(inquiry?.preferred_date) ||
    (Array.isArray(appointments) && appointments.length > 0) ||
    hasScheduleForm
  ) {
    return 'schedule';
  }

  return 'general';
}

export function resolveReservationStage(inquiry = {}, reservationKyc = null) {
  const status = String(inquiry?.status || '').toUpperCase();
  const messages = Array.isArray(inquiry?.messages) ? inquiry.messages : [];

  let hasReservationSubmission = false;
  messages.forEach((m) => {
    const atts = Array.isArray(m?.attachments) ? m.attachments : [];
    atts.forEach((a) => {
      if (a?.type === 'inquiry_form_submission' && a.formType === 'reservation') {
        hasReservationSubmission = true;
      }
    });
  });

  const reviewBadge = resolveApprovalBadge(reservationKyc?.reviewStatus);
  const isClosed = status === 'RESOLVED' || status === 'CLOSED';
  const hasKycSubmitted =
    hasReservationSubmission || Boolean(reservationKyc?.reviewStatus) || status === 'RESERVED';

  let activeIndex = 0;
  let activeBadge = 'In Progress';
  let activeDetail = RESERVATION_STEPS[0].defaultDetail;

  if (isClosed) {
    activeIndex = 3;
    activeBadge = 'Completed';
    activeDetail = inquiry?.closure_reason || 'Reservation transaction completed.';
  } else if (reviewBadge) {
    activeIndex = 2;
    activeBadge = reviewBadge;
    if (reviewBadge === 'Rejected') {
      activeDetail =
        reservationKyc?.brokerNote ||
        'Reservation was rejected or needs revision. Please review the notes and resubmit.';
    } else if (reviewBadge === 'Approved') {
      activeDetail = 'Reservation and KYC approved by Broker / Sales Admin.';
    } else {
      activeDetail = 'Reservation details submitted and awaiting Broker / Sales Admin review.';
    }
  } else if (hasKycSubmitted) {
    activeIndex = 2;
    activeBadge = 'Pending Review';
    activeDetail = 'Reservation details submitted and awaiting Broker / Sales Admin review.';
  } else {
    activeIndex = 0;
    activeBadge = 'In Progress';
    activeDetail = 'Reservation form shared — awaiting client KYC & ID upload.';
  }

  return {
    activeIndex,
    activeBadge,
    activeDetail,
    isClosed,
    reviewBadge,
  };
}

function getBadgeStyle(badgeLabel) {
  if (badgeLabel === 'Approved' || badgeLabel === 'Completed') {
    return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  }
  if (badgeLabel === 'Rejected') {
    return 'bg-red-50 text-red-700 border-red-200';
  }
  if (badgeLabel === 'Pending Review') {
    return 'bg-amber-50 text-amber-800 border-amber-200';
  }
  return 'bg-surface text-primary border-primary/30';
}

export default function TransactionStatusTracker({
  inquiry,
  appointments = [],
  reservationKyc = null,
  loading = false,
  collapsible = false,
  defaultExpanded = true,
}) {
  const [expanded, setExpanded] = useState(defaultExpanded);

  if (!inquiry) return null;

  const txType = resolveInquiryTransactionType(inquiry, appointments, reservationKyc);
  if (txType !== 'reservation') {
    return null;
  }

  const { activeIndex, activeBadge, activeDetail, isClosed } = resolveReservationStage(
    inquiry,
    reservationKyc
  );
  const currentStep = RESERVATION_STEPS[activeIndex] || RESERVATION_STEPS[0];
  const CurrentStepIcon = currentStep.icon;
  const isActiveRejected = activeBadge === 'Rejected';

  return (
    <div className="rounded-xl border border-outline bg-background p-4 flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant truncate">
            Reservation Status
          </p>
          {loading && (
            <Loader2 className="size-3.5 text-primary motion-safe:animate-spin shrink-0" />
          )}
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <Badge
            variant="outline"
            className="text-xs bg-teal-50 text-primary border-primary/30 normal-case tracking-normal tabular-nums"
          >
            Step {activeIndex + 1} of {RESERVATION_STEPS.length}
          </Badge>
          {collapsible && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setExpanded((prev) => !prev)}
              aria-label={expanded ? 'Collapse reservation status' : 'Expand reservation status'}
              className="size-8"
            >
              {expanded ? (
                <ChevronUp className="size-4 text-on-surface-variant" />
              ) : (
                <ChevronDown className="size-4 text-on-surface-variant" />
              )}
            </Button>
          )}
        </div>
      </div>

      {!expanded ? (
        <div
          className={`rounded-lg border px-3 py-2 flex items-center justify-between gap-2 ${
            isActiveRejected
              ? 'border-red-200 bg-red-50/70'
              : 'border-primary/30 bg-teal-50/70'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <CurrentStepIcon
              className={`size-4 shrink-0 ${
                isActiveRejected ? 'text-red-600' : 'text-primary'
              }`}
              aria-hidden="true"
            />
            <span className="text-xs font-semibold text-on-surface truncate">
              {currentStep.label}
            </span>
          </div>
          <Badge
            variant="outline"
            className={`text-xs shrink-0 normal-case tracking-normal ${getBadgeStyle(activeBadge)}`}
          >
            {activeBadge}
          </Badge>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {RESERVATION_STEPS.map((step, idx) => {
            const StepIcon = step.icon;
            const isStepCompleted = idx < activeIndex || (isClosed && idx === activeIndex);
            const isStepActive = !isClosed && idx === activeIndex;
            const isStepRejected = isStepActive && isActiveRejected;
            const badgeToDisplay = isStepActive
              ? activeBadge
              : isClosed && idx === activeIndex
                ? 'Completed'
                : null;

            return (
              <div
                key={step.key}
                className={`flex items-start gap-3 text-sm transition-colors ${
                  isStepActive
                    ? isStepRejected
                      ? 'rounded-lg border border-red-200 bg-red-50/70 px-3 py-2.5'
                      : 'rounded-lg border border-primary/35 bg-teal-50/70 px-3 py-2.5'
                    : 'px-1 py-1'
                }`}
              >
                <div className="flex flex-col items-center pt-0.5 shrink-0">
                  {isStepRejected ? (
                    <span className="size-7 rounded-lg bg-red-100 text-red-700 border border-red-200 flex items-center justify-center">
                      <XCircle className="size-4" aria-hidden="true" />
                    </span>
                  ) : isStepCompleted ? (
                    <span className="size-7 rounded-lg bg-primary text-white flex items-center justify-center">
                      <Check className="size-4" aria-hidden="true" />
                    </span>
                  ) : isStepActive ? (
                    <span className="size-7 rounded-lg bg-teal-100 text-primary border border-primary/40 flex items-center justify-center">
                      <StepIcon className="size-4 motion-safe:animate-pulse" aria-hidden="true" />
                    </span>
                  ) : (
                    <span className="size-7 rounded-lg border border-outline bg-surface text-on-surface-variant flex items-center justify-center">
                      <StepIcon className="size-3.5" aria-hidden="true" />
                    </span>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span
                      className={`text-sm leading-tight ${
                        isStepActive
                          ? 'font-semibold text-on-surface'
                          : isStepCompleted
                            ? 'font-medium text-on-surface'
                            : 'font-normal text-on-surface-variant'
                      }`}
                    >
                      {step.label}
                    </span>
                    {badgeToDisplay && (
                      <Badge
                        variant="outline"
                        className={`text-xs normal-case tracking-normal shrink-0 ${getBadgeStyle(
                          badgeToDisplay
                        )}`}
                      >
                        {badgeToDisplay}
                      </Badge>
                    )}
                  </div>
                  {(isStepActive || (isClosed && idx === activeIndex)) && (
                    <p className="text-xs text-on-surface-variant leading-relaxed mt-1">
                      {activeDetail}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

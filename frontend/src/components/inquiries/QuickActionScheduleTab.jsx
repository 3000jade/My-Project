import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  CalendarPlus,
  CheckCircle2,
} from 'lucide-react';
import { toast } from 'sonner';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import NewAppointmentModal from '@/components/appointments/NewAppointmentModal';
import {
  INQUIRY_TYPE_OPTIONS,
  PIPELINE_STAGE_META,
  getInquiryPipelineState,
  getInquiryTypeMeta,
  saveInquiryPipelineState,
} from '@/mockData/mockAppointmentScheduling';

export default function QuickActionScheduleTab({
  inquiry = null,
  property = null,
  onPipelineChange,
  onSendReply,
}) {
  const [pipeline, setPipeline] = useState(() => getInquiryPipelineState(inquiry));
  const [scheduleOpen, setScheduleOpen] = useState(false);

  useEffect(() => {
    setPipeline(getInquiryPipelineState(inquiry));
  }, [inquiry?.id]);

  const typeMeta = getInquiryTypeMeta(pipeline.inquiry_type);
  const stageMeta =
    PIPELINE_STAGE_META[pipeline.pipeline_stage] || PIPELINE_STAGE_META.AGENT_REVIEWING;
  const isPendingBrokerReview = pipeline.pipeline_stage === 'PENDING_BROKER_REVIEW';

  const prefillInquiry = useMemo(() => {
    if (!inquiry) return null;
    return {
      inquiry_id: inquiry.id,
      inquiry_type: pipeline.inquiry_type,
      client: {
        id: inquiry.client_id || `client-${inquiry.id}`,
        full_name: inquiry.client_name || 'Client',
        email: inquiry.client_email || 'client@example.com',
        phone: inquiry.client_phone || '+63 917 000 0000',
      },
      property: {
        id: String(property?.id || inquiry.property_id || '1'),
        title: property?.title || inquiry.property_title || 'Selected Property',
        location:
          property?.location || inquiry.property_location || inquiry.location || 'Metro Manila',
        price: property?.price || inquiry.property_price || 0,
      },
      agent: inquiry.agent_id
        ? {
            id: inquiry.agent_id,
            full_name: inquiry.agent_name || 'Assigned Agent',
          }
        : null,
      notes: inquiry.last_message || inquiry.message || '',
    };
  }, [inquiry, property, pipeline.inquiry_type]);

  if (!inquiry) return null;

  const updatePipeline = (patch, toastMsg) => {
    const next = saveInquiryPipelineState(inquiry.id, patch);
    setPipeline(next);
    onPipelineChange?.(next);
    if (toastMsg) toast.success(toastMsg);
  };

  const handlePurposeChange = (nextType) => {
    const nextMeta = getInquiryTypeMeta(nextType);
    const nextStage = nextMeta.requiresBrokerApproval
      ? 'PENDING_BROKER_REVIEW'
      : pipeline.pipeline_stage === 'PENDING_BROKER_REVIEW'
      ? 'AGENT_REVIEWING'
      : pipeline.pipeline_stage;

    updatePipeline(
      { inquiry_type: nextType, pipeline_stage: nextStage, broker_review_note: '' },
      nextMeta.requiresBrokerApproval
        ? 'Escalated to Broker Review for Documentation & Reservation.'
        : `Transactional purpose set to ${nextMeta.label}.`
    );
  };

  const handleUpgradeToReservation = () => {
    updatePipeline(
      {
        inquiry_type: 'DOCUMENTATION_RESERVATION',
        pipeline_stage: 'PENDING_BROKER_REVIEW',
        broker_review_note: '',
      },
      'Upgraded to Documentation & Reservation. Sent to Supervising Broker for approval.'
    );
  };

  const handleAppointmentCreated = async (appt) => {
    updatePipeline(
      {
        pipeline_stage: 'SCHEDULED_PENDING_CLIENT',
        linked_appointment_id: appt?.id || null,
      },
      'Appointment scheduled! Client approval link and 6-digit OTP issued.'
    );

    if (onSendReply && appt) {
      const dateStr = appt.appointment_date || 'scheduled date';
      const timeStr = appt.appointment_time || '';
      await onSendReply(
        `Scheduled ${typeMeta.label} on ${dateStr}${timeStr ? ` at ${timeStr}` : ''}. Please confirm using your approval link or 6-digit OTP.`
      );
    }
  };

  return (
    <div className="flex flex-col gap-3" data-testid="quick-action-schedule-tab">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <p className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
          Transactional Schedule
        </p>
        <Badge variant="outline" className="text-xs font-semibold">
          {stageMeta.label}
        </Badge>
      </div>

      {/* Transactional Purpose Selector */}
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="quick-action-purpose" className="text-xs font-semibold text-on-surface">
          Transactional Purpose
        </Label>
        <NativeSelect
          id="quick-action-purpose"
          value={pipeline.inquiry_type}
          onChange={(e) => handlePurposeChange(e.target.value)}
          className="w-full h-10 text-xs"
        >
          {INQUIRY_TYPE_OPTIONS.map((opt) => (
            <NativeSelectOption key={opt.key} value={opt.key}>
              {opt.label}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <p className="text-xs text-on-surface-variant leading-snug">{typeMeta.description}</p>
      </div>

      {/* Broker Approval Gate Notice */}
      {isPendingBrokerReview && (
        <Alert className="border-amber-200 bg-amber-50 text-amber-900">
          <AlertTriangle className="size-4 text-amber-600" />
          <AlertDescription className="text-xs leading-relaxed">
            <strong>Pending Broker Review</strong> — waiting for supervising broker approval before
            scheduling Documentation &amp; Reservation.
          </AlertDescription>
        </Alert>
      )}

      {pipeline.broker_review_note && !isPendingBrokerReview && (
        <Alert className="border-outline bg-background">
          <AlertDescription className="text-xs leading-relaxed">
            <strong>Broker Note:</strong> {pipeline.broker_review_note}
          </AlertDescription>
        </Alert>
      )}

      {pipeline.pipeline_stage === 'SCHEDULED_PENDING_CLIENT' && (
        <div className="rounded-xl border border-blue-200 bg-blue-50 p-3 flex items-start gap-2 text-xs text-blue-800">
          <CheckCircle2 className="size-4 shrink-0 mt-0.5 text-blue-600" />
          <span>Slot held — waiting for client email link or 6-digit OTP confirmation.</span>
        </div>
      )}

      {/* Primary Action: Open Pre-filled Scheduler */}
      <div className="flex flex-col gap-2 pt-1">
        <Button
          type="button"
          onClick={() => setScheduleOpen(true)}
          disabled={isPendingBrokerReview}
          className="w-full min-h-11"
        >
          <CalendarPlus data-icon="inline-start" />
          <span>Open Scheduler</span>
        </Button>

        {pipeline.inquiry_type !== 'DOCUMENTATION_RESERVATION' && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleUpgradeToReservation}
            className="w-full min-h-10"
          >
            <ArrowUpRight data-icon="inline-start" />
            <span>Upgrade to Reservation</span>
          </Button>
        )}
      </div>

      <NewAppointmentModal
        open={scheduleOpen}
        onOpenChange={setScheduleOpen}
        role="agent"
        currentUserId={inquiry.agent_id || 'agent-1'}
        prefillInquiry={prefillInquiry}
        onCreated={handleAppointmentCreated}
      />
    </div>
  );
}

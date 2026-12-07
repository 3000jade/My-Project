import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  Eye,
  FileText,
  Loader2,
  MapPin,
  Send,
} from 'lucide-react';
import { useToast } from '@/components/ui/toast';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { appointmentService } from '@/services/appointmentService';
import { inquiryService } from '@/services/inquiryService';
import { getInquiryPipelineState } from '@/utils/appointmentHelpers';
import { loadInquiryFormDraft } from './inquiryAutoFillHelper';
import UnifiedInquiryFormModal from './UnifiedInquiryFormModal';

export function getClientApprovedSchedules(inquiry) {
  const messages = Array.isArray(inquiry?.messages) ? inquiry.messages : [];
  const results = [];
  const seen = new Set();

  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const msg = messages[i];
    const attachments = Array.isArray(msg?.attachments) ? msg.attachments : [];
    for (let j = attachments.length - 1; j >= 0; j -= 1) {
      const attachment = attachments[j];
      if (
        attachment?.type === 'inquiry_form_submission' &&
        attachment?.formType === 'schedule' &&
        attachment?.formData
      ) {
        const formId = String(attachment.formId || attachment.id || `schedule-${i}-${j}`);
        if (seen.has(formId)) continue;
        seen.add(formId);
        results.push({
          formId,
          timestamp: msg?.timestamp || msg?.created_at || '',
          formData: attachment.formData,
        });
      }
    }
  }
  return results;
}

export function getLatestClientApprovedSchedule(inquiry) {
  const schedules = getClientApprovedSchedules(inquiry);
  return schedules[0]?.formData || null;
}

function mergeScheduleData(savedDraft, clientApprovedSchedule) {
  if (!savedDraft && !clientApprovedSchedule) return null;
  if (!clientApprovedSchedule) return savedDraft;
  return {
    ...(savedDraft || {}),
    ...clientApprovedSchedule,
  };
}

export default function QuickActionScheduleTab({
  inquiry = null,
  viewerRole = 'agent',
  onPipelineChange,
  onSendReply,
  onOpenScheduleForm,
}) {
  const { toast } = useToast();
  const [pipeline, setPipeline] = useState(() => getInquiryPipelineState(inquiry));
  const [submittingFormId, setSubmittingFormId] = useState(null);
  const [submittedFormIds, setSubmittedFormIds] = useState(() => new Set());
  const [reviewCard, setReviewCard] = useState(null);

  useEffect(() => {
    setPipeline(getInquiryPipelineState(inquiry));
    setSubmittingFormId(null);
    setSubmittedFormIds(new Set());
    setReviewCard(null);
  }, [inquiry?.id]);

  if (!inquiry) return null;

  const isBroker = viewerRole === 'broker';
  const isPendingBrokerReview = pipeline.pipeline_stage === 'PENDING_BROKER_REVIEW';
  const isConfirmedStage = pipeline.pipeline_stage === 'CONFIRMED';
  const savedDraft = loadInquiryFormDraft(inquiry?.id);
  const approvedSchedules = getClientApprovedSchedules(inquiry);

  const isEntrySubmitted = (formId) =>
    submittedFormIds.has(formId) ||
    ((isPendingBrokerReview || (isBroker && isConfirmedStage)) && submittedFormIds.size === 0);

  const handleSubmitToBroker = async (targetEntry = null) => {
    const entryKey = targetEntry?.formId || 'fallback';
    if (submittingFormId || isEntrySubmitted(entryKey)) return;

    const latestDraft = loadInquiryFormDraft(inquiry?.id);
    const schedule = mergeScheduleData(
      latestDraft,
      targetEntry?.formData || getLatestClientApprovedSchedule(inquiry)
    );

    if (!schedule?.scheduleDate) {
      onOpenScheduleForm?.();
      return;
    }

    setSubmittingFormId(entryKey);
    try {
      const viewingMode = schedule.viewingMode || '';
      const mappedType = /virtual|online|consult/i.test(viewingMode)
        ? 'Online Consultation'
        : 'Site Visit';

      await appointmentService.createAppointment({
        inquiry_id: inquiry.id,
        client_id: inquiry.client_id || undefined,
        property_id: String(
          schedule.targetPropertyId || latestDraft?.targetPropertyId || inquiry.property_id || '1'
        ),
        property_title:
          schedule.propertyTitle ||
          schedule.targetReference ||
          latestDraft?.targetReference ||
          inquiry.property_title ||
          'Property Viewing',
        client_name: schedule.fullName || latestDraft?.fullName || inquiry.client_name || 'Client',
        client_email: schedule.email || latestDraft?.email || inquiry.client_email || '',
        client_phone:
          schedule.mobile || latestDraft?.mobile || inquiry.client_phone || '+63 900 000 0000',
        agent_id: inquiry.agent_id || undefined,
        agent_name: schedule.agentName || latestDraft?.agentName || inquiry.agent_name || undefined,
        appointment_date: schedule.scheduleDate,
        appointment_time: schedule.scheduleTime || '10:00',
        appointment_type: mappedType,
        notes: schedule.scheduleNotes || '',
        status: isBroker ? 'CONFIRMED' : 'PENDING_APPROVAL',
      });

      const next = {
        ...pipeline,
        pipeline_stage: isBroker ? 'CONFIRMED' : 'PENDING_BROKER_REVIEW',
        broker_review_note: '',
        updated_at: new Date().toISOString(),
      };
      setSubmittedFormIds((prev) => {
        const updated = new Set(prev);
        updated.add(entryKey);
        return updated;
      });
      setPipeline(next);
      onPipelineChange?.(next);
      try {
        await inquiryService.updateInquiry(inquiry.id, {
          status: 'scheduled',
          preferred_date: schedule.scheduleDate,
        });
      } catch {
        // Keep pipeline state even if optional update fails
      }
      toast({
        title: isBroker ? 'Schedule Approved' : 'Submitted for Approval',
        description: isBroker
          ? 'Appointment confirmed and added to the client calendar.'
          : 'Appointment endorsed to the Managing Broker for approval.',
      });

      if (onSendReply) {
        const timePart = schedule.scheduleTime
          ? schedule.scheduleEndTime
            ? ` (${schedule.scheduleTime} – ${schedule.scheduleEndTime})`
            : ` at ${schedule.scheduleTime}`
          : '';
        await onSendReply(
          isBroker
            ? `Appointment for ${schedule.scheduleDate}${timePart} has been approved and confirmed by the Managing Broker.`
            : `Appointment request for ${schedule.scheduleDate}${timePart} has been submitted to the Managing Broker for review and approval.`
        );
      }
    } catch (err) {
      toast({
        title: 'Submission Failed',
        description: err?.response?.data?.error || err?.message || 'Unable to submit appointment to Broker.',
        variant: 'destructive',
      });
    } finally {
      setSubmittingFormId(null);
    }
  };

  return (
    <div className="flex flex-col gap-4" data-testid="quick-action-schedule-tab">
      {isPendingBrokerReview && (
        <Alert className="border-amber-200 bg-amber-50 text-amber-900">
          <AlertTriangle className="size-4 text-amber-600" />
          <AlertDescription className="text-xs leading-relaxed">
            <strong>Pending Approval</strong> — waiting for supervising broker review.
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
        <div className="flex items-start gap-2 rounded-xl border border-blue-200 bg-blue-50 p-4 text-xs text-blue-800">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-blue-600" />
          <span>Slot held — waiting for client confirmation.</span>
        </div>
      )}

      {approvedSchedules.length > 0 ? (
        <div
          className="flex max-h-72 flex-col gap-3 overflow-y-auto custom-scrollbar pr-1"
          data-testid="client-approved-schedules-list"
        >
          {approvedSchedules.map((entry, index) => {
            const isCurrent = index === 0;
            const merged = mergeScheduleData(savedDraft, entry.formData);
            const isCardSubmitted = isCurrent && isEntrySubmitted(entry.formId);
            const isCardSubmitting = submittingFormId === entry.formId;

            return (
              <div
                key={entry.formId}
                className={
                  isCurrent
                    ? 'flex flex-col gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-on-surface'
                    : 'flex flex-col gap-3 rounded-xl border border-outline bg-background p-4 text-xs text-on-surface'
                }
                data-testid={
                  isCurrent ? 'client-approved-schedule-card' : 'previous-approved-schedule-card'
                }
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-on-surface">
                    Client Approved Schedule
                  </span>
                  <Badge variant={isCurrent ? 'success' : 'secondary'}>
                    {isCurrent && <CheckCircle2 className="size-3.5" />}
                    <span>{isCurrent ? 'Current' : 'Previous'}</span>
                  </Badge>
                </div>

                <div className="flex flex-col gap-1 text-on-surface-variant">
                  {merged?.scheduleDate && (
                    <div className="flex items-center gap-2">
                      <Calendar className="size-4 shrink-0 text-primary" />
                      <span className="font-medium text-on-surface">
                        {merged.scheduleDate}
                      </span>
                    </div>
                  )}

                  {merged?.scheduleTime && (
                    <div className="flex items-center gap-2">
                      <Clock className="size-4 shrink-0 text-primary" />
                      <span className="font-medium text-on-surface">
                        {merged.scheduleEndTime
                          ? `${merged.scheduleTime} – ${merged.scheduleEndTime}`
                          : merged.scheduleTime}
                      </span>
                    </div>
                  )}

                  {merged?.viewingMode && (
                    <div className="flex items-center gap-2">
                      <MapPin className="size-4 shrink-0 text-primary" />
                      <span className="font-medium text-on-surface">
                        {merged.viewingMode}
                      </span>
                    </div>
                  )}

                  {merged?.scheduleNotes && (
                    <div className="flex items-start gap-2 pt-1">
                      <FileText className="mt-0.5 size-4 shrink-0 text-on-surface-variant" />
                      <span className="leading-relaxed text-on-surface-variant">
                        {merged.scheduleNotes}
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex flex-col gap-2 pt-1">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() =>
                      setReviewCard({
                        formId: entry.formId,
                        formType: 'schedule',
                        formTitle: 'Schedule Inquiry',
                        formData: merged,
                        readOnly: true,
                      })
                    }
                    className="w-full min-h-11 bg-surface"
                  >
                    <Eye data-icon="inline-start" />
                    <span>Review Details</span>
                  </Button>

                  {isCurrent && (
                    <Button
                      type="button"
                      onClick={() => handleSubmitToBroker(entry)}
                      disabled={Boolean(submittingFormId) || isCardSubmitted}
                      className="w-full min-h-11"
                    >
                      {isCardSubmitting ? (
                        <Loader2 className="motion-safe:animate-spin" data-icon="inline-start" />
                      ) : isCardSubmitted ? (
                        <Clock data-icon="inline-start" />
                      ) : (
                        <Send data-icon="inline-start" />
                      )}
                      <span>
                        {isCardSubmitted
                          ? isBroker
                            ? 'Confirmed'
                            : 'Pending Approval'
                          : isCardSubmitting
                            ? 'Submitting...'
                            : isBroker
                              ? 'Approve & Confirm'
                              : 'Submit for Approval'}
                      </span>
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <Button
          type="button"
          onClick={() => handleSubmitToBroker(null)}
          disabled={
            Boolean(submittingFormId) ||
            isPendingBrokerReview ||
            (isBroker && isConfirmedStage)
          }
          className="w-full min-h-11"
        >
          {submittingFormId === 'fallback' ? (
            <Loader2 className="motion-safe:animate-spin" data-icon="inline-start" />
          ) : isPendingBrokerReview || (isBroker && isConfirmedStage) ? (
            <Clock data-icon="inline-start" />
          ) : (
            <Send data-icon="inline-start" />
          )}
          <span>
            {isPendingBrokerReview
              ? 'Pending Approval'
              : isBroker && isConfirmedStage
                ? 'Confirmed'
                : submittingFormId === 'fallback'
                  ? 'Submitting...'
                  : isBroker
                    ? 'Approve & Confirm'
                    : 'Submit for Approval'}
          </span>
        </Button>
      )}

      <UnifiedInquiryFormModal
        open={Boolean(reviewCard)}
        onOpenChange={(open) => {
          if (!open) setReviewCard(null);
        }}
        mode="review"
        readOnly
        formCard={reviewCard}
        inquiry={inquiry}
      />
    </div>
  );
}

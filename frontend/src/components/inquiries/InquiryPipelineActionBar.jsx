import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  CalendarPlus,
  CheckCircle2,
  FileText,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Alert, AlertDescription } from '@/components/ui/alert';
import NewAppointmentModal from '@/components/appointments/NewAppointmentModal';
import InquirySummaryModal from '@/components/appointments/InquirySummaryModal';
import {
  getInquiryPipelineState,
  getInquiryTypeMeta,
  INQUIRY_TYPE_OPTIONS,
  PIPELINE_STAGE_META,
  saveInquiryPipelineState,
} from '@/mockData/mockAppointmentScheduling';

export default function InquiryPipelineActionBar({
  inquiry = null,
  role = 'agent',
  agents = [],
  currentUserId = null,
  onPipelineChange,
}) {
  const isBroker = role === 'broker';
  const [pipeline, setPipeline] = useState(() => getInquiryPipelineState(inquiry));
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [returnOpen, setReturnOpen] = useState(false);
  const [returnNote, setReturnNote] = useState('');

  useEffect(() => {
    setPipeline(getInquiryPipelineState(inquiry));
  }, [inquiry?.id]);

  const typeMeta = getInquiryTypeMeta(pipeline.inquiry_type);
  const stageMeta = PIPELINE_STAGE_META[pipeline.pipeline_stage] || PIPELINE_STAGE_META.AGENT_REVIEWING;

  const isPendingBrokerReview = pipeline.pipeline_stage === 'PENDING_BROKER_REVIEW';
  const agentBlockedByBrokerGate = !isBroker && isPendingBrokerReview;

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
        id: String(inquiry.property_id || '1'),
        title: inquiry.property_title || 'Selected Property',
        location: inquiry.property_location || inquiry.location || 'Metro Manila',
        price: inquiry.property_price || 0,
      },
      agent: inquiry.agent_id
        ? {
            id: inquiry.agent_id,
            full_name: inquiry.agent_name || 'Assigned Agent',
          }
        : null,
      notes: inquiry.last_message || inquiry.message || '',
    };
  }, [inquiry, pipeline.inquiry_type]);

  const mockAppointmentForSlip = useMemo(() => {
    if (!inquiry) return null;
    return {
      id: pipeline.linked_appointment_id || inquiry.id,
      inquiry_id: inquiry.reference_code || inquiry.id,
      inquiry_type: pipeline.inquiry_type,
      client_name: inquiry.client_name || 'Client',
      client_email: inquiry.client_email || 'client@example.com',
      client_phone: inquiry.client_phone || '+63 917 000 0000',
      property_id: inquiry.property_id || '1',
      property_title: inquiry.property_title || 'Selected Property',
      location: inquiry.property_location || inquiry.location || 'Metro Manila',
      agent_id: inquiry.agent_id || null,
      agent_name: inquiry.agent_name || 'Unassigned Queue',
      appointment_date: new Date().toISOString().split('T')[0],
      appointment_time: '10:00 AM',
      appointment_type: typeMeta.label,
      status: pipeline.pipeline_stage === 'CONFIRMED' ? 'CONFIRMED' : 'REQUESTED',
      notes: inquiry.last_message || inquiry.message || '',
    };
  }, [inquiry, pipeline, typeMeta.label]);

  if (!inquiry) return null;

  const updatePipeline = (patch, toastMsg) => {
    const next = saveInquiryPipelineState(inquiry.id, patch);
    setPipeline(next);
    onPipelineChange?.(next);
    if (toastMsg) toast.success(toastMsg);
  };

  const handleTypeSelectChange = (nextType) => {
    const nextMeta = getInquiryTypeMeta(nextType);
    const nextStage = nextMeta.requiresBrokerApproval
      ? 'PENDING_BROKER_REVIEW'
      : 'AGENT_REVIEWING';
    updatePipeline(
      {
        inquiry_type: nextType,
        pipeline_stage: nextStage,
        broker_review_note: '',
      },
      nextMeta.requiresBrokerApproval
        ? 'Escalated to Pending Broker Review for Documentation & Reservation.'
        : `Inquiry type updated to ${nextMeta.label}.`
    );
  };

  const handleUpgradeToReservation = () => {
    updatePipeline(
      {
        inquiry_type: 'DOCUMENTATION_RESERVATION',
        pipeline_stage: 'PENDING_BROKER_REVIEW',
        broker_review_note: '',
      },
      'Upgraded to Settle Documentation & Reservation. Broker notified for review.'
    );
  };

  const handleBrokerApproveForAgent = () => {
    updatePipeline(
      {
        pipeline_stage: 'BROKER_APPROVED',
        broker_review_note: '',
      },
      'Reservation inquiry approved. Assigned Agent can now schedule with the client.'
    );
  };

  const handleBrokerApproveAndSchedule = () => {
    updatePipeline({
      pipeline_stage: 'BROKER_APPROVED',
      broker_review_note: '',
    });
    setScheduleOpen(true);
  };

  const handleReturnToAgentSubmit = (e) => {
    e.preventDefault();
    if (!returnNote.trim()) return;
    updatePipeline(
      {
        pipeline_stage: 'AGENT_REVIEWING',
        broker_review_note: returnNote.trim(),
      },
      'Returned to Agent with review note.'
    );
    setReturnNote('');
    setReturnOpen(false);
  };

  return (
    <>
      <Card
        data-testid="inquiry-pipeline-bar"
        className={`border ${
          isPendingBrokerReview ? 'border-amber-300 bg-amber-50/40' : 'border-outline bg-surface'
        }`}
      >
        <CardContent className="p-4 flex flex-col gap-3">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            {/* Left: Inquiry Type selector + Pipeline Stage badge */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <Label
                  htmlFor={`inquiry-type-${inquiry.id}`}
                  className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant shrink-0"
                >
                  Inquiry Type
                </Label>
                <NativeSelect
                  id={`inquiry-type-${inquiry.id}`}
                  aria-label="Inquiry Type"
                  value={pipeline.inquiry_type}
                  onChange={(e) => handleTypeSelectChange(e.target.value)}
                  className="h-9 text-xs font-medium min-w-56"
                >
                  {INQUIRY_TYPE_OPTIONS.map((opt) => (
                    <NativeSelectOption key={opt.key} value={opt.key}>
                      {opt.label}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              </div>

              <Badge variant="outline" className={stageMeta.className}>
                {stageMeta.label}
              </Badge>
            </div>

            {/* Right: Role-aware Actions */}
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setSummaryOpen(true)}
                className="gap-1.5"
              >
                <FileText className="size-3.5 text-primary" />
                View A4 Slip
              </Button>

              {isBroker ? (
                isPendingBrokerReview ? (
                  <>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setReturnOpen(true)}
                      className="gap-1.5"
                    >
                      <RotateCcw className="size-3.5" />
                      Return to Agent
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={handleBrokerApproveForAgent}
                      className="gap-1.5"
                    >
                      <CheckCircle2 className="size-3.5" />
                      Approve for Agent
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      onClick={handleBrokerApproveAndSchedule}
                      className="gap-1.5"
                    >
                      <ShieldCheck className="size-3.5" />
                      Approve &amp; Schedule
                    </Button>
                  </>
                ) : (
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => setScheduleOpen(true)}
                    className="gap-1.5"
                  >
                    <CalendarPlus className="size-3.5" />
                    Process &amp; Schedule
                  </Button>
                )
              ) : (
                <>
                  {pipeline.inquiry_type !== 'DOCUMENTATION_RESERVATION' && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={handleUpgradeToReservation}
                      className="gap-1.5"
                    >
                      <ArrowUpRight className="size-3.5 text-primary" />
                      Upgrade to Documentation &amp; Reservation
                    </Button>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    disabled={agentBlockedByBrokerGate}
                    onClick={() => setScheduleOpen(true)}
                    className="gap-1.5"
                  >
                    <CalendarPlus className="size-3.5" />
                    {agentBlockedByBrokerGate ? 'Waiting for Broker Approval' : 'Process & Schedule'}
                  </Button>
                </>
              )}
            </div>
          </div>

          {/* Pending Broker Review Explanation for Agent */}
          {agentBlockedByBrokerGate && (
            <Alert className="border-amber-200 bg-amber-50 text-amber-950 py-2.5">
              <ShieldCheck className="size-4 text-amber-700" />
              <AlertDescription className="text-xs">
                <strong>Broker Gate Active:</strong> Settle Documentation &amp; Reservation requires
                supervising broker review before scheduling the reservation appointment.
              </AlertDescription>
            </Alert>
          )}

          {/* Broker Return Feedback Callout */}
          {pipeline.broker_review_note && (
            <Alert className="border-amber-200 bg-amber-50 text-amber-950 py-2.5">
              <AlertTriangle className="size-4 text-amber-700" />
              <AlertDescription className="text-xs">
                <strong>Broker Review Note:</strong> {pipeline.broker_review_note}
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      {/* Pre-filled New Appointment Modal */}
      <NewAppointmentModal
        open={scheduleOpen}
        onOpenChange={setScheduleOpen}
        isBroker={isBroker}
        currentUserId={currentUserId}
        agents={agents}
        prefillInquiry={prefillInquiry}
        onCreated={(newApt) => {
          updatePipeline(
            {
              pipeline_stage: 'SCHEDULED_PENDING_CLIENT',
              linked_appointment_id: newApt.id,
            },
            'Appointment held as Pending Client Approval. Email link and 6-digit OTP sent.'
          );
        }}
        onApprovedByOtp={() => {
          updatePipeline(
            { pipeline_stage: 'CONFIRMED' },
            'Client OTP verified. Inquiry appointment confirmed!'
          );
        }}
      />

      {/* A4 Property Inquiry Form & Acknowledgment Slip */}
      <InquirySummaryModal
        appointment={mockAppointmentForSlip}
        role={role}
        open={summaryOpen}
        onOpenChange={setSummaryOpen}
      />

      {/* Broker Return to Agent Dialog */}
      <Dialog open={returnOpen} onOpenChange={setReturnOpen}>
        <DialogContent className="w-11/12 max-w-lg">
          <DialogHeader>
            <DialogTitle>Return to Agent for More Details</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleReturnToAgentSubmit} className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="broker-return-note">What does the agent need to complete?</Label>
              <Textarea
                id="broker-return-note"
                value={returnNote}
                onChange={(e) => setReturnNote(e.target.value)}
                placeholder="e.g., Please confirm buyer financing pre-approval and valid ID before reservation..."
                rows={3}
                required
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setReturnOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={!returnNote.trim()}>
                Send Back to Agent
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

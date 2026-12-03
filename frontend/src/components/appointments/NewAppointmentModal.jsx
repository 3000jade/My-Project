import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  Copy,
  ExternalLink,
  KeyRound,
  MailCheck,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { ACTION_LABELS } from '@/constants/uiLabels';
import { appointmentService } from '@/services/appointmentService';
import { inquiryService } from '@/services/inquiryService';
import { propertyService } from '@/services/propertyService';
import { getInquiryTypeMeta } from '@/utils/appointmentHelpers';
import {
  AgentPickerModal,
  ClientPickerModal,
  PropertyPickerModal,
  SelectionTriggerButton,
} from './VisualAssignmentPickers';
import VisualSlotPicker from './VisualSlotPicker';

export default function NewAppointmentModal({
  open = false,
  onOpenChange,
  isBroker = true,
  currentUserId = null,
  agents = [],
  properties = [],
  appointments = [],
  initialDate = '',
  prefillInquiry = null,
  onCreated,
  onApprovedByOtp,
}) {
  const [fetchedProperties, setFetchedProperties] = useState([]);
  const effectiveAgents = agents;
  const effectiveProperties = properties.length > 0 ? properties : fetchedProperties;

  const [step, setStep] = useState(1); // 1 = Selection Buttons, 2 = Date & Time, 3 = Approval Sent / OTP
  const [clients, setClients] = useState([]);
  const [clientMode, setClientMode] = useState('existing');
  const [selectedClient, setSelectedClient] = useState(null);
  const [newClient, setNewClient] = useState({ full_name: '', email: '', phone: '' });
  const [newClientConfirmed, setNewClientConfirmed] = useState(false);
  const [selectedProperty, setSelectedProperty] = useState(null);
  const [selectedAgent, setSelectedAgent] = useState(null);
  const [date, setDate] = useState('');
  const [time, setTime] = useState('10:00');
  const [duration, setDuration] = useState(60);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Separate modal triggers
  const [clientModalOpen, setClientModalOpen] = useState(false);
  const [propertyModalOpen, setPropertyModalOpen] = useState(false);
  const [agentModalOpen, setAgentModalOpen] = useState(false);

  // Post-submit approval state
  const [approvalBundle, setApprovalBundle] = useState(null);
  const [otpInput, setOtpInput] = useState('');
  const [otpError, setOtpError] = useState('');
  const [otpConfirmed, setOtpConfirmed] = useState(false);

  useEffect(() => {
    if (!open) return;
    let active = true;
    if (properties.length === 0) {
      propertyService
        .getProperties({ limit: 50 })
        .then((res) => {
          if (!active) return;
          const list = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
          setFetchedProperties(list);
        })
        .catch(() => {});
    }
    inquiryService
      .getInquiries({ limit: 50 })
      .then((list) => {
        if (!active || !Array.isArray(list)) return;
        const seen = new Set();
        const derived = [];
        for (const inq of list) {
          const email = (inq.email || inq.client_email || '').trim().toLowerCase();
          if (!email || seen.has(email)) continue;
          seen.add(email);
          derived.push({
            id: inq.client_id || inq.clientId || `lead-${inq.id}`,
            full_name: inq.name || inq.client_name || 'Client',
            email,
            phone: inq.phone || inq.client_phone || '',
          });
        }
        setClients(derived);
      })
      .catch(() => {});

    if (prefillInquiry) {
        setStep(2);
        setClientMode('existing');
        setSelectedClient(prefillInquiry.client || null);
        setNewClient({ full_name: '', email: '', phone: '' });
        setNewClientConfirmed(false);
        setSelectedProperty(prefillInquiry.property || null);
        setSelectedAgent(
          prefillInquiry.agent ||
            (isBroker
              ? effectiveAgents[0] || null
              : effectiveAgents.find((a) => String(a.id) === String(currentUserId)) || null)
        );
        setNotes(prefillInquiry.notes || '');
      } else {
        setStep(1);
        setClientMode('existing');
        setSelectedClient(null);
        setNewClient({ full_name: '', email: '', phone: '' });
        setNewClientConfirmed(false);
        setSelectedProperty(null);
        setSelectedAgent(
          isBroker
            ? effectiveAgents[0] || null
            : effectiveAgents.find((a) => String(a.id) === String(currentUserId)) || null
        );
        setNotes('');
      }
      setDate(initialDate || '');
      setTime('10:00');
      setDuration(60);
      setClientModalOpen(false);
      setPropertyModalOpen(false);
      setAgentModalOpen(false);
      setApprovalBundle(null);
      setOtpInput('');
      setOtpError('');
      setOtpConfirmed(false);
    return () => {
      active = false;
    };
  }, [open, initialDate, isBroker, currentUserId, prefillInquiry]);

  const hasValidClient =
    clientMode === 'existing'
      ? Boolean(selectedClient)
      : Boolean(
          newClientConfirmed &&
            newClient.full_name.trim() &&
            newClient.email.trim() &&
            newClient.phone.trim()
        );

  const canProceedStep1 = hasValidClient && Boolean(selectedProperty);
  const canSubmitStep2 = Boolean(date && time);

  const clientDisplayName =
    clientMode === 'existing' ? selectedClient?.full_name || '' : newClient.full_name.trim();
  const clientDisplayEmail =
    clientMode === 'existing' ? selectedClient?.email || '' : newClient.email.trim();
  const clientDisplayPhone =
    clientMode === 'existing' ? selectedClient?.phone || '' : newClient.phone.trim();

  const handleCreateAndSendApproval = async (e) => {
    e.preventDefault();
    if (!canProceedStep1 || !canSubmitStep2) return;

    let resolvedClient = selectedClient;
    const isNew = clientMode === 'new';
    if (isNew) {
      resolvedClient = {
        id: null,
        full_name: newClient.full_name.trim(),
        email: newClient.email.trim(),
        phone: newClient.phone.trim(),
      };
    }

    const mappedType =
      prefillInquiry?.inquiry_type === 'DOCUMENTATION_RESERVATION'
        ? 'Document Signing'
        : prefillInquiry?.inquiry_type === 'CONSULTATION'
          ? 'Online Consultation'
          : 'Site Visit';

    setSubmitting(true);
    try {
      const created = await appointmentService.createAppointment({
        client_id: resolvedClient?.id || null,
        client_name: resolvedClient?.full_name || clientDisplayName,
        client_email: resolvedClient?.email || clientDisplayEmail,
        client_phone: resolvedClient?.phone || clientDisplayPhone,
        property_id: String(selectedProperty.id),
        property_title: selectedProperty.title,
        property_address: selectedProperty.location || selectedProperty.city || '',
        location: selectedProperty.location || selectedProperty.city || '',
        agent_id: isBroker ? selectedAgent?.id || null : currentUserId || selectedAgent?.id || null,
        agent_name: selectedAgent?.full_name || selectedAgent?.name || 'Unassigned Queue',
        appointment_date: date,
        appointment_time: time,
        duration_minutes: duration,
        appointment_type: mappedType,
        inquiry_id: prefillInquiry?.inquiry_id || undefined,
        notes: notes.trim(),
      });

      const bundle = {
        token: created.approval_token || '',
        otp: created.approval_otp || '',
        appointment_id: created.id,
        is_new_client: isNew,
        client_email: created.client_email,
      };
      setApprovalBundle(bundle);
      setStep(3);
      onCreated?.(created, bundle);
      toast.success(`Slot scheduled and held for ${created.client_email}.`);
    } catch (err) {
      toast.error(err?.response?.data?.error || err?.message || 'Unable to schedule appointment.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    if (!approvalBundle) return;
    const cleaned = otpInput.replace(/\D/g, '');
    if (cleaned.length !== 6) {
      setOtpError('Please enter the 6-digit code.');
      return;
    }
    setOtpError('');
    try {
      await appointmentService.verifyApprovalOtp({
        appointment_id: approvalBundle.appointment_id,
        otp: cleaned,
      });
      setOtpConfirmed(true);
      onApprovedByOtp?.(approvalBundle.appointment_id);
      toast.success('Appointment confirmed via client OTP!');
    } catch (err) {
      setOtpError(err?.response?.data?.error || err?.message || 'That 6-digit code does not match.');
    }
  };

  const approvalUrl = approvalBundle
    ? `${typeof window !== 'undefined' ? window.location.origin : ''}/appointments/approve/${approvalBundle.token}`
    : '';

  const copyApprovalLink = () => {
    if (!approvalUrl || typeof navigator === 'undefined' || !navigator.clipboard) return;
    navigator.clipboard.writeText(approvalUrl).then(() => toast.success('Approval link copied.'));
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="w-11/12 max-w-2xl max-h-svh overflow-y-auto p-8 gap-5">
          <DialogHeader>
            <div className="flex items-center justify-between gap-2 pr-6">
              <DialogTitle className="text-xl">New Appointment</DialogTitle>
              {step < 3 && (
                <Badge variant="outline" className="text-xs font-normal tabular-nums">
                  Step {step} of 2
                </Badge>
              )}
            </div>
          </DialogHeader>

          {step === 1 && (
            <div className="flex flex-col gap-4">
              <SelectionTriggerButton
                label="Client Account"
                icon={UserCheck}
                hasValue={hasValidClient}
                placeholder="Choose an existing client or create a new one..."
                title={clientDisplayName}
                subtitle={clientDisplayEmail}
                badge={clientMode === 'new' ? 'New Client' : ''}
                avatarName={clientDisplayName}
                onClick={() => setClientModalOpen(true)}
              />

              <SelectionTriggerButton
                label="Property"
                icon={Building2}
                hasValue={Boolean(selectedProperty)}
                placeholder="Browse and select a property..."
                title={selectedProperty?.title || ''}
                subtitle={
                  selectedProperty
                    ? `${selectedProperty.location} · ${formatPesoShort(selectedProperty.price)}`
                    : ''
                }
                thumbnailUrl={selectedProperty?.image_url || ''}
                onClick={() => setPropertyModalOpen(true)}
              />

              {isBroker && (
                <SelectionTriggerButton
                  label="Assigned Agent"
                  icon={Users}
                  hasValue
                  title={selectedAgent?.full_name || selectedAgent?.name || 'Unassigned Queue'}
                  subtitle={
                    selectedAgent
                      ? selectedAgent.specialty || selectedAgent.email || 'Assigned agent'
                      : 'Assign to an agent later'
                  }
                  avatarName={selectedAgent?.full_name || selectedAgent?.name || 'UQ'}
                  onClick={() => setAgentModalOpen(true)}
                />
              )}

              <DialogFooter className="pt-2">
                <Button type="button" variant="outline" onClick={() => onOpenChange?.(false)}>
                  {ACTION_LABELS.cancel}
                </Button>
                <Button type="button" disabled={!canProceedStep1} onClick={() => setStep(2)}>
                  Next: Date &amp; Time
                  <ArrowRight className="size-4 ml-1" />
                </Button>
              </DialogFooter>
            </div>
          )}

          {step === 2 && (
            <form onSubmit={handleCreateAndSendApproval} className="flex flex-col gap-4">
              {/* Compact selection summary */}
              <div className="rounded-lg border border-outline bg-surface-variant/40 px-4 py-3 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs">
                <div>
                  <span className="text-on-surface-variant block">Client</span>
                  <span className="font-medium text-on-surface">
                    {clientDisplayName}
                    {clientMode === 'new' && (
                      <Badge variant="outline" className="ml-1.5 text-xs py-0 h-5">
                        New Account
                      </Badge>
                    )}
                  </span>
                </div>
                <div>
                  <span className="text-on-surface-variant block">Property</span>
                  <span className="font-medium text-on-surface">{selectedProperty?.title}</span>
                </div>
                <div>
                  <span className="text-on-surface-variant block">Agent</span>
                  <span className="font-medium text-on-surface">
                    {selectedAgent?.full_name || selectedAgent?.name || 'Unassigned Queue'}
                  </span>
                </div>
                {prefillInquiry?.inquiry_type && (
                  <div>
                    <span className="text-on-surface-variant block">Inquiry Type</span>
                    <Badge variant="outline" className="text-xs py-0 h-5 bg-surface font-medium">
                      {getInquiryTypeMeta(prefillInquiry.inquiry_type).label}
                    </Badge>
                  </div>
                )}
              </div>

              <VisualSlotPicker
                date={date}
                time={time}
                duration={duration}
                onChangeDate={setDate}
                onChangeTime={setTime}
                onChangeDuration={setDuration}
                existingAppointments={appointments}
              />

              <div className="flex flex-col gap-2">
                <Label htmlFor="new-apt-notes">Notes (optional)</Label>
                <Input
                  id="new-apt-notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Gate pass instructions, parking notes, or buyer requests..."
                />
              </div>

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setStep(1)}>
                  <ArrowLeft className="size-4 mr-1" />
                  Back
                </Button>
                <Button type="submit" disabled={!canSubmitStep2}>
                  <MailCheck className="size-4 mr-1.5" />
                  Create &amp; Send Approval
                </Button>
              </DialogFooter>
            </form>
          )}

          {step === 3 && approvalBundle && (
            <div className="flex flex-col gap-4">
              {otpConfirmed ? (
                <Alert className="border-emerald-200 bg-emerald-50 text-emerald-900">
                  <CheckCircle2 className="size-4 text-emerald-600" />
                  <AlertDescription>
                    <strong>Appointment Confirmed!</strong> The booking for{' '}
                    {approvalBundle.appointment.client_name} at{' '}
                    {approvalBundle.appointment.property_title} is now confirmed.
                    {approvalBundle.is_new_client &&
                      ' A set-password link was emailed so they can log in to their new Client portal.'}
                  </AlertDescription>
                </Alert>
              ) : (
                <>
                  <Alert className="border-amber-200 bg-amber-50 text-amber-900">
                    <ShieldCheck className="size-4 text-amber-600" />
                    <AlertDescription>
                      Slot reserved as <strong>Pending Client Approval</strong>. We sent an email to{' '}
                      <strong>{approvalBundle.appointment.client_email}</strong> with a 1-click
                      approval link and a 6-digit OTP code.
                    </AlertDescription>
                  </Alert>

                  <div className="rounded-lg border border-outline bg-surface-variant/40 p-4 flex flex-col gap-3">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-xs font-medium text-on-surface">
                        Mock Email Preview (Demo Only)
                      </span>
                      <Badge variant="outline" className="font-mono text-xs tabular-nums">
                        OTP: {approvalBundle.otp}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <Button type="button" size="sm" variant="outline" onClick={copyApprovalLink}>
                        <Copy className="size-3.5 mr-1.5" />
                        Copy Approval Link
                      </Button>
                      <Button type="button" size="sm" variant="secondary" asChild>
                        <Link
                          to={`/appointments/approve/${approvalBundle.token}`}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <ExternalLink className="size-3.5 mr-1.5" />
                          Open Client Approval Page
                        </Link>
                      </Button>
                    </div>
                  </div>

                  <form onSubmit={handleVerifyOtp} className="flex flex-col gap-2">
                    <Label htmlFor="in-person-otp" className="flex items-center gap-1.5">
                      <KeyRound className="size-3.5 text-primary" />
                      Client with you right now? Enter their 6-digit OTP
                    </Label>
                    <div className="flex items-center gap-2">
                      <Input
                        id="in-person-otp"
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        value={otpInput}
                        onChange={(e) => {
                          setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6));
                          setOtpError('');
                        }}
                        placeholder="Enter 6-digit OTP"
                        className="max-w-48 font-mono tracking-widest tabular-nums"
                      />
                      <Button type="submit" disabled={otpInput.length !== 6}>
                        Verify &amp; Confirm
                      </Button>
                    </div>
                    {otpError && <p className="text-xs text-destructive">{otpError}</p>}
                  </form>
                </>
              )}

              <DialogFooter>
                <Button type="button" onClick={() => onOpenChange?.(false)}>
                  Done
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Separate Selection Modals */}
      <ClientPickerModal
        open={clientModalOpen}
        onOpenChange={setClientModalOpen}
        clients={clients}
        mode={clientMode}
        onModeChange={(m) => {
          setClientMode(m);
          if (m === 'existing') setNewClientConfirmed(false);
        }}
        selectedClientId={selectedClient?.id || ''}
        onSelectExisting={(client) => {
          setSelectedClient(client);
          setClientMode('existing');
          setNewClientConfirmed(false);
        }}
        newClient={newClient}
        onChangeNewClient={setNewClient}
        onConfirmNewClient={() => {
          setClientMode('new');
          setNewClientConfirmed(true);
        }}
      />

      <PropertyPickerModal
        open={propertyModalOpen}
        onOpenChange={setPropertyModalOpen}
        properties={effectiveProperties}
        selectedPropertyId={selectedProperty?.id || ''}
        onSelect={setSelectedProperty}
      />

      {isBroker && (
        <AgentPickerModal
          open={agentModalOpen}
          onOpenChange={setAgentModalOpen}
          agents={effectiveAgents}
          appointments={appointments}
          selectedAgentId={selectedAgent?.id || ''}
          allowUnassigned
          onSelect={setSelectedAgent}
        />
      )}
    </>
  );
}

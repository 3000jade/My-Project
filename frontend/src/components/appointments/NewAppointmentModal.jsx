import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Copy,
  ExternalLink,
  Loader2,
  MailCheck,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';
import { useToast } from '@/components/ui/toast';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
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
import { agentService } from '@/services/agentService';
import { appointmentService } from '@/services/appointmentService';
import { clientUserService } from '@/services/clientUserService';
import { inquiryService } from '@/services/inquiryService';
import { propertyService } from '@/services/propertyService';
import { formatPesoShort, getInquiryTypeMeta, getPropertyThumbnail } from '@/utils/appointmentHelpers';
import {
  AgentPickerModal,
  ClientPickerModal,
  PropertyPickerModal,
  SelectionTriggerButton,
} from './VisualAssignmentPickers';
import VisualSlotPicker from './VisualSlotPicker';
import LocationPinMap from '@/pages/portals/broker/components/property-form/LocationPinMap';

export default function NewAppointmentModal({
  open = false,
  onOpenChange,
  isBroker = true,
  isClient = false,
  currentUserId = null,
  currentUser = null,
  agents = [],
  properties = [],
  appointments = [],
  initialDate = '',
  prefillInquiry = null,
  onCreated,
}) {
  const { toast } = useToast();
  const [fetchedProperties, setFetchedProperties] = useState([]);
  const [fetchedAgents, setFetchedAgents] = useState([]);
  const [agentBusySlots, setAgentBusySlots] = useState([]);
  const effectiveAgents = agents.length > 0 ? agents : fetchedAgents;
  const effectiveProperties = properties.length > 0 ? properties : fetchedProperties;

  const [step, setStep] = useState(1); // 1 = Selection Buttons, 2 = Date & Time, 3 = Approval Sent
  const [clients, setClients] = useState([]);
  const [clientMode, setClientMode] = useState('existing');
  const [selectedClient, setSelectedClient] = useState(null);
  const [newClient, setNewClient] = useState({ full_name: '', email: '', phone: '' });
  const [newClientConfirmed, setNewClientConfirmed] = useState(false);
  const [clientName, setClientName] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [clientLocation, setClientLocation] = useState('');
  const [selectedProperty, setSelectedProperty] = useState(null);
  const [selectedAgent, setSelectedAgent] = useState(null);
  const [date, setDate] = useState('');
  const [time, setTime] = useState('10:00');
  const [duration, setDuration] = useState(60);
  const [viewingType, setViewingType] = useState('Site Visit');
  const [notes, setNotes] = useState('');
  const [meetupLocation, setMeetupLocation] = useState('');
  const [meetupCoords, setMeetupCoords] = useState(null);
  const [brokerInitialStatus, setBrokerInitialStatus] = useState('CONFIRMED');
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Separate modal triggers
  const [clientModalOpen, setClientModalOpen] = useState(false);
  const [propertyModalOpen, setPropertyModalOpen] = useState(false);
  const [agentModalOpen, setAgentModalOpen] = useState(false);

  // Post-submit approval state
  const [approvalBundle, setApprovalBundle] = useState(null);

  useEffect(() => {
    if (!open) return;
    let active = true;
    if (properties.length === 0) {
      propertyService
        .getProperties({ limit: 50 })
        .then((res) => {
          if (!active) return;
          const raw = Array.isArray(res?.properties)
            ? res.properties
            : Array.isArray(res?.items)
              ? res.items
              : Array.isArray(res?.data)
                ? res.data
                : Array.isArray(res)
                  ? res
                  : [];
          setFetchedProperties(
            raw.filter(
              (p) =>
                String(p?.status || '').toLowerCase() !== 'sold' &&
                p?.standardStatus !== 'Closed'
            )
          );
        })
        .catch(() => {});
    }
    if (!isClient) {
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
    }

    if (isClient) {
      const initName =
        currentUser?.full_name ||
        currentUser?.fullName ||
        currentUser?.profile?.full_name ||
        currentUser?.user_metadata?.full_name ||
        currentUser?.name ||
        '';
      const initEmail =
        currentUser?.email ||
        currentUser?.profile?.email ||
        '';
      const initPhone =
        currentUser?.phone ||
        currentUser?.profile?.phone ||
        currentUser?.user_metadata?.phone ||
        '';
      const initLocation =
        currentUser?.city ||
        currentUser?.address ||
        currentUser?.profile?.city ||
        currentUser?.profile?.address ||
        '';

      setStep(1);
      setClientMode('existing');
      setSelectedClient({
        id: currentUser?.id || currentUserId || null,
        full_name: initName || initEmail || 'Client',
        email: initEmail,
        phone: initPhone,
      });
      setClientName(initName);
      setClientEmail(initEmail);
      setClientPhone(initPhone);
      setClientLocation(initLocation);
      setNewClient({ full_name: '', email: '', phone: '' });
      setNewClientConfirmed(false);
      setSelectedProperty(null);
      setSelectedAgent(null);
      setNotes('');

      // Fetch full client profile to ensure phone/name/location are filled
      clientUserService
        .getClientProfile()
        .then((profile) => {
          if (!active || !profile) return;
          const pName = profile.full_name || profile.fullName || profile.name || '';
          const pEmail = profile.email || '';
          const pPhone = profile.phone || profile.mobile || '';
          const pLoc = profile.city || profile.address || '';
          if (pName) setClientName((prev) => prev || pName);
          if (pEmail) setClientEmail((prev) => prev || pEmail);
          if (pPhone) setClientPhone((prev) => prev || pPhone);
          if (pLoc) setClientLocation((prev) => prev || pLoc);
        })
        .catch(() => {});

      // Load active Agents & Brokers so the client can select a preferred consultant
      if (agents.length === 0) {
        Promise.all([
          agentService.getPublicAgents().catch(() => []),
          agentService.listBrokers().catch(() => []),
        ])
          .then(([pubAgents, brokers]) => {
            if (!active) return;
            const agentRows = Array.isArray(pubAgents)
              ? pubAgents
              : pubAgents?.data || pubAgents?.agents || [];
            const brokerRows = Array.isArray(brokers)
              ? brokers
              : brokers?.data || brokers?.brokers || [];
            const seen = new Set();
            const merged = [];
            for (const b of brokerRows) {
              const id = b?.id || b?.user_id;
              if (!id || seen.has(String(id))) continue;
              seen.add(String(id));
              merged.push({
                ...b,
                id,
                full_name: b.full_name || b.fullName || b.name || 'Managing Broker',
                name: b.full_name || b.fullName || b.name || 'Managing Broker',
                specialty: b.specialty || 'Managing Broker',
                role: 'broker',
              });
            }
            for (const a of agentRows) {
              const id = a?.id || a?.user_id;
              if (!id || seen.has(String(id))) continue;
              seen.add(String(id));
              merged.push({
                ...a,
                id,
                full_name: a.full_name || a.fullName || a.name || 'Sales Agent',
                name: a.full_name || a.fullName || a.name || 'Sales Agent',
                specialty: a.specialty || a.specialization || 'Sales Agent',
                role: a.role || 'agent',
              });
            }
            setFetchedAgents(merged);
          })
          .catch(() => {});
      }
    } else if (prefillInquiry) {
        const pfClient = prefillInquiry.client || null;
        const hasClientAccount = Boolean(pfClient?.id || pfClient?.email);
        const hasCompleteClient = Boolean(pfClient?.full_name && pfClient?.email);
        const hasProperty = Boolean(prefillInquiry.property);
        setStep(hasClientAccount && hasCompleteClient && hasProperty ? 2 : 1);
        if (hasClientAccount) {
          setClientMode('existing');
          setSelectedClient(pfClient);
          setNewClient({ full_name: '', email: '', phone: '' });
          setNewClientConfirmed(false);
        } else {
          setClientMode('new');
          setSelectedClient(null);
          setNewClient({
            full_name: pfClient?.full_name || '',
            email: pfClient?.email || '',
            phone: pfClient?.phone || '',
          });
          setNewClientConfirmed(
            Boolean(pfClient?.full_name && pfClient?.email && pfClient?.phone)
          );
        }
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
      setViewingType('Site Visit');
      setClientModalOpen(false);
      setPropertyModalOpen(false);
      setAgentModalOpen(false);
      setApprovalBundle(null);
      setSubmitError('');
    return () => {
      active = false;
    };
  }, [open, initialDate, isBroker, isClient, currentUserId, currentUser, prefillInquiry]);

  // Fetch selected Agent/Broker's busy slots in client mode to prevent double booking
  useEffect(() => {
    if (!open || !isClient) {
      setAgentBusySlots([]);
      return;
    }
    const targetAgentId = selectedAgent?.id || selectedProperty?.agent_id || selectedProperty?.listAgentKey || null;
    if (!targetAgentId) {
      setAgentBusySlots([]);
      return;
    }
    let active = true;
    appointmentService
      .getAgentSchedule(targetAgentId)
      .then((res) => {
        if (!active) return;
        const slots = Array.isArray(res?.booked_slots)
          ? res.booked_slots
          : Array.isArray(res?.appointments)
            ? res.appointments
            : [];
        setAgentBusySlots(
          slots.map((s, idx) => ({
            id: s.id || `busy-${idx}`,
            appointment_date: s.appointment_date || s.date || '',
            appointment_time: s.appointment_time || s.time || '',
            duration_minutes: Number(s.duration_minutes) || 60,
            buffer_minutes: s.buffer_minutes ?? 15,
            status: s.status || 'CONFIRMED',
            agent_id: targetAgentId,
          }))
        );
      })
      .catch(() => {
        if (active) setAgentBusySlots([]);
      });
    return () => {
      active = false;
    };
  }, [open, isClient, selectedAgent?.id, selectedProperty?.agent_id, selectedProperty?.listAgentKey]);

  const hasValidClient = isClient
    ? Boolean(clientName.trim() && clientEmail.trim() && clientPhone.trim())
    : clientMode === 'existing'
      ? Boolean(selectedClient)
      : Boolean(
          newClientConfirmed &&
            newClient.full_name.trim() &&
            newClient.email.trim() &&
            newClient.phone.trim()
        );

  const canProceedStep1 = hasValidClient;
  const canSubmitStep2 = Boolean(date && time);

  const clientDisplayName = isClient
    ? clientName.trim() || currentUser?.full_name || currentUser?.name || currentUser?.email || 'Client'
    : clientMode === 'existing'
      ? selectedClient?.full_name || ''
      : newClient.full_name.trim();
  const clientDisplayEmail = isClient
    ? clientEmail.trim() || currentUser?.email || ''
    : clientMode === 'existing'
      ? selectedClient?.email || ''
      : newClient.email.trim();
  const clientDisplayPhone = isClient
    ? clientPhone.trim()
    : clientMode === 'existing'
      ? selectedClient?.phone || ''
      : newClient.phone.trim();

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

    const mappedType = isClient
      ? viewingType
      : prefillInquiry?.inquiry_type === 'CONSULTATION'
        ? 'Online Consultation'
        : 'Site Visit';

    setSubmitting(true);
    setSubmitError('');
    try {
      const targetStatus = isClient
        ? 'REQUESTED'
        : isBroker
          ? brokerInitialStatus
          : 'CONFIRMED';
      const resolvedAgentId = isClient
        ? selectedAgent?.id || selectedProperty?.agent_id || selectedProperty?.listAgentKey || null
        : isBroker
          ? selectedAgent?.id || null
          : currentUserId || selectedAgent?.id || null;
      const resolvedAgentName = isClient
        ? selectedAgent?.full_name ||
          selectedAgent?.name ||
          selectedProperty?.agent_name ||
          selectedProperty?.agentName ||
          'Assigned Consultant'
        : selectedAgent?.full_name || selectedAgent?.name || 'Unassigned Queue';
      const resolvedMeetupLoc =
        meetupLocation.trim() ||
        selectedProperty?.location ||
        selectedProperty?.city ||
        'To be confirmed';
      const propLat = Number(selectedProperty?.latitude ?? selectedProperty?.coordinates?.lat);
      const propLng = Number(selectedProperty?.longitude ?? selectedProperty?.coordinates?.lng);
      const finalCoords =
        meetupCoords ||
        (Number.isFinite(propLat) && Number.isFinite(propLng) && propLat !== 0 && propLng !== 0
          ? [propLat, propLng]
          : null);
      const created = await appointmentService.createAppointment({
        client_id: isClient ? currentUser?.id || currentUserId || null : resolvedClient?.id || null,
        client_name: resolvedClient?.full_name || clientDisplayName,
        client_email: resolvedClient?.email || clientDisplayEmail,
        client_phone: clientDisplayPhone || resolvedClient?.phone || '',
        property_id: selectedProperty?.id ? String(selectedProperty.id) : null,
        property_title: selectedProperty?.title || 'General Appointment',
        property_address: selectedProperty?.location || selectedProperty?.city || '',
        location: resolvedMeetupLoc,
        agent_id: resolvedAgentId,
        agent_name: resolvedAgentName,
        appointment_date: date,
        appointment_time: time,
        duration_minutes: duration,
        appointment_type: mappedType,
        inquiry_id: prefillInquiry?.inquiry_id || undefined,
        notes: notes.trim(),
        ...(finalCoords ? { qualification_details: { meetup_coords: { lat: finalCoords[0], lng: finalCoords[1] } } } : {}),
        status: targetStatus,
      });

      const bundle = {
        token: created.approval_token || '',
        appointment_id: created.id,
        is_new_client: isNew,
        client_email: created.client_email,
        status: targetStatus,
        property_title: created.property_title || selectedProperty?.title || 'General Appointment',
        appointment_date: created.appointment_date || date,
        appointment_time: created.appointment_time || time,
        appointment_type: created.appointment_type || mappedType,
        agent_name: created.agent_name || resolvedAgentName,
      };
      setApprovalBundle(bundle);
      setStep(3);
      onCreated?.(created, bundle);
      toast({
        title: isClient
          ? 'Viewing Requested'
          : targetStatus === 'PENDING_APPROVAL'
            ? 'Submitted for Approval'
            : 'Appointment Confirmed',
        description: isClient
          ? `Your viewing request for ${bundle.property_title} has been submitted.`
          : targetStatus === 'PENDING_APPROVAL'
            ? 'Appointment submitted to the Broker approval queue.'
            : !isBroker
              ? `Appointment scheduled for ${created.client_name || created.client_email}. Your Managing Broker has been notified.`
              : `Appointment scheduled for ${created.client_name || created.client_email}.`,
      });
    } catch (err) {
      const msg = err?.response?.data?.error || err?.message || 'Unable to schedule appointment.';
      setSubmitError(msg);
      toast({ title: 'Could not create appointment', description: msg, variant: 'destructive' });
    } finally {
      setSubmitting(false);
    }
  };

  const approvalUrl = approvalBundle
    ? `${typeof window !== 'undefined' ? window.location.origin : ''}/appointments/approve/${approvalBundle.token}`
    : '';

  const copyApprovalLink = () => {
    if (!approvalUrl || typeof navigator === 'undefined' || !navigator.clipboard) return;
    navigator.clipboard.writeText(approvalUrl).then(() =>
      toast({ title: 'Copied', description: 'Approval link copied to clipboard.' })
    );
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent
          data-lenis-prevent="true"
          className="w-11/12 max-w-3xl max-h-[90svh] flex flex-col overflow-hidden p-0 gap-0 bg-surface border border-outline"
        >
          <div className="shrink-0 px-6 py-4 border-b border-outline">
            <DialogHeader>
              <div className="flex items-center justify-between gap-2 pr-10">
                <DialogTitle className="text-lg font-semibold text-on-surface">
                  {isClient ? 'Book a Viewing' : 'New Appointment'}
                </DialogTitle>
                {step < 3 && (
                  <Badge variant="outline" className="text-xs font-normal tabular-nums">
                    Step {step} of 2
                  </Badge>
                )}
              </div>
            </DialogHeader>
          </div>

          {step === 1 && (
            <>
              <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain custom-scrollbar px-6 py-5 flex flex-col gap-4">
              {!isClient && (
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
              )}

              <div className="flex flex-col gap-1.5">
                <SelectionTriggerButton
                  label="Property (Optional)"
                  icon={Building2}
                  hasValue={Boolean(selectedProperty)}
                  placeholder="Optional — browse and select a property..."
                  title={selectedProperty?.title || ''}
                  subtitle={
                    selectedProperty
                      ? `${selectedProperty.location} · ${formatPesoShort(selectedProperty.price_raw ?? selectedProperty.price)}`
                      : ''
                  }
                  thumbnailUrl={getPropertyThumbnail(selectedProperty)}
                  onClick={() => setPropertyModalOpen(true)}
                />
                {selectedProperty && (
                  <div className="flex justify-end">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setSelectedProperty(null)}
                      className="h-8 px-2 text-xs text-on-surface-variant hover:text-on-surface"
                    >
                      Clear property
                    </Button>
                  </div>
                )}
              </div>

              {isClient && (
                <div className="flex flex-col gap-4">
                  <div className="rounded-xl border border-outline bg-surface-variant/40 p-4 flex flex-col gap-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                        Your Contact Details
                      </span>
                      <Badge variant="outline" className="text-xs bg-surface">
                        Auto-filled
                      </Badge>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="flex flex-col gap-1.5">
                        <Label htmlFor="client-apt-name" className="text-xs font-semibold text-on-surface">
                          Full Name <span className="text-destructive">*</span>
                        </Label>
                        <Input
                          id="client-apt-name"
                          value={clientName}
                          onChange={(e) => setClientName(e.target.value)}
                          placeholder="Your full name"
                          className="h-10 bg-surface text-sm"
                          required
                        />
                      </div>
                      <div className="flex flex-col gap-1.5">
                        <Label htmlFor="client-apt-email" className="text-xs font-semibold text-on-surface">
                          Email Address <span className="text-destructive">*</span>
                        </Label>
                        <Input
                          id="client-apt-email"
                          type="email"
                          value={clientEmail}
                          onChange={(e) => setClientEmail(e.target.value)}
                          placeholder="you@email.com"
                          className="h-10 bg-surface text-sm"
                          required
                        />
                      </div>
                      <div className="flex flex-col gap-1.5">
                        <Label htmlFor="client-apt-phone" className="text-xs font-semibold text-on-surface">
                          Contact Phone <span className="text-destructive">*</span>
                        </Label>
                        <Input
                          id="client-apt-phone"
                          type="tel"
                          value={clientPhone}
                          onChange={(e) => setClientPhone(e.target.value)}
                          placeholder="+63 9XX XXX XXXX"
                          className="h-10 bg-surface text-sm tabular-nums"
                          required
                        />
                      </div>
                      <div className="flex flex-col gap-1.5">
                        <Label htmlFor="client-apt-location" className="text-xs font-semibold text-on-surface">
                          City or Address{' '}
                          <span className="font-normal text-on-surface-variant">(Optional)</span>
                        </Label>
                        <Input
                          id="client-apt-location"
                          value={clientLocation}
                          onChange={(e) => setClientLocation(e.target.value)}
                          placeholder="e.g. Makati City"
                          className="h-10 bg-surface text-sm"
                        />
                      </div>
                    </div>
                  </div>

                  <SelectionTriggerButton
                    label="Preferred Agent or Broker"
                    icon={Users}
                    hasValue={Boolean(selectedAgent)}
                    placeholder="Any available agent or broker..."
                    title={selectedAgent?.full_name || selectedAgent?.name || ''}
                    subtitle={
                      selectedAgent
                        ? selectedAgent.specialty || selectedAgent.email || 'Selected consultant'
                        : ''
                    }
                    badge={selectedAgent?.role === 'broker' ? 'Broker' : ''}
                    avatarName={selectedAgent?.full_name || selectedAgent?.name || ''}
                    onClick={() => setAgentModalOpen(true)}
                  />

                  <div className="flex flex-col gap-2">
                    <Label className="text-sm font-medium text-on-surface">Viewing Type</Label>
                    <div className="grid grid-cols-2 gap-2">
                      <Button
                        type="button"
                        variant={viewingType === 'Site Visit' ? 'default' : 'outline'}
                        onClick={() => setViewingType('Site Visit')}
                        className="min-h-11 text-sm font-medium"
                      >
                        In-Person Site Visit
                      </Button>
                      <Button
                        type="button"
                        variant={viewingType === 'Online Consultation' ? 'default' : 'outline'}
                        onClick={() => setViewingType('Online Consultation')}
                        className="min-h-11 text-sm font-medium"
                      >
                        Virtual Tour
                      </Button>
                    </div>
                  </div>
                </div>
              )}

              {isBroker && !isClient && (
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

              </div>

              <DialogFooter className="shrink-0 px-6 py-4 border-t border-outline bg-surface gap-2">
                <Button type="button" variant="outline" onClick={() => onOpenChange?.(false)} className="min-h-11">
                  {ACTION_LABELS.cancel}
                </Button>
                <Button type="button" disabled={!canProceedStep1} onClick={() => setStep(2)} className="min-h-11">
                  Next: Date &amp; Time
                  <ArrowRight className="size-4 ml-1" />
                </Button>
              </DialogFooter>
            </>
          )}

          {step === 2 && (
            <form onSubmit={handleCreateAndSendApproval} className="flex flex-col flex-1 min-h-0">
              <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain custom-scrollbar px-6 py-5 flex flex-col gap-5">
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
                  <span className="font-medium text-on-surface">
                    {selectedProperty?.title || 'No property selected (General)'}
                  </span>
                </div>
                <div>
                  <span className="text-on-surface-variant block">
                    {isClient ? 'Agent or Broker' : 'Agent'}
                  </span>
                  <span className="font-medium text-on-surface">
                    {isClient
                      ? selectedAgent?.full_name ||
                        selectedAgent?.name ||
                        selectedProperty?.agent_name ||
                        selectedProperty?.agentName ||
                        'Any Available Consultant'
                      : selectedAgent?.full_name || selectedAgent?.name || 'Unassigned Queue'}
                  </span>
                </div>
                {isClient && (
                  <div>
                    <span className="text-on-surface-variant block">Viewing Type</span>
                    <Badge variant="outline" className="text-xs py-0 h-5 bg-surface font-medium">
                      {viewingType === 'Online Consultation' ? 'Virtual Tour' : 'In-Person Site Visit'}
                    </Badge>
                  </div>
                )}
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
                existingAppointments={isClient && agentBusySlots.length > 0 ? agentBusySlots : appointments}
              />

              <div className="flex flex-col gap-2">
                <Label htmlFor="new-apt-meetup">Meet-Up Location</Label>
                <Input
                  id="new-apt-meetup"
                  value={meetupLocation}
                  onChange={(e) => setMeetupLocation(e.target.value)}
                  placeholder={selectedProperty?.location || 'Property site, branch office, or landmark...'}
                />
                <div className="isolate z-0 rounded-lg overflow-hidden border border-outline">
                  <LocationPinMap
                    position={
                      meetupCoords ||
                      (Number.isFinite(Number(selectedProperty?.latitude)) &&
                      Number.isFinite(Number(selectedProperty?.longitude)) &&
                      Number(selectedProperty?.latitude) !== 0
                        ? [Number(selectedProperty.latitude), Number(selectedProperty.longitude)]
                        : [14.5995, 120.9842])
                    }
                    zoom={17}
                    title={meetupLocation || selectedProperty?.title || 'Meet-Up Location'}
                    interactive
                    onChange={(nextPos) => {
                      const lat = Array.isArray(nextPos) ? Number(nextPos[0]) : Number(nextPos?.lat);
                      const lng = Array.isArray(nextPos) ? Number(nextPos[1]) : Number(nextPos?.lng);
                      if (Number.isFinite(lat) && Number.isFinite(lng)) {
                        setMeetupCoords([lat, lng]);
                      }
                    }}
                    className="h-44 w-full"
                  />
                </div>
                <p className="text-xs text-on-surface-variant">
                  Click or drag the map pin to set the exact meet-up point.
                </p>
              </div>

              <div className="flex flex-col gap-2">
                <Label htmlFor="new-apt-notes">Notes (optional)</Label>
                <Input
                  id="new-apt-notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={
                    isClient
                      ? 'Gate pass details, questions for the consultant, or special requests...'
                      : 'Gate pass instructions, parking notes, or buyer requests...'
                  }
                />
              </div>

              {isBroker && !isClient && (
                <div className="flex flex-col gap-2">
                  <Label htmlFor="new-apt-initial-status">Appointment Status</Label>
                  <NativeSelect
                    id="new-apt-initial-status"
                    value={brokerInitialStatus}
                    onChange={(e) => setBrokerInitialStatus(e.target.value)}
                    className="w-full h-10 text-sm"
                  >
                    <NativeSelectOption value="CONFIRMED">Confirm Immediately</NativeSelectOption>
                    <NativeSelectOption value="PENDING_APPROVAL">
                      Submit as Pending Approval
                    </NativeSelectOption>
                  </NativeSelect>
                </div>
              )}

              {submitError && (
                <Alert variant="destructive">
                  <AlertDescription className="text-xs">{submitError}</AlertDescription>
                </Alert>
              )}

              </div>

              <DialogFooter className="shrink-0 px-6 py-4 border-t border-outline bg-surface gap-2">
                <Button type="button" variant="outline" onClick={() => setStep(1)} disabled={submitting} className="min-h-11">
                  <ArrowLeft className="size-4 mr-1" />
                  Back
                </Button>
                <Button type="submit" disabled={!canSubmitStep2 || submitting} className="min-h-11">
                  {submitting ? (
                    <Loader2 className="size-4 mr-1.5 motion-safe:animate-spin" />
                  ) : (
                    <MailCheck className="size-4 mr-1.5" />
                  )}
                  {isClient
                    ? 'Request Viewing'
                    : isBroker && brokerInitialStatus === 'PENDING_APPROVAL'
                      ? 'Submit as Pending Approval'
                      : 'Confirm & Schedule'}
                </Button>
              </DialogFooter>
            </form>
          )}

          {step === 3 && approvalBundle && (
            <>
              <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain custom-scrollbar px-6 py-5 flex flex-col gap-4">
              {isClient ? (
                <div className="flex flex-col gap-3">
                  <Alert className="border-emerald-200 bg-emerald-50 text-emerald-900">
                    <ShieldCheck className="size-4 text-emerald-600" />
                    <AlertDescription>
                      Your viewing request has been submitted and is awaiting consultant confirmation.
                    </AlertDescription>
                  </Alert>
                  <div className="rounded-xl border border-outline bg-surface-variant/40 p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                    <div>
                      <span className="text-xs text-on-surface-variant block">Property</span>
                      <span className="font-semibold text-on-surface">{approvalBundle.property_title}</span>
                    </div>
                    <div>
                      <span className="text-xs text-on-surface-variant block">Viewing Type</span>
                      <span className="font-medium text-on-surface">
                        {approvalBundle.appointment_type === 'Online Consultation'
                          ? 'Virtual Tour'
                          : 'In-Person Site Visit'}
                      </span>
                    </div>
                    <div>
                      <span className="text-xs text-on-surface-variant block">Date &amp; Time</span>
                      <span className="font-medium text-on-surface tabular-nums">
                        {approvalBundle.appointment_date} at {approvalBundle.appointment_time}
                      </span>
                    </div>
                    <div>
                      <span className="text-xs text-on-surface-variant block">Consultant</span>
                      <span className="font-medium text-on-surface">{approvalBundle.agent_name}</span>
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  <Alert
                    className={
                      approvalBundle.status === 'CONFIRMED'
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                        : 'border-amber-200 bg-amber-50 text-amber-900'
                    }
                  >
                    <ShieldCheck
                      className={
                        approvalBundle.status === 'CONFIRMED'
                          ? 'size-4 text-emerald-600'
                          : 'size-4 text-amber-600'
                      }
                    />
                    <AlertDescription>
                      {approvalBundle.status === 'CONFIRMED' ? (
                        <>
                          Appointment <strong>confirmed</strong> for{' '}
                          <strong>{approvalBundle.property_title}</strong> on{' '}
                          <strong>{approvalBundle.appointment_date}</strong> at{' '}
                          <strong>{approvalBundle.appointment_time}</strong>.
                          {!isBroker ? ' Your Managing Broker has been notified.' : ''}
                        </>
                      ) : (
                        <>
                          Slot reserved as <strong>Pending Client Approval</strong>. We sent an email to{' '}
                          <strong>{approvalBundle.client_email}</strong> with a 1-click approval link.
                        </>
                      )}
                    </AlertDescription>
                  </Alert>

                  <div className="rounded-lg border border-outline bg-surface-variant/40 p-4 flex flex-col gap-3">
                    <span className="text-xs font-medium text-on-surface">
                      Client Approval Link
                    </span>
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
                </>
              )}

              </div>

              <DialogFooter className="shrink-0 px-6 py-4 border-t border-outline bg-surface">
                <Button type="button" onClick={() => onOpenChange?.(false)} className="min-h-11">
                  Done
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Separate Selection Modals */}
      {!isClient && (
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
      )}

      <PropertyPickerModal
        open={propertyModalOpen}
        onOpenChange={setPropertyModalOpen}
        properties={effectiveProperties}
        selectedPropertyId={selectedProperty?.id || ''}
        allowNone
        onSelect={(picked) => {
          setSelectedProperty(picked);
          if (isClient && picked && !selectedAgent) {
            const propAgentId = picked.agent_id || picked.listAgentKey || null;
            if (propAgentId) {
              const matched = effectiveAgents.find((a) => String(a.id) === String(propAgentId));
              if (matched) {
                setSelectedAgent(matched);
              } else if (picked.agent_name || picked.agentName) {
                setSelectedAgent({
                  id: propAgentId,
                  full_name: picked.agent_name || picked.agentName,
                  name: picked.agent_name || picked.agentName,
                  specialty: 'Listing Consultant',
                });
              }
            }
          }
        }}
      />

      {(isBroker || isClient) && (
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

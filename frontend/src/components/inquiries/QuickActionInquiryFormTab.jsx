import React, { useEffect, useMemo, useState } from 'react';
import { BookmarkCheck, CheckCircle2, FileCheck2, Save, Send, Sparkles, UserCheck } from 'lucide-react';
import { toast } from 'sonner';
import { inquiryService } from '@/services/inquiryService';
import { saleService } from '@/services/saleService';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PhoneNumberInput } from '@/components/ui/phone-input';
import { Label } from '@/components/ui/label';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Textarea } from '@/components/ui/textarea';
import InquirySummaryModal from '@/components/appointments/InquirySummaryModal';
import {
  CLIENT_RECORDS_UPDATED_EVENT,
  createEmptyReservationKyc,
  extractAutoFillFromInquiry,
  getSubmittedClientRecord,
  loadInquiryFormDraft,
  saveInquiryFormDraft,
  submitClientInquiryRecord,
} from './inquiryAutoFillHelper';
import Stage3ReservationKycForm from './Stage3ReservationKycForm';

const FINANCING_OPTIONS = [
  'Spot Cash',
  'Deferred Cash',
  'Bank Financing',
  'Pag-IBIG Housing Loan',
  'In-House Financing',
];

const TIMELINE_OPTIONS = [
  'Immediate (Within 30 days)',
  '1–3 Months',
  '3–6 Months',
  'Just Browsing',
];

const BUYER_CLASS_OPTIONS = [
  'Direct Buyer',
  'Representing a Buyer (SPA / Family)',
  'Co-Broker / Referring Agent',
];

function buildInitialDraft(inquiry, property) {
  const saved = loadInquiryFormDraft(inquiry?.id);
  if (saved) return saved;
  return {
    fullName: inquiry?.client_name || '',
    email: inquiry?.client_email || '',
    mobile: inquiry?.client_phone || '',
    currentCity: inquiry?.client_city || '',
    buyerClass: 'Direct Buyer',
    targetReference: property?.title || inquiry?.property_title || '',
    location: property?.location || inquiry?.property_location || inquiry?.location || '',
    preferredSpecs: '',
    budgetRange: property?.price || inquiry?.property_price || '',
    financingMode: 'Bank Financing',
    purchaseTimeline: '1–3 Months',
    natureOfInquiry: ['Schedule a Site Viewing / Tripping'],
    clientMessage: inquiry?.last_message || inquiry?.message || '',
    reservationKyc: createEmptyReservationKyc(inquiry),
  };
}

export default function QuickActionInquiryFormTab({
  inquiry = null,
  property = null,
  onSendReply,
  sendingReply = false,
}) {
  const [formState, setFormState] = useState(() => buildInitialDraft(inquiry, property));
  const [autoFillInfo, setAutoFillInfo] = useState(null);
  const [submittedRecord, setSubmittedRecord] = useState(() =>
    getSubmittedClientRecord(inquiry?.id)
  );
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [requestingReservation, setRequestingReservation] = useState(false);
  const [reservationRequested, setReservationRequested] = useState(false);
  const [convertingClient, setConvertingClient] = useState(false);
  const [convertedToClient, setConvertedToClient] = useState(false);
  const [formStage, setFormStage] = useState('client_form');
  const [savingKyc, setSavingKyc] = useState(false);

  useEffect(() => {
    setFormState(buildInitialDraft(inquiry, property));
    setAutoFillInfo(null);
    setSubmittedRecord(getSubmittedClientRecord(inquiry?.id));
    setReservationRequested(false);
    setConvertedToClient(inquiry?.status === 'closed');
  }, [inquiry?.id, inquiry?.status]);

  useEffect(() => {
    let active = true;
    if (!inquiry?.id) return undefined;
    inquiryService.getReservationKyc?.(inquiry.id)?.then((remoteKyc) => {
      if (!active || !remoteKyc) return;
      setFormState((prev) => ({
        ...prev,
        reservationKyc: {
          ...createEmptyReservationKyc(inquiry),
          ...(prev.reservationKyc || {}),
          ...remoteKyc,
        },
      }));
    });
    return () => {
      active = false;
    };
  }, [inquiry?.id]);

  useEffect(() => {
    const sync = () => setSubmittedRecord(getSubmittedClientRecord(inquiry?.id));
    window.addEventListener(CLIENT_RECORDS_UPDATED_EVENT, sync);
    return () => window.removeEventListener(CLIENT_RECORDS_UPDATED_EVENT, sync);
  }, [inquiry?.id]);

  const updateField = (key, value) => {
    setFormState((prev) => {
      const next = { ...prev, [key]: value };
      if (inquiry?.id) saveInquiryFormDraft(inquiry.id, next);
      return next;
    });
  };

  const updateKycField = (key, value) => {
    setFormState((prev) => {
      const next = {
        ...prev,
        reservationKyc: {
          ...createEmptyReservationKyc(inquiry),
          ...(prev.reservationKyc || {}),
          [key]: value,
        },
      };
      if (inquiry?.id) saveInquiryFormDraft(inquiry.id, next);
      return next;
    });
  };

  const handleSaveKyc = async () => {
    if (!inquiry || savingKyc) return;
    const kyc = {
      ...createEmptyReservationKyc(inquiry),
      ...(formState.reservationKyc || {}),
    };
    if (!kyc.legalFirstName.trim() || !kyc.legalLastName.trim()) {
      toast.error('Legal First Name and Legal Last Name are required.');
      return;
    }
    if (!kyc.dateOfBirth || !kyc.placeOfBirth.trim()) {
      toast.error('Date of Birth and Place of Birth are required.');
      return;
    }
    if (kyc.civilStatus === 'Married' && !kyc.spouseFullName.trim()) {
      toast.error("Spouse's Full Legal Name is required when Civil Status is Married.");
      return;
    }
    if (!kyc.tin.trim() || !kyc.govIdNumber1.trim() || !kyc.permanentAddress.trim()) {
      toast.error('TIN, Government ID Number 1, and Permanent Address are required.');
      return;
    }

    setSavingKyc(true);
    try {
      let persisted = kyc;
      if (inquiryService.saveReservationKyc) {
        try {
          persisted = await inquiryService.saveReservationKyc(inquiry.id, kyc);
        } catch (apiErr) {
          if (apiErr?.response?.status === 400) {
            throw new Error(apiErr.response?.data?.error || 'Please check Stage 3 KYC fields.');
          }
        }
      }
      const nextFormState = { ...formState, reservationKyc: persisted };
      setFormState(nextFormState);
      const saved = submitClientInquiryRecord(inquiry, nextFormState, property);
      setSubmittedRecord(saved);
      toast.success('Stage 3 Reservation & KYC submitted for Broker review.');
    } catch (err) {
      toast.error(err?.message || 'Unable to submit Stage 3 Reservation & KYC.');
    } finally {
      setSavingKyc(false);
    }
  };

  const handleAutoFill = () => {
    if (!inquiry) return;
    const { formData, filledFields, missingFields } = extractAutoFillFromInquiry(inquiry, property);
    setFormState(formData);
    saveInquiryFormDraft(inquiry.id, formData);
    setAutoFillInfo({ filledFields, missingFields });
    toast.success(`Auto-filled ${filledFields.length} fields from conversation & listing.`);
  };

  const handleSubmitClientDetails = (e) => {
    e.preventDefault();
    if (!inquiry) return;
    if (!formState.fullName.trim()) {
      toast.error('Please enter the client full name before submitting.');
      return;
    }
    const saved = submitClientInquiryRecord(inquiry, formState, property);
    setSubmittedRecord(saved);
    toast.success('Client details saved and submitted for Broker review.');
  };

  const handleConvertToClient = async () => {
    if (!inquiry || convertingClient || convertedToClient) return;
    setConvertingClient(true);
    try {
      await inquiryService.changeBusinessStatus(inquiry.id, {
        businessStatus: 'inactive',
        outcome: 'converted_to_client',
        reason: 'Reservation approved and buyer converted to client.',
      });
      setConvertedToClient(true);
      toast.success('Lead converted to Client and logged to audit trail.');

      if (onSendReply) {
        await onSendReply(
          `Handover complete: ${formState.fullName.trim() || inquiry.client_name || 'Buyer'} converted to Client.`
        );
      }
    } catch (err) {
      toast.error(err?.message || 'Unable to convert lead to client.');
    } finally {
      setConvertingClient(false);
    }
  };

  const handleRequestReservation = async () => {
    if (!inquiry || requestingReservation || reservationRequested) return;
    if (!formState.fullName.trim()) {
      toast.error('Please enter the client full name before requesting a reservation.');
      return;
    }

    const rawValue = property?.price ?? inquiry?.property_price ?? formState.budgetRange ?? 0;
    const parsedValue = Number(String(rawValue).replace(/[^0-9.]/g, '')) || 1;
    const propertyTitle =
      formState.targetReference || property?.title || inquiry?.property_title || 'Listed Property';

    setRequestingReservation(true);
    try {
      await saleService.createSale({
        property_id: String(property?.id || inquiry?.property_id || inquiry?.propertyId || inquiry.id),
        property_title: propertyTitle,
        property_location:
          formState.location || property?.location || inquiry?.property_location || 'Metro Manila',
        client_name: formState.fullName.trim(),
        agent_id: String(inquiry?.assigned_agent_id || inquiry?.agent_id || inquiry?.agentId || 'agent-1'),
        agent_name: inquiry?.agent_name || inquiry?.agentName || 'Assigned Advisor',
        sale_date: new Date().toISOString().split('T')[0],
        property_value: parsedValue,
        status: 'PENDING',
        deal_stage: 'IN_NEGOTIATION',
        notes: `Reservation requested from inquiry #${inquiry.id} (${formState.financingMode}, ${formState.purchaseTimeline}).`,
      });
      setReservationRequested(true);
      toast.success('Reservation request submitted for Broker review.');

      if (onSendReply) {
        await onSendReply(
          `Reservation requested for ${propertyTitle} (${formState.fullName.trim()}). Pending Broker review.`
        );
      }
    } catch (err) {
      toast.error(err?.message || 'Unable to submit reservation request.');
    } finally {
      setRequestingReservation(false);
    }
  };

  const mockAppointmentForSlip = useMemo(() => {
    if (!inquiry) return null;
    return {
      id: inquiry.id,
      inquiry_id: inquiry.reference_code || inquiry.id,
      inquiry_type: inquiry.inquiry_type || 'SITE_VISIT',
      client_name: formState.fullName || inquiry.client_name || 'Client',
      client_email: formState.email || inquiry.client_email || 'client@example.com',
      client_phone: formState.mobile || inquiry.client_phone || '+63 917 000 0000',
      property_id: property?.id || inquiry.property_id || '1',
      property_title: formState.targetReference || inquiry.property_title || 'Selected Property',
      location: formState.location || inquiry.property_location || 'Metro Manila',
      agent_id: inquiry.agent_id || null,
      agent_name: inquiry.agent_name || 'Assigned Agent',
      appointment_date: new Date().toISOString().split('T')[0],
      appointment_time: '10:00 AM',
      appointment_type: 'Site Visit',
      status: 'REQUESTED',
      notes: formState.clientMessage || inquiry.last_message || '',
    };
  }, [inquiry, property, formState]);

  const formOverrides = useMemo(
    () => ({
      client: {
        full_name: formState.fullName,
        email: formState.email,
        mobile: formState.mobile,
        current_city: formState.currentCity || 'Metro Manila',
        buyer_class: formState.buyerClass,
      },
      property: {
        target_reference: formState.targetReference,
        location: formState.location,
        preferred_specs: formState.preferredSpecs || 'Standard Unit Specs',
        budget_range: formState.budgetRange || 'To be confirmed',
        financing_mode: formState.financingMode,
        purchase_timeline: formState.purchaseTimeline,
        nature_of_inquiry: formState.natureOfInquiry,
        client_message: formState.clientMessage,
      },
      reservationKyc: formState.reservationKyc || null,
    }),
    [formState]
  );

  const handleSendSummaryToChat = async () => {
    if (!onSendReply || !inquiry) return;
    const summaryText = [
      `Property Inquiry Form Summary (${inquiry.reference_code || inquiry.id}):`,
      `• Client: ${formState.fullName || inquiry.client_name}`,
      `• Target Property: ${formState.targetReference || inquiry.property_title}`,
      `• Budget: ${formState.budgetRange || 'To be confirmed'}`,
      `• Financing: ${formState.financingMode}`,
      `• Timeline: ${formState.purchaseTimeline}`,
    ].join('\n');
    await onSendReply(summaryText);
    toast.success('Inquiry form summary sent to chat.');
  };

  if (!inquiry) return null;

  return (
    <form
      onSubmit={handleSubmitClientDetails}
      className="flex flex-col gap-3"
      data-testid="quick-action-form-tab"
    >
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div
          className="inline-flex items-center rounded-lg border border-outline bg-background p-0.5 gap-1"
          role="group"
          aria-label="Inquiry Form Stage Switcher"
        >
          <Button
            type="button"
            variant={formStage === 'client_form' ? 'default' : 'ghost'}
            size="sm"
            onClick={() => setFormStage('client_form')}
            className="min-h-8 px-2.5 text-xs"
          >
            Client Form
          </Button>
          <Button
            type="button"
            variant={formStage === 'stage3_kyc' ? 'default' : 'ghost'}
            size="sm"
            onClick={() => setFormStage('stage3_kyc')}
            className="min-h-8 px-2.5 text-xs"
          >
            Stage 3: Reservation &amp; KYC
          </Button>
        </div>

        {formStage === 'client_form' && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleAutoFill}
            className="min-h-9 px-2.5 gap-1.5 text-xs"
          >
            <Sparkles className="size-3.5 text-primary" />
            <span>Auto-Fill from Chat</span>
          </Button>
        )}
      </div>

      {submittedRecord && (
        <Alert
          className={
            submittedRecord.reviewStatus === 'approved'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : submittedRecord.reviewStatus === 'needs_revision'
              ? 'border-red-200 bg-red-50 text-red-900'
              : 'border-amber-200 bg-amber-50 text-amber-900'
          }
        >
          <CheckCircle2 className="size-4 shrink-0" />
          <AlertDescription className="text-xs leading-relaxed flex flex-col gap-1">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <strong>
                {submittedRecord.reviewStatus === 'approved'
                  ? 'Approved by Broker'
                  : submittedRecord.reviewStatus === 'needs_revision'
                  ? 'Broker Requested Revision'
                  : 'Submitted for Broker Review'}
              </strong>
              <Badge variant="outline" className="text-xs">
                Saved in Clients
              </Badge>
            </div>
            {submittedRecord.brokerNote && (
              <span>Broker note: {submittedRecord.brokerNote}</span>
            )}
          </AlertDescription>
        </Alert>
      )}

      {autoFillInfo && (
        <div className="rounded-lg border border-outline bg-background p-2.5 flex flex-col gap-1 text-xs">
          <div className="flex items-center gap-1.5 font-semibold text-primary">
            <Sparkles className="size-3.5 shrink-0" />
            <span>Auto-filled {autoFillInfo.filledFields.length} fields</span>
          </div>
          {autoFillInfo.missingFields.length > 0 && (
            <p className="text-on-surface-variant leading-snug">
              Review: {autoFillInfo.missingFields.join(', ')}
            </p>
          )}
        </div>
      )}

      {formStage === 'stage3_kyc' ? (
        <Stage3ReservationKycForm
          kycState={formState.reservationKyc || createEmptyReservationKyc(inquiry)}
          onChange={updateKycField}
          onSaveKyc={handleSaveKyc}
          saving={savingKyc}
        />
      ) : (
        <>
          {/* Editable Client & Inquiry Form */}
      <div className="flex flex-col gap-2.5">
        <div className="flex flex-col gap-1">
          <Label htmlFor="qa-form-fullname" className="text-xs font-medium">
            Client Full Name
          </Label>
          <Input
            id="qa-form-fullname"
            value={formState.fullName}
            onChange={(e) => updateField('fullName', e.target.value)}
            required
            className="h-9 text-xs"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <div className="flex flex-col gap-1">
            <Label htmlFor="qa-form-email" className="text-xs font-medium">
              Email Address
            </Label>
            <Input
              id="qa-form-email"
              type="email"
              value={formState.email}
              onChange={(e) => updateField('email', e.target.value)}
              placeholder="client@email.com"
              className="h-9 text-xs"
            />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="qa-form-mobile" className="text-xs font-medium">
              Mobile Number
            </Label>
            <PhoneNumberInput
              id="qa-form-mobile"
              value={formState.mobile}
              onChange={(val) => updateField('mobile', val)}
              inputClassName="h-9 text-xs tabular-nums"
              selectClassName="h-9 text-xs"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <div className="flex flex-col gap-1">
            <Label htmlFor="qa-form-city" className="text-xs font-medium">
              Current City
            </Label>
            <Input
              id="qa-form-city"
              value={formState.currentCity}
              onChange={(e) => updateField('currentCity', e.target.value)}
              placeholder="e.g. Pasig City"
              className="h-9 text-xs"
            />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="qa-form-budget" className="text-xs font-medium">
              Budget Range
            </Label>
            <Input
              id="qa-form-budget"
              value={formState.budgetRange}
              onChange={(e) => updateField('budgetRange', e.target.value)}
              placeholder="e.g. ₱4.5M"
              className="h-9 text-xs tabular-nums"
            />
          </div>
        </div>

        <div className="flex flex-col gap-1">
          <Label htmlFor="qa-form-financing" className="text-xs font-medium">
            Financing Mode
          </Label>
          <NativeSelect
            id="qa-form-financing"
            value={formState.financingMode}
            onChange={(e) => updateField('financingMode', e.target.value)}
            className="w-full h-9 text-xs"
          >
            {FINANCING_OPTIONS.map((opt) => (
              <NativeSelectOption key={opt} value={opt}>
                {opt}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>

        <div className="flex flex-col gap-1">
          <Label htmlFor="qa-form-timeline" className="text-xs font-medium">
            Target Timeline
          </Label>
          <NativeSelect
            id="qa-form-timeline"
            value={formState.purchaseTimeline}
            onChange={(e) => updateField('purchaseTimeline', e.target.value)}
            className="w-full h-9 text-xs"
          >
            {TIMELINE_OPTIONS.map((opt) => (
              <NativeSelectOption key={opt} value={opt}>
                {opt}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>

        <div className="flex flex-col gap-1">
          <Label htmlFor="qa-form-buyerclass" className="text-xs font-medium">
            Buyer Classification
          </Label>
          <NativeSelect
            id="qa-form-buyerclass"
            value={formState.buyerClass}
            onChange={(e) => updateField('buyerClass', e.target.value)}
            className="w-full h-9 text-xs"
          >
            {BUYER_CLASS_OPTIONS.map((opt) => (
              <NativeSelectOption key={opt} value={opt}>
                {opt}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>

        <div className="flex flex-col gap-1">
          <Label htmlFor="qa-form-notes" className="text-xs font-medium">
            Key Inquiry Notes
          </Label>
          <Textarea
            id="qa-form-notes"
            value={formState.clientMessage}
            onChange={(e) => updateField('clientMessage', e.target.value)}
            rows={2}
            className="text-xs resize-none"
          />
        </div>
      </div>

          <Button type="submit" className="w-full min-h-11">
            <Save data-icon="inline-start" />
            <span>
              {submittedRecord ? 'Update & Resubmit to Broker' : 'Submit & Save Client Details'}
            </span>
          </Button>
        </>
      )}

      {/* Action Buttons */}
      <div className="flex flex-col gap-2 pt-1">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setSummaryOpen(true)}
          className="w-full min-h-10"
        >
          <FileCheck2 data-icon="inline-start" />
          <span>Auto-Generate A4 Form</span>
        </Button>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleRequestReservation}
          disabled={!inquiry || requestingReservation || reservationRequested || sendingReply}
          className="w-full min-h-10"
        >
          <BookmarkCheck data-icon="inline-start" />
          <span>
            {reservationRequested
              ? 'Reservation Requested'
              : requestingReservation
                ? 'Requesting Reservation...'
                : 'Request Reservation'}
          </span>
        </Button>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleConvertToClient}
          disabled={!inquiry || convertingClient || convertedToClient || sendingReply}
          className="w-full min-h-10"
        >
          <UserCheck data-icon="inline-start" />
          <span>
            {convertedToClient
              ? 'Converted to Client'
              : convertingClient
                ? 'Converting to Client...'
                : 'Convert to Client'}
          </span>
        </Button>

        {onSendReply && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleSendSummaryToChat}
            disabled={sendingReply}
            className="w-full min-h-10"
          >
            <Send data-icon="inline-start" />
            <span>Send Summary to Chat</span>
          </Button>
        )}
      </div>

      <InquirySummaryModal
        open={summaryOpen}
        onOpenChange={setSummaryOpen}
        appointment={mockAppointmentForSlip}
        role="agent"
        formOverrides={formOverrides}
      />
    </form>
  );
}

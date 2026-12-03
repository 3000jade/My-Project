import React, { useEffect, useMemo, useState } from 'react';
import { FileCheck2, Send, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Textarea } from '@/components/ui/textarea';
import InquirySummaryModal from '@/components/appointments/InquirySummaryModal';
import {
  extractAutoFillFromInquiry,
  loadInquiryFormDraft,
  saveInquiryFormDraft,
} from './inquiryAutoFillHelper';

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
  const [summaryOpen, setSummaryOpen] = useState(false);

  useEffect(() => {
    setFormState(buildInitialDraft(inquiry, property));
    setAutoFillInfo(null);
  }, [inquiry?.id]);

  const updateField = (key, value) => {
    setFormState((prev) => {
      const next = { ...prev, [key]: value };
      if (inquiry?.id) saveInquiryFormDraft(inquiry.id, next);
      return next;
    });
  };

  const handleAutoFill = () => {
    if (!inquiry) return;
    const { formData, filledFields, missingFields } = extractAutoFillFromInquiry(inquiry, property);
    setFormState(formData);
    saveInquiryFormDraft(inquiry.id, formData);
    setAutoFillInfo({ filledFields, missingFields });
    toast.success(`Auto-filled ${filledFields.length} fields from conversation & listing.`);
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
    <div className="flex flex-col gap-3" data-testid="quick-action-form-tab">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
          Inquiry Form
        </p>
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
      </div>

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

      {/* Compact Editable Quick Form */}
      <div className="flex flex-col gap-2.5">
        <div className="flex flex-col gap-1">
          <Label htmlFor="qa-form-fullname" className="text-xs font-medium">
            Client Full Name
          </Label>
          <Input
            id="qa-form-fullname"
            value={formState.fullName}
            onChange={(e) => updateField('fullName', e.target.value)}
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
            placeholder="e.g. ₱4.5M – ₱5.5M"
            className="h-9 text-xs tabular-nums"
          />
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

      {/* Action Buttons */}
      <div className="flex flex-col gap-2 pt-1">
        <Button
          type="button"
          onClick={() => setSummaryOpen(true)}
          className="w-full min-h-11"
        >
          <FileCheck2 data-icon="inline-start" />
          <span>Auto-Generate A4 Form</span>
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
    </div>
  );
}

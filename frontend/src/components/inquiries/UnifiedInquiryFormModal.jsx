import React, { useEffect, useMemo, useState } from 'react';
import { format } from 'date-fns';
import {
  AlertCircle,
  BookmarkCheck,
  Building2,
  CalendarPlus,
  ExternalLink,
  FileText,
  Loader2,
  Mail,
  MapPin,
  Phone,
  Save,
  Send,
  ShieldCheck,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/components/ui';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import AgentScheduleCalendarPicker from '@/components/appointments/AgentScheduleCalendarPicker';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { PhoneNumberInput } from '@/components/ui/phone-input';
import { Textarea } from '@/components/ui/textarea';
import { PropertyPickerModal } from '@/components/appointments/VisualAssignmentPickers';
import { appointmentService } from '@/services/appointmentService';
import { inquiryService } from '@/services/inquiryService';
import propertyService from '@/services/propertyService';
import { saleService } from '@/services/saleService';
import {
  INQUIRY_TYPE_OPTIONS,
  formatPesoShort,
  getInquiryPipelineState,
  getInquiryTypeMeta,
  getPropertyThumbnail,
} from '@/utils/appointmentHelpers';
import {
  extractAutoFillFromInquiry,
  loadInquiryFormDraft,
  reviewSubmittedClientRecord,
  saveInquiryFormDraft,
  submitClientInquiryRecord,
} from './inquiryAutoFillHelper';

const FINANCING_OPTIONS = [
  'Undecided',
  'Spot Cash',
  'Deferred Cash',
  'Bank Financing',
  'Pag-IBIG Housing Loan',
  'In-House Financing',
];

const TIMELINE_OPTIONS = [
  'Undecided',
  'Immediate (Within 30 days)',
  '1–3 Months',
  '3–6 Months',
  'Just Browsing',
];

const BUYER_CLASS_OPTIONS = [
  'Direct Buyer',
  'Representing a Buyer (SPA or Family)',
  'Co-Broker or Referring Agent',
];

const VIEWING_MODE_OPTIONS = [
  'Site Visit (In-Person)',
  'Virtual Tour',
];

const HOURS_12 = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'];
const MINUTES_5 = ['00', '05', '10', '15', '20', '25', '30', '35', '40', '45', '50', '55'];

function parseTimeParts(raw = '') {
  const s = String(raw || '').trim();
  if (!s) return { hour: '', minute: '', period: 'AM' };
  const m12 = s.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (m12) {
    const h = String(Number(m12[1])).padStart(2, '0');
    const mins = String(Math.floor(Number(m12[2]) / 5) * 5).padStart(2, '0');
    return { hour: h, minute: mins, period: m12[3].toUpperCase() };
  }
  const m24 = s.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (m24) {
    const h24 = Number(m24[1]);
    const mins = String(Math.floor(Number(m24[2]) / 5) * 5).padStart(2, '0');
    const period = h24 >= 12 ? 'PM' : 'AM';
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    return { hour: String(h12).padStart(2, '0'), minute: mins, period };
  }
  return { hour: '', minute: '', period: 'AM' };
}

function partsTo24h(parts) {
  if (!parts.hour) return '';
  let h = Number(parts.hour);
  if (parts.period === 'PM' && h < 12) h += 12;
  if (parts.period === 'AM' && h === 12) h = 0;
  const m = parts.minute || '00';
  return `${String(h).padStart(2, '0')}:${m}`;
}

function TimeSelectDropdowns({ idPrefix, label, value, onChange, disabled = false }) {
  const parts = parseTimeParts(value);
  const handlePartChange = (key, nextVal) => {
    const next = {
      ...parts,
      [key]: nextVal,
    };
    if (key === 'hour' && nextVal && !next.minute) {
      next.minute = '00';
    }
    if ((key === 'minute' || key === 'period') && !next.hour) {
      next.hour = '09';
      if (!next.minute) next.minute = '00';
    }
    onChange(next.hour ? partsTo24h(next) : '');
  };

  return (
    <div className="grid grid-cols-3 gap-1.5">
      <NativeSelect
        id={`${idPrefix}-hour`}
        aria-label={`${label} hour`}
        value={parts.hour}
        disabled={disabled}
        onChange={(e) => handlePartChange('hour', e.target.value)}
        className="w-full h-10 text-sm tabular-nums"
      >
        <NativeSelectOption value="">Hr</NativeSelectOption>
        {HOURS_12.map((h) => (
          <NativeSelectOption key={h} value={h}>
            {h}
          </NativeSelectOption>
        ))}
      </NativeSelect>
      <NativeSelect
        id={`${idPrefix}-minute`}
        aria-label={`${label} minute`}
        value={parts.minute}
        disabled={disabled}
        onChange={(e) => handlePartChange('minute', e.target.value)}
        className="w-full h-10 text-sm tabular-nums"
      >
        <NativeSelectOption value="">Min</NativeSelectOption>
        {MINUTES_5.map((m) => (
          <NativeSelectOption key={m} value={m}>
            {m}
          </NativeSelectOption>
        ))}
      </NativeSelect>
      <NativeSelect
        id={`${idPrefix}-period`}
        aria-label={`${label} period`}
        value={parts.period}
        disabled={disabled}
        onChange={(e) => handlePartChange('period', e.target.value)}
        className="w-full h-10 text-sm"
      >
        <NativeSelectOption value="AM">AM</NativeSelectOption>
        <NativeSelectOption value="PM">PM</NativeSelectOption>
      </NativeSelect>
    </div>
  );
}

function parseIsoDateLocal(value = '') {
  if (!value) return undefined;
  const parts = String(value).split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return undefined;
  return new Date(parts[0], parts[1] - 1, parts[2]);
}

function computeDurationMinutes(startTime = '', endTime = '') {
  if (!startTime || !endTime) return 60;
  const [sh, sm] = String(startTime).split(':').map(Number);
  const [eh, em] = String(endTime).split(':').map(Number);
  if ([sh, sm, eh, em].some(Number.isNaN)) return 60;
  const diff = eh * 60 + em - (sh * 60 + sm);
  return diff > 0 ? diff : 60;
}

const FORM_META = {
  general: {
    title: 'General Client Detail Inquiry Form',
    description:
      'Review or update the client profile, budget, and preferences, then save or send to the client.',
    icon: FileText,
  },
  schedule: {
    title: 'Schedule Inquiry Form',
    description:
      'Set the viewing date, time, and format, save it to the client record, and share the schedule.',
    icon: CalendarPlus,
  },
  reservation: {
    title: 'Reservation Application & Buyer Information Sheet',
    description:
      'Complete the buyer information sheet and reservation deposit details for broker review and invoicing.',
    icon: BookmarkCheck,
  },
};

function buildInitialDraft(inquiry, property, currentUser = null, formCard = null) {
  const saved = loadInquiryFormDraft(inquiry?.id) || {};
  const cardData = formCard?.formData || {};
  const pipeline = getInquiryPipelineState(inquiry);
  const fallbackAgentName =
    inquiry?.agent_name ||
    currentUser?.full_name ||
    currentUser?.name ||
    '';

  return {
    fullName: cardData.fullName ?? saved.fullName ?? inquiry?.client_name ?? '',
    email: cardData.email ?? saved.email ?? inquiry?.client_email ?? '',
    mobile: cardData.mobile ?? saved.mobile ?? inquiry?.client_phone ?? '',
    currentCity: cardData.currentCity ?? saved.currentCity ?? inquiry?.client_city ?? '',
    agentName: cardData.agentName ?? saved.agentName ?? fallbackAgentName,
    buyerClass: cardData.buyerClass ?? saved.buyerClass ?? 'Direct Buyer',
    targetPropertyId:
      cardData.targetPropertyId ?? saved.targetPropertyId ?? property?.id ?? inquiry?.property_id ?? '',
    targetReference:
      cardData.propertyTitle ?? cardData.targetReference ?? saved.targetReference ?? property?.title ?? inquiry?.property_title ?? '',
    location:
      cardData.propertyLocation ??
      cardData.location ??
      saved.location ??
      property?.location ??
      inquiry?.property_location ??
      inquiry?.location ??
      '',
    preferredSpecs: cardData.preferredSpecs ?? saved.preferredSpecs ?? '',
    budgetRange:
      cardData.budgetRange ??
      saved.budgetRange ??
      cardData.propertyPrice ??
      property?.price ??
      inquiry?.property_price ??
      '',
    financingMode: cardData.financingMode ?? saved.financingMode ?? 'Undecided',
    purchaseTimeline: cardData.purchaseTimeline ?? saved.purchaseTimeline ?? 'Undecided',
    natureOfInquiry: saved.natureOfInquiry ?? ['Schedule a Site Viewing or Tripping'],
    clientMessage: cardData.clientMessage ?? saved.clientMessage ?? inquiry?.last_message ?? inquiry?.message ?? '',
    scheduleDate: cardData.scheduleDate ?? saved.scheduleDate ?? '',
    scheduleTime: cardData.scheduleTime ?? saved.scheduleTime ?? '',
    scheduleEndTime: cardData.scheduleEndTime ?? saved.scheduleEndTime ?? '',
    viewingMode:
      ['Office Consultation', 'Consultation'].includes(cardData.viewingMode ?? saved.viewingMode)
        ? 'Site Visit (In-Person)'
        : (cardData.viewingMode ?? saved.viewingMode ?? 'Site Visit (In-Person)'),
    inquiryType: cardData.inquiryType ?? saved.inquiryType ?? pipeline.inquiry_type ?? 'SITE_VISIT',
    scheduleNotes: cardData.scheduleNotes ?? saved.scheduleNotes ?? '',
  };
}

function getAgentInitials(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'AG';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function AssignedAgentSummaryCard({ agent }) {
  if (!agent?.name) return null;
  return (
    <div className="rounded-xl border border-outline bg-background p-3 flex items-center gap-3 text-xs">
      <Avatar className="size-11 shrink-0">
        {agent.avatar && <AvatarImage src={agent.avatar} alt={agent.name} />}
        <AvatarFallback className="bg-teal-100 text-primary font-semibold text-xs">
          {getAgentInitials(agent.name)}
        </AvatarFallback>
      </Avatar>

      <div className="min-w-0 flex-1 flex flex-col gap-1">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 font-semibold text-on-surface min-w-0">
            <UserCheck className="size-3.5 text-primary shrink-0" />
            <span className="truncate">{agent.name}</span>
            {agent.roleLabel && (
              <Badge variant="outline" className="text-xs normal-case tracking-normal shrink-0">
                {agent.roleLabel}
              </Badge>
            )}
          </div>
          {agent.prcLicense && (
            <Badge variant="outline" className="text-xs gap-1 tabular-nums shrink-0">
              <ShieldCheck className="size-3 text-primary" />
              PRC {agent.prcLicense}
            </Badge>
          )}
        </div>
        {(agent.email || agent.phone) && (
          <div className="flex items-center gap-3 flex-wrap text-on-surface-variant">
            {agent.email && (
              <span className="inline-flex items-center gap-1.5 min-w-0">
                <Mail className="size-3.5 text-primary shrink-0" />
                <span className="truncate">{agent.email}</span>
              </span>
            )}
            {agent.phone && (
              <span className="inline-flex items-center gap-1.5 tabular-nums shrink-0">
                <Phone className="size-3.5 text-primary shrink-0" />
                <span>{agent.phone}</span>
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default function UnifiedInquiryFormModal({
  open = false,
  onOpenChange,
  mode = 'agent', // 'agent' | 'client' | 'review'
  formType: formTypeProp = null,
  formCard = null,
  readOnly = false,
  inquiry = null,
  property = null,
  properties = [],
  onSendReply,
  onSubmitForm,
  canApprove = false,
  onApproveForm = null,
  onRejectForm = null,
  sendingReply = false,
  submittingExternal = false,
  onPipelineChange,
  onInquiryUpdated,
}) {
  const { user: currentUser } = useAuth();
  const { toast } = useToast();
  const formType = formTypeProp || formCard?.formType || null;
  const isReadOnly = Boolean(readOnly || mode === 'review' || formCard?.readOnly);
  const isClientMode = mode === 'client' && !isReadOnly;
  const isAgentMode = mode === 'agent' && !isReadOnly;

  const [formState, setFormState] = useState(() =>
    buildInitialDraft(inquiry, property, currentUser, formCard)
  );
  const [hasScheduleConflict, setHasScheduleConflict] = useState(false);
  const [invoiceFeeAmount, setInvoiceFeeAmount] = useState('');
  const [invoiceInstructions, setInvoiceInstructions] = useState('');
  const [autoFillInfo, setAutoFillInfo] = useState(null);
  const [savingMode, setSavingMode] = useState(null);
  const [formError, setFormError] = useState('');
  const [reservationRequested, setReservationRequested] = useState(false);
  const [propertyPickerOpen, setPropertyPickerOpen] = useState(false);
  const [fetchedProperties, setFetchedProperties] = useState([]);
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [rejectNote, setRejectNote] = useState('');
  const [rejectError, setRejectError] = useState('');

  useEffect(() => {
    if (!propertyPickerOpen || properties.length > 1 || fetchedProperties.length > 0) return;
    let active = true;
    propertyService
      .getProperties({
        limit: 100,
        ...(mode === 'client' ? { publicView: 'true' } : {}),
      })
      .then((res) => {
        if (!active) return;
        const rows = Array.isArray(res) ? res : res?.data || res?.properties || [];
        setFetchedProperties(
          rows.map((p) => ({
            id: p.id || p.listingKey,
            title: p.title || p.property_title || 'Property',
            location:
              typeof p.location === 'string'
                ? p.location
                : [p.location?.address, p.location?.city, p.location?.stateOrProvince]
                    .filter(Boolean)
                    .join(', ') || p.address || '',
            price: p.price,
            price_raw: p.price_raw ?? p.price,
            image: p.image || p.main_image || p.photos?.[0] || p.images?.[0] || '',
            thumbnail: p.thumbnail || p.main_image || p.photos?.[0] || p.images?.[0] || '',
          }))
        );
      })
      .catch(() => {
        // Keep empty list if catalog lookup fails
      });
    return () => {
      active = false;
    };
  }, [propertyPickerOpen, properties.length, fetchedProperties.length, mode]);

  const availableProperties = useMemo(() => {
    if (properties.length > 1) return properties;
    if (fetchedProperties.length === 0) return properties;
    const seen = new Set(fetchedProperties.map((p) => String(p.id)));
    const extras = properties.filter((p) => !seen.has(String(p.id)));
    return [...extras, ...fetchedProperties];
  }, [properties, fetchedProperties]);
  const [selfAssignedHandler, setSelfAssignedHandler] = useState(null);
  const [assigningSelf, setAssigningSelf] = useState(false);

  const showError = (message) => {
    setFormError(message);
    toast({
      title: 'Please check the form',
      description: message,
      variant: 'destructive',
    });
  };

  const showSuccess = (title, description) => {
    setFormError('');
    toast({ title, description });
  };

  const effectiveHandlerId =
    selfAssignedHandler?.id || inquiry?.agent_id || inquiry?.assigned_agent_id || '';
  const hasAssignedHandler = Boolean(effectiveHandlerId);

  const assignedAgent = useMemo(() => {
    if (!hasAssignedHandler) return null;
    const isSelf = currentUser?.id && String(effectiveHandlerId) === String(currentUser.id);
    const userDisplayName =
      currentUser?.fullName ||
      currentUser?.full_name ||
      currentUser?.profile?.full_name ||
      currentUser?.user_metadata?.full_name ||
      currentUser?.name ||
      (currentUser?.email ? currentUser.email.split('@')[0] : '') ||
      '';
    const name =
      selfAssignedHandler?.name ||
      inquiry?.agent_name ||
      (isSelf ? userDisplayName || (currentUser?.role === 'broker' ? 'Principal Broker' : 'Assigned Agent') : 'Assigned Specialist');
    const roleLabel =
      selfAssignedHandler?.roleLabel ||
      (isSelf && currentUser?.role === 'broker' ? 'Managing Broker' : 'Licensed Agent');
    const email = selfAssignedHandler?.email || inquiry?.agent_email || (isSelf ? currentUser?.email || '' : '');
    const phone =
      selfAssignedHandler?.phone ||
      inquiry?.agent_phone ||
      (isSelf ? currentUser?.phone || currentUser?.contact_number || '' : '');
    const prcLicense =
      selfAssignedHandler?.prcLicense ||
      inquiry?.agent_prc_license_no ||
      (isSelf ? currentUser?.prc_license_no || currentUser?.prcLicenseNo || '' : '');
    const avatar =
      selfAssignedHandler?.avatar ||
      inquiry?.agent_avatar ||
      (isSelf ? currentUser?.avatar_url || currentUser?.avatar || '' : '');
    return { id: effectiveHandlerId, name, roleLabel, email, phone, prcLicense, avatar };
  }, [hasAssignedHandler, effectiveHandlerId, selfAssignedHandler, inquiry, currentUser]);

  const handleAssignToMe = async () => {
    if (!inquiry?.id || !currentUser?.id || assigningSelf) return;
    setAssigningSelf(true);
    setFormError('');
    try {
      const updated = await inquiryService.assignAgent(inquiry.id, currentUser.id);
      const displayName =
        updated?.agent_name ||
        currentUser?.fullName ||
        currentUser?.full_name ||
        currentUser?.profile?.full_name ||
        currentUser?.name ||
        (currentUser?.email ? currentUser.email.split('@')[0] : '') ||
        (currentUser?.role === 'broker' ? 'Principal Broker' : 'Assigned Agent');
      const roleLabel = currentUser?.role === 'broker' ? 'Managing Broker' : 'Licensed Agent';
      setSelfAssignedHandler({
        id: currentUser.id,
        name: displayName,
        roleLabel,
        email: currentUser.email || '',
        phone: currentUser.phone || currentUser.contact_number || '',
        prcLicense: currentUser.prc_license_no || currentUser.prcLicenseNo || '',
        avatar: currentUser.avatar_url || currentUser.avatar || '',
      });
      onInquiryUpdated?.(
        updated || {
          id: inquiry.id,
          agent_id: currentUser.id,
          agent_name: displayName,
          operational_status: 'assigned',
        }
      );
      showSuccess('Assigned', `${displayName} is now assigned to this inquiry.`);
    } catch (err) {
      showError(err?.response?.data?.error || err?.message || 'Unable to assign inquiry.');
    } finally {
      setAssigningSelf(false);
    }
  };

  const selectedPropertyCard = useMemo(() => {
    const byId = availableProperties.find(
      (item) => String(item.id) === String(formState.targetPropertyId)
    );
    if (byId) return byId;
    const byTitle = formState.targetReference
      ? availableProperties.find(
          (item) =>
            String(item.title || '').toLowerCase() ===
            String(formState.targetReference).toLowerCase()
        )
      : null;
    if (byTitle) return byTitle;
    if (formState.targetReference) {
      return {
        id: formState.targetPropertyId || property?.id || '',
        title: formState.targetReference,
        location: formState.location,
        price: formState.budgetRange,
        image: property?.image || property?.thumbnail || '',
      };
    }
    return null;
  }, [
    availableProperties,
    formState.targetPropertyId,
    formState.targetReference,
    formState.location,
    formState.budgetRange,
    property,
  ]);

  useEffect(() => {
    setFormState(buildInitialDraft(inquiry, property, currentUser, formCard));
    setAutoFillInfo(null);
    setFormError('');
    setReservationRequested(false);
    setHasScheduleConflict(false);
    setSelfAssignedHandler(null);
    const existingKyc = formCard?.formData?.reservationKyc || inquiry?.reservationKyc || {};
    setInvoiceFeeAmount(
      existingKyc?.reservationFeeAmount ? String(existingKyc.reservationFeeAmount) : ''
    );
    setInvoiceInstructions(existingKyc?.invoiceInstructions || '');
  }, [inquiry?.id, open, formType, formCard]);

  if (!inquiry || !formType) return null;

  const meta = FORM_META[formType] || FORM_META.general;
  const HeaderIcon = meta.icon;
  const isBusy = Boolean(savingMode) || sendingReply || submittingExternal;

  const updateField = (key, value) => {
    if (isReadOnly) return;
    if (formError) setFormError('');
    setFormState((prev) => {
      const next = { ...prev, [key]: value };
      if (inquiry?.id && isAgentMode) saveInquiryFormDraft(inquiry.id, next);
      return next;
    });
  };

  const updateKycField = (key, value) => {
    if (isReadOnly) return;
    if (formError) setFormError('');
    setFormState((prev) => {
      const next = {
        ...prev,
        reservationKyc: {
          ...(prev.reservationKyc || {}),
          [key]: value,
        },
      };
      if (inquiry?.id && isAgentMode) saveInquiryFormDraft(inquiry.id, next);
      return next;
    });
  };

  const handleAutoFill = () => {
    const { formData, filledFields, missingFields } = extractAutoFillFromInquiry(inquiry, property);
    const merged = {
      ...formState,
      ...formData,
      reservationKyc: formState.reservationKyc || formData.reservationKyc,
    };
    setFormState(merged);
    saveInquiryFormDraft(inquiry.id, merged);
    setAutoFillInfo({ filledFields, missingFields });
    showSuccess('Auto-filled', `Auto-filled ${filledFields.length} fields from conversation.`);
  };

  const handleClientSubmit = async () => {
    if (isBusy || isReadOnly) return;
    setFormError('');

    if (formType === 'general') {
      if (!formState.fullName.trim() || !formState.email.trim() || !formState.mobile.trim()) {
        showError('Please enter your full name, email address, and mobile number.');
        return;
      }
    }

    if (formType === 'schedule') {
      if (!formState.fullName.trim()) {
        showError('Please enter your full name before submitting.');
        return;
      }
      if (!formState.viewingMode || !formState.scheduleDate || !formState.scheduleTime) {
        showError('Please select a viewing format, preferred date, and start time.');
        return;
      }
      if (hasScheduleConflict) {
        showError('The selected time overlaps an existing booking. Please choose an open time slot.');
        return;
      }
    }

    if (formType === 'reservation') {
      const kyc = formState.reservationKyc || {};
      if (!kyc.legalFirstName?.trim() || !kyc.legalLastName?.trim()) {
        showError('Legal First Name and Legal Last Name are required.');
        return;
      }
      if (!kyc.dateOfBirth || !kyc.placeOfBirth?.trim()) {
        showError('Date of Birth and Place of Birth are required.');
        return;
      }
      if (kyc.civilStatus === 'Married' && !kyc.spouseFullName?.trim()) {
        showError("Spouse's Full Legal Name is required when Civil Status is Married.");
        return;
      }
      if (!kyc.tin?.trim() || !kyc.govIdNumber1?.trim() || !kyc.permanentAddress?.trim()) {
        showError('TIN, Government ID Number 1, and Permanent Address are required.');
        return;
      }
      if (!kyc.govId1DataUrl && !kyc.verifiedIdFileName && !kyc.verifiedIdDataUrl) {
        showError('Please upload Government ID 1 before submitting.');
        return;
      }
      if (!kyc.tinIdDataUrl && !kyc.tinIdFileName) {
        showError('Please upload your TIN ID before submitting.');
        return;
      }
    }

    setSavingMode('client');
    try {
      if (formType === 'reservation' && inquiryService.saveReservationKyc) {
        try {
          await inquiryService.saveReservationKyc(inquiry.id, formState.reservationKyc);
        } catch {
          // Proceed with submission message even if optional KYC endpoint fails
        }
      }

      const nextStatus = 'pending_review';
      const summaryText = `Submitted ${meta.title}.`;

      await onSubmitForm?.({
        formId: formCard?.formId || formCard?.id || `form-${formType}-${Date.now()}`,
        formType,
        formStatus: nextStatus,
        formData: {
          ...formState,
          propertyTitle: formState.targetReference || selectedPropertyCard?.title || inquiry?.property_title || '',
          propertyPrice: selectedPropertyCard?.price || inquiry?.property_price || '',
          propertyLocation: formState.location || selectedPropertyCard?.location || inquiry?.property_location || '',
        },
        summaryText,
      });

      showSuccess(
        'Submitted for Broker Review',
        'Your form has been submitted for broker review and approval.'
      );
      onOpenChange?.(false);
    } catch (err) {
      showError(err?.response?.data?.error || err?.message || 'Unable to submit form. Please try again.');
    } finally {
      setSavingMode(null);
    }
  };

  const handleBrokerApprove = async () => {
    if (!inquiry?.id || !onApproveForm) return;
    if (formType === 'reservation') {
      const feeNum = Number(invoiceFeeAmount || 0);
      if (!Number.isFinite(feeNum) || feeNum <= 0) {
        showError('Please enter a valid Reservation Fee amount (PHP) to generate the invoice.');
        return;
      }
    }
    setSavingMode('approve');
    try {
      const targetProp = selectedPropertyCard || property;
      const nowIso = new Date().toISOString();
      const generatedInvoiceNumber =
        formState.reservationKyc?.invoiceNumber ||
        `INV-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`;
      const feeAmountNum = Number(invoiceFeeAmount || formState.reservationKyc?.reservationFeeAmount || 0);
      const invoicePayload =
        formType === 'reservation'
          ? {
              invoiceNumber: generatedInvoiceNumber,
              amount: feeAmountNum,
              instructions: invoiceInstructions.trim(),
              issuedAt: nowIso,
              buyerName:
                [formState.reservationKyc?.legalFirstName, formState.reservationKyc?.legalLastName]
                  .filter(Boolean)
                  .join(' ')
                  .trim() ||
                formState.fullName ||
                inquiry?.client_name ||
                'Client',
              propertyId:
                formState.targetPropertyId || targetProp?.id || inquiry?.property_id || '',
              propertyTitle:
                formState.targetReference || targetProp?.title || inquiry?.property_title || '',
              propertyPrice:
                targetProp?.price
                  ? typeof targetProp.price === 'number'
                    ? `₱${targetProp.price.toLocaleString('en-PH', { maximumFractionDigits: 2 })}`
                    : String(targetProp.price)
                  : inquiry?.property_price || '',
              propertyLocation:
                formState.location || targetProp?.location || inquiry?.property_location || '',
              propertyImage:
                (targetProp ? getPropertyThumbnail(targetProp) : '') || inquiry?.property_image || '',
            }
          : null;

      const mergedFormData = {
        ...formState,
        propertyTitle: formState.targetReference || targetProp?.title || inquiry?.property_title || '',
        propertyPrice: targetProp?.price || inquiry?.property_price || '',
        propertyLocation: formState.location || targetProp?.location || inquiry?.property_location || '',
        ...(invoicePayload
          ? {
              invoice: invoicePayload,
              reservationKyc: {
                ...(formState.reservationKyc || {}),
                invoiceNumber: invoicePayload.invoiceNumber,
                reservationFeeAmount: invoicePayload.amount,
                invoiceInstructions: invoicePayload.instructions,
                paymentReferenceNo:
                  formState.reservationKyc?.paymentReferenceNo || invoicePayload.invoiceNumber,
              },
            }
          : {}),
      };
      submitClientInquiryRecord(inquiry, mergedFormData, targetProp);
      if (formType === 'reservation' && inquiryService.saveReservationKyc && mergedFormData.reservationKyc) {
        try {
          await inquiryService.saveReservationKyc(inquiry.id, mergedFormData.reservationKyc);
        } catch {
          // Proceed even if optional KYC persistence returns a validation warning
        }
      }
      const reviewerName =
        currentUser?.fullName ||
        currentUser?.full_name ||
        currentUser?.name ||
        'Supervising Broker';
      reviewSubmittedClientRecord(inquiry.id, {
        status: formType === 'reservation' ? 'pending_review' : 'approved',
        reviewedBy: reviewerName,
      });
      await onApproveForm({
        formId: formCard?.formId || formCard?.id || `form-${formType}-${Date.now()}`,
        formType,
        formData: mergedFormData,
      });
      showSuccess(
        formType === 'reservation' ? 'Invoice Generated' : 'Approved & Saved',
        formType === 'reservation'
          ? `Invoice ${generatedInvoiceNumber} sent to the client. Sales Admin will verify once the receipt is uploaded.`
          : 'Client form approved and saved to the Clients tab.'
      );
      onOpenChange?.(false);
    } catch (err) {
      showError(err?.response?.data?.error || err?.message || 'Unable to approve form. Please try again.');
    } finally {
      setSavingMode(null);
    }
  };

  const persistForm = async ({ forSend = false } = {}) => {
    if (formType === 'general') {
      if (!formState.fullName.trim()) {
        showError('Please enter the client full name before saving.');
        return false;
      }
      submitClientInquiryRecord(inquiry, formState, property);
      try {
        await inquiryService.updateInquiry(inquiry.id, {
          client_name: formState.fullName.trim(),
          client_email: formState.email.trim() || undefined,
          client_phone: formState.mobile.trim() || undefined,
          property_id: formState.targetPropertyId ? String(formState.targetPropertyId) : undefined,
          property_title: formState.targetReference || undefined,
          message: formState.clientMessage.trim() || undefined,
        });
      } catch {
        // Keep local draft synced if backend update is unavailable
      }
      return true;
    }

    if (formType === 'schedule') {
      if (!formState.fullName.trim()) {
        showError('Please enter the client full name before saving.');
        return false;
      }
      if (hasScheduleConflict) {
        showError('The selected time overlaps an existing booking. Please choose an open time slot.');
        return false;
      }

      submitClientInquiryRecord(inquiry, formState, property);

      const typeMeta = getInquiryTypeMeta(formState.inquiryType);
      const nextStage = typeMeta.requiresBrokerApproval
        ? 'PENDING_BROKER_REVIEW'
        : formState.scheduleDate
        ? 'SCHEDULED_PENDING_CLIENT'
        : 'AGENT_REVIEWING';

      let createdAppt = null;
      if (formState.scheduleDate) {
        try {
          createdAppt = await appointmentService.createAppointment({
            inquiry_id: inquiry.id,
            inquiry_type: formState.inquiryType,
            client_id: inquiry.client_id || undefined,
            client_name: formState.fullName.trim(),
            client_email: formState.email.trim() || inquiry.client_email || 'client@example.com',
            client_phone: formState.mobile.trim() || inquiry.client_phone || '+63 917 000 0000',
            property_id: String(formState.targetPropertyId || property?.id || inquiry.property_id || '1'),
            property_title:
              formState.targetReference || property?.title || inquiry.property_title || 'Selected Property',
            location:
              formState.location || property?.location || inquiry.property_location || 'Metro Manila',
            agent_id: effectiveHandlerId || undefined,
            appointment_date: formState.scheduleDate,
            appointment_time: formState.scheduleTime || '10:00 AM',
            duration_minutes: computeDurationMinutes(
              formState.scheduleTime,
              formState.scheduleEndTime
            ),
            appointment_type: formState.viewingMode,
            notes: formState.scheduleNotes.trim() || formState.clientMessage.trim() || '',
          });
        } catch (err) {
          if (err?.response?.status === 409) {
            showError(
              err?.response?.data?.error ||
                'This time slot is already booked. Please select another time.'
            );
            return false;
          }
          // Keep local pipeline & client record synced for non-conflict errors
        }
      }

      onPipelineChange?.({
        ...getInquiryPipelineState(inquiry),
        inquiry_type: formState.inquiryType,
        pipeline_stage: nextStage,
        linked_appointment_id: createdAppt?.id || null,
        updated_at: new Date().toISOString(),
      });

      try {
        await inquiryService.updateInquiry(inquiry.id, {
          client_name: formState.fullName.trim(),
          client_email: formState.email.trim() || undefined,
          client_phone: formState.mobile.trim() || undefined,
          property_id: formState.targetPropertyId ? String(formState.targetPropertyId) : undefined,
          property_title: formState.targetReference || undefined,
          ...(formState.scheduleDate
            ? { status: 'scheduled', preferred_date: formState.scheduleDate }
            : {}),
        });
      } catch {
        // Keep local state synced
      }
      return true;
    }

    // Reservation form
    const kyc = {
      ...createEmptyReservationKyc(inquiry),
      ...(formState.reservationKyc || {}),
    };
    const hasCompleteKyc =
      Boolean(kyc.legalFirstName.trim() && kyc.legalLastName.trim()) &&
      Boolean(kyc.dateOfBirth && kyc.placeOfBirth.trim()) &&
      !(kyc.civilStatus === 'Married' && !kyc.spouseFullName.trim()) &&
      Boolean(kyc.tin.trim() && kyc.govIdNumber1.trim() && kyc.permanentAddress.trim());

    if (!forSend) {
      if (!kyc.legalFirstName.trim() || !kyc.legalLastName.trim()) {
        showError('Legal First Name and Legal Last Name are required.');
        return false;
      }
      if (!kyc.dateOfBirth || !kyc.placeOfBirth.trim()) {
        showError('Date of Birth and Place of Birth are required.');
        return false;
      }
      if (kyc.civilStatus === 'Married' && !kyc.spouseFullName.trim()) {
        showError("Spouse's Full Legal Name is required when Civil Status is Married.");
        return false;
      }
      if (!kyc.tin.trim() || !kyc.govIdNumber1.trim() || !kyc.permanentAddress.trim()) {
        showError('TIN, Government ID Number 1, and Permanent Address are required.');
        return false;
      }
    }

    let persisted = kyc;
    if (hasCompleteKyc && inquiryService.saveReservationKyc) {
      try {
        persisted = await inquiryService.saveReservationKyc(inquiry.id, kyc);
      } catch (apiErr) {
        if (apiErr?.response?.status === 400) {
          showError(apiErr.response?.data?.error || 'Please check Reservation form fields.');
          return false;
        }
      }
    }

    const nextFormState = {
      ...formState,
      fullName:
        formState.fullName.trim() ||
        [persisted.legalFirstName, persisted.legalLastName].filter(Boolean).join(' '),
      reservationKyc: persisted,
    };
    setFormState(nextFormState);
    saveInquiryFormDraft(inquiry.id, nextFormState);

    if (!hasCompleteKyc && forSend) {
      return true;
    }

    submitClientInquiryRecord(inquiry, nextFormState, property);

    if (!reservationRequested) {
      const rawValue = property?.price ?? inquiry?.property_price ?? nextFormState.budgetRange ?? 0;
      const parsedValue = Number(String(rawValue).replace(/[^0-9.]/g, '')) || 1;
      const propertyTitle =
        nextFormState.targetReference || property?.title || inquiry?.property_title || 'Listed Property';

      try {
        await saleService.createSale({
          property_id: String(property?.id || inquiry?.property_id || inquiry.id),
          property_title: propertyTitle,
          property_location:
            nextFormState.location || property?.location || inquiry?.property_location || 'Metro Manila',
          client_name: nextFormState.fullName.trim(),
          agent_id: String(inquiry?.assigned_agent_id || inquiry?.agent_id || 'agent-1'),
          agent_name: inquiry?.agent_name || 'Assigned Advisor',
          sale_date: new Date().toISOString().split('T')[0],
          property_value: parsedValue,
          status: 'PENDING',
          deal_stage: 'IN_NEGOTIATION',
          notes: `Reservation inquiry from #${inquiry.id} (${nextFormState.financingMode}, ${nextFormState.purchaseTimeline}).`,
        });
        setReservationRequested(true);
      } catch {
        // Reservation KYC & client record are still saved
      }
    }

    try {
      await inquiryService.updateInquiry(inquiry.id, {
        client_name: nextFormState.fullName.trim(),
        property_id: nextFormState.targetPropertyId ? String(nextFormState.targetPropertyId) : undefined,
        property_title: nextFormState.targetReference || undefined,
        status: 'reserved',
      });
    } catch {
      // Reservation KYC & client record are still saved
    }

    return true;
  };

  const handleSaveOnly = async () => {
    if (isBusy) return;
    setSavingMode('save');
    try {
      const ok = await persistForm();
      if (!ok) return;
      showSuccess('Saved', 'Saved to client information.');
    } catch (err) {
      showError(err?.message || 'Unable to save form.');
    } finally {
      setSavingMode(null);
    }
  };

  const handleSendToClient = async () => {
    if (isBusy) return;
    if (!hasAssignedHandler) {
      showError('Assign an agent or broker before sending this form to chat.');
      return;
    }
    setSavingMode('send');
    try {
      const ok = await persistForm({ forSend: true });
      if (!ok) return;
      if (onSendReply) {
        const formId = `form-${formType}-${Date.now()}`;
        const formAttachment = {
          type: 'inquiry_form',
          id: formId,
          formId,
          formType,
          formTitle: meta.title,
          formStatus: 'sent',
          formData: {
            fullName: formState.fullName,
            email: formState.email,
            mobile: formState.mobile,
            buyerClass: formState.buyerClass,
            targetPropertyId: formState.targetPropertyId || property?.id || inquiry?.property_id || '',
            propertyTitle: formState.targetReference || property?.title || inquiry?.property_title || '',
            propertyPrice: property?.price || inquiry?.property_price || '',
            propertyLocation: formState.location || property?.location || inquiry?.property_location || '',
            budgetRange: formState.budgetRange,
            financingMode: formState.financingMode,
            purchaseTimeline: formState.purchaseTimeline,
            clientMessage: formState.clientMessage,
            inquiryType: formState.inquiryType,
            viewingMode: formState.viewingMode,
            scheduleDate: formState.scheduleDate,
            scheduleTime: formState.scheduleTime,
            scheduleEndTime: formState.scheduleEndTime,
            scheduleNotes: formState.scheduleNotes,
            assignedAgentId: effectiveHandlerId,
            assignedAgentName: assignedAgent?.name || '',
            reservationKyc: formType === 'reservation' ? formState.reservationKyc : undefined,
          },
        };
        await onSendReply(`Sent ${meta.title}.`, [formAttachment]);
      }
      showSuccess('Form Sent', 'Form sent to client.');
      onOpenChange?.(false);
    } catch (err) {
      showError(err?.message || 'Unable to send form to client.');
    } finally {
      setSavingMode(null);
    }
  };

  const selectedPropertyId =
    selectedPropertyCard?.id ||
    formState.targetPropertyId ||
    property?.id ||
    inquiry?.property_id ||
    '';

  const renderTargetPropertySection = (labelText = 'Selected Property') => {
    const propThumb = selectedPropertyCard ? getPropertyThumbnail(selectedPropertyCard) : '';
    const propPrice = selectedPropertyCard?.price
      ? formatPesoShort(selectedPropertyCard.price_raw ?? selectedPropertyCard.price)
      : '';
    const propType =
      selectedPropertyCard?.propertyType ||
      selectedPropertyCard?.property_type ||
      selectedPropertyCard?.type ||
      '';
    const propStatus = selectedPropertyCard?.status || '';

    return (
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <Label className="text-sm font-medium text-on-surface">{labelText}</Label>
          {!isReadOnly && (
            <Button
              type="button"
              variant="link"
              size="sm"
              onClick={() => setPropertyPickerOpen(true)}
              className="h-auto p-0 text-xs font-semibold text-primary underline underline-offset-4 hover:text-primary-hover"
              data-testid="change-property-btn"
            >
              {selectedPropertyCard ? 'Change property' : 'Select property'}
            </Button>
          )}
        </div>

        {selectedPropertyCard ? (
          <div className="rounded-xl border border-outline bg-background p-3.5 flex flex-col sm:flex-row sm:items-center gap-3.5">
            {propThumb ? (
              <img
                src={propThumb}
                alt={selectedPropertyCard.title || 'Selected property'}
                className="w-full sm:w-24 h-28 sm:h-20 rounded-lg object-cover border border-outline shrink-0 bg-surface"
              />
            ) : (
              <div className="w-full sm:w-24 h-28 sm:h-20 rounded-lg border border-outline bg-teal-50 text-primary flex items-center justify-center shrink-0">
                <Building2 className="size-6" aria-hidden="true" />
              </div>
            )}

            <div className="min-w-0 flex-1 flex flex-col gap-1">
              <div className="flex items-start justify-between gap-2 flex-wrap">
                <p className="text-sm font-semibold text-on-surface leading-snug">
                  {selectedPropertyCard.title || 'Selected Property'}
                </p>
                {propPrice && (
                  <span className="text-sm font-bold text-primary tabular-nums shrink-0">
                    {propPrice}
                  </span>
                )}
              </div>

              {selectedPropertyCard.location && (
                <p className="text-xs text-on-surface-variant flex items-center gap-1.5 min-w-0">
                  <MapPin className="size-3.5 text-primary shrink-0" aria-hidden="true" />
                  <span className="truncate">{selectedPropertyCard.location}</span>
                </p>
              )}

              <div className="flex items-center justify-between gap-2 flex-wrap pt-1">
                <div className="flex items-center gap-1.5 flex-wrap">
                  {propType && (
                    <Badge variant="outline" className="text-xs capitalize">
                      {String(propType).replace(/_/g, ' ')}
                    </Badge>
                  )}
                  {propStatus && (
                    <Badge variant="secondary" className="text-xs capitalize">
                      {String(propStatus).replace(/_/g, ' ')}
                    </Badge>
                  )}
                </div>

                {selectedPropertyId && (
                  <Button
                    variant="outline"
                    size="sm"
                    asChild
                    className="h-8 px-2.5 text-xs"
                  >
                    <a
                      href={`/properties/${selectedPropertyId}`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <ExternalLink className="size-3.5" data-icon="inline-start" />
                      <span>View Property</span>
                    </a>
                  </Button>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-outline bg-background p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="size-9 rounded-lg bg-surface border border-outline flex items-center justify-center text-on-surface-variant shrink-0">
                <Building2 className="size-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-medium text-on-surface">No property selected</p>
                <p className="text-xs text-on-surface-variant">
                  Choose a listing to attach to this form.
                </p>
              </div>
            </div>
            {!isReadOnly && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setPropertyPickerOpen(true)}
                className="min-h-10 shrink-0"
              >
                Select Property
              </Button>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-full max-w-3xl bg-surface border border-outline text-on-surface rounded-xl shadow-lg p-0 overflow-hidden flex flex-col max-h-[90vh]">
        <DialogHeader className="px-6 py-4 border-b border-outline bg-background space-y-1">
          <div className="flex items-center gap-2.5">
            <div className="size-9 rounded-xl bg-teal-100 text-primary flex items-center justify-center shrink-0">
              <HeaderIcon className="size-4" />
            </div>
            <div className="min-w-0">
              <DialogTitle className="text-lg font-semibold tracking-tight text-on-surface">
                {meta.title}
              </DialogTitle>
              <DialogDescription className="sr-only">
                {meta.description}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div
          data-lenis-prevent="true"
          className={`p-6 overflow-y-auto flex-1 flex flex-col gap-4 ${
            formType === 'reservation' ? 'bg-background/60' : ''
          }`}
        >
          {(formCard?.formStatus === 'rejected' || formCard?.effectiveStatus === 'rejected') && (
            <div
              data-testid="form-rejected-banner"
              className="rounded-xl border border-red-200 bg-red-50/80 p-3.5 flex flex-col gap-1 text-xs text-red-900"
            >
              <div className="flex items-center gap-2 font-semibold">
                <AlertCircle className="size-4 text-red-700 shrink-0" aria-hidden="true" />
                <span>Changes Requested — Please Review &amp; Edit Your Details</span>
              </div>
              {formCard?.reviewNote && (
                <p className="leading-relaxed whitespace-pre-wrap">{formCard.reviewNote}</p>
              )}
            </div>
          )}

          {hasAssignedHandler ? (
            <AssignedAgentSummaryCard agent={assignedAgent} />
          ) : (
            <div
              data-testid="unassigned-handler-warning"
              className="rounded-xl border border-amber-200 bg-amber-50/80 p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs"
            >
              <div className="flex items-start gap-2.5 min-w-0 flex-1">
                <AlertCircle className="size-4 text-amber-700 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="font-semibold text-amber-950">No agent or broker assigned</p>
                  <p className="text-amber-800 mt-0.5">
                    Assign a specialist to this inquiry before sending the form to client chat.
                  </p>
                </div>
              </div>
              {isAgentMode && currentUser?.id && (
                <Button
                  type="button"
                  size="sm"
                  onClick={handleAssignToMe}
                  disabled={assigningSelf}
                  className="min-h-10 px-3.5 shrink-0 gap-1.5"
                >
                  {assigningSelf ? (
                    <Loader2 className="size-3.5 motion-safe:animate-spin" />
                  ) : (
                    <UserCheck className="size-3.5" />
                  )}
                  <span>{assigningSelf ? 'Assigning...' : 'Assign to Me'}</span>
                </Button>
              )}
            </div>
          )}

          {formError && (
            <Alert variant="destructive">
              <AlertCircle className="size-4 shrink-0" />
              <AlertDescription className="text-xs font-medium">
                {formError}
              </AlertDescription>
            </Alert>
          )}

          {formType === 'general' && (
            <fieldset disabled={isReadOnly} className="flex flex-col gap-3 min-w-0 border-0 p-0 m-0">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <p className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                  Client Contact &amp; Qualification
                </p>
                {isAgentMode && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleAutoFill}
                    disabled={isBusy}
                    className="min-h-9 px-2.5 gap-1.5 text-xs"
                  >
                    <Sparkles className="size-3.5 text-primary" />
                    <span>Auto-Fill from Chat</span>
                  </Button>
                )}
              </div>

              {autoFillInfo && (
                <div className="rounded-lg border border-outline bg-background p-2.5 text-xs">
                  <span className="font-semibold text-primary">
                    Auto-filled {autoFillInfo.filledFields.length} fields.
                  </span>{' '}
                  {autoFillInfo.missingFields.length > 0 && (
                    <span className="text-on-surface-variant">
                      Please review: {autoFillInfo.missingFields.join(', ')}
                    </span>
                  )}
                </div>
              )}

              <div className="flex flex-col gap-1">
                <Label htmlFor="modal-general-fullname" className="text-sm font-medium">
                  Client Full Name
                </Label>
                <Input
                  id="modal-general-fullname"
                  value={formState.fullName}
                  onChange={(e) => updateField('fullName', e.target.value)}
                  className="h-10 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <Label htmlFor="modal-general-email" className="text-sm font-medium">
                    Email Address
                  </Label>
                  <Input
                    id="modal-general-email"
                    type="email"
                    value={formState.email}
                    onChange={(e) => updateField('email', e.target.value)}
                    placeholder="client@email.com"
                    className="h-10 text-sm"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <Label htmlFor="modal-general-mobile" className="text-sm font-medium">
                    Mobile Number
                  </Label>
                  <PhoneNumberInput
                    id="modal-general-mobile"
                    value={formState.mobile}
                    onChange={(val) => updateField('mobile', val)}
                    inputClassName="h-10 text-sm tabular-nums"
                    selectClassName="h-10 text-sm"
                  />
                </div>
              </div>

              {renderTargetPropertySection()}

              <div className="flex flex-col gap-1">
                <Label htmlFor="modal-general-budget" className="text-sm font-medium">
                  Budget Range
                </Label>
                <Input
                  id="modal-general-budget"
                  value={formState.budgetRange}
                  onChange={(e) => updateField('budgetRange', e.target.value)}
                  placeholder="e.g. ₱4.5M"
                  className="h-10 text-sm tabular-nums"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <Label htmlFor="modal-general-financing" className="text-sm font-medium">
                    Financing Mode
                  </Label>
                  <NativeSelect
                    id="modal-general-financing"
                    value={formState.financingMode}
                    onChange={(e) => updateField('financingMode', e.target.value)}
                    className="w-full h-10 text-sm"
                  >
                    {FINANCING_OPTIONS.map((opt) => (
                      <NativeSelectOption key={opt} value={opt}>
                        {opt}
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                </div>

                <div className="flex flex-col gap-1">
                  <Label htmlFor="modal-general-timeline" className="text-sm font-medium">
                    Target Timeline
                  </Label>
                  <NativeSelect
                    id="modal-general-timeline"
                    value={formState.purchaseTimeline}
                    onChange={(e) => updateField('purchaseTimeline', e.target.value)}
                    className="w-full h-10 text-sm"
                  >
                    {TIMELINE_OPTIONS.map((opt) => (
                      <NativeSelectOption key={opt} value={opt}>
                        {opt}
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <Label htmlFor="modal-general-notes" className="text-sm font-medium">
                  Notes
                </Label>
                <Textarea
                  id="modal-general-notes"
                  value={formState.clientMessage}
                  onChange={(e) => updateField('clientMessage', e.target.value)}
                  rows={3}
                  className="text-sm resize-none"
                />
              </div>
            </fieldset>
          )}

          {formType === 'schedule' && (
            <fieldset disabled={isReadOnly} className="flex flex-col gap-3 min-w-0 border-0 p-0 m-0">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <Label htmlFor="modal-schedule-fullname" className="text-sm font-medium">
                    Client Full Name
                  </Label>
                  <Input
                    id="modal-schedule-fullname"
                    value={formState.fullName}
                    onChange={(e) => updateField('fullName', e.target.value)}
                    className="h-10 text-sm"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <Label htmlFor="modal-schedule-budget" className="text-sm font-medium">
                    Budget Range
                  </Label>
                  <Input
                    id="modal-schedule-budget"
                    value={formState.budgetRange}
                    onChange={(e) => updateField('budgetRange', e.target.value)}
                    placeholder="e.g. ₱4.5M"
                    className="h-10 text-sm tabular-nums"
                  />
                </div>
              </div>

              {renderTargetPropertySection()}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <Label htmlFor="modal-schedule-financing" className="text-sm font-medium">
                    Financing Mode
                  </Label>
                  <NativeSelect
                    id="modal-schedule-financing"
                    value={formState.financingMode}
                    onChange={(e) => updateField('financingMode', e.target.value)}
                    className="w-full h-10 text-sm"
                  >
                    {FINANCING_OPTIONS.map((opt) => (
                      <NativeSelectOption key={opt} value={opt}>
                        {opt}
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                </div>
                <div className="flex flex-col gap-1">
                  <Label htmlFor="modal-schedule-timeline" className="text-sm font-medium">
                    Target Timeline
                  </Label>
                  <NativeSelect
                    id="modal-schedule-timeline"
                    value={formState.purchaseTimeline}
                    onChange={(e) => updateField('purchaseTimeline', e.target.value)}
                    className="w-full h-10 text-sm"
                  >
                    {TIMELINE_OPTIONS.map((opt) => (
                      <NativeSelectOption key={opt} value={opt}>
                        {opt}
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <Label htmlFor="modal-schedule-email" className="text-sm font-medium">
                    Client Email
                  </Label>
                  <Input
                    id="modal-schedule-email"
                    type="email"
                    value={formState.email}
                    onChange={(e) => updateField('email', e.target.value)}
                    className="h-10 text-sm"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <Label htmlFor="modal-schedule-mobile" className="text-sm font-medium">
                    Mobile Number
                  </Label>
                  <PhoneNumberInput
                    id="modal-schedule-mobile"
                    value={formState.mobile}
                    onChange={(val) => updateField('mobile', val)}
                    inputClassName="h-10 text-sm tabular-nums"
                    selectClassName="h-10 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <Label htmlFor="modal-schedule-purpose" className="text-sm font-medium">
                    Transactional Purpose
                  </Label>
                  <NativeSelect
                    id="modal-schedule-purpose"
                    value={formState.inquiryType}
                    onChange={(e) => updateField('inquiryType', e.target.value)}
                    className="w-full h-10 text-sm"
                  >
                    {INQUIRY_TYPE_OPTIONS.map((opt) => (
                      <NativeSelectOption key={opt.key} value={opt.key}>
                        {opt.label}
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                </div>
                <div className="flex flex-col gap-1">
                  <Label htmlFor="modal-schedule-mode" className="text-sm font-medium">
                    Viewing Format
                  </Label>
                  <NativeSelect
                    id="modal-schedule-mode"
                    value={formState.viewingMode}
                    onChange={(e) => updateField('viewingMode', e.target.value)}
                    className="w-full h-10 text-sm"
                  >
                    {VIEWING_MODE_OPTIONS.map((opt) => (
                      <NativeSelectOption key={opt} value={opt}>
                        {opt}
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                </div>
              </div>

              <div className="rounded-xl border border-outline bg-background p-3 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                    Preferred Date &amp; Time
                  </span>
                  {formState.scheduleDate && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => updateField('scheduleDate', '')}
                      className="min-h-8 px-2 text-xs text-on-surface-variant gap-1"
                    >
                      <X className="size-3.5" />
                      <span>Clear Date</span>
                    </Button>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
                  <AgentScheduleCalendarPicker
                    agentId={effectiveHandlerId}
                    agentName={assignedAgent?.name || ''}
                    selectedDate={formState.scheduleDate}
                    onSelectDate={(ymd) =>
                      !isReadOnly && updateField('scheduleDate', ymd)
                    }
                    selectedTime={formState.scheduleTime}
                    selectedEndTime={formState.scheduleEndTime}
                    onSelectTime={(start24h, end24h) => {
                      if (isReadOnly) return;
                      updateField('scheduleTime', start24h);
                      updateField('scheduleEndTime', end24h);
                    }}
                    readOnly={isReadOnly}
                    onConflictChange={setHasScheduleConflict}
                  />

                  <div className="flex flex-col gap-3">
                    <div className="rounded-lg border border-outline bg-surface px-3 py-2 flex items-center justify-between gap-2 text-xs">
                      <span className="text-on-surface-variant">Selected Date</span>
                      <span className="font-semibold text-on-surface tabular-nums">
                        {parseIsoDateLocal(formState.scheduleDate)
                          ? format(parseIsoDateLocal(formState.scheduleDate), 'MMM d, yyyy')
                          : 'Unset'}
                      </span>
                    </div>

                    <div className="flex flex-col gap-1">
                      <Label htmlFor="modal-schedule-time-hour" className="text-sm font-medium">
                        Start Time
                      </Label>
                      <TimeSelectDropdowns
                        idPrefix="modal-schedule-time"
                        label="Start Time"
                        value={formState.scheduleTime}
                        onChange={(val) => updateField('scheduleTime', val)}
                        disabled={isReadOnly}
                      />
                    </div>

                    <div className="flex flex-col gap-1">
                      <div className="flex items-center justify-between gap-2">
                        <Label htmlFor="modal-schedule-end-time-hour" className="text-sm font-medium">
                          End Time (Optional)
                        </Label>
                        {formState.scheduleEndTime && !isReadOnly && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => updateField('scheduleEndTime', '')}
                            className="h-7 px-2 text-xs text-on-surface-variant"
                          >
                            Clear
                          </Button>
                        )}
                      </div>
                      <TimeSelectDropdowns
                        idPrefix="modal-schedule-end-time"
                        label="End Time"
                        value={formState.scheduleEndTime}
                        onChange={(val) => updateField('scheduleEndTime', val)}
                        disabled={isReadOnly}
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <Label htmlFor="modal-schedule-notes" className="text-sm font-medium">
                  Notes
                </Label>
                <Textarea
                  id="modal-schedule-notes"
                  value={formState.scheduleNotes}
                  onChange={(e) => updateField('scheduleNotes', e.target.value)}
                  placeholder="Meeting point, gate pass reminder, or video call link notes..."
                  rows={3}
                  className="text-sm resize-none"
                />
              </div>
            </fieldset>
          )}

          {formType === 'reservation' && (
            <div className="flex flex-col gap-4">
              {isReadOnly && canApprove && onApproveForm ? (
                <section className="rounded-xl border border-primary/30 bg-surface p-4 sm:p-5 flex flex-col gap-4">
                  <div className="flex flex-col gap-0.5 pb-3 border-b border-outline">
                    <h3 className="text-sm font-semibold text-on-surface">
                      Property &amp; Reservation Deposit
                    </h3>
                    <p className="text-xs text-on-surface-variant">
                      Confirm the reserved unit and set the reservation deposit to issue an invoice. Sales Admin will verify the buyer&apos;s receipt before marking the property reserved.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
                    <div className="flex flex-col gap-2">
                      {renderTargetPropertySection('Reserved Property')}
                    </div>

                    <div className="rounded-xl border border-primary/25 bg-teal-50/50 p-4 flex flex-col gap-3">
                      <p className="text-sm font-semibold text-on-surface">
                        Issue Reservation Invoice
                      </p>
                      <div className="flex flex-col gap-1.5">
                        <Label htmlFor="broker-invoice-fee" className="text-sm font-medium text-on-surface">
                          Reservation Deposit (PHP)
                        </Label>
                        <Input
                          id="broker-invoice-fee"
                          type="number"
                          min="1"
                          step="any"
                          value={invoiceFeeAmount}
                          onChange={(e) => setInvoiceFeeAmount(e.target.value)}
                          placeholder="e.g. 50000"
                          className="h-10 text-sm bg-surface tabular-nums"
                        />
                      </div>
                      <div className="flex flex-col gap-1.5">
                        <Label htmlFor="broker-invoice-instructions" className="text-sm font-medium text-on-surface">
                          Payment Instructions
                        </Label>
                        <Textarea
                          id="broker-invoice-instructions"
                          rows={2}
                          value={invoiceInstructions}
                          onChange={(e) => setInvoiceInstructions(e.target.value)}
                          placeholder="Bank account details, GCash number, or check payee notes..."
                          className="text-sm bg-surface resize-none"
                        />
                      </div>
                    </div>
                  </div>
                </section>
              ) : (
                <section className="rounded-xl border border-outline bg-surface p-4 sm:p-5 flex flex-col gap-3">
                  <div className="flex flex-col gap-0.5 pb-3 border-b border-outline">
                    <h3 className="text-sm font-semibold text-on-surface">
                      Reserved Property
                    </h3>
                    <p className="text-xs text-on-surface-variant">
                      Select or confirm the property covered by this reservation application.
                    </p>
                  </div>
                  {renderTargetPropertySection('Reserved Property')}
                </section>
              )}
            </div>
          )}
        </div>

        <DialogFooter className="px-6 py-4 border-t border-outline bg-background flex items-center justify-end gap-2 sm:space-x-0 flex-wrap">
          {isReadOnly ? (
            <>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange?.(false)}
                disabled={isBusy}
                className="min-h-11"
              >
                Close
              </Button>
              {canApprove && onRejectForm && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setRejectError('');
                    setRejectNote('');
                    setRejectDialogOpen(true);
                  }}
                  disabled={isBusy}
                  className="min-h-11 border-red-200 text-red-600 hover:bg-red-50"
                >
                  <span>Reject &amp; Request Edit</span>
                </Button>
              )}
              {canApprove && onApproveForm && (
                <Button
                  type="button"
                  variant="default"
                  onClick={handleBrokerApprove}
                  disabled={isBusy}
                  className="min-h-11"
                >
                  {savingMode === 'approve' || submittingExternal ? (
                    <Loader2 className="motion-safe:animate-spin" data-icon="inline-start" />
                  ) : (
                    <ShieldCheck data-icon="inline-start" />
                  )}
                  <span>
                    {formType === 'reservation'
                      ? 'Approve & Issue Invoice'
                      : 'Approve & Save to Clients'}
                  </span>
                </Button>
              )}
            </>
          ) : isClientMode ? (
            <>
              <Button
                type="button"
                variant="ghost"
                onClick={() => onOpenChange?.(false)}
                disabled={isBusy}
                className="min-h-11"
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="default"
                onClick={handleClientSubmit}
                disabled={isBusy}
                className="min-h-11"
              >
                {savingMode === 'client' || submittingExternal ? (
                  <Loader2 className="motion-safe:animate-spin" data-icon="inline-start" />
                ) : (
                  <Send data-icon="inline-start" />
                )}
                <span>
                  {formCard?.formStatus === 'rejected' ||
                  formCard?.formStatus === 'pending_review' ||
                  formCard?.formStatus === 'submitted'
                    ? 'Resubmit Updated Form'
                    : 'Submit for Broker Review'}
                </span>
              </Button>
            </>
          ) : (
            <>
              <Button
                type="button"
                variant="ghost"
                onClick={() => onOpenChange?.(false)}
                disabled={isBusy}
                className="min-h-11"
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={handleSaveOnly}
                disabled={isBusy || (formType === 'schedule' && hasScheduleConflict)}
                className="min-h-11"
              >
                {savingMode === 'save' ? (
                  <Loader2 className="motion-safe:animate-spin" data-icon="inline-start" />
                ) : (
                  <Save data-icon="inline-start" />
                )}
                <span>Save as Client Info</span>
              </Button>
              <Button
                type="button"
                variant="default"
                onClick={handleSendToClient}
                disabled={
                  isBusy ||
                  !hasAssignedHandler ||
                  (formType === 'schedule' && hasScheduleConflict)
                }
                title={
                  !hasAssignedHandler
                    ? 'Assign an agent or broker first'
                    : formType === 'schedule' && hasScheduleConflict
                      ? 'Resolve the schedule conflict first'
                      : undefined
                }
                className="min-h-11"
              >
                {savingMode === 'send' ? (
                  <Loader2 className="motion-safe:animate-spin" data-icon="inline-start" />
                ) : (
                  <Send data-icon="inline-start" />
                )}
                <span>Send to Client</span>
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>

      <Dialog open={rejectDialogOpen} onOpenChange={setRejectDialogOpen}>
        <DialogContent className="w-11/12 max-w-md bg-surface border border-outline">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold text-on-surface">
              Reject &amp; Request Client Edit
            </DialogTitle>
            <DialogDescription className="text-xs text-on-surface-variant">
              Explain what the client should review or update. They will be able to edit and resubmit this form.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2 py-1">
            {rejectError && (
              <p className="text-xs font-medium text-destructive">{rejectError}</p>
            )}
            <Label htmlFor="broker-form-reject-note" className="text-xs font-medium">
              Message or Note to Client (required)
            </Label>
            <Textarea
              id="broker-form-reject-note"
              rows={3}
              value={rejectNote}
              onChange={(e) => setRejectNote(e.target.value)}
              placeholder="e.g. Please re-upload a clearer TIN ID photo and double-check your address."
              className="bg-background border-outline text-sm"
            />
          </div>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={savingMode === 'reject'}
              onClick={() => setRejectDialogOpen(false)}
              className="min-h-11"
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={savingMode === 'reject' || rejectNote.trim().length < 5}
              onClick={async () => {
                if (rejectNote.trim().length < 5) {
                  setRejectError('Please enter at least 5 characters.');
                  return;
                }
                setSavingMode('reject');
                setRejectError('');
                try {
                  await onRejectForm?.({
                    formId: formCard?.formId || formCard?.id,
                    formType,
                    formData: formState,
                    note: rejectNote.trim(),
                  });
                  setRejectDialogOpen(false);
                  showSuccess('Sent Back for Edit', 'The client was notified to review and update their form.');
                  onOpenChange?.(false);
                } catch (err) {
                  setRejectError(err?.message || 'Unable to send rejection note.');
                } finally {
                  setSavingMode(null);
                }
              }}
              className="min-h-11"
            >
              {savingMode === 'reject' ? <Loader2 className="size-4 mr-1.5 motion-safe:animate-spin" /> : null}
              <span>Send Back for Edit</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <PropertyPickerModal
        open={propertyPickerOpen}
        onOpenChange={setPropertyPickerOpen}
        properties={availableProperties}
        selectedPropertyId={selectedPropertyCard?.id || ''}
        allowNone
        onSelect={(picked) => {
          setFormState((prev) => {
            const next = picked
              ? {
                  ...prev,
                  targetPropertyId: picked.id,
                  targetReference: picked.title || prev.targetReference,
                  location: picked.location || prev.location,
                  budgetRange: picked.price
                    ? formatPesoShort(picked.price_raw ?? picked.price)
                    : prev.budgetRange,
                }
              : {
                  ...prev,
                  targetPropertyId: '',
                  targetReference: '',
                };
            if (inquiry?.id) saveInquiryFormDraft(inquiry.id, next);
            return next;
          });
        }}
      />
    </>
  );
}

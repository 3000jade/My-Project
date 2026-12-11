import React, { useState, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  MessageSquare,
  Send,
  Building2,
  User,
  Paperclip,
  X,
  FileText,
  Image as ImageIcon,
  PanelRightOpen,
  PanelRightClose,
  Calendar,
  PlugZap,
  Clock,
  CheckCircle2,
  Check,
  CheckCheck,
  UserPlus,
  Phone,
  Mail,
  Award,
  MessageSquareText,
  ClipboardList,
  BookmarkCheck,
  Receipt,
} from 'lucide-react';
import ViewPropertyButton from '../ui/buttons/ViewPropertyButton';
import AgentConnectionBanner from './AgentConnectionBanner';
import UnifiedInquiryFormModal from './UnifiedInquiryFormModal';
import TypingIndicatorBubble from './TypingIndicatorBubble';
import { appointmentService } from '../../services/appointmentService';
import { useAuth } from '@/context/AuthContext';
import {
  Card,
  CardHeader,
  CardContent,
  Badge,
  Input,
  ShadcnButton as Button,
} from '../ui';
import { Avatar, AvatarImage, AvatarFallback, AvatarBadge } from '../ui/avatar';
import PublicAgentProfileModal from '../ui/modals/PublicAgentProfileModal';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '../ui/alert-dialog';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';
import { Label } from '../ui/label';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select';
import { getInquiryTypeMeta } from '@/utils/appointmentHelpers';
import {
  MessageScrollerProvider,
  MessageScroller,
  MessageScrollerViewport,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerButton,
} from '../ui/message-scroller';
import {
  MessageGroup,
  Message,
  MessageAvatar,
  MessageContent,
  MessageHeader,
  MessageFooter,
} from '../ui/message';
import { Bubble, BubbleContent } from '../ui/bubble';
import { Marker, MarkerIcon, MarkerContent } from '../ui/marker';
import {
  Attachment,
  AttachmentGroup,
  AttachmentMedia,
  AttachmentContent,
  AttachmentTitle,
  AttachmentDescription,
  AttachmentActions,
  AttachmentAction,
} from '../ui/attachment';

const QUICK_REPLIES_BY_ROLE = {
  client: [
    'Is this property still available?',
    'Can we schedule a viewing?',
    'Please share the floor plan.',
  ],
  agent: [
    'Yes, this listing is still available.',
    'Would Saturday at 2:00 PM work for a viewing?',
    'Sending over the floor plan and details.',
  ],
  broker: [
    'A consultant will follow up shortly.',
    'Confirming availability for your requested schedule.',
    'Please let us know your preferred viewing time.',
  ],
};

function getInitials(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function formatFileSize(bytes) {
  if (!bytes || typeof bytes !== 'number') return 'File';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatMessageTimestamp(raw) {
  if (!raw) return 'Recent';
  const str = String(raw).trim();
  if (!/\d{4}-\d{2}-\d{2}/.test(str)) return str;
  const parsed = new Date(str);
  if (Number.isNaN(parsed.getTime())) return str;

  const yyyy = parsed.getFullYear();
  const mm = String(parsed.getMonth() + 1).padStart(2, '0');
  const dd = String(parsed.getDate()).padStart(2, '0');
  const day = parsed.toLocaleDateString('en-US', { weekday: 'short' });
  const time = parsed.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  return `${yyyy}-${mm}-${dd} (${day}) • ${time}`;
}

const STAFF_QUICK_RESPONSES = {
  general: {
    label: 'General Details',
    prompts: [
      {
        shortLabel: 'Budget & Financing',
        text: 'May I ask your target budget range and preferred financing mode (Spot Cash, Deferred Cash, Bank Financing, Pag-IBIG, or In-House)?',
      },
      {
        shortLabel: 'Target Timeline',
        text: 'What is your target timeline for purchasing or moving in?',
      },
      {
        shortLabel: 'Confirm Contact Info',
        text: 'Could you confirm your preferred email address and mobile number for updates?',
      },
      {
        shortLabel: 'Property Preferences',
        text: 'Are you focusing on this specific unit, or would you like to see similar property options as well?',
      },
    ],
  },
  schedule: {
    label: 'Schedule Viewing',
    prompts: [
      {
        shortLabel: 'Viewing Format',
        text: 'Would you prefer an In-Person Site Visit, a Virtual Tour, or a Consultation?',
      },
      {
        shortLabel: 'Date & Start Time',
        text: 'What date and start time work best for your viewing?',
      },
      {
        shortLabel: 'End Time & Notes',
        text: 'Do you have a preferred end time or any special notes for our meeting?',
      },
    ],
  },
  reservation: {
    label: 'Reservation Form',
    prompts: [
      {
        shortLabel: 'Identity & Civil Status',
        text: 'To prepare your reservation form, could you share your full legal name, date and place of birth, and civil status?',
      },
      {
        shortLabel: 'TIN, Gov ID & Address',
        text: 'May we also have your TIN, primary Government ID type and number, and permanent residential address?',
      },
      {
        shortLabel: 'Upload Verified ID',
        text: 'Please share a clear photo or PDF of your valid Government ID so we can attach it to your reservation.',
      },
      {
        shortLabel: 'Occupation & Income',
        text: 'Could you share your occupation, employer or business name, and primary source of funds?',
      },
    ],
  },
};

function resolveDisplayMessageContent(msg, idx, inquiry) {
  const rawContent = String(msg?.content || '').trim();
  if (idx === 0 && msg?.sender === 'client') {
    const isGenericStarter =
      !rawContent ||
      /initial inquiry registered for private consultation/i.test(rawContent) ||
      /client requested a live consultation/i.test(rawContent);
    const actualMessage = String(
      inquiry?.message || inquiry?.client_message || ''
    ).trim();
    if (isGenericStarter && actualMessage) {
      return actualMessage;
    }
  }
  return msg?.content || '';
}

export function resolveInquirySessionStatus(inquiry) {
  if (!inquiry) return 'waiting';
  const explicit = inquiry.chat_session?.status || inquiry.chatSession?.status;
  if (explicit) return String(explicit).toLowerCase();
  const st = String(inquiry.status || '').toUpperCase();
  if (st === 'CLOSED' || st === 'RESOLVED') return 'ended';
  const msgs = Array.isArray(inquiry.messages) ? inquiry.messages : [];
  const hasStaffReply = msgs.some((m) => m.sender === 'agent' || m.sender === 'broker');
  if (st === 'CONTACTED' || st === 'SCHEDULED' || hasStaffReply) return 'ongoing';
  return 'waiting';
}

export default function InquiryConversationPanel({
  inquiry,
  viewerRole = 'agent', // 'broker' | 'agent' | 'client'
  propertyLinkTo,
  propertyLinkLabel = 'View property',
  onSendReply,
  sendingReply = false,
  onConnectSession,
  connectingSession = false,
  typingUser = null,
  onTypingChange,
  readOnlyNotice,
  onToggleInspector,
  inspectorOpen = false,
  hideHeader = false,
  hideSessionBanner = false,
  reassignedNotice = null,
  onInviteBroker,
  invitingBroker = false,
  onJoinBroker,
  joiningBroker = false,
  embedded = false,
}) {
  const { user: currentUser } = useAuth();
  const [replyText, setReplyText] = useState('');
  const [pendingAttachments, setPendingAttachments] = useState([]);
  const [sendError, setSendError] = useState('');
  const [quickResponseOpen, setQuickResponseOpen] = useState(false);
  const [quickResponseCategory, setQuickResponseCategory] = useState('general');
  const [agentProfileOpen, setAgentProfileOpen] = useState(false);
  const [activeClientForm, setActiveClientForm] = useState(null);
  const [activeInvoice, setActiveInvoice] = useState(null);
  const [pendingTakeoverAction, setPendingTakeoverAction] = useState(null);
  const fileInputRef = useRef(null);
  const lastTypingEmitRef = useRef(0);

  if (!inquiry) return null;

  const rawMessages = Array.isArray(inquiry.messages) ? inquiry.messages : [];
  const seenMessageKeys = new Set();
  const messages = rawMessages.filter((m) => {
    const idKey = m?.id ? `id:${m.id}` : null;
    const reqKey = m?.requestId ? `req:${m.requestId}` : null;
    if ((idKey && seenMessageKeys.has(idKey)) || (reqKey && seenMessageKeys.has(reqKey))) {
      return false;
    }
    if (idKey) seenMessageKeys.add(idKey);
    if (reqKey) seenMessageKeys.add(reqKey);
    return true;
  });
  const submittedFormById = {};
  const receiptByInvoiceNumber = {};
  messages.forEach((m) => {
    const atts = Array.isArray(m?.attachments) ? m.attachments : [];
    atts.forEach((a) => {
      if (a?.type === 'inquiry_form_submission' && (a.formId || a.id)) {
        const key = String(a.formId || a.id);
        const existing = submittedFormById[key];
        submittedFormById[key] = {
          formStatus:
            existing?.formStatus === 'approved'
              ? 'approved'
              : a.formStatus || 'pending_review',
          formData: a.formData || existing?.formData || null,
          reviewNote: '',
        };
      } else if (a?.type === 'inquiry_form_approval' && (a.formId || a.id)) {
        const key = String(a.formId || a.id);
        submittedFormById[key] = {
          formStatus: 'approved',
          formData: a.formData || submittedFormById[key]?.formData || null,
          reviewNote: '',
        };
      } else if (a?.type === 'inquiry_form_rejection' && (a.formId || a.id)) {
        const key = String(a.formId || a.id);
        submittedFormById[key] = {
          formStatus: 'rejected',
          formData: a.formData || submittedFormById[key]?.formData || null,
          reviewNote: a.reviewNote || a.decisionNote || '',
        };
      } else if (a?.type === 'reservation_invoice_receipt' && a.invoiceNumber) {
        receiptByInvoiceNumber[String(a.invoiceNumber)] = a;
      }
    });
  });

  const canRoleApproveForm = (role, formType) => {
    if (role === 'broker' || role === 'sales_admin' || role === 'admin') return true;
    if (role === 'agent') return formType === 'general' || formType === 'schedule';
    return false;
  };

  const handleBrokerApproveForm = async ({ formId, formType, formData }) => {
    if (!onSendReply || !canRoleApproveForm(viewerRole, formType || 'general')) return;
    const scheduleDate =
      formData?.scheduleDate ||
      formData?.preferredDate ||
      formData?.appointmentDate ||
      inquiry.preferred_date ||
      '';
    if (formType === 'schedule' && scheduleDate) {
      const normalizedMode = String(formData?.viewingMode || '').toUpperCase();
      const appointmentType =
        normalizedMode.includes('ONLINE') || normalizedMode.includes('VIRTUAL')
          ? 'Online Consultation'
          : 'Site Visit';
      const scheduleTime = formData?.scheduleTime || '10:00';
      let durationMinutes = 60;
      if (formData?.scheduleTime && formData?.scheduleEndTime) {
        const [sh, sm] = String(formData.scheduleTime).split(':').map(Number);
        const [eh, em] = String(formData.scheduleEndTime).split(':').map(Number);
        if (![sh, sm, eh, em].some(Number.isNaN)) {
          const diff = eh * 60 + em - (sh * 60 + sm);
          if (diff > 0) durationMinutes = diff;
        }
      }
      const resolvedAgentId =
        formData?.agentId ||
        inquiry.agent_id ||
        inquiry.assigned_agent_id ||
        inquiry.agentId ||
        (viewerRole === 'agent' ? currentUser?.id || null : null);
      const resolvedAgentName =
        formData?.agentName ||
        inquiry.agent_name ||
        inquiry.agentName ||
        (viewerRole === 'agent'
          ? currentUser?.full_name || currentUser?.name || 'Assigned Consultant'
          : 'Unassigned Queue');
      const resolvedClientName =
        formData?.fullName || inquiry.client_name || inquiry.name || 'Client';
      const resolvedClientEmail =
        (formData?.email || inquiry.client_email || inquiry.email || '').trim() ||
        'client@estate.ph';
      const resolvedClientPhone =
        formData?.mobile || inquiry.client_phone || inquiry.phone || '+63 900 000 0000';
      const resolvedPropertyId =
        formData?.propertyId || inquiry.property_id || inquiry.propertyId || null;

      try {
        setSendError('');
        const existingList = await appointmentService.getAppointments().catch(() => []);
        const matchingPending = (Array.isArray(existingList) ? existingList : []).find(
          (a) =>
            String(a.inquiry_id || '') === String(inquiry.id) &&
            (a.status === 'REQUESTED' || a.status === 'PENDING_APPROVAL')
        );
        if (matchingPending) {
          await appointmentService.updateAppointment(matchingPending.id, {
            status: 'CONFIRMED',
            appointment_date: scheduleDate,
            appointment_time: scheduleTime,
            duration_minutes: durationMinutes,
            appointment_type: appointmentType,
            agent_id: resolvedAgentId || matchingPending.agent_id || undefined,
            notes: formData?.scheduleNotes || formData?.notes || matchingPending.notes || '',
          });
        } else {
          await appointmentService.createAppointment({
            inquiry_id: inquiry.id,
            client_id: inquiry.client_id || inquiry.clientId || null,
            client_name: resolvedClientName,
            client_email: resolvedClientEmail,
            client_phone: resolvedClientPhone,
            property_id: resolvedPropertyId ? String(resolvedPropertyId) : null,
            property_title:
              formData?.propertyTitle ||
              inquiry.property_title ||
              inquiry.propertyTitle ||
              'General Appointment',
            property_address: formData?.propertyLocation || '',
            location:
              formData?.propertyLocation ||
              formData?.propertyTitle ||
              inquiry.property_title ||
              'To be confirmed',
            agent_id: resolvedAgentId,
            agent_name: resolvedAgentName,
            appointment_date: scheduleDate,
            appointment_time: scheduleTime,
            duration_minutes: durationMinutes,
            appointment_type: appointmentType,
            notes: formData?.scheduleNotes || formData?.notes || '',
            status: 'CONFIRMED',
          });
        }
      } catch (err) {
        const msg =
          err?.response?.data?.error ||
          err?.message ||
          'Could not save the viewing schedule to the calendar.';
        setSendError(msg);
        return;
      }
    }
    const approvalAttachments = [
      {
        type: 'inquiry_form_approval',
        id: `app-${formId}`,
        formId,
        formType,
        formStatus: 'approved',
        formData: {
          ...(formData || {}),
        },
      },
    ];
    if (formType === 'reservation' && formData?.invoice) {
      approvalAttachments.push({
        type: 'reservation_invoice',
        id: `inv-${formData.invoice.invoiceNumber || formId}`,
        ...formData.invoice,
      });
    }
    await onSendReply(
      formType === 'schedule'
        ? `Approved viewing schedule (${scheduleDate || 'confirmed'}) and saved to calendar.`
        : 'Approved client inquiry form and saved to Clients.',
      approvalAttachments
    );
  };

  const handleBrokerRejectForm = async ({ formId, formType, formData, note }) => {
    if (!onSendReply || !canRoleApproveForm(viewerRole, formType || 'general')) return;
    await onSendReply(
      `Requested edits on ${formType === 'reservation' ? 'Reservation' : formType === 'schedule' ? 'Viewing Schedule' : 'Client Detail'} form: ${note}`,
      [
        {
          type: 'inquiry_form_rejection',
          id: `rej-${formId}-${Date.now()}`,
          formId,
          formType,
          formStatus: 'rejected',
          reviewNote: note,
          rejectedAt: new Date().toISOString(),
          formData: {
            ...(formData || {}),
          },
        },
      ]
    );
  };

  const handleClientFormSubmit = async ({
    formId,
    formType,
    formStatus,
    formData,
    summaryText,
  }) => {
    if (!onSendReply) return;
    await onSendReply(summaryText, [
      {
        type: 'inquiry_form_submission',
        id: `sub-${formId}`,
        formId,
        formType,
        formStatus,
        formData: {
          ...(formData || {}),
        },
      },
    ]);
  };
  const sessionStatus = resolveInquirySessionStatus(inquiry);
  const hasAssignedAgent = Boolean(inquiry.agent_id || inquiry.agent_name);
  const isAgentOnline = Boolean(inquiry.agent_online);
  const isWaitingForConnect = sessionStatus === 'waiting';
  const requiresTakeoverConfirm =
    viewerRole === 'broker' && Boolean(inquiry.agent_name) && isWaitingForConnect;
  const isSessionEnded = sessionStatus === 'ended';
  const isComposerLocked =
    isSessionEnded || (viewerRole === 'client' && isWaitingForConnect && !hasAssignedAgent);
  const canSend =
    !isComposerLocked &&
    Boolean(onSendReply) &&
    (replyText.trim().length > 0 || pendingAttachments.length > 0);

  const handleFileSelect = (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const maxFiles = 5;
    const maxBytes = 10 * 1024 * 1024;
    if (pendingAttachments.length + files.length > maxFiles) {
      setSendError(`You can attach up to ${maxFiles} files per message.`);
      e.target.value = '';
      return;
    }
    const oversized = files.find((f) => f.size > maxBytes);
    if (oversized) {
      setSendError(`"${oversized.name}" exceeds the 10 MB attachment limit.`);
      e.target.value = '';
      return;
    }

    setSendError('');
    const mapped = files.map((file, index) => ({
      id: `att-${Date.now()}-${index}`,
      name: file.name,
      size: formatFileSize(file.size),
      type: file.type.startsWith('image/') ? 'image' : 'file',
      url: file.type.startsWith('image/') ? URL.createObjectURL(file) : null,
      file,
    }));

    setPendingAttachments((prev) => [...prev, ...mapped]);
    e.target.value = '';
  };

  const handleRemoveAttachment = (attId) => {
    setPendingAttachments((prev) => {
      const target = prev.find((a) => a.id === attId);
      if (target?.url && target.url.startsWith('blob:')) {
        URL.revokeObjectURL(target.url);
      }
      return prev.filter((a) => a.id !== attId);
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!canSend || sendingReply) return;

    const text = replyText.trim();
    const attachmentsToSend = pendingAttachments.map(({ id, name, size, type, url }) => ({
      id,
      name,
      size,
      type,
      url,
    }));

    const fallbackText =
      text ||
      (attachmentsToSend.length === 1
        ? `Sent attachment: ${attachmentsToSend[0].name}`
        : `Sent ${attachmentsToSend.length} attachments`);

    if (requiresTakeoverConfirm && onConnectSession) {
      setPendingTakeoverAction({ type: 'reply', text: fallbackText, attachments: attachmentsToSend });
      return;
    }

    await executeSendReply(fallbackText, attachmentsToSend);
  };

  const executeSendReply = async (fallbackText, attachmentsToSend) => {
    setSendError('');
    try {
      if (viewerRole !== 'client' && isWaitingForConnect && onConnectSession) {
        try {
          await onConnectSession(inquiry.id);
        } catch {
          // Proceed with sending reply even if session was already connected concurrently
        }
      }
      await onSendReply(fallbackText, attachmentsToSend);
      setReplyText('');
      setPendingAttachments([]);
    } catch (err) {
      setSendError(
        err?.response?.data?.error ||
        err?.message ||
        'Could not send your message. Please try again.'
      );
    }
  };

  const handleConfirmTakeover = async () => {
    const action = pendingTakeoverAction;
    setPendingTakeoverAction(null);
    if (!action) return;
    if (action === 'connect') {
      await onConnectSession?.(inquiry.id);
      return;
    }
    if (action.type === 'reply') {
      await executeSendReply(action.text, action.attachments);
    }
  };

  const OuterContainer = embedded ? 'div' : Card;
  const outerClassName = embedded
    ? 'bg-surface flex flex-col overflow-hidden h-full'
    : 'bg-surface border border-outline shadow-xs flex flex-col overflow-hidden h-full';

  return (
    <OuterContainer className={outerClassName}>
      {/* Live Session / Assigned Agent Info Bar */}
      {viewerRole === 'client' ? (
        <div
          data-testid="client-agent-info-banner"
          className="px-4 py-3.5 border-b border-outline bg-background/70 flex flex-wrap items-center justify-between gap-3 shrink-0"
        >
          {hasAssignedAgent ? (
            <>
              <div
                role="button"
                tabIndex={0}
                onClick={() => setAgentProfileOpen(true)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setAgentProfileOpen(true);
                  }
                }}
                aria-label="View assigned agent profile"
                className="flex items-center gap-3.5 min-w-0 flex-1 rounded-xl p-1 -m-1 cursor-pointer hover:bg-surface transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
              >
                <Avatar size="lg" className="shrink-0 border border-outline">
                  {inquiry.agent_avatar && (
                    <AvatarImage src={inquiry.agent_avatar} alt={inquiry.agent_name || 'Assigned Specialist'} />
                  )}
                  <AvatarFallback className="bg-teal-100 text-primary font-semibold text-sm">
                    {getInitials(inquiry.agent_name || 'Agent')}
                  </AvatarFallback>
                  <AvatarBadge
                    aria-label={isAgentOnline ? 'Agent is online' : 'Agent is offline'}
                    className={isAgentOnline ? 'bg-emerald-500' : 'bg-slate-400'}
                  />
                </Avatar>
                <div className="min-w-0 flex flex-col gap-0.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-base font-semibold text-on-surface truncate">
                      {inquiry.agent_name || 'Assigned Specialist'}
                    </span>
                    <Badge
                      variant="outline"
                      className={`text-xs normal-case tracking-normal gap-1.5 shrink-0 ${isAgentOnline
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-slate-100 text-slate-600 border-slate-200'
                        }`}
                    >
                      <span
                        className={`size-2 rounded-full ${isAgentOnline ? 'bg-emerald-500' : 'bg-slate-400'
                          }`}
                        aria-hidden="true"
                      />
                      <span>{isAgentOnline ? 'Online' : 'Offline'}</span>
                    </Badge>
                  </div>
                  <div className="flex items-center gap-3.5 flex-wrap text-sm text-on-surface-variant">
                    {inquiry.agent_phone && (
                      <a
                        href={`tel:${inquiry.agent_phone}`}
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1.5 hover:text-primary transition-colors tabular-nums"
                      >
                        <Phone className="size-4 shrink-0" />
                        <span>{inquiry.agent_phone}</span>
                      </a>
                    )}
                    {inquiry.agent_email && (
                      <a
                        href={`mailto:${inquiry.agent_email}`}
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1.5 hover:text-primary transition-colors truncate"
                      >
                        <Mail className="size-4 shrink-0" />
                        <span className="truncate">{inquiry.agent_email}</span>
                      </a>
                    )}
                    {inquiry.agent_prc_license_no && (
                      <span className="inline-flex items-center gap-1.5 font-mono">
                        <Award className="size-4 shrink-0 text-primary" />
                        <span>PRC #{inquiry.agent_prc_license_no}</span>
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {isSessionEnded && (
                  <span className="inline-flex items-center gap-1.5 text-sm font-medium text-on-surface-variant shrink-0">
                    <span className="size-2 rounded-full bg-slate-400" aria-hidden="true" />
                    <span>Session Ended</span>
                  </span>
                )}
                {onToggleInspector && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={onToggleInspector}
                    aria-label={inspectorOpen ? 'Hide transaction status' : 'Show transaction status'}
                    className="min-h-11 px-3.5 text-sm gap-2 shrink-0"
                  >
                    {inspectorOpen ? (
                      <PanelRightClose className="size-4" aria-hidden="true" />
                    ) : (
                      <PanelRightOpen className="size-4" aria-hidden="true" />
                    )}
                    <span className="hidden sm:inline">
                      {inspectorOpen ? 'Hide Status' : 'Transaction Status'}
                    </span>
                  </Button>
                )}
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center gap-2 text-sm text-on-surface-variant min-w-0 flex-1">
                <Clock className="size-4 text-amber-600 shrink-0" aria-hidden="true" />
                <span>Assigning a licensed specialist to your inquiry...</span>
              </div>
              {onToggleInspector && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onToggleInspector}
                  aria-label={inspectorOpen ? 'Hide transaction status' : 'Show transaction status'}
                  className="min-h-11 px-3.5 text-sm gap-2 shrink-0"
                >
                  {inspectorOpen ? (
                    <PanelRightClose className="size-4" aria-hidden="true" />
                  ) : (
                    <PanelRightOpen className="size-4" aria-hidden="true" />
                  )}
                  <span className="hidden sm:inline">
                    {inspectorOpen ? 'Hide Status' : 'Transaction Status'}
                  </span>
                </Button>
              )}
            </>
          )}
        </div>
      ) : viewerRole === 'agent' && (isWaitingForConnect || reassignedNotice) && !hideSessionBanner ? (
        <AgentConnectionBanner
          inquiryId={inquiry.id}
          createdAt={inquiry.created_at}
          onConnectSession={onConnectSession}
          connectingSession={connectingSession}
          reassignedInfo={reassignedNotice}
        />
      ) : !hideSessionBanner ? (
        <div
          data-testid="session-connection-banner"
          data-session-status={sessionStatus}
          className={`px-4 py-2.5 border-b flex items-center justify-between gap-3 flex-wrap text-xs shrink-0 ${isWaitingForConnect
            ? 'bg-amber-50 border-amber-200 text-amber-900'
            : isSessionEnded
              ? 'bg-slate-100 border-slate-200 text-slate-600'
              : 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
            }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            {isWaitingForConnect ? (
              <>
                <Clock className="size-4 text-amber-600 shrink-0 motion-safe:animate-pulse" />
                <span className="font-medium">
                  Client is waiting for you to connect and start the session.
                </span>
              </>
            ) : isSessionEnded ? (
              <>
                <span className="size-2 rounded-full bg-slate-400 shrink-0" />
                <span className="font-medium">Session Ended</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="size-4 text-emerald-600 shrink-0" />
                <span className="font-medium">
                  Connected{' '}
                  {viewerRole === 'client'
                    ? inquiry.agent_name
                      ? `with ${inquiry.agent_name}`
                      : 'with Brokerage Desk'
                    : `with ${inquiry.client_name || 'Client'}`}
                </span>
              </>
            )}
          </div>

          {sessionStatus === 'ongoing' && (
            <div className="flex items-center gap-2 flex-wrap shrink-0">
              {viewerRole === 'agent' && inquiry.broker_invite?.status === 'invited' && (
                <Badge variant="outline" className="bg-amber-50 text-amber-800 border-amber-300 normal-case tracking-normal">
                  Broker Invited
                </Badge>
              )}
              {viewerRole === 'agent' &&
                onInviteBroker &&
                !inquiry.broker_invite?.status && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={invitingBroker}
                    onClick={() => onInviteBroker(inquiry.id)}
                    data-testid="invite-broker-btn"
                    className="min-h-11 sm:min-h-10 px-3 rounded-xl bg-surface border-outline text-on-surface hover:border-primary hover:text-primary font-semibold gap-1.5"
                  >
                    <UserPlus className="size-3.5" aria-hidden="true" />
                    <span>{invitingBroker ? 'Inviting...' : 'Invite Broker'}</span>
                  </Button>
                )}
              {viewerRole === 'broker' &&
                inquiry.broker_invite?.status === 'invited' &&
                onJoinBroker && (
                  <Button
                    type="button"
                    size="sm"
                    disabled={joiningBroker}
                    onClick={() => onJoinBroker(inquiry.id)}
                    data-testid="join-broker-btn"
                    className="min-h-11 sm:min-h-10 px-3 rounded-xl bg-primary hover:bg-primary/90 text-white font-semibold gap-1.5"
                  >
                    <UserPlus className="size-3.5" aria-hidden="true" />
                    <span>{joiningBroker ? 'Joining...' : 'Join Chat'}</span>
                  </Button>
                )}
            </div>
          )}

          {isWaitingForConnect && viewerRole !== 'client' && onConnectSession && (
            <div className="flex items-center gap-2 shrink-0">
              {viewerRole === 'broker' && inquiry.agent_name && (
                <span className="hidden sm:inline text-amber-800 font-medium">
                  Assigned to {inquiry.agent_name}
                </span>
              )}
              <Button
                type="button"
                size="sm"
                disabled={connectingSession}
                onClick={() =>
                  requiresTakeoverConfirm
                    ? setPendingTakeoverAction('connect')
                    : onConnectSession(inquiry.id)
                }
                data-testid="connect-session-btn"
                className="min-h-11 sm:min-h-10 px-3 rounded-xl bg-primary hover:bg-primary/90 text-white font-semibold gap-1.5 shrink-0"
              >
                <PlugZap className="size-3.5" />
                <span>
                  {connectingSession
                    ? 'Connecting...'
                    : viewerRole === 'broker' && inquiry.agent_name
                      ? 'Take Over & Connect'
                      : 'Connect'}
                </span>
              </Button>
            </div>
          )}

          {hideHeader && onToggleInspector && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onToggleInspector}
              data-testid="toggle-inspector-btn"
              aria-label={inspectorOpen ? 'Hide inquiry details' : 'Show inquiry details'}
              className="hidden lg:inline-flex min-h-10 px-3 gap-1.5 rounded-xl shrink-0"
            >
              {inspectorOpen ? (
                <PanelRightClose className="size-4" aria-hidden="true" />
              ) : (
                <PanelRightOpen className="size-4" aria-hidden="true" />
              )}
              <span className="hidden xl:inline">{inspectorOpen ? 'Hide Info' : 'Details'}</span>
            </Button>
          )}
        </div>
      ) : null}

      {/* Pinned Property & Participant Context Strip */}
      {!hideHeader && (
        <CardHeader className="p-4 border-b border-outline bg-background flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
          <div className="flex flex-wrap items-center gap-4 min-w-0 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <div className="size-8 rounded-lg bg-teal-50 text-primary flex items-center justify-center shrink-0 border border-outline">
                <Building2 className="size-4" />
              </div>
              <div className="min-w-0">
                <p className="font-semibold text-on-surface truncate">
                  {inquiry.property_title || 'Property Inquiry'}
                </p>
                {inquiry.property_price && (
                  <p className="text-primary font-semibold tabular-nums">{inquiry.property_price}</p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 min-w-0">
              {viewerRole === 'client' ? (
                <div className="flex items-center gap-2 min-w-0 rounded-lg bg-surface border border-outline px-2.5 py-1.5">
                  <div className="relative shrink-0">
                    <Avatar size="sm">
                      <AvatarFallback className="bg-teal-100 text-primary font-semibold text-xs">
                        {getInitials(inquiry.agent_name || 'HS')}
                      </AvatarFallback>
                    </Avatar>
                    <span
                      className={`absolute -bottom-0.5 -right-0.5 size-2 rounded-full ring-2 ring-surface ${sessionStatus === 'ongoing'
                        ? 'bg-emerald-500'
                        : isWaitingForConnect
                          ? 'bg-amber-500'
                          : 'bg-slate-400'
                        }`}
                      aria-hidden="true"
                    />
                  </div>
                  <div className="min-w-0 flex items-center gap-2">
                    <span className="font-semibold text-on-surface truncate">
                      {inquiry.agent_name || 'Awaiting specialist'}
                    </span>
                    <Badge variant="outline" className="normal-case tracking-normal text-xs">
                      {inquiry.agent_name ? 'Licensed Agent' : 'Brokerage Desk'}
                    </Badge>
                  </div>
                </div>
              ) : (
                <>
                  <User className="size-4 text-on-surface-variant shrink-0" />
                  <span className="text-on-surface-variant truncate">
                    <strong className="text-on-surface">{inquiry.client_name}</strong>
                    {inquiry.client_email ? ` • ${inquiry.client_email}` : ''}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {propertyLinkTo && (
              <ViewPropertyButton
                to={propertyLinkTo}
                size="sm"
                label={propertyLinkLabel}
                title={propertyLinkLabel}
              />
            )}
            <Badge
              variant={sessionStatus === 'ongoing' ? 'success' : 'outline'}
              className="normal-case tracking-normal gap-1.5"
            >
              <span
                className={`size-2 rounded-full ${sessionStatus === 'ongoing'
                  ? 'bg-emerald-500'
                  : isWaitingForConnect
                    ? 'bg-amber-500'
                    : 'bg-slate-400'
                  }`}
                aria-hidden="true"
              />
              {sessionStatus === 'ongoing'
                ? 'Online in chat'
                : isWaitingForConnect
                  ? 'Waiting'
                  : 'Ended'}
            </Badge>
            {onToggleInspector && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onToggleInspector}
                aria-label={inspectorOpen ? 'Hide inquiry details' : 'Show inquiry details'}
                className="min-h-11 sm:min-h-9 px-2.5 gap-1.5"
              >
                {inspectorOpen ? (
                  <PanelRightClose className="size-4" />
                ) : (
                  <PanelRightOpen className="size-4" />
                )}
                <span className="hidden xl:inline">{inspectorOpen ? 'Hide Info' : 'Details'}</span>
              </Button>
            )}
          </div>
        </CardHeader>
      )}

      {/* Scrollable Message Thread using shadcn/ui MessageScroller + Message + Bubble */}
      <CardContent className="p-0 sm:p-0 flex-1 min-h-0 flex flex-col overflow-hidden">
        <div className="relative flex-1 min-h-0 overflow-hidden" data-lenis-prevent="true">
          <MessageScrollerProvider autoScroll>
            <MessageScroller className="h-full">
              <MessageScrollerViewport data-lenis-prevent="true" className="p-4 h-full overflow-y-auto custom-scrollbar">
                <MessageScrollerContent className="gap-4">
                  <MessageScrollerItem messageId="thread-start">
                    <Marker variant="separator" className="text-xs text-on-surface-variant">
                      <MarkerIcon>
                        <MessageSquare className="size-3.5 text-primary" />
                      </MarkerIcon>
                      <MarkerContent>
                        Inquiry started {inquiry.created_at ? formatMessageTimestamp(inquiry.created_at) : 'recently'}
                      </MarkerContent>
                    </Marker>
                  </MessageScrollerItem>

                  {inquiry.status === 'SCHEDULED' && (
                    <MessageScrollerItem messageId="tour-status-marker">
                      <Marker variant="border" className="text-xs text-blue-700 bg-blue-50 border border-blue-200 rounded-lg px-3 py-2">
                        <MarkerIcon>
                          <Calendar className="size-3.5 text-blue-700" />
                        </MarkerIcon>
                        <MarkerContent>
                          Viewing scheduled
                          {inquiry.preferred_date ? ` for ${inquiry.preferred_date}` : ''}
                        </MarkerContent>
                      </Marker>
                    </MessageScrollerItem>
                  )}

                  {messages.length > 0 ? (
                    <MessageGroup className="gap-4">
                      {(() => {
                        const isGenericBrokerLabel = (val) =>
                          !val || /^(agent|broker|broker desk|participant)$/i.test(String(val).trim());
                        const currentBrokerName =
                          viewerRole === 'broker'
                            ? currentUser?.full_name ||
                              currentUser?.fullName ||
                              currentUser?.profile?.full_name ||
                              currentUser?.name ||
                              ''
                            : '';
                        const namedBrokerMsg = messages.find(
                          (m) => m.sender === 'broker' && !isGenericBrokerLabel(m.sender_name)
                        );
                        const resolvedBrokerName =
                          namedBrokerMsg?.sender_name ||
                          (!isGenericBrokerLabel(inquiry.broker_invite?.joinedByName)
                            ? inquiry.broker_invite?.joinedByName
                            : '') ||
                          currentBrokerName ||
                          'Managing Broker';
                        const hasSystemBrokerJoinedMsg = messages.some(
                          (m) =>
                            m.sender === 'system' &&
                            /broker.*joined|joined the conversation/i.test(String(m.content || ''))
                        );
                        const firstBrokerMsgIndex = messages.findIndex(
                          (m) => m.sender === 'broker'
                        );

                        return (
                          <>
                            {messages.map((msg, idx) => {
                              if (msg.sender === 'system') {
                                return (
                                  <MessageScrollerItem
                                    key={msg.id || `sys-${idx}`}
                                    messageId={String(msg.id || `sys-${idx}`)}
                                  >
                                    <Marker
                                      variant="border"
                                      data-testid="broker-joined-marker"
                                      className="text-xs text-primary bg-teal-50 border border-primary/25 rounded-lg px-3 py-2"
                                    >
                                      <MarkerIcon>
                                        <UserPlus className="size-3.5 text-primary" />
                                      </MarkerIcon>
                                      <MarkerContent>
                                        {msg.content ||
                                          `Managing Broker ${resolvedBrokerName} joined the conversation.`}
                                      </MarkerContent>
                                    </Marker>
                                  </MessageScrollerItem>
                                );
                              }

                              const isOwnMessage =
                                viewerRole === 'client'
                                  ? msg.sender === 'client'
                                  : msg.sender === 'agent' || msg.sender === 'broker';
                              const rawSenderName = String(msg.sender_name || '').trim();
                              const senderLabel =
                                msg.sender === 'broker'
                                  ? isGenericBrokerLabel(rawSenderName)
                                    ? resolvedBrokerName
                                    : rawSenderName
                                  : rawSenderName || (isOwnMessage ? 'You' : 'Participant');
                              const msgAttachments = Array.isArray(msg.attachments) ? msg.attachments : [];
                              const propertyCards = msgAttachments.filter((a) => a?.type === 'property_card');
                              const inquiryForms = msgAttachments.filter((a) => a?.type === 'inquiry_form');
                              const invoiceCards = [];
                              const hasFormStatusEvent = msgAttachments.some(
                                (a) =>
                                  a?.type === 'inquiry_form_submission' ||
                                  a?.type === 'inquiry_form_approval' ||
                                  a?.type === 'inquiry_form_rejection' ||
                                  a?.type === 'reservation_invoice_receipt' ||
                                  a?.type === 'reservation_decision' ||
                                  a?.type === 'reservation_refund_request' ||
                                  a?.type === 'reservation_refund_decision'
                              );
                              const fileAttachments = msgAttachments.filter(
                                (a) =>
                                  a?.type !== 'property_card' &&
                                  a?.type !== 'inquiry_form' &&
                                  a?.type !== 'inquiry_form_submission' &&
                                  a?.type !== 'inquiry_form_approval' &&
                                  a?.type !== 'inquiry_form_rejection' &&
                                  a?.type !== 'reservation_invoice' &&
                                  a?.type !== 'reservation_invoice_receipt' &&
                                  a?.type !== 'reservation_decision' &&
                                  a?.type !== 'reservation_refund_request' &&
                                  a?.type !== 'reservation_refund_decision'
                              );

                              if (
                                hasFormStatusEvent &&
                                inquiryForms.length === 0 &&
                                invoiceCards.length === 0 &&
                                propertyCards.length === 0 &&
                                fileAttachments.length === 0
                              ) {
                                return null;
                              }

                              const displayContent = resolveDisplayMessageContent(msg, idx, inquiry);
                              const showSyntheticBrokerJoinMarker =
                                !hasSystemBrokerJoinedMsg && idx === firstBrokerMsgIndex;

                              return (
                                <React.Fragment key={msg.id || idx}>
                                  {showSyntheticBrokerJoinMarker && (
                                    <MessageScrollerItem messageId="broker-joined-synthetic-marker">
                                      <Marker
                                        variant="border"
                                        data-testid="broker-joined-marker"
                                        className="text-xs text-primary bg-teal-50 border border-primary/25 rounded-lg px-3 py-2"
                                      >
                                        <MarkerIcon>
                                          <UserPlus className="size-3.5 text-primary" />
                                        </MarkerIcon>
                                        <MarkerContent>
                                          {resolvedBrokerName === 'Managing Broker'
                                            ? 'Managing Broker joined the conversation.'
                                            : `Managing Broker ${resolvedBrokerName} joined the conversation.`}
                                        </MarkerContent>
                                      </Marker>
                                    </MessageScrollerItem>
                                  )}
                                  <MessageScrollerItem
                                    messageId={String(msg.id || idx)}
                                    scrollAnchor={isOwnMessage}
                                  >
                            <Message align={isOwnMessage ? 'end' : 'start'}>
                              <MessageAvatar>
                                <Avatar size="default">
                                  <AvatarFallback
                                    className={
                                      isOwnMessage
                                        ? 'bg-teal-100 text-primary font-semibold text-xs'
                                        : 'bg-surface-variant text-on-surface font-semibold text-xs'
                                    }
                                  >
                                    {getInitials(senderLabel)}
                                  </AvatarFallback>
                                </Avatar>
                              </MessageAvatar>
                              <MessageContent>
                                <MessageHeader className="gap-2">
                                  <span className="font-semibold text-on-surface">
                                    {senderLabel}
                                  </span>
                                  {msg.sender === 'broker' && (
                                    <Badge variant="outline" className="text-xs normal-case tracking-normal bg-teal-50 text-primary border-primary/30">
                                      Managing Broker
                                    </Badge>
                                  )}
                                  <span className="tabular-nums">
                                    {formatMessageTimestamp(msg.timestamp || msg.created_at)}
                                  </span>
                                </MessageHeader>

                                {displayContent && inquiryForms.length === 0 && invoiceCards.length === 0 && (
                                  <Bubble
                                    variant={isOwnMessage ? 'default' : 'muted'}
                                    align={isOwnMessage ? 'end' : 'start'}
                                  >
                                    <BubbleContent
                                      className={
                                        isOwnMessage
                                          ? 'bg-primary text-white rounded-2xl'
                                          : 'bg-surface-variant text-on-surface rounded-2xl'
                                      }
                                    >
                                      {displayContent}
                                    </BubbleContent>
                                  </Bubble>
                                )}

                                {invoiceCards.length > 0 && (
                                  <div
                                    className={`flex flex-col gap-2 max-w-sm ${
                                      isOwnMessage ? 'ml-auto' : 'mr-auto'
                                    }`}
                                  >
                                    {invoiceCards.map((invAtt, invIdx) => {
                                      const invNum = String(invAtt.invoiceNumber || `INV-${invIdx}`);
                                      const uploadedReceipt = receiptByInvoiceNumber[invNum] || null;
                                      const kyc = inquiry?.reservationKyc || {};
                                      const isInvVerified = kyc?.reviewStatus === 'approved';
                                      const hasReceipt = Boolean(
                                        uploadedReceipt?.proofOfPaymentUrl || kyc?.proofOfPaymentUrl
                                      );
                                      const mergedInvoice = {
                                        ...invAtt,
                                        paymentReferenceNo:
                                          uploadedReceipt?.paymentReferenceNo ||
                                          kyc?.paymentReferenceNo ||
                                          invAtt.paymentReferenceNo ||
                                          '',
                                        proofOfPaymentUrl:
                                          uploadedReceipt?.proofOfPaymentUrl ||
                                          kyc?.proofOfPaymentUrl ||
                                          '',
                                        proofOfPaymentName:
                                          uploadedReceipt?.proofOfPaymentName ||
                                          kyc?.proofOfPaymentName ||
                                          '',
                                      };

                                      return (
                                        <div
                                          key={invAtt.id || invNum}
                                          className="rounded-xl border border-primary/30 bg-surface p-3.5 shadow-xs flex flex-col gap-2.5 text-left"
                                        >
                                          <div className="flex items-start justify-between gap-2">
                                            <div className="flex items-center gap-2 min-w-0">
                                              <div className="size-8 rounded-lg bg-teal-100 text-primary flex items-center justify-center shrink-0">
                                                <Receipt className="size-4" aria-hidden="true" />
                                              </div>
                                              <div className="min-w-0">
                                                <p className="text-sm font-semibold text-on-surface truncate">
                                                  Reservation Invoice
                                                </p>
                                                <p className="text-xs text-on-surface-variant tabular-nums">
                                                  {invNum}
                                                </p>
                                              </div>
                                            </div>
                                            <Badge
                                              variant="outline"
                                              className={
                                                isInvVerified
                                                  ? 'text-xs bg-emerald-50 text-emerald-700 border-emerald-200 shrink-0'
                                                  : hasReceipt
                                                    ? 'text-xs bg-blue-50 text-blue-700 border-blue-200 shrink-0'
                                                    : 'text-xs bg-amber-50 text-amber-800 border-amber-200 shrink-0'
                                              }
                                            >
                                              {isInvVerified
                                                ? 'Verified'
                                                : hasReceipt
                                                  ? 'Receipt Uploaded'
                                                  : 'Awaiting Payment'}
                                            </Badge>
                                          </div>

                                          <div className="rounded-lg border border-outline bg-background p-2.5 flex flex-col gap-1.5 text-xs">
                                            {invAtt.propertyTitle && (
                                              <div className="flex items-center justify-between gap-2">
                                                <span className="text-on-surface-variant shrink-0">Property</span>
                                                <span className="font-semibold text-on-surface truncate text-right">
                                                  {invAtt.propertyTitle}
                                                </span>
                                              </div>
                                            )}
                                            <div className="flex items-center justify-between gap-2">
                                              <span className="text-on-surface-variant shrink-0">Amount Due</span>
                                              <span className="font-bold text-primary tabular-nums text-right">
                                                {Number(invAtt.amount || 0) > 0
                                                  ? `₱${Number(invAtt.amount).toLocaleString('en-PH')}`
                                                  : '—'}
                                              </span>
                                            </div>
                                          </div>

                                          <Button
                                            asChild
                                            variant={viewerRole === 'client' && !hasReceipt && !isInvVerified ? 'default' : 'outline'}
                                            className="w-full min-h-11 text-sm"
                                          >
                                            <Link
                                              to={`/${
                                                viewerRole === 'client'
                                                  ? 'client'
                                                  : viewerRole === 'agent'
                                                    ? 'agent'
                                                    : 'broker'
                                              }/transactions?inquiryId=${encodeURIComponent(inquiry.id)}&openInvoice=1`}
                                            >
                                              {viewerRole === 'client'
                                                ? isInvVerified || hasReceipt
                                                  ? 'Open in Transactions'
                                                  : 'Go to Transactions & Upload Receipt'
                                                : 'Open in Transactions'}
                                            </Link>
                                          </Button>
                                        </div>
                                      );
                                    })}
                                  </div>
                                )}

                                {inquiryForms.length > 0 && (
                                  <div
                                    className={`flex flex-col gap-2 max-w-sm ${isOwnMessage ? 'ml-auto' : 'mr-auto'
                                      }`}
                                  >
                                    {inquiryForms.map((formAtt, fIdx) => {
                                      const fId = String(formAtt.formId || formAtt.id || `${idx}-${fIdx}`);
                                      const submittedInfo = submittedFormById[fId] || null;
                                      const submittedStatus = submittedInfo?.formStatus || null;
                                      const isCurrentlyFilling =
                                        activeClientForm &&
                                        String(activeClientForm.formId || activeClientForm.id) === fId;
                                      const effectiveStatus =
                                        submittedStatus ||
                                        (isCurrentlyFilling ? 'filling' : formAtt.formStatus || 'sent');
                                      const FormCardIcon =
                                        formAtt.formType === 'schedule'
                                          ? Calendar
                                          : formAtt.formType === 'reservation'
                                            ? BookmarkCheck
                                            : ClipboardList;
                                      const formVisual =
                                        formAtt.formType === 'schedule'
                                          ? {
                                              borderClass: 'border-l-4 border-l-blue-600',
                                              iconBg: 'bg-blue-100 text-blue-700',
                                              pillLabel: 'Viewing Schedule',
                                              pillClass: 'bg-blue-50 text-blue-700 border-blue-200',
                                            }
                                          : formAtt.formType === 'reservation'
                                            ? {
                                                borderClass: 'border-l-4 border-l-primary',
                                                iconBg: 'bg-teal-100 text-primary',
                                                pillLabel: 'Reservation & KYC',
                                                pillClass: 'bg-teal-50 text-primary border-primary/30',
                                              }
                                            : {
                                                borderClass: 'border-l-4 border-l-slate-500',
                                                iconBg: 'bg-slate-100 text-slate-700',
                                                pillLabel: 'Client Profile',
                                                pillClass: 'bg-slate-100 text-slate-700 border-slate-200',
                                              };
                                      const isRejected = effectiveStatus === 'rejected';
                                      const rejectionNote = submittedInfo?.reviewNote || '';

                                      const isCompleted =
                                        effectiveStatus === 'submitted' ||
                                        effectiveStatus === 'pending_review' ||
                                        effectiveStatus === 'approved';
                                      const cardDetails = {
                                        ...(formAtt.formData || {}),
                                        ...(submittedInfo?.formData
                                          ? submittedInfo.formData
                                          : {}),
                                      };
                                      const scheduleTimeDisplay = cardDetails.scheduleTime
                                        ? cardDetails.scheduleEndTime
                                          ? `${cardDetails.scheduleTime} – ${cardDetails.scheduleEndTime}`
                                          : cardDetails.scheduleTime
                                        : 'To be selected';
                                      const schedulePurposeLabel =
                                        getInquiryTypeMeta(cardDetails.inquiryType || 'SITE_VISIT')
                                          ?.label || 'Site Visit';
                                      const schedulePropertyTitle =
                                        cardDetails.propertyTitle || inquiry.property_title || '';

                                      return (
                                        <div
                                          key={fId}
                                          className={`rounded-xl border border-outline ${formVisual.borderClass} bg-surface p-3.5 shadow-xs flex flex-col gap-2.5 text-left`}
                                        >
                                          <div className="flex items-start justify-between gap-2">
                                            <div className="flex items-center gap-2 min-w-0">
                                              <div className={`size-8 rounded-lg ${formVisual.iconBg} flex items-center justify-center shrink-0`}>
                                                <FormCardIcon className="size-4" />
                                              </div>
                                              <div className="min-w-0">
                                                <p className="text-sm font-semibold text-on-surface truncate">
                                                  {formAtt.formTitle || 'Inquiry Form'}
                                                </p>
                                                <p className="text-xs text-on-surface-variant">
                                                  {formAtt.formType === 'schedule'
                                                    ? 'Viewing schedule request'
                                                    : formAtt.formType === 'reservation'
                                                      ? cardDetails.propertyTitle || 'Reservation details'
                                                      : 'Client profile & preferences'}
                                                </p>
                                              </div>
                                            </div>
                                            {effectiveStatus === 'approved' ? (
                                              <Badge variant="outline" className="text-xs bg-emerald-50 text-emerald-700 border-emerald-200 normal-case tracking-normal shrink-0">
                                                Approved
                                              </Badge>
                                            ) : isRejected ? (
                                              <Badge variant="outline" className="text-xs bg-red-50 text-red-700 border-red-200 normal-case tracking-normal shrink-0">
                                                Needs Edit
                                              </Badge>
                                            ) : (effectiveStatus === 'pending_review' || effectiveStatus === 'submitted') ? (
                                              <Badge variant="outline" className="text-xs bg-amber-50 text-amber-800 border-amber-200 normal-case tracking-normal shrink-0">
                                                Pending Review
                                              </Badge>
                                            ) : null}
                                          </div>

                                          {isRejected && rejectionNote && (
                                            <div className="rounded-lg border border-red-200 bg-red-50/80 px-3 py-2 text-xs text-red-900">
                                              <span className="font-semibold block">Broker Note:</span>
                                              <span className="whitespace-pre-wrap">{rejectionNote}</span>
                                            </div>
                                          )}

                                          {formAtt.formType === 'schedule' && (
                                            <div className="rounded-lg border border-outline bg-background p-2.5 flex flex-col gap-1.5 text-xs">
                                              {schedulePropertyTitle && (
                                                <div className="flex items-center justify-between gap-2">
                                                  <span className="text-on-surface-variant shrink-0">Property</span>
                                                  <span className="font-semibold text-on-surface truncate text-right">
                                                    {schedulePropertyTitle}
                                                  </span>
                                                </div>
                                              )}
                                              <div className="flex items-center justify-between gap-2">
                                                <span className="text-on-surface-variant shrink-0">Purpose</span>
                                                <span className="font-medium text-on-surface truncate text-right">
                                                  {schedulePurposeLabel}
                                                </span>
                                              </div>
                                              <div className="flex items-center justify-between gap-2">
                                                <span className="text-on-surface-variant shrink-0">Format</span>
                                                <span className="font-medium text-on-surface truncate text-right">
                                                  {cardDetails.viewingMode || 'Site Visit (In-Person)'}
                                                </span>
                                              </div>
                                              <div className="flex items-center justify-between gap-2">
                                                <span className="text-on-surface-variant shrink-0">Date</span>
                                                <span className="font-semibold text-on-surface tabular-nums text-right">
                                                  {cardDetails.scheduleDate || 'To be selected'}
                                                </span>
                                              </div>
                                              <div className="flex items-center justify-between gap-2">
                                                <span className="text-on-surface-variant shrink-0">Time</span>
                                                <span className="font-semibold text-on-surface tabular-nums text-right">
                                                  {scheduleTimeDisplay}
                                                </span>
                                              </div>
                                              {cardDetails.scheduleNotes?.trim() && (
                                                <div className="pt-1 border-t border-outline/60 text-on-surface-variant line-clamp-2">
                                                  {cardDetails.scheduleNotes.trim()}
                                                </div>
                                              )}
                                            </div>
                                          )}

                                          {viewerRole === 'client' ? (() => {
                                            const isApproved = effectiveStatus === 'approved';
                                            return (
                                            <Button
                                              type="button"
                                              variant={isCompleted ? 'outline' : 'default'}
                                              disabled={isCurrentlyFilling}
                                              onClick={() =>
                                                setActiveClientForm({
                                                  ...formAtt,
                                                  formId: fId,
                                                  formStatus: effectiveStatus,
                                                  reviewNote: rejectionNote,
                                                  readOnly: isApproved,
                                                  formData: cardDetails,
                                                })
                                              }
                                              className="w-full min-h-11 text-sm"
                                            >
                                              {isApproved
                                                ? 'View Approved Details'
                                                : isRejected
                                                  ? 'Review & Edit Form'
                                                  : isCompleted
                                                    ? 'Edit Submitted Details'
                                                    : isCurrentlyFilling
                                                      ? 'Filling Form...'
                                                      : 'Open & Fill Form'}
                                            </Button>
                                            );
                                          })() : (() => {
                                            const formKind = formAtt.formType || 'general';
                                            const canApproveCard = canRoleApproveForm(viewerRole, formKind);
                                            return (
                                            <div className="flex flex-col gap-2">
                                              <div className="rounded-lg border border-outline bg-background px-3 py-2 text-xs text-on-surface-variant">
                                                {effectiveStatus === 'approved'
                                                  ? 'Approved and saved to Clients.'
                                                  : isRejected
                                                    ? 'Sent back to client for edits.'
                                                    : effectiveStatus === 'pending_review' || effectiveStatus === 'submitted'
                                                      ? formKind === 'reservation'
                                                        ? 'Client submitted — pending broker and sales admin approval.'
                                                        : 'Client submitted — pending review and approval.'
                                                      : 'Waiting for client to fill out the form.'}
                                              </div>
                                              <Button
                                                type="button"
                                                variant={
                                                  canApproveCard &&
                                                  (effectiveStatus === 'pending_review' || effectiveStatus === 'submitted')
                                                    ? 'default'
                                                    : 'outline'
                                                }
                                                onClick={() =>
                                                  setActiveClientForm({
                                                    ...formAtt,
                                                    formId: fId,
                                                    effectiveStatus,
                                                    reviewNote: rejectionNote,
                                                    readOnly: true,
                                                    formData: cardDetails,
                                                  })
                                                }
                                                className="w-full min-h-11 text-sm"
                                              >
                                                {effectiveStatus === 'approved'
                                                  ? 'View Approved Form'
                                                  : isCompleted
                                                    ? canApproveCard
                                                      ? 'Review & Approve Form'
                                                      : 'Review Submitted Form'
                                                    : 'View Form Details'}
                                              </Button>
                                            </div>
                                            );
                                          })()}
                                        </div>
                                      );
                                    })}
                                  </div>
                                )}

                                {propertyCards.length > 0 && (
                                  <div
                                    className={`grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-w-md ${isOwnMessage ? 'ml-auto' : 'mr-auto'
                                      }`}
                                  >
                                    {propertyCards.map((card, cIdx) => {
                                      const cardHref =
                                        viewerRole === 'client'
                                          ? `/properties/${card.id}`
                                          : viewerRole === 'broker'
                                            ? `/broker/properties/${card.id}/edit`
                                            : `/agent/properties/${card.id}`;
                                      return (
                                        <Link
                                          key={card.id || cIdx}
                                          to={cardHref}
                                          className="group rounded-xl border border-outline bg-surface overflow-hidden hover:border-primary transition-colors flex flex-col text-left shadow-xs"
                                        >
                                          {card.image ? (
                                            <img
                                              src={card.image}
                                              alt={card.title || 'Suggested property'}
                                              className="w-full h-24 object-cover bg-surface-variant"
                                            />
                                          ) : (
                                            <div className="w-full h-20 bg-surface-variant flex items-center justify-center">
                                              <Building2 className="size-6 text-primary/60" />
                                            </div>
                                          )}
                                          <div className="p-2.5 flex flex-col gap-1">
                                            <p className="text-xs font-semibold text-on-surface line-clamp-1 group-hover:text-primary">
                                              {card.title}
                                            </p>
                                            <p className="text-xs font-bold text-primary tabular-nums">
                                              {card.price}
                                            </p>
                                            {card.location && (
                                              <p className="text-xs text-on-surface-variant truncate">
                                                {card.location}
                                              </p>
                                            )}
                                          </div>
                                        </Link>
                                      );
                                    })}
                                  </div>
                                )}

                                {fileAttachments.length > 0 && (
                                  <AttachmentGroup
                                    className={isOwnMessage ? 'justify-end' : 'justify-start'}
                                  >
                                    {fileAttachments.map((att, aIdx) => (
                                      <Attachment
                                        key={att.id || aIdx}
                                        size="sm"
                                        state="done"
                                        className="rounded-xl border-outline bg-surface"
                                      >
                                        <AttachmentMedia
                                          variant={att.type === 'image' && att.url ? 'image' : 'icon'}
                                          className="rounded-lg"
                                        >
                                          {att.type === 'image' && att.url ? (
                                            <img src={att.url} alt={att.name || 'Attachment'} />
                                          ) : (
                                            <FileText className="size-4 text-primary" />
                                          )}
                                        </AttachmentMedia>
                                        <AttachmentContent>
                                          <AttachmentTitle>{att.name || 'Attachment'}</AttachmentTitle>
                                          {att.size && (
                                            <AttachmentDescription>{att.size}</AttachmentDescription>
                                          )}
                                        </AttachmentContent>
                                      </Attachment>
                                    ))}
                                  </AttachmentGroup>
                                )}

                                {isOwnMessage && (msg.delivery_status || msg.read_at) && (
                                  <MessageFooter className="text-on-surface-variant font-medium inline-flex items-center gap-1 justify-end">
                                    {msg.read_at || msg.delivery_status === 'read' ? (
                                      <>
                                        <CheckCheck className="size-3.5 text-primary" aria-hidden="true" />
                                        <span className="text-primary">Seen</span>
                                      </>
                                    ) : (
                                      <>
                                        <Check className="size-3.5 text-on-surface-variant" aria-hidden="true" />
                                        <span>Sent</span>
                                      </>
                                    )}
                                  </MessageFooter>
                                )}
                              </MessageContent>
                                  </Message>
                                </MessageScrollerItem>
                                </React.Fragment>
                              );
                            })}
                            {!hasSystemBrokerJoinedMsg &&
                              firstBrokerMsgIndex === -1 &&
                              inquiry.broker_invite?.status === 'joined' && (
                                <MessageScrollerItem messageId="broker-joined-fallback-marker">
                                  <Marker
                                    variant="border"
                                    data-testid="broker-joined-marker"
                                    className="text-xs text-primary bg-teal-50 border border-primary/25 rounded-lg px-3 py-2"
                                  >
                                    <MarkerIcon>
                                      <UserPlus className="size-3.5 text-primary" />
                                    </MarkerIcon>
                                    <MarkerContent>
                                      {resolvedBrokerName === 'Managing Broker'
                                        ? 'Managing Broker joined the conversation.'
                                        : `Managing Broker ${resolvedBrokerName} joined the conversation.`}
                                    </MarkerContent>
                                  </Marker>
                                </MessageScrollerItem>
                              )}
                          </>
                        );
                      })()}
                    </MessageGroup>
                  ) : (
                    <div className="text-center py-10 text-sm text-on-surface-variant">
                      No conversation messages recorded yet.
                    </div>
                  )}
                </MessageScrollerContent>
              </MessageScrollerViewport>
              <MessageScrollerButton aria-label="Jump to latest message" />
            </MessageScroller>
          </MessageScrollerProvider>
        </div>
      </CardContent>

      <TypingIndicatorBubble name={typingUser} />

      {/* Reply Bar with Quick-Reply Chips & File/Photo Attachments */}
      {onSendReply ? (
        <div className="border-t border-outline bg-surface p-4 flex flex-col gap-2 shrink-0">
          {/* Pending attachment previews */}
          {pendingAttachments.length > 0 && (
            <AttachmentGroup>
              {pendingAttachments.map((att) => (
                <Attachment
                  key={att.id}
                  size="sm"
                  state="idle"
                  className="rounded-xl border-outline bg-background"
                >
                  <AttachmentMedia
                    variant={att.type === 'image' && att.url ? 'image' : 'icon'}
                    className="rounded-lg"
                  >
                    {att.type === 'image' && att.url ? (
                      <img src={att.url} alt={att.name} />
                    ) : att.type === 'image' ? (
                      <ImageIcon className="size-4 text-primary" />
                    ) : (
                      <FileText className="size-4 text-primary" />
                    )}
                  </AttachmentMedia>
                  <AttachmentContent>
                    <AttachmentTitle>{att.name}</AttachmentTitle>
                    <AttachmentDescription>{att.size}</AttachmentDescription>
                  </AttachmentContent>
                  <AttachmentActions>
                    <AttachmentAction
                      type="button"
                      aria-label={`Remove ${att.name}`}
                      onClick={() => handleRemoveAttachment(att.id)}
                    >
                      <X className="size-3.5" />
                    </AttachmentAction>
                  </AttachmentActions>
                </Attachment>
              ))}
            </AttachmentGroup>
          )}

          {/* Inline Send Error Banner */}
          {sendError && (
            <p role="alert" className="text-xs font-medium text-destructive">
              {sendError}
            </p>
          )}

          {/* Message input form */}
          <form onSubmit={handleSubmit} className="flex gap-2 items-center">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/*,.pdf,.doc,.docx"
              onChange={handleFileSelect}
              className="hidden"
              aria-label="Attach photos or files"
            />
            <Button
              type="button"
              variant="outline"
              size="icon"
              disabled={isComposerLocked}
              onClick={() => fileInputRef.current?.click()}
              aria-label="Attach photo or file"
              className="size-11 rounded-full shrink-0"
            >
              <Paperclip className="size-4" />
            </Button>
            {viewerRole !== 'client' && (
              <Button
                type="button"
                variant="outline"
                size="icon"
                disabled={isComposerLocked}
                onClick={() => setQuickResponseOpen(true)}
                aria-label="Quick Message"
                title="Quick Message"
                className="size-11 rounded-full shrink-0"
              >
                <MessageSquareText className="size-4 text-primary" />
              </Button>
            )}
            <Input
              type="text"
              aria-label="Reply message"
              disabled={isComposerLocked}
              placeholder={
                isSessionEnded
                  ? 'This conversation session has ended.'
                  : viewerRole === 'client' && isWaitingForConnect
                    ? 'Waiting for an agent or broker to connect...'
                    : viewerRole === 'client'
                      ? 'Write a follow-up question or viewing update...'
                      : 'Type your reply to the client...'
              }
              value={replyText}
              onChange={(e) => {
                const nextVal = e.target.value;
                setReplyText(nextVal);
                if (sendError) setSendError('');
                if (onTypingChange && nextVal.trim().length > 0) {
                  const now = Date.now();
                  if (now - lastTypingEmitRef.current > 2000) {
                    lastTypingEmitRef.current = now;
                    onTypingChange(inquiry.id, true);
                  }
                }
              }}
              className="flex-1 h-11 rounded-xl"
            />
            <Button
              type="submit"
              disabled={sendingReply || !canSend}
              className="h-11 px-5 rounded-xl shrink-0"
            >
              <Send data-icon="inline-start" />
              <span>{sendingReply ? 'Sending...' : 'Send'}</span>
            </Button>
          </form>
        </div>
      ) : readOnlyNotice ? (
        <div className="px-4 py-3 border-t border-outline bg-background text-xs text-on-surface-variant shrink-0">
          {readOnlyNotice}
        </div>
      ) : null}

      <UnifiedInquiryFormModal
        open={Boolean(activeClientForm)}
        onOpenChange={(open) => {
          if (!open) setActiveClientForm(null);
        }}
        mode={viewerRole === 'client' && !activeClientForm?.readOnly ? 'client' : 'review'}
        readOnly={viewerRole !== 'client' || Boolean(activeClientForm?.readOnly)}
        formCard={activeClientForm}
        inquiry={inquiry}
        submittingExternal={sendingReply}
        onSubmitForm={handleClientFormSubmit}
        canApprove={
          canRoleApproveForm(viewerRole, activeClientForm?.formType || 'general') &&
          (activeClientForm?.effectiveStatus === 'pending_review' ||
            activeClientForm?.effectiveStatus === 'submitted')
        }
        onApproveForm={handleBrokerApproveForm}
        onRejectForm={handleBrokerRejectForm}
      />

      {viewerRole === 'client' && hasAssignedAgent && (
        <PublicAgentProfileModal
          isOpen={agentProfileOpen}
          onClose={() => setAgentProfileOpen(false)}
          agent={{
            id: inquiry.agent_id,
            name: inquiry.agent_name || 'Assigned Specialist',
            email: inquiry.agent_email || '',
            phone: inquiry.agent_phone || '',
            avatar: inquiry.agent_avatar || '',
            prc_license_no: inquiry.agent_prc_license_no || '',
            verified: Boolean(inquiry.agent_verified),
          }}
        />
      )}

      {viewerRole !== 'client' && (
        <Dialog open={quickResponseOpen} onOpenChange={setQuickResponseOpen}>
          <DialogContent className="w-full max-w-lg bg-surface border border-outline text-on-surface rounded-xl shadow-lg p-0 overflow-hidden flex flex-col max-h-[85vh]">
            <DialogHeader className="px-6 py-4 border-b border-outline bg-background space-y-1">
              <div className="flex items-center gap-2.5">
                <div className="size-9 rounded-xl bg-teal-100 text-primary flex items-center justify-center shrink-0">
                  <MessageSquareText className="size-4" />
                </div>
                <div className="min-w-0">
                  <DialogTitle className="text-base font-bold text-on-surface">
                    Quick Message
                  </DialogTitle>
                  <DialogDescription className="text-xs text-on-surface-variant">
                    Choose a category and click a prompt to fill your reply box.
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>

            <div data-lenis-prevent="true" className="p-6 overflow-y-auto flex-1 flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="quick-response-category-modal" className="text-sm font-medium">
                  Category
                </Label>
                <Select
                  value={quickResponseCategory}
                  onValueChange={setQuickResponseCategory}
                >
                  <SelectTrigger
                    id="quick-response-category-modal"
                    aria-label="Category"
                    className="w-full h-10 rounded-lg text-sm"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {Object.entries(STAFF_QUICK_RESPONSES).map(([key, cfg]) => (
                        <SelectItem key={key} value={key}>
                          {cfg.label}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex flex-col gap-2">
                {(STAFF_QUICK_RESPONSES[quickResponseCategory]?.prompts || []).map((prompt) => (
                  <Button
                    key={prompt.shortLabel}
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setReplyText((prev) =>
                        prev.trim() ? `${prev.trimEnd()}\n\n${prompt.text}` : prompt.text
                      );
                      setQuickResponseOpen(false);
                    }}
                    className="h-auto w-full p-3.5 flex-col items-start justify-start gap-1 text-left whitespace-normal normal-case tracking-normal font-normal rounded-xl"
                  >
                    <span className="text-sm font-semibold text-on-surface">
                      {prompt.shortLabel}
                    </span>
                    <span className="text-xs text-on-surface-variant leading-relaxed">
                      {prompt.text}
                    </span>
                  </Button>
                ))}
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}

      <AlertDialog
        open={Boolean(pendingTakeoverAction)}
        onOpenChange={(open) => {
          if (!open) setPendingTakeoverAction(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Take over thread from {inquiry.agent_name}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              This client inquiry is currently assigned to {inquiry.agent_name} and waiting for a
              response. Confirming will connect the session under your account.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirmTakeover}>
              Confirm Take Over
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </OuterContainer>
  );
}

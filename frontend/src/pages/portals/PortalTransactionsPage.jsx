import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  BookmarkCheck,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Compass,
  Copy,
  ExternalLink,
  Landmark,
  MapPin,
  MessageSquare,
  Receipt,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
  Upload,
  Wallet,
  XCircle,
} from 'lucide-react';
import { useDashboardHeaderTitle } from '@/components/dashboard/DashboardLayout';
import { PageContainer, SectionStack } from '@/components/ui/layout/LayoutPrimitives';
import { TableSkeleton } from '@/components/dashboard/skeletons';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import {
  Empty,
  EmptyContent,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Spinner } from '@/components/ui/spinner';
import { Toaster, useToast } from '@/components/ui/toast';
import ReservationTransactionSheet, {
  getReservationStageMeta,
} from '@/components/reservations/ReservationTransactionSheet';
import ReservationInvoiceModal, {
  TransactionPolicyModal,
  extractReservationInvoice,
} from '@/components/reservations/ReservationInvoiceModal';
import UnifiedInquiryFormModal from '@/components/inquiries/UnifiedInquiryFormModal';
import { useAuth } from '@/context/AuthContext';
import {
  DEFAULT_PAYMENT_SETTINGS,
  PAYMENT_SETTINGS_SLUG,
  normalizePaymentSettings,
} from '@/components/cms/PaymentsCmsEditor';
import { appointmentService } from '@/services/appointmentService';
import cmsService from '@/services/cmsService';
import { inquiryService } from '@/services/inquiryService';
import propertyService from '@/services/propertyService';

function parseEventTimeMs(val) {
  if (!val) return 0;
  const t = new Date(val).getTime();
  return Number.isNaN(t) ? 0 : t;
}

function formatTxDateTime(val) {
  if (!val) return '';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('en-PH', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function resolveTransactionTimestamp(inquiry, formRecord, chatInv, kyc) {
  return (
    chatInv?.issuedAt ||
    chatInv?.submittedAt ||
    kyc?.updatedAt ||
    kyc?.updated_at ||
    kyc?.submittedAt ||
    kyc?.submitted_at ||
    formRecord?.createdAt ||
    inquiry?.updated_at ||
    inquiry?.updatedAt ||
    inquiry?.created_at ||
    inquiry?.createdAt ||
    ''
  );
}

function resolveClientTransactionState(inquiry, formRecord, activeStage = null, stageMeta = null) {
  const kyc = inquiry?.reservationKyc || {};
  const chatInv = formRecord?.formData?.invoice || extractChatInvoice(inquiry);
  const isPrimaryForm = !formRecord || formRecord.isPrimary !== false;
  const stage = activeStage || {
    txKey: formRecord?.formId ? `inq-tx-${inquiry?.id || ''}-${formRecord.formId}` : `inq-res-${inquiry?.id || ''}`,
    invoiceNumber: chatInv?.invoiceNumber || kyc?.invoiceNumber || '',
    isPrimary: isPrimaryForm,
  };

  // 1. Broker rejected the reservation form itself
  const isFormRejected = formRecord?.formStatus === 'rejected';
  const formRejectionNote = formRecord?.reviewNote || '';

  // 2. Collect receipts scoped to this stage/form + find latest receipt upload timestamp
  const receipts = extractReceiptsForStage(inquiry, stage, isPrimaryForm ? kyc : {}, chatInv);
  const hasReceiptUploaded = receipts.length > 0;

  const msgs = Array.isArray(inquiry?.messages) ? inquiry.messages : [];
  let latestReceiptMs = 0;
  let latestDecision = null;
  let latestDecisionMs = 0;

  for (const m of msgs) {
    const msgMs = parseEventTimeMs(m?.created_at || m?.timestamp);
    const atts = Array.isArray(m?.attachments) ? m.attachments : [];
    for (const a of atts) {
      if (a?.type === 'reservation_invoice_receipt') {
        const attTx = String(a.transactionId || '').trim();
        const attInv = String(a.invoiceNumber || '').trim();
        const matches =
          (attTx && attTx === stage.txKey) ||
          (stage.invoiceNumber && attInv && attInv === stage.invoiceNumber) ||
          (stage.isPrimary && (!attTx || !attTx.startsWith('inq-tx-')));
        if (matches) {
          const ts = Math.max(msgMs, parseEventTimeMs(a.submittedAt || a.uploadedAt));
          if (ts >= latestReceiptMs) latestReceiptMs = ts || Date.now();
        }
      } else if (a?.type === 'reservation_decision') {
        const attTx = String(a.transactionId || '').trim();
        const attInv = String(a.invoiceNumber || '').trim();
        const matches =
          (attTx && attTx === stage.txKey) ||
          (stage.invoiceNumber && attInv && attInv === stage.invoiceNumber) ||
          (stage.isPrimary && (!attTx || !attTx.startsWith('inq-tx-')));
        if (matches) {
          const ts = Math.max(msgMs, parseEventTimeMs(a.submittedAt));
          if (ts >= latestDecisionMs) {
            latestDecision = a;
            latestDecisionMs = ts || 1;
          }
        }
      }
    }
  }

  // Fallback to DB KYC review_status for the primary transaction when no newer chat decision exists
  const dbStatus = isPrimaryForm ? kyc?.reviewStatus || kyc?.review_status || '' : '';
  const dbDecisionMs = isPrimaryForm ? parseEventTimeMs(kyc?.reviewedAt || kyc?.reviewed_at) : 0;
  let effectiveDecisionStatus = latestDecision?.status || '';
  let decisionReason = latestDecision?.decisionNote || '';
  let reviewedByName = latestDecision?.name || kyc?.reviewedByName || 'Sales Admin';

  if (!effectiveDecisionStatus && dbStatus) {
    effectiveDecisionStatus = dbStatus;
    decisionReason =
      kyc?.reviewDecisionReason || kyc?.review_decision_reason || kyc?.brokerNote || kyc?.broker_note || '';
    latestDecisionMs = dbDecisionMs;
  }

  // If client uploaded a newer receipt AFTER a rejection/revision decision, move back to Under Review
  const receiptSupersedesRejection =
    hasReceiptUploaded &&
    (effectiveDecisionStatus === 'rejected' || effectiveDecisionStatus === 'needs_revision') &&
    latestReceiptMs > 0 &&
    latestDecisionMs > 0 &&
    latestReceiptMs > latestDecisionMs;

  if (receiptSupersedesRejection) {
    effectiveDecisionStatus = 'pending_review';
  }

  const hasInv = Boolean(chatInv?.invoiceNumber || Number(chatInv?.amount || 0) > 0 || (isPrimaryForm && hasGeneratedInvoice(inquiry)));

  if (isFormRejected) {
    return {
      tab: 'REJECTED',
      label: 'Form Rejected · Needs Edit',
      dotClass: 'bg-red-600',
      badgeClass: 'bg-red-50 text-red-700 border-red-200 text-xs font-semibold',
      isVerified: false,
      isPaymentRejected: false,
      isFormRejected: true,
      isNeedsRevision: false,
      hasReceiptUploaded,
      hasInv,
      decisionReason: '',
      reviewedByName,
      formRejectionNote,
      receipts,
    };
  }

  if (effectiveDecisionStatus === 'approved') {
    return {
      tab: 'COMPLETED',
      label: 'Verified',
      dotClass: 'bg-emerald-600',
      badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200 text-xs font-semibold',
      isVerified: true,
      isPaymentRejected: false,
      isFormRejected: false,
      isNeedsRevision: false,
      hasReceiptUploaded,
      hasInv,
      decisionReason,
      reviewedByName,
      formRejectionNote: '',
      receipts,
    };
  }

  if (effectiveDecisionStatus === 'rejected') {
    return {
      tab: 'REJECTED',
      label: 'Payment Rejected',
      dotClass: 'bg-red-600',
      badgeClass: 'bg-red-50 text-red-700 border-red-200 text-xs font-semibold',
      isVerified: false,
      isPaymentRejected: true,
      isFormRejected: false,
      isNeedsRevision: false,
      hasReceiptUploaded,
      hasInv,
      decisionReason,
      reviewedByName,
      formRejectionNote: '',
      receipts,
    };
  }

  if (effectiveDecisionStatus === 'needs_revision') {
    return {
      tab: 'ACTION',
      label: 'Revision Requested',
      dotClass: 'bg-amber-500',
      badgeClass: 'bg-amber-50 text-amber-800 border-amber-200 text-xs font-semibold',
      isVerified: false,
      isPaymentRejected: false,
      isFormRejected: false,
      isNeedsRevision: true,
      hasReceiptUploaded,
      hasInv,
      decisionReason,
      reviewedByName,
      formRejectionNote: '',
      receipts,
    };
  }

  if (hasReceiptUploaded) {
    return {
      tab: 'REVIEW',
      label: 'Under Review',
      dotClass: 'bg-blue-600',
      badgeClass: 'bg-blue-50 text-blue-700 border-blue-200 text-xs font-semibold',
      isVerified: false,
      isPaymentRejected: false,
      isFormRejected: false,
      isNeedsRevision: false,
      hasReceiptUploaded: true,
      hasInv,
      decisionReason: '',
      reviewedByName,
      formRejectionNote: '',
      receipts,
    };
  }

  return {
    tab: 'ACTION',
    label: hasInv ? 'Awaiting Payment' : stageMeta?.label || 'Pending Broker Review',
    dotClass: 'bg-amber-500',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200 text-xs font-semibold',
    isVerified: false,
    isPaymentRejected: false,
    isFormRejected: false,
    isNeedsRevision: false,
    hasReceiptUploaded: false,
    hasInv,
    decisionReason: '',
    reviewedByName,
    formRejectionNote: '',
    receipts,
  };
}

function extractChatInvoice(inquiry) {
  return extractReservationInvoice(inquiry);
}

function extractReservationFormsForInquiry(inquiry) {
  const msgs = Array.isArray(inquiry?.messages) ? inquiry.messages : [];
  const byId = new Map();
  for (const m of msgs) {
    const atts = Array.isArray(m?.attachments) ? m.attachments : [];
    for (const a of atts) {
      if (
        (a?.type === 'inquiry_form_submission' ||
          a?.type === 'inquiry_form_approval' ||
          a?.type === 'inquiry_form_rejection') &&
        a?.formType === 'reservation'
      ) {
        const fid = String(a.formId || a.id || `res-${inquiry?.id || '0'}`);
        const prev = byId.get(fid) || {
          formId: fid,
          formType: 'reservation',
          formTitle: a.formTitle || 'Reservation Form',
          formStatus: 'pending_review',
          formData: {},
          reviewNote: '',
        };
        const nextStatus =
          a.type === 'inquiry_form_approval'
            ? 'approved'
            : a.type === 'inquiry_form_rejection'
            ? 'rejected'
            : prev.formStatus === 'approved'
            ? 'approved'
            : a.formStatus || 'pending_review';
        byId.set(fid, {
          ...prev,
          formStatus: nextStatus,
          formData: { ...(prev.formData || {}), ...(a.formData || {}) },
          reviewNote:
            a.type === 'inquiry_form_rejection'
              ? a.reviewNote || a.decisionNote || ''
              : a.type === 'inquiry_form_approval' || a.type === 'inquiry_form_submission'
              ? ''
              : prev.reviewNote,
        });
      }
    }
  }
  return Array.from(byId.values());
}

function extractAllStageInvoices(inquiry, fallbackInvoiceNo, fallbackAmount) {
  const msgs = Array.isArray(inquiry?.messages) ? inquiry.messages : [];
  const primary = {
    txKey: `inq-res-${inquiry?.id || ''}`,
    invoiceNumber: fallbackInvoiceNo,
    paymentStage: 'reservation_fee',
    stageLabel: 'Reservation Fee',
    amount: fallbackAmount,
    instructions: '',
    isPrimary: true,
  };
  const stages = [primary];
  const seenInv = new Set([String(fallbackInvoiceNo || '').trim()]);
  for (const m of msgs) {
    const atts = Array.isArray(m?.attachments) ? m.attachments : [];
    for (const a of atts) {
      if (a?.type === 'reservation_invoice') {
        const isExtra =
          (a.paymentStage && a.paymentStage !== 'reservation_fee') ||
          String(a.id || '').startsWith('stage-inv-');
        if (!isExtra) continue;
        const invNo = String(a.invoiceNumber || a.id || '').trim();
        if (!invNo || seenInv.has(invNo)) continue;
        seenInv.add(invNo);
        stages.push({
          txKey: `inq-tx-${inquiry?.id || ''}-${invNo}`,
          invoiceNumber: invNo,
          paymentStage: a.paymentStage || 'downpayment',
          stageLabel: a.stageLabel || 'Downpayment',
          amount: Number(a.amount || 0),
          instructions: a.instructions || '',
          isPrimary: false,
        });
      }
    }
  }
  return stages;
}

function extractReceiptsForStage(inquiry, stage, kyc, chatInv) {
  const msgs = Array.isArray(inquiry?.messages) ? inquiry.messages : [];
  const items = [];
  const seen = new Set();
  const push = (r) => {
    if (!r?.url || seen.has(r.url)) return;
    seen.add(r.url);
    items.push(r);
  };
  for (const m of msgs) {
    const atts = Array.isArray(m?.attachments) ? m.attachments : [];
    for (const a of atts) {
      if (a?.type !== 'reservation_invoice_receipt') continue;
      const attTx = String(a.transactionId || '').trim();
      const attInv = String(a.invoiceNumber || '').trim();
      const matches =
        (attTx && attTx === stage.txKey) ||
        (stage.invoiceNumber && attInv && attInv === stage.invoiceNumber) ||
        (stage.isPrimary && !attTx && (!attInv || attInv === stage.invoiceNumber));
      if (!matches) continue;
      if (Array.isArray(a.receipts) && a.receipts.length > 0) {
        for (const r of a.receipts) {
          push({
            url: r.url,
            name: r.name || a.proofOfPaymentName || 'Payment Receipt',
            paymentReferenceNo: r.paymentReferenceNo || a.paymentReferenceNo || '',
          });
        }
      } else if (a.proofOfPaymentUrl) {
        push({
          url: a.proofOfPaymentUrl,
          name: a.proofOfPaymentName || 'Payment Receipt',
          paymentReferenceNo: a.paymentReferenceNo || '',
        });
      }
    }
  }
  if (stage.isPrimary) {
    if (chatInv?.proofOfPaymentUrl) {
      push({
        url: chatInv.proofOfPaymentUrl,
        name: chatInv.proofOfPaymentName || 'Payment Receipt',
        paymentReferenceNo: chatInv.paymentReferenceNo || '',
      });
    }
    if (kyc?.proofOfPaymentUrl) {
      push({
        url: kyc.proofOfPaymentUrl,
        name: kyc.proofOfPaymentName || 'Payment Receipt',
        paymentReferenceNo: kyc.paymentReferenceNo || '',
      });
    }
  }
  return items;
}

function extractStageDecision(inquiry, stage, kyc) {
  const msgs = Array.isArray(inquiry?.messages) ? inquiry.messages : [];
  let latest = null;
  for (const m of msgs) {
    const atts = Array.isArray(m?.attachments) ? m.attachments : [];
    for (const a of atts) {
      if (a?.type !== 'reservation_decision') continue;
      const attTx = String(a.transactionId || '').trim();
      const attInv = String(a.invoiceNumber || '').trim();
      const matches =
        (attTx && attTx === stage.txKey) ||
        (stage.invoiceNumber && attInv && attInv === stage.invoiceNumber) ||
        (stage.isPrimary && (!attTx || attTx === kyc?.id || attTx === stage.txKey));
      if (matches) latest = a;
    }
  }
  if (latest) {
    return {
      status: latest.status || 'pending_review',
      reason: latest.decisionNote || '',
      reviewedByName: latest.name || 'Sales Admin',
    };
  }
  if (stage.isPrimary) {
    return {
      status: kyc?.reviewStatus || kyc?.review_status || 'pending_review',
      reason: kyc?.reviewDecisionReason || kyc?.review_decision_reason || kyc?.brokerNote || kyc?.broker_note || '',
      reviewedByName: kyc?.reviewedByName || 'Sales Admin',
    };
  }
  return { status: 'pending_review', reason: '', reviewedByName: 'Sales Admin' };
}

function extractStageRefund(inquiry, stage) {
  const msgs = Array.isArray(inquiry?.messages) ? inquiry.messages : [];
  let req = null;
  let dec = null;
  for (const m of msgs) {
    const atts = Array.isArray(m?.attachments) ? m.attachments : [];
    for (const a of atts) {
      if (a?.type !== 'reservation_refund_request' && a?.type !== 'reservation_refund_decision') {
        continue;
      }
      const attTx = String(a.transactionId || '').trim();
      const attInv = String(a.invoiceNumber || '').trim();
      const matches =
        (attTx && attTx === stage.txKey) ||
        (stage.invoiceNumber && attInv && attInv === stage.invoiceNumber) ||
        (stage.isPrimary && !attTx && (!attInv || attInv === stage.invoiceNumber));
      if (!matches) continue;
      if (a.type === 'reservation_refund_request') req = a;
      if (a.type === 'reservation_refund_decision') dec = a;
    }
  }
  if (!req) return null;
  return {
    status: dec?.refundStatus || 'pending',
    reason: req.refundReason || '',
    amount: Number(req.refundAmount || req.amount || 0),
    payoutMethod: req.payoutMethod || 'Bank Transfer',
    accountName: req.accountName || '',
    accountNumber: req.accountNumber || '',
    decisionNote: dec?.decisionNote || '',
  };
}

function resolveReservationFeeAmount(inquiry, chatInv, defaultFee = 50000) {
  const kyc = inquiry?.reservationKyc || {};
  const candidates = [
    Number(chatInv?.amount || 0),
    Number(kyc?.reservationFeeAmount || 0),
    Number(kyc?.reservation_fee_amount || 0),
    Number(defaultFee || 0),
    50000,
  ];
  return candidates.find((n) => Number.isFinite(n) && n > 0) || 50000;
}

function hasGeneratedInvoice(inquiry) {
  if (extractChatInvoice(inquiry)) return true;
  const kyc = inquiry?.reservationKyc || {};
  return Boolean(
    kyc?.invoiceNumber ||
      Number(kyc?.reservationFeeAmount || 0) > 0 ||
      kyc?.invoiceInstructions
  );
}

function formatPhpAmount(val) {
  const num = Number(val || 0);
  if (!Number.isFinite(num) || num <= 0) return '—';
  return `₱${num.toLocaleString('en-PH', { maximumFractionDigits: 2 })}`;
}

function resolveSelectedProperty(inquiry, propertiesList = []) {
  const msgs = Array.isArray(inquiry?.messages) ? inquiry.messages : [];
  let chosenId = '';
  let chosenTitle = '';
  let chosenLocation = '';
  let chosenPrice = '';

  for (const m of msgs) {
    const atts = Array.isArray(m?.attachments) ? m.attachments : [];
    for (const a of atts) {
      if (a?.type === 'reservation_invoice' && a.propertyTitle) {
        chosenTitle = a.propertyTitle;
      }
      if (
        (a?.type === 'inquiry_form_submission' || a?.type === 'inquiry_form_approval') &&
        a?.formType === 'reservation' &&
        a?.formData
      ) {
        const fd = a.formData;
        if (fd.targetPropertyId) chosenId = String(fd.targetPropertyId);
        if (fd.propertyTitle || fd.targetReference) {
          chosenTitle = fd.propertyTitle || fd.targetReference;
        }
        if (fd.propertyLocation || fd.location) {
          chosenLocation = fd.propertyLocation || fd.location;
        }
        if (fd.propertyPrice || fd.budgetRange) {
          chosenPrice = fd.propertyPrice || fd.budgetRange;
        }
      }
    }
  }

  const fallbackId = inquiry?.property_id ? String(inquiry.property_id) : '';
  const targetId = chosenId || fallbackId;
  const matchedProp =
    (targetId
      ? propertiesList.find((p) => String(p.id || p.listingKey) === targetId)
      : null) ||
    (chosenTitle
      ? propertiesList.find(
          (p) => String(p.title || '').trim().toLowerCase() === chosenTitle.trim().toLowerCase()
        )
      : null) ||
    null;

  const matchedLoc = matchedProp
    ? typeof matchedProp.location === 'string'
      ? matchedProp.location
      : [matchedProp.address, matchedProp.city, matchedProp.location?.city]
          .filter(Boolean)
          .join(', ')
    : '';
  const matchedPrice = matchedProp
    ? typeof matchedProp.price === 'number'
      ? formatPhpAmount(matchedProp.price)
      : matchedProp.price || ''
    : '';
  const matchedThumb =
    matchedProp?.image ||
    matchedProp?.thumbnail ||
    matchedProp?.main_image ||
    matchedProp?.photos?.[0] ||
    matchedProp?.images?.[0] ||
    '';

  return {
    id: matchedProp?.id ? String(matchedProp.id) : targetId,
    title: matchedProp?.title || chosenTitle || inquiry?.property_title || 'Property Reservation',
    location: matchedLoc || chosenLocation || inquiry?.property_location || inquiry?.location || '',
    price: matchedPrice || chosenPrice || inquiry?.property_price || '',
    thumb: matchedThumb || inquiry?.property_image || inquiry?.property_thumbnail || '',
  };
}

export default function PortalTransactionsPage({ role = 'client' }) {
  useDashboardHeaderTitle('Transactions');
  let user = null;
  try {
    user = useAuth()?.user || null;
  } catch {
    user = null;
  }

  const [searchParams] = useSearchParams();
  const deepLinkInquiryId = searchParams.get('inquiryId') || '';
  const deepLinkOpenInvoice = searchParams.get('openInvoice') === '1';
  const didAutoOpenRef = useRef(false);

  const isAgent = role === 'agent';
  const isStaff = role === 'broker' || role === 'agent';
  const [inquiries, setInquiries] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [propertiesList, setPropertiesList] = useState([]);
  const [paymentSettings, setPaymentSettings] = useState(DEFAULT_PAYMENT_SETTINGS);
  const [agreedByInquiryId, setAgreedByInquiryId] = useState({});
  const [policyTargetInquiryId, setPolicyTargetInquiryId] = useState(null);
  const [copiedChannelId, setCopiedChannelId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState('ALL');
  const [clientTab, setClientTab] = useState('ALL');
  const [selectedClientInquiryId, setSelectedClientInquiryId] = useState('');
  const [selectedTx, setSelectedTx] = useState(null);
  const [activeInvoiceInquiry, setActiveInvoiceInquiry] = useState(null);
  const [policyModalOpen, setPolicyModalOpen] = useState(false);
  const [inlineReceiptRef, setInlineReceiptRef] = useState('');
  const [inlineReceiptFiles, setInlineReceiptFiles] = useState([]);
  const [inlineUploadError, setInlineUploadError] = useState('');
  const [inlineUploading, setInlineUploading] = useState(false);
  const [uploadModalTarget, setUploadModalTarget] = useState(null);
  const [previewReceipt, setPreviewReceipt] = useState(null);
  const [selectedStageKeyByInquiry, setSelectedStageKeyByInquiry] = useState({});
  const [refundModalTarget, setRefundModalTarget] = useState(null);
  const [refundReason, setRefundReason] = useState('');
  const [refundAmount, setRefundAmount] = useState('');
  const [refundPayoutMethod, setRefundPayoutMethod] = useState('Bank Transfer');
  const [refundAccountName, setRefundAccountName] = useState('');
  const [refundAccountNumber, setRefundAccountNumber] = useState('');
  const [refundError, setRefundError] = useState('');
  const [refundSubmitting, setRefundSubmitting] = useState(false);
  const [editRejectedFormTarget, setEditRejectedFormTarget] = useState(null);
  const inlineFileInputRef = useRef(null);
  const { toast } = useToast();

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [inqRes, aptRes, propRes, cmsRes] = await Promise.allSettled([
        role === 'client' && typeof inquiryService?.getMyInquiries === 'function'
          ? inquiryService.getMyInquiries()
          : inquiryService.getInquiries(role === 'agent' && user?.id ? { agentId: user.id } : {}),
        typeof appointmentService?.getAppointments === 'function'
          ? appointmentService.getAppointments(role === 'agent' && user?.id ? { agent_id: user.id } : {})
          : Promise.resolve([]),
        typeof propertyService?.getProperties === 'function'
          ? propertyService.getProperties({
              limit: 100,
              ...(role === 'client' ? { publicView: 'true' } : {}),
            })
          : Promise.resolve([]),
        typeof cmsService?.getPublicContentBySlug === 'function'
          ? cmsService.getPublicContentBySlug('page', PAYMENT_SETTINGS_SLUG)
          : Promise.resolve(null),
      ]);

      if (inqRes.status === 'rejected') {
        throw inqRes.reason || new Error('Unable to load transactions.');
      }

      setInquiries(Array.isArray(inqRes.value) ? inqRes.value : []);
      setAppointments(aptRes.status === 'fulfilled' && Array.isArray(aptRes.value) ? aptRes.value : []);
      if (propRes.status === 'fulfilled') {
        const rawProps = propRes.value;
        const list = Array.isArray(rawProps)
          ? rawProps
          : rawProps?.data || rawProps?.properties || [];
        setPropertiesList(Array.isArray(list) ? list : []);
      }
      if (cmsRes.status === 'fulfilled' && cmsRes.value) {
        setPaymentSettings(normalizePaymentSettings(cmsRes.value));
      }
    } catch (err) {
      setError(err?.response?.data?.error || err?.message || 'Unable to load reservation transactions.');
      setInquiries([]);
    } finally {
      setLoading(false);
    }
  }, [role, user?.id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const rows = useMemo(() => {
    const out = [];
    for (const inq of inquiries) {
      const stageMeta = getReservationStageMeta(inq, inq.reservationKyc);
      const resForms = extractReservationFormsForInquiry(inq);
      if (!stageMeta && resForms.length === 0) continue;
      const effectiveStageMeta = stageMeta || {
        stage: 'needs_revision',
        step: 2,
        label: 'Needs Edit',
        className: 'bg-red-50 text-red-700 border-red-200',
      };
      const linkedApt =
        appointments.find((a) => String(a.inquiry_id || '') === String(inq.id)) ||
        appointments.find(
          (a) =>
            String(a.client_email || '').toLowerCase() ===
              String(inq.client_email || '').toLowerCase() &&
            String(a.property_id || '') === String(inq.property_id || '')
        ) ||
        null;

      if (role === 'client' && resForms.length > 1) {
        resForms.forEach((formRec, idx) => {
          out.push({
            rowKey: idx === 0 ? String(inq.id) : `${inq.id}::${formRec.formId}`,
            inquiry: inq,
            appointment: linkedApt,
            stageMeta: effectiveStageMeta,
            formRecord: { ...formRec, isPrimary: idx === 0 },
          });
        });
      } else {
        out.push({
          rowKey: String(inq.id),
          inquiry: inq,
          appointment: linkedApt,
          stageMeta: effectiveStageMeta,
          formRecord: resForms[0] ? { ...resForms[0], isPrimary: true } : null,
        });
      }
    }
    return out;
  }, [inquiries, appointments, role]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter(({ inquiry, stageMeta, formRecord }) => {
      const resolvedProp = resolveSelectedProperty(inquiry, propertiesList);
      if (role === 'client' || role === 'broker') {
        const txState = resolveClientTransactionState(inquiry, formRecord, null, stageMeta);
        if (clientTab !== 'ALL' && txState.tab !== clientTab) return false;
      } else if (stageFilter !== 'ALL' && stageMeta.stage !== stageFilter) {
        return false;
      }
      const matchesQuery =
        !q ||
        [
          resolvedProp.title,
          inquiry.property_title,
          inquiry.client_name,
          inquiry.agent_name,
          inquiry.reference_code,
        ]
          .filter(Boolean)
          .some((v) => String(v).toLowerCase().includes(q));
      return matchesQuery;
    });
  }, [rows, propertiesList, role, clientTab, search, stageFilter]);

  const activeClientRow = useMemo(() => {
    if (role !== 'client' || filteredRows.length === 0) return null;
    return (
      filteredRows.find(
        (r) =>
          String(r.rowKey) === String(selectedClientInquiryId) ||
          String(r.inquiry.id) === String(selectedClientInquiryId)
      ) || filteredRows[0]
    );
  }, [role, filteredRows, selectedClientInquiryId]);

  const clientTabCounts = useMemo(() => {
    if (role !== 'client' && role !== 'broker') {
      return { all: 0, action: 0, review: 0, completed: 0, rejected: 0 };
    }
    let action = 0;
    let review = 0;
    let completed = 0;
    let rejected = 0;
    for (const { inquiry, stageMeta, formRecord } of rows) {
      const txState = resolveClientTransactionState(inquiry, formRecord, null, stageMeta);
      if (txState.tab === 'REJECTED') rejected += 1;
      else if (txState.tab === 'COMPLETED') completed += 1;
      else if (txState.tab === 'REVIEW') review += 1;
      else action += 1;
    }
    return { all: rows.length, action, review, completed, rejected };
  }, [rows, role]);

  useEffect(() => {
    if (loading || didAutoOpenRef.current || !deepLinkInquiryId || rows.length === 0) return;
    const match = rows.find((r) => String(r.inquiry.id) === String(deepLinkInquiryId));
    if (!match) return;
    didAutoOpenRef.current = true;
    setSelectedClientInquiryId(String(match.inquiry.id));
    if (deepLinkOpenInvoice && hasGeneratedInvoice(match.inquiry)) {
      if (role !== 'client' && !isAgent) {
        setActiveInvoiceInquiry(match.inquiry);
      }
    } else if (role !== 'client' && !isAgent) {
      setSelectedTx(match);
    }
  }, [loading, deepLinkInquiryId, deepLinkOpenInvoice, rows, role, isAgent]);

  const activeChannels = useMemo(
    () => (paymentSettings?.channels || []).filter((ch) => ch.active && ch.provider && ch.accountNumber),
    [paymentSettings]
  );

  const handleCopyAccount = (channel) => {
    if (!channel?.accountNumber || typeof navigator === 'undefined' || !navigator.clipboard) return;
    navigator.clipboard.writeText(channel.accountNumber).then(() => {
      setCopiedChannelId(channel.id);
      setTimeout(() => setCopiedChannelId((prev) => (prev === channel.id ? '' : prev)), 1800);
    });
  };

  const handleInlineReceiptFile = (event) => {
    const files = Array.from(event.target.files || []);
    event.target.value = '';
    if (files.length === 0) return;
    for (const file of files) {
      if (file.size > 5 * 1024 * 1024) {
        setInlineUploadError(`"${file.name}" is larger than 5 MB. Each receipt must be 5 MB or smaller.`);
        continue;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result !== 'string') return;
        setInlineReceiptFiles((prev) => [
          ...prev,
          { url: reader.result, name: file.name, submittedAt: new Date().toISOString() },
        ]);
        setInlineUploadError('');
      };
      reader.onerror = () => {
        setInlineUploadError('Could not read the selected file. Please try another image or PDF.');
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmitInlineReceipt = async (inquiry, invoiceNo, amountDue, txKey) => {
    if (!inquiry?.id) return;
    if (!inlineReceiptRef.trim()) {
      setInlineUploadError('Please enter your payment reference number.');
      return;
    }
    if (inlineReceiptFiles.length === 0) {
      setInlineUploadError('Please choose at least one receipt screenshot or PDF.');
      return;
    }
    setInlineUploadError('');
    setInlineUploading(true);
    try {
      const reqId = `rcpt-${invoiceNo || inquiry.id}-${Date.now()}`;
      const receiptsPayload = inlineReceiptFiles.map((f) => ({
        url: f.url,
        name: f.name || 'Payment Receipt',
        paymentReferenceNo: inlineReceiptRef.trim(),
        amount: Number(amountDue || 0),
        submittedAt: f.submittedAt || new Date().toISOString(),
      }));
      if (inquiryService.addMessage) {
        await inquiryService.addMessage(
          inquiry.id,
          `Uploaded ${receiptsPayload.length} payment receipt(s) (${inlineReceiptRef.trim()}).`,
          reqId,
          [
            {
              type: 'reservation_invoice_receipt',
              id: reqId,
              transactionId: txKey || undefined,
              invoiceNumber: invoiceNo,
              paymentReferenceNo: inlineReceiptRef.trim(),
              proofOfPaymentUrl: receiptsPayload[0].url,
              proofOfPaymentName: receiptsPayload[0].name,
              receipts: receiptsPayload,
              amount: Number(amountDue || 0),
              submittedAt: new Date().toISOString(),
            },
          ]
        );
      }
      setInlineReceiptRef('');
      setInlineReceiptFiles([]);
      setUploadModalTarget(null);
      toast({
        title: 'Receipt uploaded',
        description: `${receiptsPayload.length} payment receipt(s) sent to Sales Admin for verification.`,
      });
      await loadData();
    } catch (err) {
      setInlineUploadError(
        err?.response?.data?.error || err?.message || 'Unable to upload receipt right now.'
      );
    } finally {
      setInlineUploading(false);
    }
  };

  const handleSubmitRefundRequest = async () => {
    if (!refundModalTarget?.inquiry?.id) return;
    if (refundReason.trim().length < 5) {
      setRefundError('Please explain your reason for requesting a refund (at least 5 characters).');
      return;
    }
    if (!refundAccountName.trim() || !refundAccountNumber.trim()) {
      setRefundError('Please enter your payout account name and account number.');
      return;
    }
    setRefundError('');
    setRefundSubmitting(true);
    try {
      const reqId = `refund-${refundModalTarget.invoiceNo || refundModalTarget.inquiry.id}-${Date.now()}`;
      if (inquiryService.addMessage) {
        await inquiryService.addMessage(
          refundModalTarget.inquiry.id,
          `Requested refund of ₱${Number(refundAmount || refundModalTarget.amountDue || 0).toLocaleString('en-PH')} (${refundPayoutMethod}). Reason: ${refundReason.trim()}`,
          reqId,
          [
            {
              type: 'reservation_refund_request',
              id: reqId,
              transactionId: refundModalTarget.txKey,
              invoiceNumber: refundModalTarget.invoiceNo,
              refundReason: refundReason.trim(),
              refundAmount: Number(refundAmount || refundModalTarget.amountDue || 0),
              payoutMethod: refundPayoutMethod,
              accountName: refundAccountName.trim(),
              accountNumber: refundAccountNumber.trim(),
              submittedAt: new Date().toISOString(),
            },
          ]
        );
      }
      setRefundModalTarget(null);
      setRefundReason('');
      setRefundAccountName('');
      setRefundAccountNumber('');
      toast({
        title: 'Refund request submitted',
        description: 'Sales Admin has been notified and will review your refund request.',
      });
      await loadData();
    } catch (err) {
      setRefundError(
        err?.response?.data?.error || err?.message || 'Unable to submit refund request.'
      );
    } finally {
      setRefundSubmitting(false);
    }
  };

  return (
    <PageContainer variant="portal">
      <Toaster />
      <SectionStack gap="5" data-testid={`${role}-transactions-portal`}>
        <Card className="bg-surface border border-outline shadow-xs">
          <CardContent className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            {role === 'client' || role === 'broker' ? (
              <div className="flex items-center gap-1.5 flex-wrap">
                {[
                  { key: 'ALL', label: `All (${clientTabCounts.all})` },
                  { key: 'ACTION', label: `Action Needed (${clientTabCounts.action})` },
                  { key: 'REVIEW', label: `Under Review (${clientTabCounts.review})` },
                  { key: 'COMPLETED', label: `Verified (${clientTabCounts.completed})` },
                  { key: 'REJECTED', label: `Rejected (${clientTabCounts.rejected})` },
                ].map((tab) => (
                  <Button
                    key={tab.key}
                    type="button"
                    size="sm"
                    variant={clientTab === tab.key ? 'default' : 'outline'}
                    onClick={() => setClientTab(tab.key)}
                    className="min-h-10 px-3 text-xs font-semibold tabular-nums"
                  >
                    {tab.label}
                  </Button>
                ))}
              </div>
            ) : (
              <div className="relative flex-1 min-w-0">
                <Search className="size-4 text-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search property, reference, or client..."
                  aria-label="Search transactions"
                  className="pl-10 h-11 text-sm"
                />
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {role === 'client' || role === 'broker' ? (
                <div className="relative w-full sm:w-64">
                  <Search className="size-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={role === 'broker' ? 'Search client, property, ref...' : 'Search property or ref...'}
                    aria-label="Search transactions"
                    className="pl-9 h-10 text-sm"
                  />
                </div>
              ) : (
                <NativeSelect
                  value={stageFilter}
                  onChange={(e) => setStageFilter(e.target.value)}
                  aria-label="Filter transactions by stage"
                  className="h-11 text-sm min-w-44"
                >
                  <NativeSelectOption value="ALL">All Stages ({rows.length})</NativeSelectOption>
                  <NativeSelectOption value="initiated">Initiated</NativeSelectOption>
                  <NativeSelectOption value="kyc_submitted">Form Submitted</NativeSelectOption>
                  <NativeSelectOption value="review">In Broker Review</NativeSelectOption>
                  <NativeSelectOption value="approved">Reservation Approved</NativeSelectOption>
                  <NativeSelectOption value="needs_revision">Needs Revision</NativeSelectOption>
                  <NativeSelectOption value="completed">Reserved &amp; Closed</NativeSelectOption>
                </NativeSelect>
              )}

              <Button
                type="button"
                variant="outline"
                onClick={loadData}
                disabled={loading}
                className="min-h-10 px-3.5 gap-1.5 text-sm"
              >
                <RefreshCw className="size-4" aria-hidden="true" />
                <span>Refresh</span>
              </Button>
            </div>
          </CardContent>
        </Card>

        {error && (
          <Alert variant="destructive" className="rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="size-4 mt-0.5 shrink-0" />
              <div>
                <AlertTitle className="text-sm font-semibold">Could not load transactions</AlertTitle>
                <AlertDescription className="text-xs mt-0.5">{error}</AlertDescription>
              </div>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={loadData} className="min-h-11 shrink-0">
              Retry
            </Button>
          </Alert>
        )}

        {loading ? (
          <TableSkeleton rows={5} />
        ) : filteredRows.length === 0 ? (
          <Card className="bg-surface border border-outline shadow-xs">
            <CardContent className="p-0">
              <Empty className="p-12">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <BookmarkCheck className="text-primary" />
                  </EmptyMedia>
                  <EmptyTitle>No reservation transactions yet</EmptyTitle>
                </EmptyHeader>
                {role === 'client' && (
                  <EmptyContent>
                    <Button asChild className="min-h-11 px-5 text-sm">
                      <Link to="/properties">
                        <Compass data-icon="inline-start" />
                        <span>Explore Listings</span>
                      </Link>
                    </Button>
                  </EmptyContent>
                )}
              </Empty>
            </CardContent>
          </Card>
        ) : role === 'client' && activeClientRow ? (
          /* Client Industry-Standard Tabbed Master-Detail Transaction Workspace */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start" data-testid="client-master-detail-transactions">
            {/* Left Rail: Compact Transaction List */}
            <Card className="lg:col-span-4 bg-surface border border-outline shadow-xs overflow-hidden py-0 gap-0">
              <div className="px-4 py-3 border-b border-outline bg-background/70 flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                  Your Transactions
                </span>
                <span className="text-xs font-semibold text-on-surface tabular-nums">
                  {filteredRows.length}
                </span>
              </div>
              <div className="divide-y divide-outline max-h-svh overflow-y-auto custom-scrollbar" data-lenis-prevent="true">
                {filteredRows.map(({ rowKey, inquiry, stageMeta, formRecord }) => {
                  const isSelected = String(rowKey) === String(activeClientRow.rowKey);
                  const prop = resolveSelectedProperty(inquiry, propertiesList);
                  const displayTitle = formRecord?.formData?.propertyTitle || prop.title;
                  const kyc = inquiry?.reservationKyc || {};
                  const chatInv = formRecord?.formData?.invoice || extractChatInvoice(inquiry);
                  const txState = resolveClientTransactionState(inquiry, formRecord, null, stageMeta);
                  const amountDue = resolveReservationFeeAmount(
                    inquiry,
                    chatInv,
                    paymentSettings?.defaultReservationFee
                  );
                  const statusDotClass = txState.dotClass;
                  const statusLabel = txState.label;
                  const txDateTime = formatTxDateTime(
                    resolveTransactionTimestamp(inquiry, formRecord, chatInv, kyc)
                  );

                  return (
                    <Button
                      key={rowKey}
                      type="button"
                      variant="ghost"
                      onClick={() => setSelectedClientInquiryId(String(rowKey))}
                      className={`w-full h-auto rounded-none whitespace-normal font-normal text-left p-3.5 flex items-start justify-start gap-3 transition-colors border-l-[3px] cursor-pointer ${
                        isSelected
                          ? 'border-l-primary bg-teal-50/60 hover:bg-teal-50/80'
                          : 'border-l-transparent bg-surface hover:bg-background/70'
                      }`}
                    >
                      {prop.thumb ? (
                        <img
                          src={prop.thumb}
                          alt={displayTitle}
                          className="size-12 rounded-lg object-cover border border-outline shrink-0"
                        />
                      ) : (
                        <div className="size-12 rounded-lg bg-surface-variant border border-outline flex items-center justify-center text-primary shrink-0">
                          <Building2 className="size-5" aria-hidden="true" />
                        </div>
                      )}
                      <div className="min-w-0 flex-1 flex flex-col gap-1">
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-sm font-semibold text-on-surface truncate">
                            {displayTitle}
                          </span>
                          {amountDue > 0 && (
                            <span className="text-xs font-bold text-primary tabular-nums shrink-0">
                              {formatPhpAmount(amountDue)}
                            </span>
                          )}
                        </div>
                        <span className="text-xs text-on-surface-variant tabular-nums truncate">
                          {chatInv?.invoiceNumber || kyc?.invoiceNumber || inquiry.reference_code || inquiry.id}
                        </span>
                        <div className="flex items-center justify-between gap-2 text-xs text-on-surface-variant">
                          <span className="inline-flex items-center gap-1.5 font-medium min-w-0">
                            <span className={`size-2 rounded-full shrink-0 ${statusDotClass}`} aria-hidden="true" />
                            <span className="truncate">{statusLabel}</span>
                          </span>
                          {txDateTime && (
                            <span className="tabular-nums shrink-0">{txDateTime}</span>
                          )}
                        </div>
                      </div>
                    </Button>
                  );
                })}
              </div>
            </Card>

            {/* Right Workspace: Selected Transaction Detail */}
            {(() => {
              const { inquiry, appointment, stageMeta, formRecord } = activeClientRow;
              const kyc = inquiry?.reservationKyc || {};
              const chatInv = formRecord?.formData?.invoice || extractChatInvoice(inquiry);
              const resolvedProp = {
                ...resolveSelectedProperty(inquiry, propertiesList),
                ...(formRecord?.formData?.propertyTitle
                  ? { title: formRecord.formData.propertyTitle }
                  : {}),
                ...(formRecord?.formData?.propertyLocation
                  ? { location: formRecord.formData.propertyLocation }
                  : {}),
              };
              const baseInvoiceNo =
                chatInv?.invoiceNumber ||
                kyc?.invoiceNumber ||
                kyc?.paymentReferenceNo ||
                `INV-${new Date().getFullYear()}-${String(inquiry?.id || '000000').slice(0, 6).toUpperCase()}`;
              const baseAmountDue = resolveReservationFeeAmount(
                inquiry,
                chatInv,
                paymentSettings?.defaultReservationFee
              );
              const stageList = extractAllStageInvoices(inquiry, baseInvoiceNo, baseAmountDue);
              const activeStageKey = selectedStageKeyByInquiry[inquiry.id] || stageList[0].txKey;
              const activeStage =
                stageList.find((s) => s.txKey === activeStageKey) || stageList[0];
              const invoiceNo = activeStage.invoiceNumber;
              const amountDue = activeStage.amount || baseAmountDue;
              const txState = resolveClientTransactionState(inquiry, formRecord, activeStage, stageMeta);
              const isVerified = txState.isVerified;
              const isRejected = txState.isPaymentRejected;
              const isFormRejected = txState.isFormRejected;
              const isNeedsRevision = txState.isNeedsRevision;
              const formRejectionNote = txState.formRejectionNote;
              const stageDecision = {
                status: isVerified ? 'approved' : isRejected ? 'rejected' : isNeedsRevision ? 'needs_revision' : 'pending_review',
                reason: txState.decisionReason,
                reviewedByName: txState.reviewedByName,
              };
              const stageReceipts = txState.receipts;
              const hasReceiptUploaded = txState.hasReceiptUploaded;
              const stageRefund = extractStageRefund(inquiry, activeStage);
              const paymentNote =
                activeStage.instructions || chatInv?.instructions || kyc?.invoiceInstructions || '';
              const isAgreed = Boolean(agreedByInquiryId[inquiry.id]) || isVerified;
              const isUploadLocked = !isVerified && !isAgreed;
              const txDateTime = formatTxDateTime(
                resolveTransactionTimestamp(inquiry, formRecord, chatInv, kyc)
              );

              return (
                <Card className="lg:col-span-8 bg-surface border border-outline shadow-xs overflow-hidden py-0 gap-0">
                  {/* Workspace Header */}
                  <div className="p-5 sm:p-6 border-b border-outline flex flex-wrap items-start justify-between gap-4">
                    <div className="min-w-0 flex flex-col gap-1.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge variant="outline" className={txState.badgeClass}>
                          {txState.label}
                        </Badge>
                        <span className="text-xs text-on-surface-variant tabular-nums">
                          {invoiceNo}
                        </span>
                        {txDateTime && (
                          <span className="text-xs text-on-surface-variant tabular-nums">
                            · {txDateTime}
                          </span>
                        )}
                      </div>
                      <h2 className="text-lg sm:text-xl font-bold text-on-surface tracking-tight truncate">
                        {resolvedProp.title}
                      </h2>
                    </div>

                    <div className="text-left sm:text-right shrink-0">
                      <span className="text-xs font-medium text-on-surface-variant block">
                        {activeStage.stageLabel}
                      </span>
                      <span className="text-2xl font-bold text-primary tabular-nums">
                        {formatPhpAmount(amountDue)}
                      </span>
                    </div>
                  </div>

                  {/* Multi-Transaction Payment Stages Switcher (when more than 1 transaction exists) */}
                  {stageList.length > 1 && (
                    <div className="px-5 sm:px-6 py-3 border-b border-outline bg-background/60 flex flex-wrap items-center gap-2">
                      <span className="text-xs font-medium text-on-surface-variant mr-1">
                        Payment Stages ({stageList.length}):
                      </span>
                      {stageList.map((st, idx) => {
                        const isSelectedStage = st.txKey === activeStage.txKey;
                        return (
                          <Button
                            key={st.txKey}
                            type="button"
                            size="sm"
                            variant={isSelectedStage ? 'default' : 'outline'}
                            onClick={() =>
                              setSelectedStageKeyByInquiry((prev) => ({
                                ...prev,
                                [inquiry.id]: st.txKey,
                              }))
                            }
                            className="min-h-9 text-xs font-semibold tabular-nums"
                          >
                            {idx + 1}. {st.stageLabel} · {formatPhpAmount(st.amount)}
                          </Button>
                        );
                      })}
                    </div>
                  )}

                  <CardContent className="p-5 sm:p-6 flex flex-col gap-5">
                    {/* Selected Property Row */}
                    <div className="flex flex-col sm:flex-row sm:items-center gap-4 pb-5 border-b border-outline">
                      {resolvedProp.thumb ? (
                        <img
                          src={resolvedProp.thumb}
                          alt={resolvedProp.title}
                          className="w-full sm:size-20 h-36 sm:h-20 rounded-lg object-cover border border-outline shrink-0"
                        />
                      ) : (
                        <div className="size-20 rounded-lg bg-surface-variant border border-outline flex items-center justify-center text-primary shrink-0">
                          <Building2 className="size-7" aria-hidden="true" />
                        </div>
                      )}
                      <div className="min-w-0 flex-1 flex flex-col gap-1">
                        <span className="text-sm font-bold text-on-surface truncate">
                          {resolvedProp.title}
                        </span>
                        {resolvedProp.location && (
                          <span className="inline-flex items-center gap-1 text-xs text-on-surface-variant truncate">
                            <MapPin className="size-3.5 text-primary shrink-0" aria-hidden="true" />
                            <span className="truncate">{resolvedProp.location}</span>
                          </span>
                        )}
                        <div className="flex flex-wrap items-center gap-3 pt-0.5 text-xs">
                          {resolvedProp.price && (
                            <span className="font-bold text-primary tabular-nums">
                              {resolvedProp.price}
                            </span>
                          )}
                          {appointment && (
                            <span className="inline-flex items-center gap-1 text-on-surface-variant tabular-nums">
                              <Calendar className="size-3.5 text-primary shrink-0" aria-hidden="true" />
                              Viewing: {appointment.appointment_date} · {appointment.appointment_time}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex sm:flex-col items-center sm:items-end gap-2 shrink-0">
                        {resolvedProp.id && (
                          <Button type="button" variant="outline" size="sm" asChild className="min-h-9 text-xs gap-1">
                            <a href={`/properties/${resolvedProp.id}`} target="_blank" rel="noopener noreferrer">
                              <span>View Listing</span>
                              <ExternalLink className="size-3" aria-hidden="true" />
                            </a>
                          </Button>
                        )}
                        <Button type="button" variant="ghost" size="sm" asChild className="min-h-9 text-xs gap-1 text-primary">
                          <Link to="/client/inquiries">
                            <MessageSquare className="size-3.5" aria-hidden="true" />
                            <span>Open Chat</span>
                          </Link>
                        </Button>
                      </div>
                    </div>

                    {/* Verified Stamp (once Sales Admin approves) */}
                    {isVerified && (
                      <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 p-4 flex flex-col gap-2 text-xs">
                        <div className="flex items-center gap-2 font-semibold text-emerald-900">
                          <CheckCircle2 className="size-4 text-emerald-700 shrink-0" aria-hidden="true" />
                          <span>
                            Payment Verified by {kyc?.reviewedByName || 'Sales Admin'}
                          </span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-emerald-950">
                          <div>
                            <span className="text-emerald-800/80 block">Reference No.</span>
                            <span className="font-semibold tabular-nums">
                              {kyc?.paymentReferenceNo || invoiceNo}
                            </span>
                          </div>
                          <div>
                            <span className="text-emerald-800/80 block">Amount Transacted</span>
                            <span className="font-semibold tabular-nums">
                              {formatPhpAmount(amountDue)}
                            </span>
                          </div>
                          <div>
                            <span className="text-emerald-800/80 block">Verified Date &amp; Time</span>
                            <span className="font-semibold tabular-nums">
                              {kyc?.reviewedAt
                                ? new Date(kyc.reviewedAt).toLocaleString('en-PH', {
                                    month: 'short',
                                    day: 'numeric',
                                    year: 'numeric',
                                    hour: 'numeric',
                                    minute: '2-digit',
                                  })
                                : '—'}
                            </span>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Broker Rejected Form Alert (Client can review note, edit & resubmit) */}
                    {isFormRejected && (
                      <div
                        data-testid="client-rejected-form-banner"
                        className="rounded-xl border border-red-200 bg-red-50/80 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-red-900"
                      >
                        <div className="flex flex-col gap-1 min-w-0">
                          <div className="flex items-center gap-2 font-semibold">
                            <XCircle className="size-4 text-red-700 shrink-0" aria-hidden="true" />
                            <span>Reservation Form Rejected — Please Review &amp; Edit Details</span>
                          </div>
                          {formRejectionNote && (
                            <p className="leading-relaxed whitespace-pre-wrap">
                              <span className="font-semibold">Broker Note: </span>
                              {formRejectionNote}
                            </p>
                          )}
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          onClick={() =>
                            setEditRejectedFormTarget({
                              inquiry,
                              formCard: {
                                ...formRecord,
                                formStatus: 'rejected',
                                reviewNote: formRejectionNote,
                                readOnly: false,
                              },
                            })
                          }
                          className="min-h-10 shrink-0"
                        >
                          Review &amp; Edit Form
                        </Button>
                      </div>
                    )}

                    {/* Rejected / Revision Requested Alert */}
                    {(isRejected || isNeedsRevision) && (
                      <div
                        data-testid="client-rejection-banner"
                        className={`rounded-xl border p-4 flex flex-col gap-1.5 text-xs ${
                          isRejected
                            ? 'border-red-200 bg-red-50/80 text-red-900'
                            : 'border-amber-200 bg-amber-50/80 text-amber-900'
                        }`}
                      >
                        <div className="flex items-center gap-2 font-semibold">
                          <XCircle className="size-4 shrink-0" aria-hidden="true" />
                          <span>
                            {isRejected
                              ? `Payment Rejected by ${stageDecision.reviewedByName}`
                              : `Revision Requested by ${stageDecision.reviewedByName}`}
                          </span>
                        </div>
                        {stageDecision.reason && (
                          <p className="leading-relaxed">{stageDecision.reason}</p>
                        )}
                      </div>
                    )}

                    {/* Refund Request Status Banner */}
                    {stageRefund && (
                      <div
                        data-testid="client-refund-banner"
                        className={`rounded-xl border p-4 flex flex-col gap-1.5 text-xs ${
                          stageRefund.status === 'approved'
                            ? 'border-emerald-200 bg-emerald-50/80 text-emerald-900'
                            : stageRefund.status === 'declined'
                            ? 'border-red-200 bg-red-50/80 text-red-900'
                            : 'border-amber-200 bg-amber-50/80 text-amber-900'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 flex-wrap font-semibold">
                          <span className="inline-flex items-center gap-1.5">
                            <RotateCcw className="size-4 shrink-0" aria-hidden="true" />
                            <span>
                              {stageRefund.status === 'approved'
                                ? 'Refund Request Approved'
                                : stageRefund.status === 'declined'
                                ? 'Refund Request Declined'
                                : 'Refund Request Submitted — Pending Sales Admin Review'}
                            </span>
                          </span>
                          <span className="tabular-nums">{formatPhpAmount(stageRefund.amount)}</span>
                        </div>
                        <p className="leading-relaxed">
                          Payout: {stageRefund.payoutMethod} · {stageRefund.accountName} ({stageRefund.accountNumber})
                        </p>
                        {stageRefund.decisionNote && (
                          <p className="font-medium">Sales Admin Note: {stageRefund.decisionNote}</p>
                        )}
                      </div>
                    )}

                    {/* Uploaded Receipt Confirmation (Pending Sales Admin Verification) */}
                    {hasReceiptUploaded && !isVerified && (
                      <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-4 flex flex-col gap-3 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 font-semibold text-blue-900">
                            <CheckCircle2 className="size-4 text-blue-700 shrink-0" aria-hidden="true" />
                            <span>
                              {stageReceipts.length === 1
                                ? 'Payment Receipt Uploaded — Pending Sales Admin Verification'
                                : `${stageReceipts.length} Payment Receipts Uploaded — Pending Sales Admin Verification`}
                            </span>
                          </div>
                          {stageReceipts[0]?.paymentReferenceNo && (
                            <span className="font-semibold text-blue-950 tabular-nums">
                              Ref: {stageReceipts[0].paymentReferenceNo}
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-3">
                          {stageReceipts.map((rcptItem, idx) => {
                            const openReceiptPreview = () =>
                              setPreviewReceipt({
                                url: rcptItem.url,
                                name: rcptItem.name,
                                referenceNo: rcptItem.paymentReferenceNo,
                              });
                            return String(rcptItem.url).startsWith('data:application/pdf') ? (
                              <Button
                                key={`${rcptItem.name}-${idx}`}
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={openReceiptPreview}
                                className="min-h-11 gap-2 bg-surface border-blue-200 text-blue-950 hover:bg-blue-50"
                              >
                                <Receipt className="size-4 text-blue-700 shrink-0" aria-hidden="true" />
                                <span className="truncate max-w-44">{rcptItem.name}</span>
                              </Button>
                            ) : (
                              <Button
                                key={`${rcptItem.name}-${idx}`}
                                type="button"
                                variant="ghost"
                                onClick={openReceiptPreview}
                                aria-label={`View full payment receipt ${rcptItem.name}`}
                                className="h-auto p-0 rounded-lg overflow-hidden border border-blue-200 bg-surface hover:opacity-90 shrink-0"
                              >
                                <img
                                  src={rcptItem.url}
                                  alt={rcptItem.name}
                                  className="h-24 w-36 object-cover block"
                                />
                              </Button>
                            );
                          })}
                          <div className="min-w-0 flex flex-col gap-1">
                            <span className="font-medium text-blue-950 truncate">
                              {stageReceipts[0]?.name || 'Payment Receipt'}
                            </span>
                            <span className="text-blue-800/80">
                              Sales Admin will verify your screenshot(s) within 1–3 business days. Click any receipt to view full size.
                            </span>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Official Payment Channels (Admin CMS) */}
                    {activeChannels.length > 0 && (
                      <div className="flex flex-col gap-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                            Official Banking &amp; E-Wallet Accounts
                          </span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {activeChannels.map((ch) => (
                            <div
                              key={ch.id}
                              className="rounded-xl border border-outline bg-background p-3.5 flex items-start justify-between gap-3"
                            >
                              <div className="flex items-start gap-3 min-w-0">
                                <div className="size-9 rounded-lg bg-teal-50 text-primary border border-primary/20 flex items-center justify-center shrink-0 mt-0.5">
                                  {ch.type === 'ewallet' ? (
                                    <Wallet className="size-4" aria-hidden="true" />
                                  ) : (
                                    <Landmark className="size-4" aria-hidden="true" />
                                  )}
                                </div>
                                <div className="min-w-0 flex flex-col gap-0.5">
                                  <span className="text-xs font-semibold text-on-surface truncate">
                                    {ch.provider}
                                  </span>
                                  <span className="text-xs text-on-surface-variant truncate">
                                    {ch.accountName}
                                  </span>
                                  <span className="text-sm font-bold text-primary tabular-nums tracking-tight">
                                    {ch.accountNumber}
                                  </span>
                                </div>
                              </div>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                aria-label={`Copy ${ch.provider} account number`}
                                onClick={() => handleCopyAccount(ch)}
                                className="size-9 shrink-0 text-on-surface-variant hover:text-primary"
                              >
                                {copiedChannelId === ch.id ? (
                                  <Check className="size-4 text-emerald-600" aria-hidden="true" />
                                ) : (
                                  <Copy className="size-4" aria-hidden="true" />
                                )}
                              </Button>
                            </div>
                          ))}
                        </div>
                        {paymentNote && (
                          <p className="text-xs text-on-surface-variant leading-relaxed bg-background border border-outline rounded-lg px-3.5 py-2.5 whitespace-pre-wrap">
                            <span className="font-semibold text-on-surface">Broker Note: </span>
                            {paymentNote}
                          </p>
                        )}
                      </div>
                    )}

                    {/* Action Footer: Terms Gate + Actions */}
                    <div className="pt-4 border-t border-outline flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex flex-col gap-1.5">
                        {!isVerified && (
                          <div className="flex items-center gap-2.5">
                            <Checkbox
                              id={`client-agree-terms-${inquiry.id}`}
                              checked={isAgreed}
                              onCheckedChange={(checked) =>
                                setAgreedByInquiryId((prev) => ({
                                  ...prev,
                                  [inquiry.id]: Boolean(checked),
                                }))
                              }
                            />
                            <Label
                              htmlFor={`client-agree-terms-${inquiry.id}`}
                              className="text-sm font-medium text-on-surface cursor-pointer"
                            >
                              I agree to the Payment Terms &amp; Conditions
                            </Label>
                          </div>
                        )}
                        <Button
                          type="button"
                          variant="link"
                          onClick={() => {
                            setPolicyTargetInquiryId(inquiry.id);
                            setPolicyModalOpen(true);
                          }}
                          className="h-auto w-fit px-0 py-1 text-xs font-semibold text-primary underline underline-offset-2 hover:text-primary-hover"
                        >
                          <span>Read Payment Terms &amp; Conditions</span>
                        </Button>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => setActiveInvoiceInquiry(inquiry)}
                          className="min-h-11 px-4 text-sm font-semibold gap-2"
                        >
                          <Receipt className="size-4" aria-hidden="true" />
                          <span>{isVerified ? 'View Official Invoice' : 'View Invoice'}</span>
                        </Button>
                        {(hasReceiptUploaded || isVerified || isRejected) && !stageRefund && (
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => {
                              setRefundError('');
                              setRefundAmount(String(amountDue || ''));
                              setRefundModalTarget({
                                inquiry,
                                invoiceNo,
                                amountDue,
                                txKey: activeStage.txKey,
                                stageLabel: activeStage.stageLabel,
                              });
                            }}
                            className="min-h-11 px-4 text-sm font-semibold gap-2"
                          >
                            <RotateCcw className="size-4" aria-hidden="true" />
                            <span>Request Refund</span>
                          </Button>
                        )}
                        {!isVerified && (
                          <Button
                            type="button"
                            disabled={isUploadLocked}
                            title={
                              isUploadLocked
                                ? 'Please agree to the Payment Terms & Conditions first.'
                                : undefined
                            }
                            onClick={() => {
                              setInlineUploadError('');
                              setUploadModalTarget({
                                inquiry,
                                invoiceNo,
                                amountDue,
                                txKey: activeStage.txKey,
                                hasReceiptUploaded,
                              });
                            }}
                            className="min-h-11 px-5 text-sm font-semibold gap-2"
                          >
                            <Upload className="size-4" aria-hidden="true" />
                            <span>
                              {hasReceiptUploaded ? 'Upload More Receipts' : 'Upload Payment Receipt'}
                            </span>
                          </Button>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })()}
          </div>
        ) : (
          <Card className="bg-surface border border-outline overflow-hidden shadow-xs">
            <CardContent className="p-0 overflow-x-auto">
              <Table>
                <TableHeader className="bg-surface-variant">
                  <TableRow>
                    {isAgent ? (
                      <>
                        <TableHead>Property</TableHead>
                        <TableHead>Client</TableHead>
                        <TableHead>Reservation Price</TableHead>
                        <TableHead>Status</TableHead>
                      </>
                    ) : (
                      <>
                        <TableHead>Client</TableHead>
                        <TableHead>Property</TableHead>
                        <TableHead>Reservation Fee</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Date</TableHead>
                        <TableHead className="text-right">Action</TableHead>
                      </>
                    )}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredRows.map(({ rowKey, inquiry, appointment, stageMeta, formRecord }) => {
                    const rowProp = resolveSelectedProperty(inquiry, propertiesList);
                    const rowKyc = inquiry?.reservationKyc || {};
                    const rowInv = formRecord?.formData?.invoice || extractChatInvoice(inquiry);
                    const rowAmountDue = resolveReservationFeeAmount(
                      inquiry,
                      rowInv,
                      paymentSettings?.defaultReservationFee
                    );
                    const rowClientName =
                      [rowKyc?.legalFirstName, rowKyc?.legalLastName]
                        .filter(Boolean)
                        .join(' ')
                        .trim() ||
                      inquiry.client_name ||
                      inquiry.name ||
                      'Client';
                    const rowClientEmail = inquiry.client_email || inquiry.email || '';
                    const rowClientPhone = inquiry.client_phone || inquiry.phone || '';
                    const rowState = resolveClientTransactionState(
                      inquiry,
                      formRecord,
                      null,
                      stageMeta
                    );
                    const rowInvoiceNo =
                      rowInv?.invoiceNumber ||
                      rowKyc?.invoiceNumber ||
                      inquiry.reference_code ||
                      '';
                    const rowDateTime = formatTxDateTime(
                      resolveTransactionTimestamp(inquiry, formRecord, rowInv, rowKyc)
                    );

                    return (
                      <TableRow
                        key={rowKey || inquiry.id}
                        onClick={!isAgent ? () => setSelectedTx({ inquiry, appointment }) : undefined}
                        className={isAgent ? undefined : 'cursor-pointer hover:bg-surface-variant/50'}
                      >
                        {isAgent ? (
                          <>
                            <TableCell>
                              <div className="font-semibold text-on-surface">
                                {rowProp.title}
                              </div>
                              <div className="text-xs text-on-surface-variant tabular-nums">
                                {inquiry.reference_code || inquiry.id}
                              </div>
                            </TableCell>
                            <TableCell>
                              <div className="text-sm font-medium text-on-surface">
                                {rowClientName}
                              </div>
                              {rowClientEmail && (
                                <div className="text-xs text-on-surface-variant">
                                  {rowClientEmail}
                                </div>
                              )}
                              {rowClientPhone && (
                                <div className="text-xs text-on-surface-variant tabular-nums">
                                  {rowClientPhone}
                                </div>
                              )}
                            </TableCell>
                            <TableCell className="font-semibold text-primary tabular-nums whitespace-nowrap">
                              {formatPhpAmount(rowAmountDue)}
                            </TableCell>
                            <TableCell>
                              <Badge variant="outline" className={rowState.badgeClass}>
                                {rowState.label}
                              </Badge>
                            </TableCell>
                          </>
                        ) : (
                          <>
                            <TableCell>
                              <div className="flex flex-col">
                                <span className="text-sm font-semibold text-on-surface">
                                  {rowClientName}
                                </span>
                                {rowClientEmail && (
                                  <span className="text-xs text-on-surface-variant">
                                    {rowClientEmail}
                                  </span>
                                )}
                                {rowClientPhone && (
                                  <span className="text-xs text-on-surface-variant tabular-nums">
                                    {rowClientPhone}
                                  </span>
                                )}
                              </div>
                            </TableCell>
                            <TableCell>
                              <div className="flex flex-col">
                                <span className="text-sm font-medium text-on-surface">
                                  {rowProp.title}
                                </span>
                                {(rowProp.location || rowProp.price) && (
                                  <span className="text-xs text-on-surface-variant tabular-nums">
                                    {[rowProp.location, rowProp.price].filter(Boolean).join(' · ')}
                                  </span>
                                )}
                              </div>
                            </TableCell>
                            <TableCell>
                              <div className="flex flex-col tabular-nums">
                                <span className="text-sm font-semibold text-primary whitespace-nowrap">
                                  {formatPhpAmount(rowAmountDue)}
                                </span>
                                {rowInvoiceNo && (
                                  <span className="text-xs text-on-surface-variant">
                                    {rowInvoiceNo}
                                  </span>
                                )}
                              </div>
                            </TableCell>
                            <TableCell>
                              <span className="inline-flex items-center gap-2 text-xs font-semibold text-on-surface whitespace-nowrap">
                                <span className={`size-2 rounded-full shrink-0 ${rowState.dotClass}`} aria-hidden="true" />
                                <span>{rowState.label}</span>
                              </span>
                            </TableCell>
                            <TableCell className="text-xs text-on-surface-variant tabular-nums whitespace-nowrap">
                              {rowDateTime || '—'}
                            </TableCell>
                            <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => setSelectedTx({ inquiry, appointment })}
                                className="min-h-10 px-3.5 text-xs font-semibold"
                              >
                                Review
                              </Button>
                            </TableCell>
                          </>
                        )}
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}
      </SectionStack>

      {!isAgent && (
        <ReservationTransactionSheet
          open={Boolean(selectedTx)}
          onOpenChange={(open) => !open && setSelectedTx(null)}
          inquiry={selectedTx?.inquiry || null}
          appointment={selectedTx?.appointment || null}
          role={role}
          onUpdated={loadData}
        />
      )}

      {!isAgent && (
        <>
          <ReservationInvoiceModal
            open={Boolean(activeInvoiceInquiry)}
            onOpenChange={(open) => !open && setActiveInvoiceInquiry(null)}
            inquiry={activeInvoiceInquiry}
            invoice={(() => {
              if (!activeInvoiceInquiry) return null;
              const baseInv = extractChatInvoice(activeInvoiceInquiry) || {};
              const resolvedProp = resolveSelectedProperty(activeInvoiceInquiry, propertiesList);
              const resolvedAmount = resolveReservationFeeAmount(
                activeInvoiceInquiry,
                baseInv,
                paymentSettings?.defaultReservationFee
              );
              return {
                ...baseInv,
                amount: resolvedAmount,
                propertyId: resolvedProp.id || baseInv.propertyId || '',
                propertyTitle: resolvedProp.title || baseInv.propertyTitle || '',
                propertyLocation: resolvedProp.location || baseInv.propertyLocation || '',
                propertyPrice: resolvedProp.price || baseInv.propertyPrice || '',
                propertyImage: resolvedProp.thumb || baseInv.propertyImage || '',
              };
            })()}
            kyc={activeInvoiceInquiry?.reservationKyc || null}
            viewerRole={role}
            policy={paymentSettings?.terms || null}
            initialAgreed={Boolean(activeInvoiceInquiry && agreedByInquiryId[activeInvoiceInquiry.id])}
            onReceiptSubmitted={async (receiptData) => {
              if (activeInvoiceInquiry?.id && inquiryService.addMessage) {
                const reqId = `rcpt-${receiptData.invoiceNumber || activeInvoiceInquiry.id}-${Date.now()}`;
                await inquiryService.addMessage(
                  activeInvoiceInquiry.id,
                  `Uploaded payment receipt (${receiptData.paymentReferenceNo}).`,
                  reqId,
                  [
                    {
                      type: 'reservation_invoice_receipt',
                      id: reqId,
                      ...receiptData,
                    },
                  ]
                );
              }
              await loadData();
            }}
          />

          <TransactionPolicyModal
            open={policyModalOpen}
            onOpenChange={setPolicyModalOpen}
            policy={paymentSettings?.terms || null}
            onAgree={
              policyTargetInquiryId
                ? () =>
                    setAgreedByInquiryId((prev) => ({
                      ...prev,
                      [policyTargetInquiryId]: true,
                    }))
                : undefined
            }
          />

          {/* Upload Payment Receipt Modal */}
          <Dialog
            open={Boolean(uploadModalTarget)}
            onOpenChange={(open) => {
              if (!open) {
                setUploadModalTarget(null);
                setInlineUploadError('');
              }
            }}
          >
            <DialogContent
              data-testid="client-receipt-upload-modal"
              className="w-11/12 max-w-lg bg-surface border border-outline"
            >
              <DialogHeader>
                <DialogTitle className="text-lg font-semibold text-on-surface">
                  {uploadModalTarget?.hasReceiptUploaded
                    ? 'Upload Updated Payment Receipt'
                    : 'Upload Payment Receipt'}
                </DialogTitle>
                <DialogDescription className="text-xs text-on-surface-variant">
                  Attach your bank transfer or e-wallet screenshot (JPG, PNG, WebP, or PDF, max 5 MB) for Sales Admin verification.
                </DialogDescription>
              </DialogHeader>

              <div className="flex flex-col gap-4 py-1">
                {inlineUploadError && (
                  <Alert variant="destructive">
                    <AlertDescription className="text-xs">{inlineUploadError}</AlertDescription>
                  </Alert>
                )}

                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="client-modal-ref-no" className="text-xs font-medium">
                    Payment Reference Number
                  </Label>
                  <Input
                    id="client-modal-ref-no"
                    value={inlineReceiptRef}
                    onChange={(e) => setInlineReceiptRef(e.target.value)}
                    placeholder="Enter bank or e-wallet reference number"
                    className="h-11 bg-background border-outline text-sm tabular-nums"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="client-modal-receipt-file" className="text-xs font-medium">
                    Receipt Screenshots or PDFs (you can select multiple files)
                  </Label>
                  <Input
                    id="client-modal-receipt-file"
                    ref={inlineFileInputRef}
                    type="file"
                    multiple
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    onChange={handleInlineReceiptFile}
                    className="sr-only"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => inlineFileInputRef.current?.click()}
                    className="min-h-11 w-full justify-start gap-2 border-dashed bg-background text-xs font-medium text-on-surface"
                  >
                    <Upload className="size-4 text-primary shrink-0" aria-hidden="true" />
                    <span className="truncate">
                      {inlineReceiptFiles.length > 0
                        ? `Add more files (${inlineReceiptFiles.length} selected)`
                        : 'Choose receipt images or PDFs'}
                    </span>
                  </Button>
                </div>

                {inlineReceiptFiles.length > 0 && (
                  <div className="flex flex-col gap-2 max-h-48 overflow-y-auto">
                    {inlineReceiptFiles.map((fileItem, idx) => (
                      <div
                        key={`${fileItem.name}-${idx}`}
                        className="flex items-center gap-3 rounded-lg border border-outline bg-background p-2 text-xs"
                      >
                        {String(fileItem.url).startsWith('data:application/pdf') ? (
                          <Receipt className="size-5 text-primary shrink-0" aria-hidden="true" />
                        ) : (
                          <img
                            src={fileItem.url}
                            alt={fileItem.name || 'Selected receipt preview'}
                            className="h-12 w-16 rounded-md object-cover border border-outline shrink-0"
                          />
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="font-medium text-on-surface truncate">
                            {fileItem.name || `Receipt ${idx + 1}`}
                          </p>
                          <p className="text-on-surface-variant">Ready to upload</p>
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={`Remove ${fileItem.name || `receipt ${idx + 1}`}`}
                          onClick={() =>
                            setInlineReceiptFiles((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="size-8 shrink-0 text-on-surface-variant hover:text-destructive"
                        >
                          <Trash2 className="size-3.5" aria-hidden="true" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <DialogFooter className="gap-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={inlineUploading}
                  onClick={() => setUploadModalTarget(null)}
                  className="min-h-11"
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  disabled={
                    inlineUploading || !inlineReceiptRef.trim() || inlineReceiptFiles.length === 0
                  }
                  onClick={() =>
                    uploadModalTarget &&
                    handleSubmitInlineReceipt(
                      uploadModalTarget.inquiry,
                      uploadModalTarget.invoiceNo,
                      uploadModalTarget.amountDue,
                      uploadModalTarget.txKey
                    )
                  }
                  className="min-h-11 gap-2"
                >
                  {inlineUploading ? (
                    <Spinner className="size-4" />
                  ) : (
                    <Upload className="size-4" aria-hidden="true" />
                  )}
                  <span>{inlineUploading ? 'Uploading...' : 'Submit Payment Receipts'}</span>
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          {/* Request Refund Modal */}
          <Dialog
            open={Boolean(refundModalTarget)}
            onOpenChange={(open) => {
              if (!open) {
                setRefundModalTarget(null);
                setRefundError('');
              }
            }}
          >
            <DialogContent
              data-testid="client-refund-modal"
              className="w-11/12 max-w-lg bg-surface border border-outline"
            >
              <DialogHeader>
                <DialogTitle className="text-lg font-semibold text-on-surface">
                  Request Refund
                </DialogTitle>
                <DialogDescription className="text-xs text-on-surface-variant">
                  Submit a refund request for {refundModalTarget?.stageLabel || 'this transaction'}. Sales Admin will review and process approved refunds within 15–30 business days.
                </DialogDescription>
              </DialogHeader>
              <div className="flex flex-col gap-3.5 py-1">
                {refundError && (
                  <Alert variant="destructive">
                    <AlertDescription className="text-xs">{refundError}</AlertDescription>
                  </Alert>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="client-refund-amount" className="text-xs font-medium">
                      Refund Amount (PHP)
                    </Label>
                    <Input
                      id="client-refund-amount"
                      type="number"
                      min="1"
                      step="any"
                      value={refundAmount}
                      onChange={(e) => setRefundAmount(e.target.value)}
                      className="h-11 bg-background border-outline text-sm tabular-nums"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="client-refund-method" className="text-xs font-medium">
                      Payout Channel
                    </Label>
                    <NativeSelect
                      id="client-refund-method"
                      value={refundPayoutMethod}
                      onChange={(e) => setRefundPayoutMethod(e.target.value)}
                      className="h-11 bg-background border-outline text-sm"
                    >
                      <NativeSelectOption value="Bank Transfer">Bank Transfer</NativeSelectOption>
                      <NativeSelectOption value="GCash">GCash</NativeSelectOption>
                      <NativeSelectOption value="Maya">Maya</NativeSelectOption>
                    </NativeSelect>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="client-refund-acct-name" className="text-xs font-medium">
                      Account Name
                    </Label>
                    <Input
                      id="client-refund-acct-name"
                      value={refundAccountName}
                      onChange={(e) => setRefundAccountName(e.target.value)}
                      placeholder="Full account holder name"
                      className="h-11 bg-background border-outline text-sm"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="client-refund-acct-no" className="text-xs font-medium">
                      Account Number
                    </Label>
                    <Input
                      id="client-refund-acct-no"
                      value={refundAccountNumber}
                      onChange={(e) => setRefundAccountNumber(e.target.value)}
                      placeholder="Bank or e-wallet number"
                      className="h-11 bg-background border-outline text-sm tabular-nums"
                    />
                  </div>
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="client-refund-reason" className="text-xs font-medium">
                    Reason for Refund Request
                  </Label>
                  <Textarea
                    id="client-refund-reason"
                    value={refundReason}
                    onChange={(e) => setRefundReason(e.target.value)}
                    placeholder="Explain why you are requesting a refund (e.g. duplicate payment, unit unavailable)..."
                    rows={3}
                    className="bg-background border-outline text-sm"
                  />
                </div>
              </div>
              <DialogFooter className="gap-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={refundSubmitting}
                  onClick={() => setRefundModalTarget(null)}
                  className="min-h-11"
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  disabled={refundSubmitting}
                  onClick={handleSubmitRefundRequest}
                  className="min-h-11 gap-2"
                >
                  {refundSubmitting && <Spinner className="size-4" />}
                  <span>{refundSubmitting ? 'Submitting...' : 'Submit Refund Request'}</span>
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          {/* Full-Size Receipt Preview Modal */}
          <Dialog
            open={Boolean(previewReceipt)}
            onOpenChange={(open) => {
              if (!open) setPreviewReceipt(null);
            }}
          >
            <DialogContent
              data-testid="client-receipt-preview-modal"
              className="w-11/12 max-w-2xl max-h-[90svh] flex flex-col bg-surface border border-outline"
            >
              <DialogHeader>
                <DialogTitle className="text-base font-semibold text-on-surface truncate">
                  {previewReceipt?.name || 'Uploaded Payment Receipt'}
                </DialogTitle>
                {previewReceipt?.referenceNo && (
                  <DialogDescription className="text-xs text-on-surface-variant tabular-nums">
                    Reference No: {previewReceipt.referenceNo}
                  </DialogDescription>
                )}
              </DialogHeader>
              <div className="flex-1 min-h-0 overflow-auto rounded-lg border border-outline bg-background p-2">
                {previewReceipt?.url &&
                  (String(previewReceipt.url).startsWith('data:application/pdf') ? (
                    <iframe
                      title="Uploaded payment receipt PDF"
                      src={previewReceipt.url}
                      className="w-full h-[65svh] rounded-md bg-surface"
                    />
                  ) : (
                    <img
                      src={previewReceipt.url}
                      alt={previewReceipt.name || 'Uploaded payment receipt'}
                      className="w-full max-h-[65svh] object-contain mx-auto rounded-md"
                    />
                  ))}
              </div>
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setPreviewReceipt(null)}
                  className="min-h-11"
                >
                  Close
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          {/* Review & Edit Rejected Form Modal (Client) */}
          <UnifiedInquiryFormModal
            open={Boolean(editRejectedFormTarget)}
            onOpenChange={(open) => {
              if (!open) setEditRejectedFormTarget(null);
            }}
            mode="client"
            readOnly={false}
            formType="reservation"
            formCard={editRejectedFormTarget?.formCard || null}
            inquiry={editRejectedFormTarget?.inquiry || null}
            properties={propertiesList}
            onSubmitForm={async ({ formId, formType, formStatus, formData, summaryText }) => {
              const targetInq = editRejectedFormTarget?.inquiry;
              if (targetInq?.id && inquiryService.addMessage) {
                const reqId = `resub-${formId}-${Date.now()}`;
                await inquiryService.addMessage(targetInq.id, summaryText, reqId, [
                  {
                    type: 'inquiry_form_submission',
                    id: `sub-${formId}-${Date.now()}`,
                    formId,
                    formType,
                    formStatus: formStatus || 'pending_review',
                    formData,
                  },
                ]);
              }
              setEditRejectedFormTarget(null);
              await loadData();
            }}
          />
        </>
      )}
    </PageContainer>
  );
}

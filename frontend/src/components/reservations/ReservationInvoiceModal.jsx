import React, { useEffect, useRef, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  ExternalLink,
  FileText,
  Loader2,
  MapPin,
  Printer,
  Receipt,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { TRANSACTION_REFUND_POLICY } from '@/data/legalDocuments';
import { inquiryService } from '@/services/inquiryService';
import propertyService from '@/services/propertyService';

const GENERIC_PROPERTY_TITLES = new Set([
  '',
  'estate portfolio asset',
  'property reservation',
  'selected property',
  'listed property',
]);

function isGenericPropertyTitle(title) {
  return GENERIC_PROPERTY_TITLES.has(String(title || '').trim().toLowerCase());
}

/**
 * Extracts the latest reservation invoice & property metadata from an inquiry's
 * messages (reservation_invoice / inquiry_form_approval / inquiry_form_submission /
 * reservation_invoice_receipt) and merges with inquiry.reservationKyc.
 */
export function extractReservationInvoice(inquiry = null) {
  if (!inquiry) return null;
  const kyc = inquiry.reservationKyc || {};
  const messages = Array.isArray(inquiry.messages) ? inquiry.messages : [];

  let chatInvoice = null;
  let chatReceipt = null;
  let chatFormData = null;

  for (const msg of messages) {
    const atts = Array.isArray(msg?.attachments) ? msg.attachments : [];
    for (const att of atts) {
      if (att?.type === 'reservation_invoice') {
        chatInvoice = att;
      } else if (att?.type === 'reservation_invoice_receipt') {
        chatReceipt = att;
      } else if (
        (att?.type === 'inquiry_form_approval' || att?.type === 'inquiry_form_submission') &&
        att?.formType === 'reservation' &&
        att?.formData
      ) {
        chatFormData = { ...(chatFormData || {}), ...att.formData };
        if (att.formData.invoice) {
          chatInvoice = { ...(chatInvoice || {}), ...att.formData.invoice };
        }
      }
    }
  }

  const amountCandidates = [
    chatInvoice?.amount,
    chatFormData?.invoice?.amount,
    chatFormData?.reservationKyc?.reservationFeeAmount,
    kyc?.reservationFeeAmount,
    kyc?.reservation_fee_amount,
    chatReceipt?.amount,
  ];
  const resolvedAmount =
    amountCandidates.map((v) => Number(v || 0)).find((n) => Number.isFinite(n) && n > 0) || 0;

  const invoiceNumber =
    chatInvoice?.invoiceNumber ||
    chatFormData?.invoice?.invoiceNumber ||
    kyc?.invoiceNumber ||
    kyc?.invoice_number ||
    chatReceipt?.invoiceNumber ||
    '';

  const instructions =
    chatInvoice?.instructions ||
    chatFormData?.invoice?.instructions ||
    kyc?.invoiceInstructions ||
    kyc?.invoice_instructions ||
    '';

  const propertyId =
    chatInvoice?.propertyId ||
    chatFormData?.targetPropertyId ||
    inquiry?.property_id ||
    inquiry?.propertyId ||
    '';

  const rawTitleCandidates = [
    chatInvoice?.propertyTitle,
    chatFormData?.propertyTitle,
    chatFormData?.targetReference,
    inquiry?.property_title,
    inquiry?.propertyTitle,
  ];
  const propertyTitle =
    rawTitleCandidates.find((t) => t && !isGenericPropertyTitle(t)) ||
    rawTitleCandidates.find(Boolean) ||
    '';

  const rawPriceCandidates = [
    chatInvoice?.propertyPrice,
    chatFormData?.propertyPrice,
    inquiry?.property_price,
    inquiry?.propertyPrice,
  ];
  const propertyPrice =
    rawPriceCandidates.find(
      (p) => p && String(p).trim().toLowerCase() !== 'price upon request'
    ) ||
    rawPriceCandidates.find(Boolean) ||
    '';

  const propertyLocation =
    chatInvoice?.propertyLocation ||
    chatFormData?.propertyLocation ||
    chatFormData?.location ||
    inquiry?.property_location ||
    inquiry?.propertyLocation ||
    inquiry?.location ||
    '';

  const propertyImage =
    chatInvoice?.propertyImage ||
    chatFormData?.propertyImage ||
    inquiry?.property_image ||
    inquiry?.propertyImage ||
    inquiry?.property_thumbnail ||
    '';

  const hasAnyInvoiceData = Boolean(
    chatInvoice || invoiceNumber || resolvedAmount > 0 || instructions
  );
  if (!hasAnyInvoiceData) return null;

  return {
    invoiceNumber,
    amount: resolvedAmount,
    instructions,
    issuedAt: chatInvoice?.issuedAt || kyc?.submittedAt || inquiry?.updated_at || '',
    buyerName: chatInvoice?.buyerName || '',
    propertyId,
    propertyTitle,
    propertyPrice,
    propertyLocation,
    propertyImage,
    paymentReferenceNo:
      chatReceipt?.paymentReferenceNo || kyc?.paymentReferenceNo || kyc?.payment_reference_no || '',
    proofOfPaymentUrl:
      chatReceipt?.proofOfPaymentUrl || kyc?.proofOfPaymentUrl || kyc?.proof_of_payment_url || '',
    proofOfPaymentName:
      chatReceipt?.proofOfPaymentName || kyc?.proofOfPaymentName || kyc?.proof_of_payment_name || '',
  };
}

function formatPhp(val) {
  const num = Number(val || 0);
  if (!Number.isFinite(num) || num <= 0) return '—';
  return `₱${num.toLocaleString('en-PH', { maximumFractionDigits: 2 })}`;
}

function formatDateTime(iso) {
  if (!iso) return '—';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '—';
  return dt.toLocaleString('en-PH', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function TransactionPolicyModal({
  open = false,
  onOpenChange,
  onAgree,
  policy = null,
}) {
  const activePolicy = policy || {
    title: TRANSACTION_REFUND_POLICY.title,
    lastUpdated: TRANSACTION_REFUND_POLICY.lastUpdated,
    noticeTitle: TRANSACTION_REFUND_POLICY.noticeTitle,
    noticeBody: TRANSACTION_REFUND_POLICY.noticeBody,
    sections: TRANSACTION_REFUND_POLICY.sections.map((s) => ({
      id: s.id,
      title: s.title,
      paragraphs: s.paragraphs || [],
      bullets: s.bullets || [],
    })),
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        data-lenis-prevent="true"
        className="w-11/12 max-w-2xl max-h-[85svh] p-0 gap-0 flex flex-col overflow-hidden bg-surface border border-outline"
      >
        <DialogHeader className="px-6 sm:px-8 py-5 border-b border-outline bg-surface shrink-0">
          <div className="flex items-start gap-3 pr-8 text-left">
            <div className="size-9 rounded-lg bg-teal-100 text-primary flex items-center justify-center shrink-0 mt-0.5">
              <ShieldCheck className="size-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <DialogTitle className="text-lg font-bold tracking-tight text-on-surface">
                {activePolicy.title}
              </DialogTitle>
              <DialogDescription className="text-xs text-on-surface-variant mt-0.5">
                Human Shelter Realty Corp. · Updated {activePolicy.lastUpdated}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div
          data-lenis-prevent="true"
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain custom-scrollbar px-6 sm:px-8 py-6"
        >
          <div className="max-w-[62ch] flex flex-col gap-6">
            {activePolicy.noticeBody && (
              <div className="border-l-2 border-primary bg-background px-4 py-3 flex flex-col gap-1">
                <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                  {activePolicy.noticeTitle || 'Important Notice'}
                </p>
                <p className="text-sm text-on-surface leading-relaxed">
                  {activePolicy.noticeBody}
                </p>
              </div>
            )}

            <div className="flex flex-col divide-y divide-outline">
              {(activePolicy.sections || []).map((section, sIdx) => {
                const bodyLines = section.body
                  ? String(section.body)
                      .split('\n')
                      .map((l) => l.trim())
                      .filter(Boolean)
                  : [];
                const paragraphs = Array.isArray(section.paragraphs)
                  ? section.paragraphs
                  : bodyLines.filter((l) => !l.startsWith('•') && !l.startsWith('- '));
                const bullets = Array.isArray(section.bullets)
                  ? section.bullets
                  : bodyLines
                      .filter((l) => l.startsWith('•') || l.startsWith('- '))
                      .map((l) => l.replace(/^[•-]\s*/, ''));

                return (
                  <section
                    key={section.id || sIdx}
                    className={`flex flex-col gap-2.5 ${sIdx === 0 ? 'pb-5' : 'py-5'}`}
                  >
                    <div className="flex items-baseline gap-2.5">
                      <span className="text-xs font-semibold text-primary tabular-nums shrink-0">
                        {String(sIdx + 1).padStart(2, '0')}
                      </span>
                      <h3 className="text-sm font-semibold text-on-surface tracking-tight">
                        {section.title}
                      </h3>
                    </div>

                    {paragraphs.map((text, idx) => (
                      <p
                        key={idx}
                        className="text-sm text-on-surface-variant leading-relaxed pl-6"
                      >
                        {text}
                      </p>
                    ))}

                    {bullets.length > 0 && (
                      <ul className="pl-10 list-disc flex flex-col gap-1.5 text-sm text-on-surface-variant leading-relaxed">
                        {bullets.map((item, idx) => (
                          <li key={idx}>{item}</li>
                        ))}
                      </ul>
                    )}
                  </section>
                );
              })}
            </div>
          </div>
        </div>

        <DialogFooter className="px-6 sm:px-8 py-4 border-t border-outline bg-background shrink-0 flex items-center justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange?.(false)}
            className="min-h-11"
          >
            Close
          </Button>
          {typeof onAgree === 'function' && (
            <Button
              type="button"
              onClick={() => {
                onAgree();
                onOpenChange?.(false);
              }}
              className="min-h-11"
            >
              I Agree &amp; Close
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function ReservationInvoiceModal({
  open = false,
  onOpenChange,
  inquiry = null,
  invoice = null,
  kyc = null,
  viewerRole = 'client',
  policy = null,
  initialAgreed = false,
  onReceiptSubmitted,
}) {
  const receiptInputRef = useRef(null);
  const [referenceNo, setReferenceNo] = useState('');
  const [receiptUrl, setReceiptUrl] = useState('');
  const [receiptName, setReceiptName] = useState('');
  const [agreedToPolicy, setAgreedToPolicy] = useState(false);
  const [policyModalOpen, setPolicyModalOpen] = useState(false);
  const [liveProperty, setLiveProperty] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const extractedInvoice = extractReservationInvoice(inquiry);
  const resolvedInvoice = invoice
    ? {
        ...(extractedInvoice || {}),
        ...invoice,
        amount:
          Number(invoice.amount || 0) > 0
            ? Number(invoice.amount)
            : Number(extractedInvoice?.amount || 0),
      }
    : extractedInvoice;

  const resolvedKyc = kyc || inquiry?.reservationKyc || {};
  const invoiceNumber =
    resolvedInvoice?.invoiceNumber ||
    resolvedKyc?.invoiceNumber ||
    resolvedKyc?.paymentReferenceNo ||
    `INV-${new Date().getFullYear()}-${String(inquiry?.id || '000000').slice(0, 6).toUpperCase()}`;
  const amountDue = Number(
    resolvedInvoice?.amount ||
      resolvedKyc?.reservationFeeAmount ||
      resolvedKyc?.reservation_fee_amount ||
      0
  );
  const instructions =
    resolvedInvoice?.instructions || resolvedKyc?.invoiceInstructions || '';
  const issuedAt =
    resolvedInvoice?.issuedAt || resolvedKyc?.submittedAt || inquiry?.updated_at || new Date().toISOString();
  const buyerName =
    resolvedInvoice?.buyerName ||
    [resolvedKyc?.legalFirstName, resolvedKyc?.legalLastName].filter(Boolean).join(' ').trim() ||
    inquiry?.client_name ||
    'Client';
  const propertyId =
    resolvedInvoice?.propertyId || inquiry?.property_id || inquiry?.propertyId || '';

  useEffect(() => {
    if (!open || !propertyId) {
      setLiveProperty(null);
      return;
    }
    const baseTitle = resolvedInvoice?.propertyTitle || inquiry?.property_title || '';
    const baseLocation = resolvedInvoice?.propertyLocation || inquiry?.property_location || '';
    const baseImage = resolvedInvoice?.propertyImage || inquiry?.property_image || '';
    const basePrice = resolvedInvoice?.propertyPrice || inquiry?.property_price || '';
    const needsLookup =
      isGenericPropertyTitle(baseTitle) ||
      !baseLocation ||
      !baseImage ||
      !basePrice ||
      String(basePrice).trim().toLowerCase() === 'price upon request';

    if (!needsLookup || typeof propertyService?.getPropertyById !== 'function') return;

    let active = true;
    propertyService
      .getPropertyById(propertyId, { publicView: 'true' })
      .then((prop) => {
        if (active && prop) setLiveProperty(prop);
      })
      .catch(() => {
        // Ignore lookup error and keep existing invoice metadata
      });
    return () => {
      active = false;
    };
  }, [
    open,
    propertyId,
    resolvedInvoice?.propertyTitle,
    resolvedInvoice?.propertyLocation,
    resolvedInvoice?.propertyImage,
    resolvedInvoice?.propertyPrice,
    inquiry?.property_title,
    inquiry?.property_location,
    inquiry?.property_image,
    inquiry?.property_price,
  ]);

  const livePropPrice =
    liveProperty?.formattedPrice ||
    (liveProperty?.price ? formatPhp(liveProperty.price) : '');
  const livePropLocation =
    typeof liveProperty?.location === 'string'
      ? liveProperty.location
      : [liveProperty?.location?.address, liveProperty?.location?.city]
          .filter(Boolean)
          .join(', ') || liveProperty?.address || '';
  const livePropImage =
    liveProperty?.mainImage ||
    liveProperty?.main_image ||
    (Array.isArray(liveProperty?.images) ? liveProperty.images[0] : '') ||
    '';

  const rawTitle = resolvedInvoice?.propertyTitle || inquiry?.property_title || '';
  const propertyTitle =
    (!isGenericPropertyTitle(rawTitle) ? rawTitle : '') ||
    liveProperty?.title ||
    rawTitle ||
    'Property Reservation';
  const propertyLocation =
    resolvedInvoice?.propertyLocation ||
    inquiry?.property_location ||
    inquiry?.location ||
    livePropLocation ||
    '';
  const rawPrice = resolvedInvoice?.propertyPrice || inquiry?.property_price || '';
  const propertyPrice =
    (rawPrice && String(rawPrice).trim().toLowerCase() !== 'price upon request' ? rawPrice : '') ||
    livePropPrice ||
    rawPrice ||
    '';
  const propertyThumbnail =
    resolvedInvoice?.propertyImage ||
    inquiry?.property_image ||
    inquiry?.property_thumbnail ||
    livePropImage ||
    '';
  const reviewStatus = resolvedKyc?.reviewStatus || invoice?.reviewStatus || 'pending_review';
  const isVerified = reviewStatus === 'approved';
  const isClient = viewerRole === 'client';

  useEffect(() => {
    if (!open) return;
    setReferenceNo(
      invoice?.paymentReferenceNo ||
        resolvedKyc?.paymentReferenceNo ||
        ''
    );
    setReceiptUrl(
      invoice?.proofOfPaymentUrl ||
        resolvedKyc?.proofOfPaymentUrl ||
        ''
    );
    setReceiptName(
      invoice?.proofOfPaymentName ||
        resolvedKyc?.proofOfPaymentName ||
        ''
    );
    setAgreedToPolicy(Boolean(initialAgreed || isVerified || resolvedKyc?.policyAcceptedAt));
    setErrorMsg('');
  }, [
    open,
    initialAgreed,
    isVerified,
    invoice?.paymentReferenceNo,
    invoice?.proofOfPaymentUrl,
    invoice?.proofOfPaymentName,
    resolvedKyc?.paymentReferenceNo,
    resolvedKyc?.proofOfPaymentUrl,
    resolvedKyc?.proofOfPaymentName,
    resolvedKyc?.policyAcceptedAt,
  ]);

  const handleReceiptFile = (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
    if (!allowed.includes(file.type)) {
      setErrorMsg('Please upload a JPG, PNG, WebP, or PDF receipt.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setErrorMsg('Receipt file must be 5 MB or smaller.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      setReceiptUrl(reader.result);
      setReceiptName(file.name);
      setErrorMsg('');
    };
    reader.readAsDataURL(file);
  };

  const handlePrintInvoice = () => {
    if (typeof window === 'undefined') return;
    const printWin = window.open('', '_blank', 'width=800,height=900');
    if (!printWin) {
      window.print();
      return;
    }
    printWin.document.write(`<!doctype html>
<html>
<head>
  <title>Invoice ${invoiceNumber} - Human Shelter Realty</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; color: #111827; padding: 40px; max-width: 720px; margin: 0 auto; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0F766E; padding-bottom: 16px; margin-bottom: 24px; }
    .brand { font-size: 20px; font-weight: 700; color: #0F766E; }
    .sub { font-size: 12px; color: #4B5563; margin-top: 4px; }
    .inv-num { font-size: 16px; font-weight: 700; text-align: right; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 24px; }
    .label { font-size: 11px; text-transform: uppercase; color: #6B7280; letter-spacing: 0.05em; }
    .val { font-size: 14px; font-weight: 600; margin-top: 4px; }
    .amount-box { background: #F0FDFA; border: 1px solid #99F6E4; border-radius: 10px; padding: 16px; display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; }
    .amount { font-size: 22px; font-weight: 700; color: #0F766E; }
    .notes { background: #F9FAFB; border: 1px solid #E5E7EB; border-radius: 8px; padding: 12px; font-size: 13px; white-space: pre-wrap; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">HUMAN SHELTER REALTY</div>
      <div class="sub">Reservation Fee Invoice</div>
    </div>
    <div class="inv-num">${invoiceNumber}<div class="sub">Issued ${formatDateTime(issuedAt)}</div></div>
  </div>
  <div class="grid">
    <div><div class="label">Billed To</div><div class="val">${buyerName}</div></div>
    <div><div class="label">Property</div><div class="val">${propertyTitle}</div></div>
  </div>
  <div class="amount-box">
    <div class="label">Reservation Fee Amount Due</div>
    <div class="amount">${formatPhp(amountDue)}</div>
  </div>
  ${instructions ? `<div class="label" style="margin-bottom:6px;">Payment Note</div><div class="notes">${instructions}</div>` : ''}
</body>
</html>`);
    printWin.document.close();
    printWin.focus();
    printWin.print();
  };

  const handleSubmitProof = async (e) => {
    e.preventDefault();
    if (!referenceNo.trim()) {
      setErrorMsg('Please enter your payment reference number.');
      return;
    }
    if (!receiptUrl) {
      setErrorMsg('Please upload a screenshot or PDF of your payment receipt.');
      return;
    }
    if (isClient && !agreedToPolicy) {
      setErrorMsg('Please confirm that you have read and agree to the Transaction Terms & Refund Policy.');
      return;
    }

    setErrorMsg('');
    setSubmitting(true);
    try {
      const updatedKyc = {
        ...resolvedKyc,
        paymentReferenceNo: referenceNo.trim(),
        reservationFeeAmount: amountDue,
        proofOfPaymentUrl: receiptUrl,
        proofOfPaymentName: receiptName || 'receipt.jpg',
      };

      if (inquiry?.id && inquiryService.saveReservationKyc) {
        try {
          await inquiryService.saveReservationKyc(inquiry.id, updatedKyc);
        } catch {
          // Proceed with chat/local update even if KYC row requires additional fields
        }
      }

      await onReceiptSubmitted?.({
        invoiceNumber,
        amount: amountDue,
        paymentReferenceNo: referenceNo.trim(),
        proofOfPaymentUrl: receiptUrl,
        proofOfPaymentName: receiptName || 'receipt.jpg',
        uploadedAt: new Date().toISOString(),
      });

      toast.success('Payment proof submitted for Sales Admin verification.');
      onOpenChange?.(false);
    } catch (err) {
      setErrorMsg(
        err?.response?.data?.error || err?.message || 'Unable to submit payment proof.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const hasReceipt = Boolean(receiptUrl);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        data-lenis-prevent="true"
        className="w-11/12 max-w-2xl max-h-[90svh] p-0 gap-0 flex flex-col overflow-hidden bg-surface border border-outline"
      >
        <DialogHeader className="px-6 py-4 border-b border-outline bg-surface shrink-0">
          <div className="flex items-center justify-between gap-3 pr-8">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="size-9 rounded-lg bg-teal-100 text-primary flex items-center justify-center shrink-0">
                <Receipt className="size-4" aria-hidden="true" />
              </div>
              <div className="min-w-0 text-left">
                <DialogTitle className="text-lg font-bold text-on-surface truncate">
                  Reservation Invoice
                </DialogTitle>
                <DialogDescription className="text-xs text-on-surface-variant tabular-nums">
                  {invoiceNumber} · Issued {formatDateTime(issuedAt)}
                </DialogDescription>
              </div>
            </div>
            <Badge
              variant="outline"
              className={
                isVerified
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200 shrink-0'
                  : hasReceipt
                    ? 'bg-blue-50 text-blue-700 border-blue-200 shrink-0'
                    : 'bg-amber-50 text-amber-800 border-amber-200 shrink-0'
              }
            >
              {isVerified
                ? 'Verified'
                : hasReceipt
                  ? 'Receipt Uploaded'
                  : 'Awaiting Payment'}
            </Badge>
          </div>
        </DialogHeader>

        <div
          data-lenis-prevent="true"
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain custom-scrollbar p-6 flex flex-col gap-5"
        >
          {/* Printable Invoice Card */}
          <div className="rounded-xl border border-outline bg-background p-5 flex flex-col gap-4">
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <div>
                <p className="text-sm font-bold uppercase tracking-wide text-primary">
                  Human Shelter Realty
                </p>
                <p className="text-xs text-on-surface-variant">
                  Official Reservation Fee Invoice
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handlePrintInvoice}
                className="min-h-9 gap-1.5 text-xs"
              >
                <Printer className="size-3.5" aria-hidden="true" />
                <span>Print or Save PDF</span>
              </Button>
            </div>

            <Separator />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div>
                <span className="text-xs text-on-surface-variant block">Billed To</span>
                <span className="font-semibold text-on-surface">{buyerName}</span>
              </div>
              <div>
                <span className="text-xs text-on-surface-variant block">Invoice Reference</span>
                <span className="font-semibold text-on-surface tabular-nums">{invoiceNumber}</span>
              </div>
            </div>

            {/* Selected Property Card */}
            <div className="rounded-xl border border-outline bg-surface p-3 flex items-center gap-3">
              {propertyThumbnail ? (
                <img
                  src={propertyThumbnail}
                  alt={propertyTitle}
                  className="size-16 rounded-lg object-cover border border-outline shrink-0"
                />
              ) : (
                <div className="size-16 rounded-lg bg-surface-variant border border-outline flex items-center justify-center text-primary shrink-0">
                  <Building2 className="size-6" aria-hidden="true" />
                </div>
              )}
              <div className="min-w-0 flex-1 flex flex-col gap-0.5">
                <span className="text-sm font-semibold text-on-surface truncate">
                  {propertyTitle}
                </span>
                {propertyLocation && (
                  <span className="inline-flex items-center gap-1 text-xs text-on-surface-variant truncate">
                    <MapPin className="size-3 shrink-0" aria-hidden="true" />
                    <span className="truncate">{propertyLocation}</span>
                  </span>
                )}
                {propertyPrice && (
                  <span className="text-xs font-bold text-primary tabular-nums">
                    {propertyPrice}
                  </span>
                )}
              </div>
              {propertyId && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  asChild
                  className="min-h-10 shrink-0 gap-1 text-xs"
                >
                  <a
                    href={`/properties/${propertyId}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <span>View</span>
                    <ExternalLink className="size-3" aria-hidden="true" />
                  </a>
                </Button>
              )}
            </div>

            <div className="rounded-lg border border-primary/25 bg-teal-50/70 px-4 py-3 flex items-center justify-between gap-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                Amount Due
              </span>
              <span className="text-xl font-bold text-primary tabular-nums">
                {formatPhp(amountDue)}
              </span>
            </div>

            {instructions && (
              <div className="rounded-lg border border-outline bg-surface p-3 text-xs text-on-surface-variant whitespace-pre-wrap">
                <p className="font-semibold text-on-surface mb-1">Payment Note</p>
                {instructions}
              </div>
            )}
          </div>

          {/* Verified Stamp */}
          {isVerified && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 p-4 flex flex-col gap-2 text-xs">
              <div className="flex items-center gap-2 font-semibold text-emerald-900">
                <CheckCircle2 className="size-4 text-emerald-700 shrink-0" aria-hidden="true" />
                <span>
                  Verified by {resolvedKyc?.reviewedByName || 'Sales Admin'}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-emerald-950">
                <div>
                  <span className="text-emerald-800/80 block">Reference Number</span>
                  <span className="font-semibold tabular-nums">
                    {referenceNo || invoiceNumber}
                  </span>
                </div>
                <div>
                  <span className="text-emerald-800/80 block">Amount Transacted</span>
                  <span className="font-semibold tabular-nums">{formatPhp(amountDue)}</span>
                </div>
                <div>
                  <span className="text-emerald-800/80 block">Verified Date &amp; Time</span>
                  <span className="font-semibold tabular-nums">
                    {formatDateTime(resolvedKyc?.reviewedAt)}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Client Payment Proof Upload / Read-only Preview */}
          <form id="invoice-receipt-form" onSubmit={handleSubmitProof} className="flex flex-col gap-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
              {isClient && !isVerified
                ? 'Upload Payment Proof'
                : 'Uploaded Payment Proof'}
            </p>

            {errorMsg && (
              <Alert variant="destructive">
                <AlertDescription className="text-xs">{errorMsg}</AlertDescription>
              </Alert>
            )}

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="invoice-payment-ref" className="text-sm font-medium">
                Payment Reference Number
              </Label>
              <Input
                id="invoice-payment-ref"
                value={referenceNo}
                onChange={(e) => setReferenceNo(e.target.value)}
                placeholder="Enter bank transfer, GCash, or check reference number"
                disabled={!isClient || isVerified || submitting}
                className="h-10 text-sm tabular-nums"
              />
            </div>

            <Input
              ref={receiptInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              onChange={handleReceiptFile}
              className="sr-only"
            />

            {receiptUrl ? (
              <div className="rounded-xl border border-outline bg-background p-3 flex flex-col gap-3">
                {String(receiptUrl).startsWith('data:application/pdf') ? (
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center gap-2 text-xs text-on-surface">
                      <FileText className="size-4 text-primary shrink-0" />
                      <span className="truncate font-medium">
                        {receiptName || 'Payment Receipt.pdf'}
                      </span>
                    </div>
                    <iframe
                      title="Payment receipt PDF"
                      src={receiptUrl}
                      className="w-full h-56 rounded-lg border border-outline bg-surface"
                    />
                  </div>
                ) : (
                  <img
                    src={receiptUrl}
                    alt={receiptName || 'Payment receipt screenshot'}
                    className="max-h-56 w-full object-contain rounded-lg border border-outline bg-surface"
                  />
                )}

                {isClient && !isVerified && (
                  <div className="flex items-center justify-end gap-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setReceiptUrl('');
                        setReceiptName('');
                      }}
                      className="min-h-10 gap-1.5 text-xs text-destructive"
                    >
                      <Trash2 className="size-3.5" />
                      <span>Remove</span>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => receiptInputRef.current?.click()}
                      className="min-h-10 gap-1.5 text-xs"
                    >
                      <Upload className="size-3.5" />
                      <span>Replace Receipt</span>
                    </Button>
                  </div>
                )}
              </div>
            ) : isClient && !isVerified ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => receiptInputRef.current?.click()}
                className="w-full min-h-11 gap-2 border-dashed"
              >
                <Upload className="size-4 text-primary" />
                <span>Upload Receipt Screenshot</span>
              </Button>
            ) : (
              <p className="text-xs text-on-surface-variant">
                Client has not uploaded a payment receipt yet.
              </p>
            )}
            {isClient && !isVerified && (
              <div className="rounded-xl border border-outline bg-background p-3.5 flex items-start gap-3">
                <Checkbox
                  id="invoice-policy-agreement"
                  checked={agreedToPolicy}
                  onCheckedChange={(checked) => {
                    setAgreedToPolicy(Boolean(checked));
                    if (checked) setErrorMsg('');
                  }}
                  disabled={submitting}
                  className="mt-0.5"
                />
                <Label
                  htmlFor="invoice-policy-agreement"
                  className="text-xs text-on-surface-variant leading-relaxed font-normal cursor-pointer"
                >
                  I have read and agree to the{' '}
                  <Button
                    type="button"
                    variant="link"
                    onClick={() => setPolicyModalOpen(true)}
                    className="h-auto p-0 text-xs font-semibold text-primary underline underline-offset-2 hover:text-primary-hover"
                  >
                    Transaction Terms &amp; Refund Policy
                  </Button>
                  .
                </Label>
              </div>
            )}
          </form>
        </div>

        <DialogFooter className="px-6 py-4 border-t border-outline bg-background shrink-0 flex items-center justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange?.(false)}
            disabled={submitting}
            className="min-h-11"
          >
            Close
          </Button>
          {isClient && !isVerified && (
            <Button
              type="submit"
              form="invoice-receipt-form"
              disabled={submitting || !agreedToPolicy}
              className="min-h-11"
            >
              {submitting ? (
                <Loader2 className="size-4 mr-1.5 motion-safe:animate-spin" />
              ) : (
                <Upload className="size-4 mr-1.5" />
              )}
              <span>Submit Payment Proof</span>
            </Button>
          )}
        </DialogFooter>
      </DialogContent>

      <TransactionPolicyModal
        open={policyModalOpen}
        onOpenChange={setPolicyModalOpen}
        policy={policy}
        onAgree={() => {
          setAgreedToPolicy(true);
          setErrorMsg('');
        }}
      />
    </Dialog>
  );
}

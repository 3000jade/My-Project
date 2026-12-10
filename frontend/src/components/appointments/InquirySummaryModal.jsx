import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, ExternalLink, Printer, ShieldCheck, UserRound } from 'lucide-react';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { inquiryService } from '@/services/inquiryService';
import {
  buildInquirySummary,
  printInquirySummaryPdf,
} from '@/utils/appointmentHelpers';

const SOURCE_OPTIONS = [
  'Website',
  'Social Media',
  'Walk-In',
  'Direct Referral',
];
const STATUS_OPTIONS = [
  'New',
  'Contacted',
  'Scheduled for Viewing',
  'Endorsed to Developer',
];
const NATIONALITY_OPTIONS = ['Filipino', 'Dual Citizen', 'Foreign National'];
const CIVIL_STATUS_OPTIONS = ['Single', 'Married'];
const BUYER_CLASS_OPTIONS = [
  'Direct Buyer',
  'Representing a Buyer (SPA)',
  'Co-Broker or Referring Agent',
];
const NATURE_OPTIONS = [
  'Request for Sample Computation',
  'Schedule a Site Viewing',
  'Check Unit Availability',
  'Financing & Payment Terms',
  'Submit a Formal Offer',
];
const TIMELINE_OPTIONS = [
  'Immediate (Within 30 days)',
  '1–3 Months',
  '3–6 Months',
  'Just Browsing',
];
const FINANCING_OPTIONS = [
  'Spot Cash',
  'Deferred Cash',
  'Bank Financing',
  'Pag-IBIG Housing Loan',
  'In-House Financing',
];

function isOptionSelected(option, selected) {
  const values = Array.isArray(selected) ? selected : [selected];
  const normOpt = String(option || '').toLowerCase();
  return values.some((val) => {
    const normVal = String(val || '').toLowerCase();
    return normVal === normOpt || (normVal && (normVal.startsWith(normOpt) || normOpt.startsWith(normVal)));
  });
}

function CheckboxGroup({ options, selected }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {options.map((opt) => {
        const isChecked = isOptionSelected(opt, selected);
        return (
          <span
            key={opt}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs transition-colors ${
              isChecked
                ? 'border-primary bg-primary/10 text-primary font-semibold'
                : 'border-outline bg-surface text-on-surface-variant'
            }`}
          >
            <span
              className={`size-3.5 rounded-sm border inline-flex items-center justify-center shrink-0 ${
                isChecked
                  ? 'bg-primary border-primary text-white'
                  : 'border-outline bg-surface'
              }`}
              aria-hidden="true"
            >
              {isChecked && <Check className="size-2.5 text-white stroke-[3]" />}
            </span>
            <span>{opt}</span>
          </span>
        );
      })}
    </div>
  );
}

function FormField({ label, value, tabular = false, fullWidth = false, children }) {
  return (
    <div className={`flex flex-col gap-1.5 min-w-0 ${fullWidth ? 'sm:col-span-2' : ''}`}>
      <span className="text-xs font-medium text-on-surface-variant">{label}</span>
      {children ? (
        children
      ) : (
        <div
          className={`min-h-10 rounded-lg border border-outline bg-background px-3.5 py-2 text-sm font-medium text-on-surface flex items-center ${
            tabular ? 'tabular-nums' : ''
          }`}
        >
          <span className="break-words">{value || '—'}</span>
        </div>
      )}
    </div>
  );
}

function FormSection({ title, first = false, testId, children }) {
  return (
    <section
      data-testid={testId}
      className={`flex flex-col gap-4 ${first ? '' : 'border-t border-outline pt-6'}`}
    >
      <h3 className="text-sm font-semibold text-on-surface tracking-tight">{title}</h3>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">{children}</div>
    </section>
  );
}

export default function InquirySummaryModal({
  appointment = null,
  role = 'broker',
  open = false,
  onOpenChange,
  formOverrides = null,
}) {
  const [linkedInquiry, setLinkedInquiry] = useState(null);

  useEffect(() => {
    let active = true;
    if (!open || !appointment?.inquiry_id) {
      setLinkedInquiry(null);
      return;
    }
    inquiryService
      .getInquiryById(appointment.inquiry_id)
      .then((inq) => {
        if (active) setLinkedInquiry(inq);
      })
      .catch(() => {
        if (active) setLinkedInquiry(null);
      });
    return () => {
      active = false;
    };
  }, [open, appointment?.inquiry_id]);

  if (!appointment) return null;

  const baseSummary = buildInquirySummary(appointment, linkedInquiry);
  const summary = formOverrides
    ? {
        ...baseSummary,
        client: { ...(baseSummary.client || {}), ...(formOverrides.client || {}) },
        property: { ...(baseSummary.property || {}), ...(formOverrides.property || {}) },
        reservationKyc: formOverrides.reservationKyc || baseSummary.reservationKyc || null,
      }
    : baseSummary;
  const intake = summary.intake || {};
  const cli = summary.client || {};
  const prop = summary.property || {};
  const comp = summary.compliance || {};
  const kyc = summary.reservationKyc || null;

  const inquiryPath =
    role === 'client'
      ? `/client/inquiries/${summary.inquiry_id}`
      : role === 'agent'
        ? `/agent/inquiries/${summary.inquiry_id}`
        : `/broker/inquiries/${summary.inquiry_id}`;

  const handlePrintA4 = () => {
    const ok = printInquirySummaryPdf(appointment, summary);
    if (!ok) {
      toast.error('Please allow pop-ups in your browser to print or save the A4 PDF.');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-11/12 max-w-3xl max-h-svh overflow-y-auto bg-surface p-0 gap-0 rounded-xl border border-outline">
        <DialogHeader className="px-6 pt-6 pb-4 border-b border-outline">
          <div className="flex items-start justify-between gap-3 pr-8 flex-wrap">
            <div className="flex items-center gap-3 min-w-0">
              <span
                className="size-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0"
                aria-hidden="true"
              >
                <UserRound className="size-5" />
              </span>
              <div className="min-w-0">
                <DialogTitle className="text-lg font-bold text-on-surface tracking-tight truncate">
                  {cli.full_name || 'Client Details'}
                </DialogTitle>
                <p className="text-xs text-on-surface-variant tabular-nums mt-0.5">
                  {intake.ticket_no} · {intake.submitted_datetime}
                </p>
              </div>
            </div>
            {intake.inquiry_status && (
              <Badge
                variant="outline"
                className="text-xs font-medium bg-primary/10 text-primary border-primary/25 normal-case tracking-normal shrink-0"
              >
                {intake.inquiry_status}
              </Badge>
            )}
          </div>
        </DialogHeader>

        <div data-testid="a4-summary-sheet" className="px-6 py-6 flex flex-col gap-6">
          <FormSection title="Client Details" first>
            <FormField label="Full Name" value={cli.full_name} />
            <FormField label="Current City" value={cli.current_city} />
            <FormField label="Mobile Number" value={cli.mobile} tabular />
            <FormField label="Email Address" value={cli.email} />
            <FormField label="Nationality">
              <CheckboxGroup options={NATIONALITY_OPTIONS} selected={cli.nationality} />
            </FormField>
            <FormField label="Civil Status">
              <CheckboxGroup options={CIVIL_STATUS_OPTIONS} selected={cli.civil_status} />
            </FormField>
            <FormField label="Buyer Classification" fullWidth>
              <CheckboxGroup options={BUYER_CLASS_OPTIONS} selected={cli.buyer_classification} />
            </FormField>
          </FormSection>

          <FormSection title="Property & Transaction Preferences">
            <FormField label="Target Property" value={prop.target_reference} />
            <FormField label="Property Location" value={prop.location} />
            <FormField label="Preferred Unit Specs" value={prop.preferred_specs} tabular />
            <FormField label="Estimated Budget Range" value={prop.budget_range} tabular />
            <FormField label="Nature of Inquiry" fullWidth>
              <CheckboxGroup options={NATURE_OPTIONS} selected={prop.nature_of_inquiry} />
            </FormField>
            <FormField label="Target Purchase Timeline" fullWidth>
              <CheckboxGroup options={TIMELINE_OPTIONS} selected={prop.purchase_timeline} />
            </FormField>
            <FormField label="Preferred Financing Mode" fullWidth>
              <CheckboxGroup options={FINANCING_OPTIONS} selected={prop.financing_mode} />
            </FormField>
            <FormField label="Client Message" fullWidth>
              <div className="rounded-lg border border-outline bg-background px-3.5 py-2.5 text-sm text-on-surface leading-relaxed">
                {prop.client_message || '—'}
              </div>
            </FormField>
          </FormSection>

          <FormSection title="Intake Tracking">
            <FormField label="Inquiry Reference" value={intake.ticket_no} tabular />
            <FormField label="Date Submitted" value={intake.submitted_datetime} tabular />
            <FormField label="Assigned Practitioner" value={intake.assigned_practitioner} fullWidth />
            <FormField label="Submission Source" fullWidth>
              <CheckboxGroup options={SOURCE_OPTIONS} selected={intake.source_channel} />
            </FormField>
            <FormField label="Inquiry Status" fullWidth>
              <CheckboxGroup options={STATUS_OPTIONS} selected={intake.inquiry_status} />
            </FormField>
          </FormSection>

          <FormSection title="Compliance & Acknowledgment">
            <div className="sm:col-span-2 rounded-lg border border-outline bg-background p-3.5 flex items-start gap-2.5 text-xs text-on-surface-variant leading-relaxed">
              <ShieldCheck className="size-4 text-primary shrink-0 mt-0.5" aria-hidden="true" />
              <p>
                <strong className="text-on-surface">Data Privacy Consent (RA 10173):</strong> The
                client agreed to the collection and processing of personal data by Human Shelter
                Realty for responding to this inquiry, providing computations, and coordinating
                property viewings.
              </p>
            </div>
            <FormField
              label="Client Confirmation"
              value={[cli.full_name, comp.client_confirmation].filter(Boolean).join(' · ')}
              tabular
            />
            <FormField
              label="Brokerage Receipt"
              value={[comp.received_by, comp.received_datetime].filter(Boolean).join(' · ')}
              tabular
            />
          </FormSection>

          {kyc && (kyc.legalFirstName || kyc.tin || kyc.govIdNumber1) && (
            <FormSection
              title="Reservation & KYC Details"
              testId="summary-stage3-kyc-section"
            >
              <FormField
                label="Full Legal Name"
                value={[kyc.legalFirstName, kyc.legalMiddleName, kyc.legalLastName, kyc.suffix]
                  .filter(Boolean)
                  .join(' ')}
              />
              <FormField
                label="Date & Place of Birth"
                value={[kyc.dateOfBirth, kyc.placeOfBirth].filter(Boolean).join(' · ')}
                tabular
              />
              <FormField
                label="Citizenship & Civil Status"
                value={
                  [kyc.nationality, kyc.civilStatus].filter(Boolean).join(' · ') +
                  (kyc.civilStatus === 'Married' && kyc.spouseFullName
                    ? ` (Spouse: ${kyc.spouseFullName})`
                    : '')
                }
              />
              <FormField label="Tax Identification Number (TIN)" value={kyc.tin} tabular />
              <FormField
                label="Government ID 1"
                value={[kyc.govIdType1, kyc.govIdNumber1].filter(Boolean).join(': ')}
                tabular
              />
              <FormField
                label="Government ID 2"
                value={[kyc.govIdType2, kyc.govIdNumber2].filter(Boolean).join(': ')}
                tabular
              />
              <FormField label="Permanent Residential Address" value={kyc.permanentAddress} />
              <FormField
                label="Present Mailing Address"
                value={kyc.presentAddress || 'Same as permanent'}
              />
              <FormField
                label="Occupation & Employer"
                value={[kyc.occupation, kyc.employerName, kyc.employerAddress]
                  .filter(Boolean)
                  .join(' · ')}
              />
              <FormField
                label="Gross Monthly Income & Source of Funds"
                value={
                  kyc.grossMonthlyIncome !== '' && kyc.grossMonthlyIncome !== undefined
                    ? `PHP ${Number(kyc.grossMonthlyIncome).toLocaleString()} · ${kyc.sourceOfFunds || ''}`
                    : kyc.sourceOfFunds
                }
                tabular
              />
              {kyc.representativeName && (
                <FormField
                  label="Authorized Representative (SPA)"
                  value={[
                    kyc.representativeName,
                    kyc.representativeContact,
                    kyc.representativeEmail,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                  fullWidth
                />
              )}
            </FormSection>
          )}
        </div>

        <DialogFooter className="px-6 py-4 border-t border-outline bg-background/50 flex-col sm:flex-row sm:justify-between gap-2">
          <Button type="button" variant="outline" asChild className="min-h-11 gap-2">
            <Link to={inquiryPath}>
              <ExternalLink className="size-4" />
              Open Full Inquiry
            </Link>
          </Button>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange?.(false)}
              className="min-h-11"
            >
              Close
            </Button>
            <Button type="button" onClick={handlePrintA4} className="min-h-11 gap-2">
              <Printer className="size-4" />
              Print A4 PDF
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

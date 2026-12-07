import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, ExternalLink, MessageSquareText, Printer } from 'lucide-react';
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
  'Brokerage Website',
  'Listing Portal',
  'Social Media',
  'Walk-In',
  'Direct Referral',
];
const STATUS_OPTIONS = [
  'New / Unread',
  'Contacted',
  'Scheduled for Viewing',
  'Endorsed to Developer/Owner',
];
const NATIONALITY_OPTIONS = ['Filipino', 'Dual Citizen', 'Foreign National'];
const CIVIL_STATUS_OPTIONS = ['Single', 'Married'];
const BUYER_CLASS_OPTIONS = [
  'Direct Buyer',
  'Representing a Buyer (SPA / Family)',
  'Co-Broker / Referring Agent',
];
const NATURE_OPTIONS = [
  'Request for Sample Computation / Price List',
  'Schedule a Site Viewing / Tripping',
  'Check Unit / Lot Availability',
  'Financing & Payment Terms Inquiry',
  'Submit a Formal Offer / Letter of Intent',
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

const FORM_TEXT = {
  secA: 'A. System / Intake Tracking Metadata',
  ticketNo: 'Inquiry Reference / Ticket No.',
  submittedAt: 'Date & Exact Timestamp Submitted (MM/DD/YYYY | HH:MM AM/PM)',
  source: 'Submission Source / Channel',
  assignedPrac: 'Assigned Broker / Accredited Salesperson (Name, PRC No., DHSUD No.)',
  status: 'Inquiry Status',
  secB: 'B. Client / Inquirer Details',
  fullName: 'Full Name (First Name, Middle Name, Last Name)',
  currentCity: 'Current Location / City',
  mobile: 'Mobile Number (SMS / Viber / WhatsApp)',
  email: 'Email Address',
  nationality: 'Nationality / Citizenship',
  civilStatus: 'Civil Status',
  buyerClass: 'Buyer Classification',
  secC: 'C. Specific Property & Transaction Details',
  targetProp: 'Target Property / Listing Reference',
  propLocation: 'Property Location (Barangay, City/Municipality, Province)',
  specs: 'Preferred Unit / Lot Specs',
  budget: 'Estimated Budget Range',
  nature: 'Nature of Inquiry (Check all that apply)',
  timeline: 'Target Purchase Timeline',
  financing: 'Preferred Payment / Financing Mode',
  message: 'Client Message / Specific Questions',
  secD: 'D. Compliance & Acknowledgment (Mandatory Under PH Law)',
  clientConfirm: 'CLIENT SUBMISSION CONFIRMATION',
  brokerReceipt: 'BROKERAGE ACKNOWLEDGMENT RECEIPT',
};

function CheckboxGroup({ options, selected }) {
  const selectedSet = new Set(Array.isArray(selected) ? selected : [selected]);
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1">
      {options.map((opt) => {
        const isChecked = selectedSet.has(opt);
        return (
          <span key={opt} className="inline-flex items-center gap-1.5 text-xs text-black">
            <span
              className={`size-3.5 border inline-flex items-center justify-center shrink-0 ${isChecked
                ? 'bg-orange-500 border-orange-600 text-white'
                : 'border-primary/60 bg-white'
                }`}
              aria-hidden="true"
            >
              {isChecked && <Check className="size-2.5 text-white stroke-[3]" />}
            </span>
            <span className={isChecked ? 'font-semibold text-black' : 'text-black'}>{opt}</span>
          </span>
        );
      })}
    </div>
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
      <DialogContent className="w-11/12 max-w-4xl max-h-svh overflow-y-auto p-6 sm:p-8 gap-5">
        <DialogHeader>
          <div className="flex items-center justify-between gap-2 pr-6 flex-wrap">
            <DialogTitle className="flex items-center gap-2 text-xl">
              <MessageSquareText className="size-5 text-primary" />
              Property Inquiry Form
            </DialogTitle>
            <Badge variant="outline" className="text-xs font-normal text-on-surface-variant">
              A4 Official Slip
            </Badge>
          </div>
        </DialogHeader>

        {/* A4 Paper Preview Surface (max-w-3xl ≈ 794px = A4 width at 96dpi) */}
        <div className="rounded-xl border border-outline bg-surface-variant/40 p-4 sm:p-6">
          <div
            data-testid="a4-summary-sheet"
            className="mx-auto w-full max-w-3xl bg-white text-black border border-neutral-300 shadow-sm overflow-hidden font-sans"
          >
            {/* Brand Dual-Tone Top Bar (Teal + Orange) */}
            <div className="flex h-1.5 w-full" aria-hidden="true">
              <div className="w-3/4 bg-primary" />
              <div className="w-1/4 bg-orange-500" />
            </div>

            <div className="p-6 sm:p-10 flex flex-col gap-5">
              {/* Formal Centered Header */}
              <header className="text-center border-b-2 border-primary pb-3 flex flex-col gap-1">
                <span className="text-xs font-bold uppercase tracking-widest text-orange-600">
                  Human Shelter Realty
                </span>
                <h2 className="font-serif text-xl sm:text-2xl font-bold text-black tracking-tight uppercase">
                  Property Inquiry Form &amp; Acknowledgment Slip
                </h2>
              </header>

              {/* A. System / Intake Tracking Metadata */}
              <section className="flex flex-col">
                <h3 className="font-serif text-xs font-bold uppercase tracking-wide text-white bg-primary border border-primary border-b-0 px-3 py-1.5">
                  {FORM_TEXT.secA}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 border border-black">
                  <div className="p-2.5 border-b sm:border-r border-black flex flex-col gap-0.5">
                    <span className="text-xs font-bold uppercase text-black">
                      {FORM_TEXT.ticketNo}
                    </span>
                    <span className="text-sm font-bold text-black tabular-nums">
                      {intake.ticket_no}
                    </span>
                  </div>
                  <div className="p-2.5 border-b border-black flex flex-col gap-0.5">
                    <span className="text-xs font-bold uppercase text-black">
                      {FORM_TEXT.submittedAt}
                    </span>
                    <span className="text-sm font-bold text-black tabular-nums">
                      {intake.submitted_datetime}
                    </span>
                  </div>
                  <div className="p-2.5 border-b border-black sm:col-span-2 flex flex-col gap-0.5">
                    <span className="text-xs font-bold uppercase text-black">
                      {FORM_TEXT.source}
                    </span>
                    <CheckboxGroup options={SOURCE_OPTIONS} selected={intake.source_channel} />
                  </div>
                  <div className="p-2.5 border-b border-black sm:col-span-2 flex flex-col gap-0.5">
                    <span className="text-xs font-bold uppercase text-black">
                      {FORM_TEXT.assignedPrac}
                    </span>
                    <span className="text-sm font-bold text-black tabular-nums">
                      {intake.assigned_practitioner}
                    </span>
                  </div>
                  <div className="p-2.5 sm:col-span-2 flex flex-col gap-0.5">
                    <span className="text-xs font-bold uppercase text-black">
                      {FORM_TEXT.status}
                    </span>
                    <CheckboxGroup options={STATUS_OPTIONS} selected={intake.inquiry_status} />
                  </div>
                </div>
              </section>

              {/* B. Client / Inquirer Details */}
              <section className="flex flex-col">
                <h3 className="font-serif text-xs font-bold uppercase tracking-wide text-white bg-primary border border-primary border-b-0 px-3 py-1.5">
                  {FORM_TEXT.secB}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 border border-black">
                  <div className="p-2.5 border-b sm:border-r border-black flex flex-col gap-0.5">
                    <span className="text-xs font-bold uppercase text-black">
                      {FORM_TEXT.fullName}
                    </span>
                    <span className="text-sm font-bold text-black">{cli.full_name}</span>
                  </div>
                  <div className="p-2.5 border-b border-black flex flex-col gap-0.5">
                    <span className="text-xs font-bold uppercase text-black">
                      {FORM_TEXT.currentCity}
                    </span>
                    <span className="text-sm text-black">{cli.current_city}</span>
                  </div>
                  <div className="p-2.5 border-b sm:border-r border-black flex flex-col gap-0.5">
                    <span className="text-xs font-bold uppercase text-black">
                      {FORM_TEXT.mobile}
                    </span>
                    <span className="text-sm text-black tabular-nums">{cli.mobile}</span>
                  </div>
                  <div className="p-2.5 border-b border-black flex flex-col gap-0.5">
                    <span className="text-xs font-bold uppercase text-black">
                      {FORM_TEXT.email}
                    </span>
                    <span className="text-sm text-black">{cli.email}</span>
                  </div>
                  <div className="p-2.5 border-b sm:border-r border-black flex flex-col gap-0.5">
                    <span className="text-xs font-bold uppercase text-black">
                      {FORM_TEXT.nationality}
                    </span>
                    <CheckboxGroup options={NATIONALITY_OPTIONS} selected={cli.nationality} />
                  </div>
                  <div className="p-2.5 border-b border-black flex flex-col gap-0.5">
                    <span className="text-xs font-bold uppercase text-black">
                      {FORM_TEXT.civilStatus}
                    </span>
                    <CheckboxGroup options={CIVIL_STATUS_OPTIONS} selected={cli.civil_status} />
                  </div>
                  <div className="p-2.5 sm:col-span-2 flex flex-col gap-0.5">
                    <span className="text-xs font-bold uppercase text-black">
                      {FORM_TEXT.buyerClass}
                    </span>
                    <CheckboxGroup
                      options={BUYER_CLASS_OPTIONS}
                      selected={cli.buyer_classification}
                    />
                  </div>
                </div>
              </section>

              {/* C. Specific Property & Transaction Details */}
              <section className="flex flex-col">
                <h3 className="font-serif text-xs font-bold uppercase tracking-wide text-white bg-primary border border-primary border-b-0 px-3 py-1.5">
                  {FORM_TEXT.secC}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 border border-black">
                  <div className="p-2.5 border-b sm:border-r border-black flex flex-col gap-0.5">
                    <span className="text-xs font-bold uppercase text-black">
                      {FORM_TEXT.targetProp}
                    </span>
                    <span className="text-sm font-bold text-black">{prop.target_reference}</span>
                  </div>
                  <div className="p-2.5 border-b border-black flex flex-col gap-0.5">
                    <span className="text-xs font-bold uppercase text-black">
                      {FORM_TEXT.propLocation}
                    </span>
                    <span className="text-sm text-black">{prop.location}</span>
                  </div>
                  <div className="p-2.5 border-b sm:border-r border-black flex flex-col gap-0.5">
                    <span className="text-xs font-bold uppercase text-black">
                      {FORM_TEXT.specs}
                    </span>
                    <span className="text-sm text-black tabular-nums">{prop.preferred_specs}</span>
                  </div>
                  <div className="p-2.5 border-b border-black flex flex-col gap-0.5">
                    <span className="text-xs font-bold uppercase text-black">
                      {FORM_TEXT.budget}
                    </span>
                    <span className="text-sm font-bold text-black tabular-nums">
                      {prop.budget_range}
                    </span>
                  </div>
                  <div className="p-2.5 border-b border-black sm:col-span-2 flex flex-col gap-0.5">
                    <span className="text-xs font-bold uppercase text-black">
                      {FORM_TEXT.nature}
                    </span>
                    <CheckboxGroup options={NATURE_OPTIONS} selected={prop.nature_of_inquiry} />
                  </div>
                  <div className="p-2.5 border-b border-black sm:col-span-2 flex flex-col gap-0.5">
                    <span className="text-xs font-bold uppercase text-black">
                      {FORM_TEXT.timeline}
                    </span>
                    <CheckboxGroup options={TIMELINE_OPTIONS} selected={prop.purchase_timeline} />
                  </div>
                  <div className="p-2.5 border-b border-black sm:col-span-2 flex flex-col gap-0.5">
                    <span className="text-xs font-bold uppercase text-black">
                      {FORM_TEXT.financing}
                    </span>
                    <CheckboxGroup options={FINANCING_OPTIONS} selected={prop.financing_mode} />
                  </div>
                  <div className="p-2.5 sm:col-span-2 flex flex-col gap-0.5">
                    <span className="text-xs font-bold uppercase text-black">
                      {FORM_TEXT.message}
                    </span>
                    <p className="text-sm text-black leading-relaxed">{prop.client_message}</p>
                  </div>
                </div>
              </section>

              {/* D. Compliance & Acknowledgment (Mandatory Under PH Law) */}
              <section className="flex flex-col">
                <h3 className="font-serif text-xs font-bold uppercase tracking-wide text-white bg-primary border border-primary border-b-0 px-3 py-1.5">
                  {FORM_TEXT.secD}
                </h3>
                <div className="border border-black p-3 text-xs text-black leading-relaxed">
                  <p className="flex items-start gap-2">
                    <span
                      className="size-3.5 mt-0.5 border border-orange-600 bg-orange-500 inline-flex items-center justify-center shrink-0"
                      aria-hidden="true"
                    >
                      <Check className="size-2.5 text-white stroke-[3]" />
                    </span>
                    <span>
                      <strong>Data Privacy Consent (RA 10173):</strong> I agree to the collection
                      and processing of my personal data by Human Shelter Realty for the purpose of
                      responding to my property inquiry, providing computations, and coordinating
                      property viewings in accordance with the Data Privacy Act of 2012.
                    </span>
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 border border-black border-t-0 divide-y sm:divide-y-0 sm:divide-x divide-black">
                  <div className="p-3.5 flex flex-col justify-between gap-7 text-center">
                    <span className="text-xs font-bold uppercase tracking-wide text-primary">
                      {FORM_TEXT.clientConfirm}
                    </span>
                    <div className="flex flex-col gap-1">
                      <div className="border-t border-black pt-1 text-xs font-bold text-black">
                        {cli.full_name}
                      </div>
                      <span className="text-xs text-black tabular-nums">
                        {comp.client_confirmation}
                      </span>
                    </div>
                  </div>

                  <div className="p-3.5 flex flex-col justify-between gap-7 text-center">
                    <span className="text-xs font-bold uppercase tracking-wide text-primary">
                      {FORM_TEXT.brokerReceipt}
                    </span>
                    <div className="flex flex-col gap-1">
                      <div className="border-t border-black pt-1 text-xs font-bold text-black">
                        {comp.received_by}
                      </div>
                      <span className="text-xs text-black tabular-nums">
                        Date &amp; Time Received: {comp.received_datetime}
                      </span>
                    </div>
                  </div>
                </div>
              </section>

              {kyc && (kyc.legalFirstName || kyc.tin || kyc.govIdNumber1) && (
                <section data-testid="summary-stage3-kyc-section">
                  <h3 className="font-serif text-xs font-bold uppercase tracking-wide text-white bg-primary border border-primary border-b-0 px-3 py-1.5">
                    E. Stage 3 Client Reservation &amp; KYC (Broker Compliance)
                  </h3>
                  <div className="border border-black divide-y divide-black">
                    <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-black">
                      <div className="p-2.5">
                        <span className="block text-xs font-bold uppercase text-primary">
                          Full Legal Name
                        </span>
                        <span className="text-xs font-bold text-black">
                          {[kyc.legalFirstName, kyc.legalMiddleName, kyc.legalLastName, kyc.suffix]
                            .filter(Boolean)
                            .join(' ') || '—'}
                        </span>
                      </div>
                      <div className="p-2.5">
                        <span className="block text-xs font-bold uppercase text-primary">
                          Date &amp; Place of Birth
                        </span>
                        <span className="text-xs text-black tabular-nums">
                          {[kyc.dateOfBirth, kyc.placeOfBirth].filter(Boolean).join(' · ') || '—'}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-black">
                      <div className="p-2.5">
                        <span className="block text-xs font-bold uppercase text-primary">
                          Citizenship &amp; Civil Status
                        </span>
                        <span className="text-xs text-black">
                          {[kyc.nationality, kyc.civilStatus].filter(Boolean).join(' · ') || '—'}
                          {kyc.civilStatus === 'Married' && kyc.spouseFullName
                            ? ` (Spouse: ${kyc.spouseFullName})`
                            : ''}
                        </span>
                      </div>
                      <div className="p-2.5">
                        <span className="block text-xs font-bold uppercase text-primary">
                          Tax Identification Number (TIN)
                        </span>
                        <span className="text-xs font-bold text-black tabular-nums">
                          {kyc.tin || '—'}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-black">
                      <div className="p-2.5">
                        <span className="block text-xs font-bold uppercase text-primary">
                          Government ID 1
                        </span>
                        <span className="text-xs text-black tabular-nums">
                          {[kyc.govIdType1, kyc.govIdNumber1].filter(Boolean).join(': ') || '—'}
                        </span>
                      </div>
                      <div className="p-2.5">
                        <span className="block text-xs font-bold uppercase text-primary">
                          Government ID 2
                        </span>
                        <span className="text-xs text-black tabular-nums">
                          {[kyc.govIdType2, kyc.govIdNumber2].filter(Boolean).join(': ') || '—'}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-black">
                      <div className="p-2.5">
                        <span className="block text-xs font-bold uppercase text-primary">
                          Permanent Residential Address
                        </span>
                        <span className="text-xs text-black">{kyc.permanentAddress || '—'}</span>
                      </div>
                      <div className="p-2.5">
                        <span className="block text-xs font-bold uppercase text-primary">
                          Present Mailing Address
                        </span>
                        <span className="text-xs text-black">
                          {kyc.presentAddress || 'Same as permanent'}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-black">
                      <div className="p-2.5">
                        <span className="block text-xs font-bold uppercase text-primary">
                          Occupation &amp; Employer
                        </span>
                        <span className="text-xs text-black">
                          {[kyc.occupation, kyc.employerName, kyc.employerAddress]
                            .filter(Boolean)
                            .join(' · ') || '—'}
                        </span>
                      </div>
                      <div className="p-2.5">
                        <span className="block text-xs font-bold uppercase text-primary">
                          Gross Monthly Income &amp; Source of Funds
                        </span>
                        <span className="text-xs text-black tabular-nums">
                          {kyc.grossMonthlyIncome !== '' && kyc.grossMonthlyIncome !== undefined
                            ? `PHP ${Number(kyc.grossMonthlyIncome).toLocaleString()} · ${kyc.sourceOfFunds || ''}`
                            : kyc.sourceOfFunds || '—'}
                        </span>
                      </div>
                    </div>

                    {kyc.representativeName && (
                      <div className="p-2.5">
                        <span className="block text-xs font-bold uppercase text-primary">
                          Authorized Representative (SPA)
                        </span>
                        <span className="text-xs text-black">
                          {[
                            kyc.representativeName,
                            kyc.representativeContact,
                            kyc.representativeEmail,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </span>
                      </div>
                    )}
                  </div>
                </section>
              )}
            </div>
          </div>
        </div>

        <DialogFooter className="flex-col sm:flex-row sm:justify-between gap-2 pt-1">
          <Button type="button" variant="outline" asChild className="gap-1.5">
            <Link to={inquiryPath}>
              <ExternalLink className="size-4" />
              Open Full Inquiry
            </Link>
          </Button>
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange?.(false)}>
              Close
            </Button>
            <Button type="button" onClick={handlePrintA4} className="gap-1.5">
              <Printer className="size-4" />
              Print A4 PDF
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

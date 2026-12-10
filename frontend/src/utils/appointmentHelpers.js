// Pure formatting, pipeline metadata, and A4 summary helpers for appointments & inquiries.

export const INQUIRY_TYPE_OPTIONS = [
  {
    key: 'SITE_VISIT',
    label: 'Request Site Visit',
    requiresBrokerApproval: false,
    natureChecked: ['Schedule a Site Viewing / Tripping', 'Check Unit / Lot Availability'],
  },
  {
    key: 'CONSULTATION',
    label: 'Request Consultation',
    requiresBrokerApproval: false,
    natureChecked: [
      'Request for Sample Computation / Price List',
      'Financing & Payment Terms Inquiry',
    ],
  },
  {
    key: 'SITE_VISIT_CONSULTATION',
    label: 'Site Visit & Consultation',
    requiresBrokerApproval: false,
    natureChecked: [
      'Request for Sample Computation / Price List',
      'Schedule a Site Viewing / Tripping',
      'Financing & Payment Terms Inquiry',
    ],
  },
  {
    key: 'DOCUMENTATION_RESERVATION',
    label: 'Settle Documentation & Reservation',
    requiresBrokerApproval: true,
    natureChecked: [
      'Request for Sample Computation / Price List',
      'Check Unit / Lot Availability',
      'Submit a Formal Offer / Letter of Intent',
    ],
  },
];

export const PIPELINE_STAGE_META = {
  NEW: { label: 'New Inquiry', className: 'bg-slate-100 text-slate-700 border-slate-200' },
  AGENT_REVIEWING: {
    label: 'Agent Reviewing',
    className: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  PENDING_BROKER_REVIEW: {
    label: 'Pending Broker Review',
    className: 'bg-amber-50 text-amber-800 border-amber-300',
  },
  BROKER_APPROVED: {
    label: 'Broker Approved',
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  SCHEDULED_PENDING_CLIENT: {
    label: 'Scheduled (Pending Client Approval)',
    className: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  CONFIRMED: {
    label: 'Confirmed',
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  COMPLETED: {
    label: 'Completed',
    className: 'bg-slate-100 text-slate-700 border-slate-200',
  },
};

export function getInquiryTypeMeta(key) {
  return INQUIRY_TYPE_OPTIONS.find((t) => t.key === key) || INQUIRY_TYPE_OPTIONS[0];
}

export function getInquiryPipelineState(inquiry) {
  if (!inquiry) {
    return {
      inquiry_type: 'SITE_VISIT',
      pipeline_stage: 'AGENT_REVIEWING',
      broker_review_note: '',
      linked_appointment_id: null,
    };
  }

  const inferredType =
    inquiry.inquiry_type ||
    (String(inquiry.appointment_type || '').toLowerCase().includes('contract')
      ? 'DOCUMENTATION_RESERVATION'
      : 'SITE_VISIT');
  const meta = getInquiryTypeMeta(inferredType);

  let defaultStage = inquiry.pipeline_stage;
  if (!defaultStage) {
    if (inquiry.status === 'closed') defaultStage = 'COMPLETED';
    else if (inquiry.status === 'scheduled') defaultStage = 'CONFIRMED';
    else defaultStage = meta.requiresBrokerApproval ? 'PENDING_BROKER_REVIEW' : 'AGENT_REVIEWING';
  }

  return {
    inquiry_type: inferredType,
    pipeline_stage: defaultStage,
    broker_review_note: inquiry.broker_review_note || '',
    linked_appointment_id: inquiry.linked_appointment_id || null,
  };
}

export function formatPesoShort(amount) {
  const num =
    typeof amount === 'string'
      ? Number(amount.replace(/[^0-9.-]/g, ''))
      : Number(amount);
  if (!Number.isFinite(num) || num <= 0) return 'Price on request';
  if (num >= 1_000_000) {
    const m = num / 1_000_000;
    return `₱${Number.isInteger(m) ? m : m.toFixed(1)}M`;
  }
  return `₱${num.toLocaleString('en-PH')}`;
}

export function getPropertyThumbnail(prop) {
  if (!prop) return '';
  return prop.mainImage || prop.image || prop.thumbnail || prop.images?.[0] || prop.image_url || '';
}

export function buildInquirySummary(appointment, linkedInquiry = null) {
  if (!appointment) return null;
  const clientName = linkedInquiry?.client_name || linkedInquiry?.name || appointment.client_name || 'Client';
  const clientEmail = linkedInquiry?.client_email || linkedInquiry?.email || appointment.client_email || 'Not provided';
  const clientPhone = linkedInquiry?.client_phone || linkedInquiry?.phone || appointment.client_phone || 'Not provided';
  const agentName = linkedInquiry?.agent_name || appointment.agent_name || 'Human Shelter Principal Broker';
  const propertyTitle = linkedInquiry?.property_title || appointment.property_title || 'Selected Property';
  const location =
    linkedInquiry?.property_location ||
    appointment.location ||
    appointment.property_address ||
    'Metro Manila, Philippines';
  const dateStr = appointment.appointment_date || '';
  const timeStr = appointment.appointment_time || '10:00 AM';

  const formatMdy = (iso) => {
    if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return new Date().toLocaleDateString('en-US');
    const [y, m, d] = iso.split('-');
    return `${m}/${d}/${y}`;
  };

  const numSuffix = String(appointment.id || '00101').replace(/\D/g, '').slice(-5).padStart(5, '0');
  const ticketNo = linkedInquiry?.referenceCode || `INQ-${new Date().getFullYear()}-${numSuffix}`;
  const isSalesperson = Boolean(agentName && agentName !== 'Unassigned Queue');

  const typeMeta = getInquiryTypeMeta(
    appointment.inquiry_type ||
      (String(appointment.appointment_type || '').toLowerCase().includes('contract')
        ? 'DOCUMENTATION_RESERVATION'
        : 'SITE_VISIT_CONSULTATION')
  );

  const rawPrice = linkedInquiry?.property_price || linkedInquiry?.propertyPrice || '';
  const budgetRange = rawPrice ? formatPesoShort(Number(String(rawPrice).replace(/[^0-9.]/g, ''))) : 'To be confirmed';

  return {
    inquiry_id: appointment.inquiry_id || linkedInquiry?.id || ticketNo,
    intake: {
      ticket_no: ticketNo,
      submitted_datetime: `${formatMdy(dateStr)} | ${timeStr}`,
      source_channel: 'Website',
      assigned_practitioner: isSalesperson ? agentName : 'Human Shelter Principal Broker',
      inquiry_status:
        typeMeta.key === 'DOCUMENTATION_RESERVATION'
          ? 'Endorsed to Developer/Owner'
          : 'Scheduled for Viewing',
    },
    client: {
      full_name: clientName,
      mobile: clientPhone,
      email: clientEmail,
      current_city: linkedInquiry?.client_city || 'Metro Manila',
      nationality: 'Filipino',
      civil_status: 'Single',
      buyer_classification: 'Direct Buyer',
    },
    property: {
      target_reference: propertyTitle,
      location,
      preferred_specs: 'Per listing specifications',
      nature_of_inquiry: typeMeta.natureChecked,
      purchase_timeline: '1–3 Months',
      financing_mode: 'Bank Financing',
      budget_range: budgetRange,
      client_message:
        linkedInquiry?.message ||
        appointment.notes ||
        `Requesting private site viewing for ${propertyTitle}.`,
    },
    compliance: {
      data_privacy_consented: true,
      client_confirmation: `Electronic Submission Verified · ${formatMdy(dateStr)} ${timeStr} (${clientEmail})`,
      received_by: 'Human Shelter Brokerage Admin',
      received_datetime: `${formatMdy(dateStr)} | ${timeStr}`,
    },
  };
}

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderCheckGroupHtml(options, selected) {
  const selectedSet = new Set(Array.isArray(selected) ? selected : [selected]);
  return options
    .map((opt) => {
      const checked = selectedSet.has(opt);
      return `<span class="chk-opt"><span class="chk-box ${checked ? 'checked' : ''}">${checked ? '✓' : ''}</span>${escapeHtml(opt)}</span>`;
    })
    .join('');
}

export function printInquirySummaryPdf(appointment, summary) {
  if (typeof window === 'undefined' || !appointment || !summary) return false;
  const popup = window.open('', '_blank', 'width=900,height=1050');
  if (!popup) return false;

  const intake = summary.intake || {};
  const cli = summary.client || {};
  const prop = summary.property || {};
  const comp = summary.compliance || {};
  const kyc = summary.reservationKyc || null;
  const kycHtml =
    kyc && (kyc.legalFirstName || kyc.tin || kyc.govIdNumber1)
      ? `<section class="sec-block sec-page-break">
    <div class="sec-bar">E. Stage 3 Client Reservation &amp; KYC (Broker Compliance)</div>
    <table class="tbl">
      <tr>
        <td><span class="lbl">Full Legal Name</span><span class="val-b">${escapeHtml([kyc.legalFirstName, kyc.legalMiddleName, kyc.legalLastName, kyc.suffix].filter(Boolean).join(' '))}</span></td>
        <td><span class="lbl">Date &amp; Place of Birth</span><span class="val">${escapeHtml([kyc.dateOfBirth, kyc.placeOfBirth].filter(Boolean).join(' · '))}</span></td>
      </tr>
      <tr>
        <td><span class="lbl">Citizenship &amp; Civil Status</span><span class="val">${escapeHtml([kyc.nationality, kyc.civilStatus].filter(Boolean).join(' · '))}${kyc.civilStatus === 'Married' && kyc.spouseFullName ? ` (Spouse: ${escapeHtml(kyc.spouseFullName)})` : ''}</span></td>
        <td><span class="lbl">Tax Identification Number (TIN)</span><span class="val-b">${escapeHtml(kyc.tin || '—')}</span></td>
      </tr>
      <tr>
        <td><span class="lbl">Government ID 1</span><span class="val">${escapeHtml([kyc.govIdType1, kyc.govIdNumber1].filter(Boolean).join(': ') || '—')}</span></td>
        <td><span class="lbl">Government ID 2</span><span class="val">${escapeHtml([kyc.govIdType2, kyc.govIdNumber2].filter(Boolean).join(': ') || '—')}</span></td>
      </tr>
      <tr>
        <td><span class="lbl">Permanent Residential Address</span><span class="val">${escapeHtml(kyc.permanentAddress || '—')}</span></td>
        <td><span class="lbl">Present Mailing Address</span><span class="val">${escapeHtml(kyc.presentAddress || 'Same as permanent')}</span></td>
      </tr>
      <tr>
        <td><span class="lbl">Occupation &amp; Employer</span><span class="val">${escapeHtml([kyc.occupation, kyc.employerName, kyc.employerAddress].filter(Boolean).join(' · ') || '—')}</span></td>
        <td><span class="lbl">Gross Monthly Income &amp; Source of Funds</span><span class="val">${escapeHtml(kyc.grossMonthlyIncome !== '' && kyc.grossMonthlyIncome !== undefined ? `PHP ${Number(kyc.grossMonthlyIncome).toLocaleString()} · ${kyc.sourceOfFunds || ''}` : kyc.sourceOfFunds || '—')}</span></td>
      </tr>
      ${kyc.representativeName ? `<tr><td colspan="2"><span class="lbl">Authorized Representative (SPA)</span><span class="val">${escapeHtml([kyc.representativeName, kyc.representativeContact, kyc.representativeEmail].filter(Boolean).join(' · '))}</span></td></tr>` : ''}
    </table>
    </section>`
      : '';

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(intake.ticket_no || 'INQ')} - ${escapeHtml(appointment.property_title || '')}</title>
  <style>
    @page { size: A4 portrait; margin: 12mm; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    html, body { margin: 0; padding: 0; width: 100%; background: #fff; color: #000; font-family: "Times New Roman", Times, serif; font-size: 9.5pt; line-height: 1.3; }
    .sheet { width: 100%; max-width: 186mm; margin: 0 auto; padding: 4mm 0; }
    .doc-header { text-align: center; border-bottom: 2px solid #000; padding-bottom: 6px; margin-bottom: 8px; break-after: avoid; page-break-after: avoid; }
    .org { font-size: 10pt; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; }
    h1 { font-size: 11.5pt; font-weight: 700; text-transform: uppercase; margin: 3px 0 0; }
    .sec-block { margin-top: 8px; break-inside: avoid; page-break-inside: avoid; }
    .sec-page-break { break-before: page; page-break-before: always; margin-top: 0; }
    .sec-bar { font-size: 9pt; font-weight: 700; text-transform: uppercase; background: #f1f5f9; border: 1px solid #000; border-bottom: none; padding: 3px 8px; break-after: avoid; page-break-after: avoid; }
    .tbl { width: 100%; border-collapse: collapse; border: 1px solid #000; table-layout: fixed; }
    .tbl tr { break-inside: avoid; page-break-inside: avoid; }
    .tbl td { border: 1px solid #000; padding: 4px 7px; vertical-align: top; overflow-wrap: anywhere; word-break: break-word; }
    .lbl { display: block; font-size: 7.5pt; font-weight: 700; text-transform: uppercase; letter-spacing: 0.02em; color: #334155; margin-bottom: 1px; }
    .val { font-size: 9.5pt; }
    .val-b { font-size: 9.5pt; font-weight: 700; }
    .chk-wrap { display: flex; flex-wrap: wrap; gap: 3px 12px; margin-top: 2px; }
    .chk-opt { display: inline-flex; align-items: center; gap: 4px; font-size: 9pt; }
    .chk-box { width: 10px; height: 10px; border: 1px solid #000; display: inline-flex; align-items: center; justify-content: center; font-size: 8pt; font-weight: 700; line-height: 1; flex-shrink: 0; }
    .chk-box.checked { background: #000; color: #fff; }
    .decl { font-size: 8.5pt; line-height: 1.35; margin: 0; }
    .sig-role { font-size: 8.5pt; font-weight: 700; text-transform: uppercase; margin-bottom: 20px; text-align: center; }
    .sig-line { border-top: 1px solid #000; padding-top: 3px; font-size: 9pt; font-weight: 700; text-align: center; }
    .sig-sub { font-size: 8.5pt; margin-top: 1px; text-align: center; }
    @media print { .sheet { padding: 0; max-width: none; width: 100%; } }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="doc-header">
      <div class="org">Human Shelter Realty</div>
      <h1>PROPERTY INQUIRY FORM &amp; ACKNOWLEDGMENT SLIP</h1>
    </div>
    <section class="sec-block">
      <div class="sec-bar">A. System / Intake Tracking Metadata</div>
      <table class="tbl">
        <tr>
          <td><span class="lbl">Inquiry Reference / Ticket No.</span><span class="val-b">${escapeHtml(intake.ticket_no)}</span></td>
          <td><span class="lbl">Date &amp; Exact Timestamp Submitted</span><span class="val-b">${escapeHtml(intake.submitted_datetime)}</span></td>
        </tr>
        <tr><td colspan="2"><span class="lbl">Submission Source / Channel</span><div class="chk-wrap">${renderCheckGroupHtml(['Website', 'Social Media', 'Walk-In', 'Direct Referral'], intake.source_channel)}</div></td></tr>
        <tr><td colspan="2"><span class="lbl">Assigned Broker / Accredited Salesperson</span><span class="val-b">${escapeHtml(intake.assigned_practitioner)}</span></td></tr>
        <tr><td colspan="2"><span class="lbl">Inquiry Status</span><div class="chk-wrap">${renderCheckGroupHtml(['New / Unread', 'Contacted', 'Scheduled for Viewing', 'Endorsed to Developer/Owner'], intake.inquiry_status)}</div></td></tr>
      </table>
    </section>
    <section class="sec-block">
      <div class="sec-bar">B. Client / Inquirer Details</div>
      <table class="tbl">
        <tr><td><span class="lbl">Full Name</span><span class="val-b">${escapeHtml(cli.full_name)}</span></td><td><span class="lbl">Current Location / City</span><span class="val">${escapeHtml(cli.current_city)}</span></td></tr>
        <tr><td><span class="lbl">Mobile Number</span><span class="val">${escapeHtml(cli.mobile)}</span></td><td><span class="lbl">Email Address</span><span class="val">${escapeHtml(cli.email)}</span></td></tr>
        <tr><td><span class="lbl">Nationality / Citizenship</span><div class="chk-wrap">${renderCheckGroupHtml(['Filipino', 'Dual Citizen', 'Foreign National'], cli.nationality)}</div></td><td><span class="lbl">Civil Status</span><div class="chk-wrap">${renderCheckGroupHtml(['Single', 'Married'], cli.civil_status)}</div></td></tr>
        <tr><td colspan="2"><span class="lbl">Buyer Classification</span><div class="chk-wrap">${renderCheckGroupHtml(['Direct Buyer', 'Representing a Buyer (SPA / Family)', 'Co-Broker / Referring Agent'], cli.buyer_classification)}</div></td></tr>
      </table>
    </section>
    <section class="sec-block">
      <div class="sec-bar">C. Specific Property &amp; Transaction Details</div>
      <table class="tbl">
        <tr><td><span class="lbl">Target Property / Listing Reference</span><span class="val-b">${escapeHtml(prop.target_reference)}</span></td><td><span class="lbl">Property Location</span><span class="val">${escapeHtml(prop.location)}</span></td></tr>
        <tr><td><span class="lbl">Preferred Unit / Lot Specs</span><span class="val">${escapeHtml(prop.preferred_specs)}</span></td><td><span class="lbl">Estimated Budget Range</span><span class="val-b">${escapeHtml(prop.budget_range)}</span></td></tr>
        <tr><td colspan="2"><span class="lbl">Nature of Inquiry</span><div class="chk-wrap">${renderCheckGroupHtml(['Request for Sample Computation / Price List', 'Schedule a Site Viewing / Tripping', 'Check Unit / Lot Availability', 'Financing & Payment Terms Inquiry', 'Submit a Formal Offer / Letter of Intent'], prop.nature_of_inquiry)}</div></td></tr>
        <tr><td colspan="2"><span class="lbl">Target Purchase Timeline</span><div class="chk-wrap">${renderCheckGroupHtml(['Immediate (Within 30 days)', '1–3 Months', '3–6 Months', 'Just Browsing'], prop.purchase_timeline)}</div></td></tr>
        <tr><td colspan="2"><span class="lbl">Preferred Payment / Financing Mode</span><div class="chk-wrap">${renderCheckGroupHtml(['Spot Cash', 'Deferred Cash', 'Bank Financing', 'Pag-IBIG Housing Loan', 'In-House Financing'], prop.financing_mode)}</div></td></tr>
        <tr><td colspan="2"><span class="lbl">Client Message / Specific Questions</span><span class="val">${escapeHtml(prop.client_message)}</span></td></tr>
      </table>
    </section>
    <section class="sec-block">
      <div class="sec-bar">D. Compliance &amp; Acknowledgment (Mandatory Under PH Law)</div>
      <table class="tbl">
        <tr><td colspan="2"><p class="decl"><span class="chk-box checked" style="margin-right:5px;">✓</span><strong>Data Privacy Consent (RA 10173):</strong> I agree to the collection and processing of my personal data by Human Shelter Realty for responding to my property inquiry, providing computations, and coordinating property viewings.</p></td></tr>
        <tr>
          <td><div class="sig-role">Client Submission Confirmation</div><div class="sig-line">${escapeHtml(cli.full_name)}</div><div class="sig-sub">${escapeHtml(comp.client_confirmation)}</div></td>
          <td><div class="sig-role">Brokerage Acknowledgment Receipt</div><div class="sig-line">${escapeHtml(comp.received_by)}</div><div class="sig-sub">Date &amp; Time Received: ${escapeHtml(comp.received_datetime)}</div></td>
        </tr>
      </table>
    </section>
    ${kycHtml}
  </div>
</body>
</html>`;

  popup.document.open();
  popup.document.write(html);
  popup.document.close();
  popup.focus();
  setTimeout(() => popup.print(), 350);
  return true;
}

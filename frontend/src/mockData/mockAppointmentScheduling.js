// Mock data & localStorage helpers for frontend-first appointment scheduling,
// visual property/agent assignment, new client creation, and email link / OTP approval.

const STORAGE_APPROVALS_KEY = 'hsr_mock_appointment_approvals_v1';
const STORAGE_CLIENTS_KEY = 'hsr_mock_clients_v1';
const STORAGE_PIPELINE_KEY = 'hsr_mock_inquiry_pipeline_v1';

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
    label: 'Scheduled (Pending Client OTP)',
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
  const map = safeReadJson(STORAGE_PIPELINE_KEY, {});
  const saved = map[String(inquiry.id)];
  if (saved) return saved;

  const inferredType =
    inquiry.inquiry_type ||
    (String(inquiry.appointment_type || '').toLowerCase().includes('contract')
      ? 'DOCUMENTATION_RESERVATION'
      : 'SITE_VISIT');
  const meta = getInquiryTypeMeta(inferredType);
  const defaultStage =
    inquiry.pipeline_stage ||
    (meta.requiresBrokerApproval ? 'PENDING_BROKER_REVIEW' : 'AGENT_REVIEWING');

  return {
    inquiry_type: inferredType,
    pipeline_stage: defaultStage,
    broker_review_note: inquiry.broker_review_note || '',
    linked_appointment_id: inquiry.linked_appointment_id || null,
  };
}

export function saveInquiryPipelineState(inquiryId, patch) {
  const map = safeReadJson(STORAGE_PIPELINE_KEY, {});
  const key = String(inquiryId);
  const current = map[key] || {
    inquiry_type: 'SITE_VISIT',
    pipeline_stage: 'AGENT_REVIEWING',
    broker_review_note: '',
    linked_appointment_id: null,
  };
  const next = { ...current, ...patch, updated_at: new Date().toISOString() };
  map[key] = next;
  safeWriteJson(STORAGE_PIPELINE_KEY, map);
  return next;
}

export const DEFAULT_MOCK_CLIENTS = [
  {
    id: 'client-101',
    full_name: 'Atty. Fernando Zobel',
    email: 'fzobel@ayala.ph',
    phone: '+63 917 888 1234',
    account_status: 'active',
  },
  {
    id: 'client-102',
    full_name: 'Dr. Beatrice Ramos-Tan',
    email: 'b.ramos@medclinic.ph',
    phone: '+63 920 901 4455',
    account_status: 'active',
  },
  {
    id: 'client-103',
    full_name: 'Engr. Mateo Villanueva',
    email: 'mvillanueva@buildcon.ph',
    phone: '+63 918 333 7654',
    account_status: 'active',
  },
  {
    id: 'client-104',
    full_name: 'Michael Anthony Cruz',
    email: 'mcruz@globalcap.sg',
    phone: '+65 9123 4567',
    account_status: 'active',
  },
  {
    id: 'client-105',
    full_name: 'Corazon Aquino-Dee',
    email: 'cdee@deegroup.com',
    phone: '+63 917 444 8877',
    account_status: 'active',
  },
];

export const MOCK_SCHEDULING_PROPERTIES = [
  {
    id: '1',
    title: 'Ayala Alabang Estate',
    developer: 'Ayala Land Premier',
    location: 'Ayala Alabang Village, Muntinlupa',
    price: 185000000,
    status: 'Active',
    property_type: 'House & Lot',
    beds: 5,
    baths: 6,
    sqm: 680,
    image_url: 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=600&q=80',
  },
  {
    id: '2',
    title: 'The Proscenium Penthouse',
    developer: 'Rockwell Land Corporation',
    location: 'Rockwell Center, Makati',
    price: 92000000,
    status: 'Active',
    property_type: 'Condominium',
    beds: 3,
    baths: 4,
    sqm: 285,
    image_url: 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=600&q=80',
  },
  {
    id: '3',
    title: 'Forbes Park Modern Residence',
    developer: 'Private Estate Development',
    location: 'North Forbes Park, Makati',
    price: 420000000,
    status: 'Active',
    property_type: 'House & Lot',
    beds: 6,
    baths: 7,
    sqm: 1120,
    image_url: 'https://images.unsplash.com/photo-1613490493576-7fde63acd811?auto=format&fit=crop&w=600&q=80',
  },
  {
    id: '4',
    title: 'One Serendra Garden Villa',
    developer: 'Ayala Land Premier',
    location: 'Bonifacio Global City, Taguig',
    price: 68500000,
    status: 'Active',
    property_type: 'Condominium',
    beds: 3,
    baths: 3,
    sqm: 240,
    image_url: 'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=600&q=80',
  },
  {
    id: '5',
    title: 'Tagaytay Ridge Sanctuary',
    developer: 'Highlands Prime Inc.',
    location: 'Tagaytay Highlands, Cavite',
    price: 54000000,
    status: 'Active',
    property_type: 'Vacation Villa',
    beds: 4,
    baths: 4,
    sqm: 410,
    image_url: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=600&q=80',
  },
  {
    id: '6',
    title: 'Aurelia Residences Horizon Suite',
    developer: 'Shang Robinsons Properties',
    location: 'Bonifacio Global City, Taguig',
    price: 115000000,
    status: 'Reserved',
    property_type: 'Condominium',
    beds: 3,
    baths: 4,
    sqm: 315,
    image_url: 'https://images.unsplash.com/photo-1600566753190-17f0baa2a6c3?auto=format&fit=crop&w=600&q=80',
  },
];

export const FALLBACK_MOCK_AGENTS = [
  {
    id: 'agent-1',
    full_name: 'Elena Rossi',
    email: 'elena.rossi@humanshelter.ph',
    specialty: 'Makati & Alabang Luxury',
    routing_availability: 'available',
  },
  {
    id: 'agent-2',
    full_name: 'Alexander Sterling',
    email: 'a.sterling@humanshelter.ph',
    specialty: 'BGC & Forbes Estates',
    routing_availability: 'available',
  },
  {
    id: 'agent-3',
    full_name: 'Clara Mendoza',
    email: 'clara.mendoza@humanshelter.ph',
    specialty: 'Tagaytay & South Metro',
    routing_availability: 'paused',
  },
];

function safeReadJson(key, fallback) {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return fallback;
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function safeWriteJson(key, value) {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors in mock mode
  }
}

export function getMockClients() {
  const stored = safeReadJson(STORAGE_CLIENTS_KEY, []);
  const byEmail = new Map();
  for (const c of [...DEFAULT_MOCK_CLIENTS, ...stored]) {
    byEmail.set(String(c.email || c.id).toLowerCase(), c);
  }
  return Array.from(byEmail.values());
}

export function addMockClient(client) {
  const stored = safeReadJson(STORAGE_CLIENTS_KEY, []);
  const next = {
    id: client.id || `client-${Date.now()}`,
    full_name: client.full_name,
    email: client.email,
    phone: client.phone || '',
    account_status: client.account_status || 'pending_activation',
  };
  const filtered = stored.filter(
    (c) => String(c.email).toLowerCase() !== String(next.email).toLowerCase()
  );
  safeWriteJson(STORAGE_CLIENTS_KEY, [next, ...filtered]);
  return next;
}

export function generateMockApprovalBundle(appointment, { isNewClient = false } = {}) {
  const otp = String(Math.floor(100000 + Math.random() * 900000));
  const token = `apr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  const record = {
    token,
    otp,
    is_new_client: Boolean(isNewClient),
    approved: false,
    approved_at: null,
    appointment_id: appointment.id,
    appointment,
  };
  const map = safeReadJson(STORAGE_APPROVALS_KEY, {});
  map[token] = record;
  safeWriteJson(STORAGE_APPROVALS_KEY, map);
  return record;
}

export function getMockApprovalByToken(token) {
  const map = safeReadJson(STORAGE_APPROVALS_KEY, {});
  return map[token] || null;
}

export function getMockApprovalByAppointmentId(appointmentId) {
  const map = safeReadJson(STORAGE_APPROVALS_KEY, {});
  return Object.values(map).find((r) => String(r.appointment_id) === String(appointmentId)) || null;
}

export function completeMockApproval(token) {
  const map = safeReadJson(STORAGE_APPROVALS_KEY, {});
  const rec = map[token];
  if (!rec) return null;
  rec.approved = true;
  rec.approved_at = new Date().toISOString();
  rec.appointment = { ...rec.appointment, status: 'CONFIRMED' };
  map[token] = rec;
  safeWriteJson(STORAGE_APPROVALS_KEY, map);

  // Activate new client in mock client list if applicable
  if (rec.is_new_client && rec.appointment?.client_email) {
    addMockClient({
      id: rec.appointment.client_id,
      full_name: rec.appointment.client_name,
      email: rec.appointment.client_email,
      phone: rec.appointment.client_phone,
      account_status: 'active',
    });
  }
  return rec;
}

export function formatPesoShort(amount) {
  const num = Number(amount);
  if (!Number.isFinite(num) || num <= 0) return 'Price on request';
  if (num >= 1_000_000) {
    const m = num / 1_000_000;
    return `₱${Number.isInteger(m) ? m : m.toFixed(1)}M`;
  }
  return `₱${num.toLocaleString('en-PH')}`;
}

export function getMockInquirySummary(appointment) {
  if (!appointment) return null;
  const clientName = appointment.client_name || 'Client';
  const clientEmail = appointment.client_email || 'Not provided';
  const clientPhone = appointment.client_phone || 'Not provided';
  const agentName = appointment.agent_name || 'Human Shelter Principal Broker';
  const propertyTitle = appointment.property_title || 'Selected Property';
  const location = appointment.location || appointment.property_address || 'Metro Manila, Philippines';
  const dateStr = appointment.appointment_date || '';
  const timeStr = appointment.appointment_time || '10:00 AM';

  const matchedProp = MOCK_SCHEDULING_PROPERTIES.find(
    (p) => String(p.id) === String(appointment.property_id) || p.title === propertyTitle
  );

  const formatMdy = (iso) => {
    if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return '12/03/2026';
    const [y, m, d] = iso.split('-');
    return `${m}/${d}/${y}`;
  };

  const numSuffix = String(appointment.id || '00101').replace(/\D/g, '').slice(-5).padStart(5, '0');
  const isSalesperson = Boolean(appointment.agent_name && appointment.agent_name !== 'Unassigned Queue');
  const specsStr = matchedProp
    ? `${matchedProp.sqm} sqm · ${matchedProp.beds} BR · ${matchedProp.baths} BA (${matchedProp.property_type})`
    : 'Floor area & unit specs to be confirmed';
  const listingCode = matchedProp ? `HSR-${String(matchedProp.id).padStart(4, '0')}` : 'HSR-0101';

  const typeMeta = getInquiryTypeMeta(
    appointment.inquiry_type ||
      (String(appointment.appointment_type || '').toLowerCase().includes('contract')
        ? 'DOCUMENTATION_RESERVATION'
        : 'SITE_VISIT_CONSULTATION')
  );

  return {
    inquiry_id: appointment.inquiry_id || `INQ-2026-${numSuffix}`,
    intake: {
      ticket_no: `INQ-2026-${numSuffix}`,
      submitted_datetime: `${formatMdy(dateStr)} | ${timeStr}`,
      source_channel: 'Brokerage Website',
      assigned_practitioner: isSalesperson
        ? `${agentName} · PRC-RES-2026-01482 · DHSUD-NCR-A-009214`
        : 'Human Shelter Principal Broker · PRC-REB-0024891 · DHSUD-NCR-B-004192',
      inquiry_status:
        typeMeta.key === 'DOCUMENTATION_RESERVATION'
          ? 'Endorsed to Developer/Owner'
          : 'Scheduled for Viewing',
    },
    client: {
      full_name: clientName,
      mobile: clientPhone,
      email: clientEmail,
      current_city: 'Makati City, Metro Manila (Local)',
      nationality: 'Filipino',
      civil_status: 'Married',
      buyer_classification: 'Direct Buyer',
    },
    property: {
      target_reference: `${propertyTitle} (${listingCode})`,
      location,
      preferred_specs: specsStr,
      nature_of_inquiry: typeMeta.natureChecked,
      purchase_timeline: 'Immediate (Within 30 days)',
      financing_mode: 'Bank Financing',
      budget_range: '₱150,000,000 to ₱200,000,000',
      client_message:
        appointment.notes ||
        `Requesting private site viewing for ${propertyTitle} and updated payment computation.`,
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

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(intake.ticket_no || 'INQ')} - ${escapeHtml(appointment.property_title || '')}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Source+Serif+4:wght@600;700&display=swap" rel="stylesheet">
  <style>
    @page { size: A4 portrait; margin: 18mm; }
    * { box-sizing: border-box; }
    body {
      font-family: "Times New Roman", Times, serif;
      color: #000000;
      background: #ffffff;
      margin: 0;
      padding: 0;
      line-height: 1.5;
      font-size: 12pt;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .sheet { width: 100%; max-width: 210mm; margin: 0 auto; padding: 0 6mm 6mm; }
    .top-bar { display: none; }
    .doc-header {
      text-align: center;
      border-bottom: 2px solid #000000;
      padding-bottom: 8px;
      margin-bottom: 12px;
    }
    .org { font-size: 12pt; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; color: #000000; }
    h1 {
      font-family: "Times New Roman", Times, serif;
      font-size: 12pt;
      font-weight: 700;
      text-transform: uppercase;
      margin: 4px 0 2px;
      color: #000000;
    }
    .sec-bar {
      font-family: "Times New Roman", Times, serif;
      font-size: 12pt;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.03em;
      background: #f5f5f5;
      color: #000000;
      border: 1px solid #000000;
      border-bottom: none;
      padding: 4px 10px;
      margin-top: 12px;
    }
    .tbl {
      width: 100%;
      border-collapse: collapse;
      border: 1px solid #000000;
      table-layout: fixed;
      break-inside: avoid;
    }
    .tbl td {
      border: 1px solid #000000;
      padding: 6px 8px;
      vertical-align: top;
      color: #000000;
    }
    .lbl {
      display: block;
      font-size: 12pt;
      font-weight: 700;
      text-transform: uppercase;
      margin-bottom: 2px;
      color: #000000;
    }
    .val { font-size: 12pt; font-weight: 400; color: #000000; font-variant-numeric: tabular-nums; }
    .val-b { font-size: 12pt; font-weight: 700; color: #000000; font-variant-numeric: tabular-nums; }
    .chk-wrap { display: flex; flex-wrap: wrap; gap: 4px 14px; margin-top: 2px; }
    .chk-opt { display: inline-flex; align-items: center; gap: 5px; font-size: 12pt; color: #000000; }
    .chk-box {
      width: 12px;
      height: 12px;
      border: 1px solid #000000;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 10pt;
      font-weight: 700;
      line-height: 1;
      color: #000000;
    }
    .chk-box.checked { background: #000000; border-color: #000000; color: #ffffff; }
    .decl { font-size: 12pt; line-height: 1.5; margin: 0; color: #000000; }
    .sig-role { font-size: 12pt; font-weight: 700; text-transform: uppercase; color: #000000; margin-bottom: 28px; text-align: center; }
    .sig-line { border-top: 1px solid #000000; padding-top: 4px; font-size: 12pt; font-weight: 700; text-align: center; color: #000000; }
    .sig-sub { font-size: 12pt; margin-top: 2px; text-align: center; color: #000000; }
    @media print { .sheet { padding: 0; max-width: none; } }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="top-bar"><div class="top-bar-teal"></div><div class="top-bar-orange"></div></div>
    <div class="doc-header">
      <div class="org">Human Shelter Realty</div>
      <h1>PROPERTY INQUIRY FORM &amp; ACKNOWLEDGMENT SLIP</h1>
    </div>

    <div class="sec-bar">A. System / Intake Tracking Metadata</div>
    <table class="tbl">
      <tr>
        <td>
          <span class="lbl">Inquiry Reference / Ticket No.</span>
          <span class="val-b">${escapeHtml(intake.ticket_no)}</span>
        </td>
        <td>
          <span class="lbl">Date &amp; Exact Timestamp Submitted (MM/DD/YYYY | HH:MM AM/PM)</span>
          <span class="val-b">${escapeHtml(intake.submitted_datetime)}</span>
        </td>
      </tr>
      <tr>
        <td colspan="2">
          <span class="lbl">Submission Source / Channel</span>
          <div class="chk-wrap">${renderCheckGroupHtml(['Brokerage Website', 'Listing Portal', 'Social Media', 'Walk-In', 'Direct Referral'], intake.source_channel)}</div>
        </td>
      </tr>
      <tr>
        <td colspan="2">
          <span class="lbl">Assigned Broker / Accredited Salesperson (Name, PRC No., DHSUD No.)</span>
          <span class="val-b">${escapeHtml(intake.assigned_practitioner)}</span>
        </td>
      </tr>
      <tr>
        <td colspan="2">
          <span class="lbl">Inquiry Status</span>
          <div class="chk-wrap">${renderCheckGroupHtml(['New / Unread', 'Contacted', 'Scheduled for Viewing', 'Endorsed to Developer/Owner'], intake.inquiry_status)}</div>
        </td>
      </tr>
    </table>

    <div class="sec-bar">B. Client / Inquirer Details</div>
    <table class="tbl">
      <tr>
        <td>
          <span class="lbl">Full Name</span>
          <span class="val-b">${escapeHtml(cli.full_name)}</span>
        </td>
        <td>
          <span class="lbl">Current Location / City</span>
          <span class="val">${escapeHtml(cli.current_city)}</span>
        </td>
      </tr>
      <tr>
        <td>
          <span class="lbl">Mobile Number (SMS / Viber / WhatsApp)</span>
          <span class="val">${escapeHtml(cli.mobile)}</span>
        </td>
        <td>
          <span class="lbl">Email Address</span>
          <span class="val">${escapeHtml(cli.email)}</span>
        </td>
      </tr>
      <tr>
        <td>
          <span class="lbl">Nationality / Citizenship</span>
          <div class="chk-wrap">${renderCheckGroupHtml(['Filipino', 'Dual Citizen', 'Foreign National'], cli.nationality)}</div>
        </td>
        <td>
          <span class="lbl">Civil Status</span>
          <div class="chk-wrap">${renderCheckGroupHtml(['Single', 'Married'], cli.civil_status)}</div>
        </td>
      </tr>
      <tr>
        <td colspan="2">
          <span class="lbl">Buyer Classification</span>
          <div class="chk-wrap">${renderCheckGroupHtml(['Direct Buyer', 'Representing a Buyer (SPA / Family)', 'Co-Broker / Referring Agent'], cli.buyer_classification)}</div>
        </td>
      </tr>
    </table>

    <div class="sec-bar">C. Specific Property &amp; Transaction Details</div>
    <table class="tbl">
      <tr>
        <td>
          <span class="lbl">Target Property / Listing Reference</span>
          <span class="val-b">${escapeHtml(prop.target_reference)}</span>
        </td>
        <td>
          <span class="lbl">Property Location</span>
          <span class="val">${escapeHtml(prop.location)}</span>
        </td>
      </tr>
      <tr>
        <td>
          <span class="lbl">Preferred Unit / Lot Specs</span>
          <span class="val">${escapeHtml(prop.preferred_specs)}</span>
        </td>
        <td>
          <span class="lbl">Estimated Budget Range</span>
          <span class="val-b">${escapeHtml(prop.budget_range)}</span>
        </td>
      </tr>
      <tr>
        <td colspan="2">
          <span class="lbl">Nature of Inquiry (Check all that apply)</span>
          <div class="chk-wrap">${renderCheckGroupHtml(['Request for Sample Computation / Price List', 'Schedule a Site Viewing / Tripping', 'Check Unit / Lot Availability', 'Financing & Payment Terms Inquiry', 'Submit a Formal Offer / Letter of Intent'], prop.nature_of_inquiry)}</div>
        </td>
      </tr>
      <tr>
        <td colspan="2">
          <span class="lbl">Target Purchase Timeline</span>
          <div class="chk-wrap">${renderCheckGroupHtml(['Immediate (Within 30 days)', '1–3 Months', '3–6 Months', 'Just Browsing'], prop.purchase_timeline)}</div>
        </td>
      </tr>
      <tr>
        <td colspan="2">
          <span class="lbl">Preferred Payment / Financing Mode</span>
          <div class="chk-wrap">${renderCheckGroupHtml(['Spot Cash', 'Deferred Cash', 'Bank Financing', 'Pag-IBIG Housing Loan', 'In-House Financing'], prop.financing_mode)}</div>
        </td>
      </tr>
      <tr>
        <td colspan="2">
          <span class="lbl">Client Message / Specific Questions</span>
          <span class="val">${escapeHtml(prop.client_message)}</span>
        </td>
      </tr>
    </table>

    <div class="sec-bar">D. Compliance &amp; Acknowledgment (Mandatory Under PH Law)</div>
    <table class="tbl">
      <tr>
        <td colspan="2">
          <p class="decl"><span class="chk-box checked" style="margin-right:5px;">✓</span><strong>Data Privacy Consent (RA 10173):</strong> I agree to the collection and processing of my personal data by Human Shelter Realty for the purpose of responding to my property inquiry, providing computations, and coordinating property viewings in accordance with the Data Privacy Act of 2012.</p>
        </td>
      </tr>
      <tr>
        <td>
          <div class="sig-role">Client Submission Confirmation</div>
          <div class="sig-line">${escapeHtml(cli.full_name)}</div>
          <div class="sig-sub">${escapeHtml(comp.client_confirmation)}</div>
        </td>
        <td>
          <div class="sig-role">Brokerage Acknowledgment Receipt</div>
          <div class="sig-line">${escapeHtml(comp.received_by)}</div>
          <div class="sig-sub">Date &amp; Time Received: ${escapeHtml(comp.received_datetime)}</div>
        </td>
      </tr>
    </table>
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

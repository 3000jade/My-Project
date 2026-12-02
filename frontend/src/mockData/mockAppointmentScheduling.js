// Mock data & localStorage helpers for frontend-first appointment scheduling,
// visual property/agent assignment, new client creation, and email link / OTP approval.

const STORAGE_APPROVALS_KEY = 'hsr_mock_appointment_approvals_v1';
const STORAGE_CLIENTS_KEY = 'hsr_mock_clients_v1';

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
  const agentName = appointment.agent_name || 'Assigned Agent';
  const propertyTitle = appointment.property_title || 'Selected Property';
  const location = appointment.location || appointment.property_address || 'Metro Manila';

  return {
    inquiry_id: appointment.inquiry_id || `inq-${appointment.id || '101'}`,
    key_requests:
      appointment.notes ||
      `Requested a private walkthrough of ${propertyTitle} with floor plan review and neighborhood orientation.`,
    budget_financing: 'Pre-qualified cash or bank financing; open to 20% down payment upon reservation.',
    agreed_details: `Confirmed viewing on ${appointment.appointment_date || 'scheduled date'} at ${appointment.appointment_time || 'scheduled time'} (${location}).`,
    messages: [
      {
        id: 'm-1',
        sender_role: 'client',
        sender_name: clientName,
        timestamp: '2 days ago · 9:15 AM',
        body: `Hello, I am very interested in ${propertyTitle}. Is it still available for a private viewing this week?`,
      },
      {
        id: 'm-2',
        sender_role: 'agent',
        sender_name: agentName,
        timestamp: '2 days ago · 9:42 AM',
        body: `Good morning ${clientName}! Yes, ${propertyTitle} is available. I can arrange gate clearance and bring the updated floor plan and title summary.`,
      },
      {
        id: 'm-3',
        sender_role: 'client',
        sender_name: clientName,
        timestamp: 'Yesterday · 2:10 PM',
        body:
          appointment.notes ||
          `That sounds great. Let us proceed with the scheduled viewing on ${appointment.appointment_date} at ${appointment.appointment_time}.`,
      },
    ],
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

export function printInquirySummaryPdf(appointment, summary) {
  if (typeof window === 'undefined' || !appointment || !summary) return false;
  const popup = window.open('', '_blank', 'width=860,height=920');
  if (!popup) return false;

  const messagesHtml = (summary.messages || [])
    .map(
      (msg) => `
      <div class="msg">
        <div class="msg-head">
          <strong>${escapeHtml(msg.sender_name)}</strong>
          <span class="role">${msg.sender_role === 'client' ? 'Client' : 'Agent'}</span>
          <span class="time">${escapeHtml(msg.timestamp)}</span>
        </div>
        <p>${escapeHtml(msg.body)}</p>
      </div>`
    )
    .join('');

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Inquiry Summary - ${escapeHtml(appointment.property_title)}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0f172a; margin: 36px; line-height: 1.5; }
    .brand { font-size: 12px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #0f766e; }
    h1 { font-size: 22px; margin: 6px 0 4px; }
    .meta { font-size: 13px; color: #475569; margin-bottom: 24px; }
    .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; margin-bottom: 28px; }
    .box { border-left: 3px solid #0f766e; padding: 8px 12px; background: #f8fafc; }
    .box h3 { font-size: 11px; text-transform: uppercase; letter-spacing: 0.06em; color: #64748b; margin: 0 0 6px; }
    .box p { font-size: 13px; margin: 0; }
    h2 { font-size: 14px; text-transform: uppercase; letter-spacing: 0.06em; color: #334155; border-bottom: 1px solid #e2e8f0; padding-bottom: 6px; margin-bottom: 14px; }
    .msg { padding: 10px 14px; border: 1px solid #e2e8f0; border-radius: 8px; margin-bottom: 10px; }
    .msg-head { display: flex; gap: 8px; align-items: center; font-size: 12px; margin-bottom: 4px; }
    .role { background: #f1f5f9; color: #334155; padding: 1px 6px; border-radius: 999px; font-size: 11px; }
    .time { margin-left: auto; color: #64748b; }
    .msg p { margin: 0; font-size: 13px; }
    @media print { body { margin: 20px; } }
  </style>
</head>
<body>
  <div class="brand">Human Shelter Realty · Inquiry Summary</div>
  <h1>${escapeHtml(appointment.property_title)}</h1>
  <div class="meta">
    Client: <strong>${escapeHtml(appointment.client_name)}</strong> ·
    Agent: <strong>${escapeHtml(appointment.agent_name || 'Unassigned Queue')}</strong> ·
    Viewing: <strong>${escapeHtml(appointment.appointment_date)} at ${escapeHtml(appointment.appointment_time)}</strong>
  </div>
  <div class="grid">
    <div class="box">
      <h3>Key Requests</h3>
      <p>${escapeHtml(summary.key_requests)}</p>
    </div>
    <div class="box">
      <h3>Budget &amp; Financing</h3>
      <p>${escapeHtml(summary.budget_financing)}</p>
    </div>
    <div class="box">
      <h3>Agreed Details</h3>
      <p>${escapeHtml(summary.agreed_details)}</p>
    </div>
  </div>
  <h2>Recent Conversation</h2>
  ${messagesHtml}
</body>
</html>`;

  popup.document.open();
  popup.document.write(html);
  popup.document.close();
  popup.focus();
  setTimeout(() => popup.print(), 250);
  return true;
}

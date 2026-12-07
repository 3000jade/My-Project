export const MAX_SUGGESTED_PROPERTIES = 3;

const SUGGESTIONS_STORAGE_KEY = 'hsr_inquiry_suggestions_v1';
const FORM_DRAFT_STORAGE_KEY = 'hsr_inquiry_form_draft_v1';
const CLIENT_RECORDS_STORAGE_KEY = 'hsr_submitted_client_records_v1';
export const CLIENT_RECORDS_UPDATED_EVENT = 'hsr-client-records-updated';

function notifyClientRecordsUpdated() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(CLIENT_RECORDS_UPDATED_EVENT));
  }
}

function readStorageMap(key) {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writeStorageMap(key, map) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors in mock mode
  }
}

export function formatPesoPrice(raw) {
  if (raw == null || raw === '') return 'Price upon request';
  if (typeof raw === 'number' && !Number.isNaN(raw)) {
    return `₱${raw.toLocaleString('en-PH')}`;
  }
  const str = String(raw).trim();
  if (!str) return 'Price upon request';
  if (/^[₱$]|PHP/i.test(str)) return str;
  const numeric = Number(str.replace(/,/g, ''));
  if (!Number.isNaN(numeric) && numeric > 0) {
    return `₱${numeric.toLocaleString('en-PH')}`;
  }
  return str;
}

export function normalizePropertyRecord(raw = {}) {
  const id = String(raw.id || raw.ListingKey || raw.ListingId || '');
  const title =
    raw.title ||
    raw.name ||
    (raw.UnitNumber && raw.City ? `${raw.UnitNumber} — ${raw.City}` : raw.UnitNumber) ||
    'Untitled Property';
  const price = formatPesoPrice(raw.price ?? raw.price_raw ?? raw.ListPrice);
  const location =
    raw.location ||
    raw.address ||
    [raw.City, raw.StateOrProvince].filter(Boolean).join(', ') ||
    'Metro Manila';
  const image =
    raw.mainImage ||
    raw.image ||
    raw.images?.[0] ||
    raw.Media?.[0]?.MediaURL ||
    '';
  const bedrooms = raw.bedrooms ?? raw.beds ?? raw.BedroomsTotal ?? null;
  const bathrooms = raw.bathrooms ?? raw.baths ?? raw.BathroomsTotalInteger ?? null;
  const area =
    raw.sqm ||
    raw.area ||
    (raw.floor_area ? `${raw.floor_area} sqm` : null) ||
    (raw.LivingArea ? `${raw.LivingArea} ${raw.LivingAreaUnits || 'sqm'}` : null) ||
    null;
  const propertyType = raw.property_type || raw.propertyType || raw.PropertyType || 'Residential';
  const status = raw.listing_status || raw.status || raw.StandardStatus || 'Available';

  return {
    id,
    title,
    price,
    location,
    image,
    bedrooms,
    bathrooms,
    area,
    propertyType,
    status,
  };
}

export function loadInquirySuggestions(inquiryId) {
  if (!inquiryId) return [];
  const map = readStorageMap(SUGGESTIONS_STORAGE_KEY);
  const list = map[String(inquiryId)];
  return Array.isArray(list) ? list.slice(0, MAX_SUGGESTED_PROPERTIES) : [];
}

export function saveInquirySuggestions(inquiryId, properties = []) {
  if (!inquiryId) return [];
  const trimmed = (Array.isArray(properties) ? properties : [])
    .slice(0, MAX_SUGGESTED_PROPERTIES)
    .map((p) => normalizePropertyRecord(p));
  const map = readStorageMap(SUGGESTIONS_STORAGE_KEY);
  map[String(inquiryId)] = trimmed;
  writeStorageMap(SUGGESTIONS_STORAGE_KEY, map);
  return trimmed;
}

export function loadInquiryFormDraft(inquiryId) {
  if (!inquiryId) return null;
  const map = readStorageMap(FORM_DRAFT_STORAGE_KEY);
  return map[String(inquiryId)] || null;
}

export function saveInquiryFormDraft(inquiryId, draft) {
  if (!inquiryId) return draft;
  const map = readStorageMap(FORM_DRAFT_STORAGE_KEY);
  map[String(inquiryId)] = draft;
  writeStorageMap(FORM_DRAFT_STORAGE_KEY, map);
  return draft;
}

export function listSubmittedClientRecords() {
  const map = readStorageMap(CLIENT_RECORDS_STORAGE_KEY);
  return Object.values(map).sort(
    (a, b) => new Date(b.submittedAt || 0).getTime() - new Date(a.submittedAt || 0).getTime()
  );
}

export function getSubmittedClientRecord(inquiryId) {
  if (!inquiryId) return null;
  const map = readStorageMap(CLIENT_RECORDS_STORAGE_KEY);
  return map[String(inquiryId)] || null;
}

export function createEmptyReservationKyc(inquiry = null) {
  const nameParts = String(inquiry?.client_name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const firstName = nameParts[0] || '';
  const lastName = nameParts.length > 1 ? nameParts[nameParts.length - 1] : '';
  return {
    legalFirstName: firstName,
    legalMiddleName: '',
    legalLastName: lastName,
    suffix: '',
    dateOfBirth: '',
    placeOfBirth: '',
    nationality: 'Filipino',
    civilStatus: 'Single',
    spouseFullName: '',
    tin: '',
    govIdType1: 'Passport',
    govIdNumber1: '',
    govIdType2: '',
    govIdNumber2: '',
    permanentAddress: '',
    presentAddress: '',
    occupation: '',
    employerName: '',
    employerAddress: '',
    grossMonthlyIncome: '',
    sourceOfFunds: 'Salary',
    representativeName: '',
    representativeContact: '',
    representativeEmail: '',
    verifiedIdFileName: '',
    verifiedIdMimeType: '',
    verifiedIdDataUrl: '',
  };
}

export function submitClientInquiryRecord(inquiry = {}, formData = {}, property = null) {
  const key = String(inquiry.id || `client-${Date.now()}`);
  const map = readStorageMap(CLIENT_RECORDS_STORAGE_KEY);
  const existing = map[key] || {};
  const record = {
    id: key,
    inquiryId: key,
    referenceCode: inquiry.reference_code || key,
    agentId: inquiry.agent_id || 'agent-1',
    agentName: formData.agentName || inquiry.agent_name || 'Assigned Consultant',
    propertyId: property?.id || inquiry.property_id || '',
    propertyTitle: formData.targetReference || property?.title || inquiry.property_title || 'Property Inquiry',
    propertyLocation: formData.location || property?.location || inquiry.property_location || 'Metro Manila',
    fullName: formData.fullName || inquiry.client_name || 'Client',
    email: formData.email || inquiry.client_email || '',
    mobile: formData.mobile || inquiry.client_phone || '',
    currentCity: formData.currentCity || '',
    buyerClass: formData.buyerClass || 'Direct Buyer',
    preferredSpecs: formData.preferredSpecs || '',
    budgetRange: formData.budgetRange || '',
    financingMode: formData.financingMode || 'Bank Financing',
    purchaseTimeline: formData.purchaseTimeline || '1–3 Months',
    natureOfInquiry: Array.isArray(formData.natureOfInquiry) ? formData.natureOfInquiry : [],
    clientMessage: formData.clientMessage || '',
    reservationKyc: formData.reservationKyc || existing.reservationKyc || null,
    reviewStatus: 'pending_review',
    brokerNote: existing.reviewStatus === 'needs_revision' ? '' : existing.brokerNote || '',
    submittedAt: new Date().toISOString(),
    reviewedAt: null,
    reviewedBy: null,
  };
  map[key] = record;
  writeStorageMap(CLIENT_RECORDS_STORAGE_KEY, map);
  saveInquiryFormDraft(key, formData);
  notifyClientRecordsUpdated();
  return record;
}

export function reviewSubmittedClientRecord(
  inquiryId,
  { status = 'approved', brokerNote = '', reviewedBy = 'Supervising Broker' } = {}
) {
  if (!inquiryId) return null;
  const key = String(inquiryId);
  const map = readStorageMap(CLIENT_RECORDS_STORAGE_KEY);
  if (!map[key]) return null;
  const updated = {
    ...map[key],
    reviewStatus: status,
    brokerNote: String(brokerNote || '').trim(),
    reviewedAt: new Date().toISOString(),
    reviewedBy,
  };
  map[key] = updated;
  writeStorageMap(CLIENT_RECORDS_STORAGE_KEY, map);
  notifyClientRecordsUpdated();
  return updated;
}

export function extractAutoFillFromInquiry(inquiry = {}, propertyRecord = null) {
  const clientMessages = (Array.isArray(inquiry.messages) ? inquiry.messages : [])
    .filter((m) => m.sender === 'client' || !m.sender)
    .map((m) => m.content || '')
    .filter(Boolean);

  const combinedText = [
    ...clientMessages,
    inquiry.last_message || '',
    inquiry.message || '',
  ]
    .join(' ')
    .trim();
  const lower = combinedText.toLowerCase();

  let budgetRange = '';
  const pesoMatch = combinedText.match(
    /(?:₱|php|p)\s*[\d,]+(?:\.\d+)?\s*(?:m|million|k)?|\b\d+(?:\.\d+)?\s*(?:m|million)\b/i
  );
  if (pesoMatch) {
    budgetRange = pesoMatch[0].trim();
  } else if (propertyRecord?.price && propertyRecord.price !== 'Price upon request') {
    budgetRange = propertyRecord.price;
  } else if (inquiry.property_price) {
    budgetRange = formatPesoPrice(inquiry.property_price);
  }

  let financingMode = '';
  if (/pag[\s-]?ibig/i.test(lower)) financingMode = 'Pag-IBIG Housing Loan';
  else if (/spot\s*cash|\bcash\b/i.test(lower)) financingMode = 'Spot Cash';
  else if (/deferred/i.test(lower)) financingMode = 'Deferred Cash';
  else if (/in[\s-]?house/i.test(lower)) financingMode = 'In-House Financing';
  else if (/bank|loan|mortgage|financing/i.test(lower)) financingMode = 'Bank Financing';

  let purchaseTimeline = '';
  if (/immediate|asap|this month|within 30 days|urgent|right away/i.test(lower)) {
    purchaseTimeline = 'Immediate (Within 30 days)';
  } else if (/1\s*[-–to]+\s*3\s*months|next month|couple months/i.test(lower)) {
    purchaseTimeline = '1–3 Months';
  } else if (/3\s*[-–to]+\s*6\s*months|later this year|half a year/i.test(lower)) {
    purchaseTimeline = '3–6 Months';
  } else if (/just browsing|exploring|looking around/i.test(lower)) {
    purchaseTimeline = 'Just Browsing';
  }

  let buyerClass = 'Direct Buyer';
  if (/co[\s-]?broker|referring agent|broker/i.test(lower)) {
    buyerClass = 'Co-Broker / Referring Agent';
  } else if (
    /spa|representing|on behalf|for my (?:parents|mom|dad|sister|brother|family)/i.test(lower)
  ) {
    buyerClass = 'Representing a Buyer (SPA / Family)';
  }

  const natureSet = new Set();
  if (inquiry.inquiry_type === 'SITE_VISIT' || inquiry.inquiry_type === 'SITE_VISIT_CONSULTATION') {
    natureSet.add('Schedule a Site Viewing / Tripping');
  }
  if (
    inquiry.inquiry_type === 'CONSULTATION' ||
    inquiry.inquiry_type === 'SITE_VISIT_CONSULTATION'
  ) {
    natureSet.add('Financing & Payment Terms Inquiry');
  }
  if (inquiry.inquiry_type === 'DOCUMENTATION_RESERVATION') {
    natureSet.add('Submit a Formal Offer / Letter of Intent');
  }
  if (/computation|price list|sample|amortization|downpayment/i.test(lower)) {
    natureSet.add('Request for Sample Computation / Price List');
  }
  if (/view|visit|tripping|tour|ocular/i.test(lower)) {
    natureSet.add('Schedule a Site Viewing / Tripping');
  }
  if (/availab|still open|available/i.test(lower)) {
    natureSet.add('Check Unit / Lot Availability');
  }
  if (/financing|payment terms|bank|pag[\s-]?ibig/i.test(lower)) {
    natureSet.add('Financing & Payment Terms Inquiry');
  }
  if (/offer|reserve|reservation|letter of intent|loi/i.test(lower)) {
    natureSet.add('Submit a Formal Offer / Letter of Intent');
  }
  if (natureSet.size === 0) {
    natureSet.add('Schedule a Site Viewing / Tripping');
  }

  const preferredSpecs = propertyRecord
    ? [
        propertyRecord.bedrooms ? `${propertyRecord.bedrooms}BR` : null,
        propertyRecord.bathrooms ? `${propertyRecord.bathrooms}BA` : null,
        propertyRecord.area || null,
      ]
        .filter(Boolean)
        .join(' • ')
    : '';

  const formData = {
    fullName: inquiry.client_name || '',
    email: inquiry.client_email || '',
    mobile: inquiry.client_phone || '',
    currentCity: inquiry.client_city || '',
    buyerClass,
    targetReference: propertyRecord?.title || inquiry.property_title || '',
    location: propertyRecord?.location || inquiry.property_location || inquiry.location || '',
    preferredSpecs,
    budgetRange,
    financingMode: financingMode || 'Bank Financing',
    purchaseTimeline: purchaseTimeline || '1–3 Months',
    natureOfInquiry: Array.from(natureSet),
    clientMessage:
      clientMessages.length > 0
        ? clientMessages.slice(-2).join(' | ')
        : inquiry.last_message || inquiry.message || '',
  };

  const filledFields = [];
  const missingFields = [];

  if (formData.fullName) filledFields.push('Client Name');
  else missingFields.push('Client Name');

  if (pesoMatch) filledFields.push('Budget Range');
  else missingFields.push('Budget Range (estimated from listing)');

  if (financingMode) filledFields.push('Financing Mode');
  else missingFields.push('Financing Mode (defaulted)');

  if (purchaseTimeline) filledFields.push('Purchase Timeline');
  else missingFields.push('Purchase Timeline (defaulted)');

  if (formData.natureOfInquiry.length > 0) filledFields.push('Nature of Inquiry');

  return { formData, filledFields, missingFields };
}

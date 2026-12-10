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
  const rawLocation = typeof raw.location === 'object' && raw.location !== null
    ? [raw.location.address, raw.location.city, raw.location.stateOrProvince || raw.location.state].filter(Boolean).join(', ')
    : raw.location;
  const location =
    rawLocation ||
    raw.address ||
    [raw.city || raw.City, raw.state_or_province || raw.StateOrProvince].filter(Boolean).join(', ') ||
    'Metro Manila';
  const image =
    raw.mainImage ||
    raw.image ||
    raw.images?.[0] ||
    raw.Media?.[0]?.MediaURL ||
    '';
  const bedrooms =
    raw.bedrooms ?? raw.bedrooms_total ?? raw.bedroomsTotal ?? raw.beds ?? raw.specs?.bedroomsTotal ?? raw.specs?.beds ?? raw.BedroomsTotal ?? null;
  const bathrooms =
    raw.bathrooms ?? raw.bathrooms_total_integer ?? raw.bathroomsTotalInteger ?? raw.baths ?? raw.specs?.bathroomsTotalInteger ?? raw.specs?.baths ?? raw.BathroomsTotalInteger ?? null;
  const rawFloorArea =
    raw.living_area ?? raw.livingArea ?? raw.floor_area ?? raw.sqft ?? raw.specs?.livingArea ?? raw.specs?.sqft ?? raw.LivingArea ?? null;
  const area =
    (typeof raw.sqm === 'string' && raw.sqm.trim() ? raw.sqm : null) ||
    (typeof raw.area === 'string' && raw.area.trim() ? raw.area : null) ||
    (rawFloorArea != null && Number(rawFloorArea) > 0 ? `${Number(rawFloorArea).toLocaleString()} sqm` : null);
  const rawLotArea = raw.lot_size_area ?? raw.lotSizeArea ?? raw.specs?.lotSizeArea ?? null;
  const lotArea =
    raw.lotArea ||
    (rawLotArea != null && Number(rawLotArea) > 0 ? `${Number(rawLotArea).toLocaleString()} sqm` : null);
  const propertyType = raw.property_type || raw.propertyType || raw.specs?.propertyType || raw.PropertyType || 'Residential';
  const status = raw.standard_status || raw.standardStatus || raw.listing_status || raw.status || raw.StandardStatus || 'Available';
  const transactionType = raw.transaction_type || raw.transactionType || raw.specs?.transactionType || 'For Sale';
  const listingCode = raw.listing_id || raw.listingId || raw.listing_key || raw.listingKey || null;
  const parking = raw.parking_total ?? raw.parkingTotal ?? raw.parking ?? raw.specs?.parkingTotal ?? null;
  const furnishing = raw.furnishing || raw.specs?.furnishing || null;
  const propertyCondition = raw.property_condition || raw.propertyCondition || raw.specs?.propertyCondition || null;
  const rawAssocFee = raw.association_fee ?? raw.associationFee ?? raw.pricing?.associationFee ?? null;
  const associationFee = rawAssocFee != null && Number(rawAssocFee) > 0 ? formatPesoPrice(Number(rawAssocFee)) : null;
  const associationFeeFrequency = raw.association_fee_frequency || raw.associationFeeFrequency || raw.pricing?.associationFeeFrequency || 'Monthly';
  const developerName = raw.developer_name || raw.developerName || null;
  const agentName = raw.agent_name || raw.agentName || raw.agent?.name || null;
  const description = raw.public_remarks || raw.publicRemarks || raw.description || null;
  const features = Array.isArray(raw.features) && raw.features.length > 0
    ? raw.features
    : Array.isArray(raw.amenities) && raw.amenities.length > 0
      ? raw.amenities
      : [];

  return {
    id,
    listingCode,
    title,
    price,
    location,
    image,
    bedrooms,
    bathrooms,
    area,
    lotArea,
    parking,
    furnishing,
    propertyCondition,
    propertyType,
    transactionType,
    status,
    associationFee,
    associationFeeFrequency,
    developerName,
    agentName,
    description,
    features,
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

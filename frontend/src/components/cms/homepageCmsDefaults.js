import { resolveCanonicalStandardStatus } from '@/services/propertyService';

export const HOMEPAGE_CMS_SLUGS = {
  gallery: 'home-gallery',
  neighborhoods: 'home-neighborhoods',
  buyerProtection: 'home-buyer-protection',
  partners: 'home-partners',
  clientStories: 'home-client-stories',
  awards: 'home-awards',
  footer: 'site-footer',
};

export const DEFAULT_GALLERY_SECTION = {
  subtitle: 'Gallery',
  title: 'Featured Properties',
  description: '',
  featured_property_ids: [],
};

export const DEFAULT_NEIGHBORHOODS_SECTION = {
  subtitle: 'Locations',
  title: 'Locations',
  description: '',
  items: [
    {
      id: 'cavite',
      tag: 'Label',
      name: 'Location 1',
      location: 'Subtitle',
      tagline: 'Subtitle',
      description: 'Short description.',
      image: '',
      stats: 'Summary',
    },
    {
      id: 'laguna',
      tag: 'Label',
      name: 'Location 2',
      location: 'Subtitle',
      tagline: 'Subtitle',
      description: 'Short description.',
      image: '',
      stats: 'Summary',
    },
    {
      id: 'antipolo',
      tag: 'Label',
      name: 'Location 3',
      location: 'Subtitle',
      tagline: 'Subtitle',
      description: 'Short description.',
      image: '',
      stats: 'Summary',
    },
    {
      id: 'taguig-bgc',
      tag: 'Label',
      name: 'Location 4',
      location: 'Subtitle',
      tagline: 'Subtitle',
      description: 'Short description.',
      image: '',
      stats: 'Summary',
    },
    {
      id: 'quezon-city',
      tag: 'Label',
      name: 'Location 5',
      location: 'Subtitle',
      tagline: 'Subtitle',
      description: 'Short description.',
      image: '',
      stats: 'Summary',
    },
  ],
};

export const DEFAULT_BUYER_PROTECTION_SECTION = {
  subtitle: 'Buyers Guide',
  title: 'Buyers Guide',
  description: '',
  steps: [
    {
      id: 'platform-search',
      number: '01',
      badge: 'Step Label',
      title: 'Step 1',
      shortDesc: 'Short summary for step 1.',
      extendedDesc: 'Detailed description for step 1.',
      stats: [
        { label: 'Metric 1', value: '--' },
        { label: 'Metric 2', value: '--' },
      ],
    },
    {
      id: 'financial-prep',
      number: '02',
      badge: 'Step Label',
      title: 'Step 2',
      shortDesc: 'Short summary for step 2.',
      extendedDesc: 'Detailed description for step 2.',
      stats: [
        { label: 'Metric 1', value: '--' },
        { label: 'Metric 2', value: '--' },
      ],
    },
    {
      id: 'evaluation-inquiry',
      number: '03',
      badge: 'Step Label',
      title: 'Step 3',
      shortDesc: 'Short summary for step 3.',
      extendedDesc: 'Detailed description for step 3.',
      stats: [
        { label: 'Metric 1', value: '--' },
        { label: 'Metric 2', value: '--' },
      ],
    },
    {
      id: 'viewings-checklist',
      number: '04',
      badge: 'Step Label',
      title: 'Step 4',
      shortDesc: 'Short summary for step 4.',
      extendedDesc: 'Detailed description for step 4.',
      stats: [
        { label: 'Metric 1', value: '--' },
        { label: 'Metric 2', value: '--' },
      ],
    },
    {
      id: 'offer-closing',
      number: '05',
      badge: 'Step Label',
      title: 'Step 5',
      shortDesc: 'Short summary for step 5.',
      extendedDesc: 'Detailed description for step 5.',
      stats: [
        { label: 'Metric 1', value: '--' },
        { label: 'Metric 2', value: '--' },
      ],
    },
    {
      id: 'safety-fraud',
      number: '06',
      badge: 'Step Label',
      title: 'Step 6',
      shortDesc: 'Short summary for step 6.',
      extendedDesc: 'Detailed description for step 6.',
      stats: [
        { label: 'Metric 1', value: '--' },
        { label: 'Metric 2', value: '--' },
      ],
    },
  ],
};

export const DEFAULT_PARTNERS_SECTION = {
  subtitle: 'Partner Developers',
  title: 'Trusted Developers',
  description: '',
};

export const DEFAULT_CLIENT_STORIES_SECTION = {
  subtitle: 'Subtitle',
  title: 'Section Title',
  stories: [
    { id: '1', quote: 'Client quote goes here.', author: 'Client 1', location: 'Subtitle' },
    { id: '2', quote: 'Client quote goes here.', author: 'Client 2', location: 'Subtitle' },
    { id: '3', quote: 'Client quote goes here.', author: 'Client 3', location: 'Subtitle' },
  ],
};

export const DEFAULT_AWARDS_SECTION = {
  subtitle: '',
  title: 'Section Title',
  description: 'Section description.',
};

export const DEFAULT_FOOTER_SECTION = {
  company_name: 'Human Shelter Realty Corp.',
  accreditation: 'Founded 1989 · PRC & DHSUD Accredited',
  address: '26 Domitilla St., Provident Village, Tañong, Marikina City',
  phone: '+63 917 320 6778',
  email: 'support@humanshelter.info',
  website_url: 'https://www.humanshelter.info',
  join_url: 'https://www.humanshelter.info/join-human-shelter',
  youtube_url: 'https://www.youtube.com/@humanshelterofficial',
  office_hours: 'Mon–Fri, 8:30 AM – 5:30 PM',
  branches_summary: 'Marikina (Main), Pampanga, Tarlac, Batangas, Bulacan, Cavite',
  copyright_text: 'Human Shelter Realty Corp. All rights reserved.',
};

export function sanitizeExternalUrl(url, fallback = '') {
  if (typeof url !== 'string') return fallback;
  const trimmed = url.trim();
  if (!trimmed) return fallback;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return trimmed;
    }
    return fallback;
  } catch {
    return fallback;
  }
}

export function mergeSectionPayload(cmsItem, defaults) {
  if (!cmsItem || typeof cmsItem !== 'object') {
    return { ...defaults };
  }
  const payload = cmsItem.payload && typeof cmsItem.payload === 'object' ? cmsItem.payload : {};
  const merged = { ...defaults };

  for (const key of Object.keys(defaults)) {
    const value = payload[key];
    if (value !== undefined && value !== null) {
      if (typeof value === 'string' && value.trim() === '' && key !== 'description') {
        continue;
      }
      merged[key] = value;
    }
  }

  if (typeof cmsItem.title === 'string' && cmsItem.title.trim() && 'title' in defaults && !payload.title) {
    merged.title = cmsItem.title.trim();
  }
  if (typeof cmsItem.summary === 'string' && cmsItem.summary.trim() && 'description' in defaults && !payload.description) {
    merged.description = cmsItem.summary.trim();
  }

  return merged;
}

function formatStatusLabel(listingType, status) {
  const raw = String(listingType || status || 'For Sale').toLowerCase();
  if (raw.includes('rent') || raw.includes('lease')) return 'For Rent';
  if (raw.includes('pre')) return 'Pre-Selling';
  return 'For Sale';
}

function extractPrimaryImage(property) {
  if (!property) return null;
  if (typeof property.primary_image === 'string' && property.primary_image) return property.primary_image;
  if (typeof property.image === 'string' && property.image) return property.image;
  if (Array.isArray(property.images) && property.images.length > 0) {
    const first = property.images[0];
    return typeof first === 'string' ? first : first?.url || first?.image_url || null;
  }
  if (Array.isArray(property.media) && property.media.length > 0) {
    const first = property.media[0];
    return typeof first === 'string' ? first : first?.url || first?.media_url || null;
  }
  return null;
}

export function mapPropertyToGalleryCard(property) {
  const bedrooms = Number(property?.bedrooms ?? property?.beds ?? property?.specs?.beds) || 0;
  const bathrooms = Number(property?.bathrooms ?? property?.baths ?? property?.specs?.baths) || 0;
  const area =
    Number(
      property?.floor_area ??
        property?.lot_area ??
        property?.specs?.floorArea ??
        property?.specs?.lotArea ??
        property?.specs?.area
    ) || 0;
  const parking = Number(property?.garage ?? property?.parking ?? property?.specs?.parking) || 0;
  const numericPrice =
    Number(property?.price_raw) ||
    (typeof property?.price === 'number'
      ? property.price
      : Number(String(property?.price || '').replace(/[^0-9.-]+/g, ''))) ||
    0;
  const locObj = property?.location && typeof property.location === 'object' ? property.location : null;
  const locationParts = [
    property?.city || locObj?.city,
    property?.province || locObj?.stateOrProvince,
  ].filter(Boolean);
  const location =
    locationParts.length > 0
      ? locationParts.join(', ')
      : typeof property?.location === 'string' && property.location
        ? property.location
        : property?.address || locObj?.address || 'Philippines';

  const specParts = [];
  if (bedrooms > 0) specParts.push(`${bedrooms} Beds`);
  if (bathrooms > 0) specParts.push(`${bathrooms} Baths`);
  if (area > 0) specParts.push(`${area.toLocaleString()} sqm`);

  const status = formatStatusLabel(property?.listing_type || property?.transactionType, property?.status);

  return {
    ...property,
    id: String(property?.id ?? ''),
    refCode: property?.reference_code
      ? `REF: ${property.reference_code}`
      : `REF: HS-${String(property?.id ?? '').slice(0, 6).toUpperCase()}`,
    status: property?.status || status,
    statusColor: status === 'Pre-Selling' ? 'bg-on-surface-variant/90' : 'bg-primary/90',
    title: property?.title || 'Featured Property',
    propertySubType: property?.property_type || property?.propertyType || property?.specs?.propertyType || 'Residence',
    typeColor: 'bg-accent',
    architect: property?.developer || '',
    yearBuilt: property?.year_built ? String(property.year_built) : '',
    location: locObj || location,
    price_raw: numericPrice,
    price: property?.formattedPrice || (numericPrice > 0 ? `₱ ${numericPrice.toLocaleString('en-PH')}` : 'Upon Request'),
    priceSuffix: status === 'For Rent' ? '/ mo' : '',
    specs: property?.specs && typeof property.specs === 'object' ? property.specs : specParts.join(' • ') || 'Contact for details',
    area: area > 0 ? `${area.toLocaleString()} sqm` : '--',
    rooms: bedrooms > 0 || bathrooms > 0 ? `${bedrooms} Bed • ${bathrooms} Bath` : '--',
    parking: parking > 0 ? `${parking} Cars` : '--',
    image: extractPrimaryImage(property),
    tagline: property?.description || '',
    publicRemarks: property?.description || property?.publicRemarks || '',
    features: Array.isArray(property?.amenities) ? property.amenities.slice(0, 4) : [],
  };
}

export function extractPropertiesList(result) {
  if (Array.isArray(result)) return result;
  if (Array.isArray(result?.data)) return result.data;
  if (Array.isArray(result?.properties)) return result.properties;
  if (Array.isArray(result?.items)) return result.items;
  return [];
}

export function isActiveProperty(property) {
  if (!property || typeof property !== 'object') return false;
  if (property.isPublished === false || property.is_published === false) return false;
  return (
    resolveCanonicalStandardStatus(
      property.standardStatus || property.standard_status,
      property.status
    ) === 'Active'
  );
}

export function resolveFeaturedProperties(allProperties, featuredIds) {
  if (!Array.isArray(allProperties) || !Array.isArray(featuredIds) || featuredIds.length === 0) {
    return [];
  }
  const activeProperties = allProperties.filter(isActiveProperty);
  const byId = new Map(activeProperties.map((item) => [String(item?.id), item]));
  const result = [];
  for (const rawId of featuredIds) {
    const match = byId.get(String(rawId));
    if (match) result.push(match);
  }
  return result;
}

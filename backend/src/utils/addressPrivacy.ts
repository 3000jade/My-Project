const STAFF_ADDRESS_ROLES = new Set(['broker', 'agent', 'admin']);
const HIDDEN_ADDRESS_MODES = new Set(['General Area Only', 'Approximate Area (250m)']);

export function canViewHiddenAddress(role?: string | null): boolean {
  return STAFF_ADDRESS_ROLES.has(String(role || '').trim().toLowerCase());
}

export function isListingAddressHidden(property: any): boolean {
  if (!property || typeof property !== 'object') return false;
  const rawPrivacy =
    property.mapPinPrivacy ||
    property.map_pin_privacy ||
    property.customResoAttributes?.mapPinPrivacy ||
    property.custom_reso_attributes?.mapPinPrivacy ||
    'Exact Location';
  return HIDDEN_ADDRESS_MODES.has(String(rawPrivacy).trim());
}

export function buildGeneralAreaAddress(property: any): string {
  if (!property || typeof property !== 'object') return 'Philippines';
  const loc = property.location && typeof property.location === 'object' ? property.location : {};
  const rawBarangay = property.barangay || loc.barangay || '';
  const barangay = rawBarangay
    ? `Brgy. ${String(rawBarangay).trim().replace(/^brgy\.?\s*/i, '')}`
    : null;
  const city = property.city || property.City || loc.city || null;
  const province =
    property.state_or_province ||
    property.StateOrProvince ||
    property.province ||
    loc.stateOrProvince ||
    loc.state ||
    null;

  const rawParts = [barangay, city, province, 'Philippines'].filter(Boolean);
  const seen = new Set<string>();
  const parts: string[] = [];
  for (const part of rawParts) {
    const clean = String(part).trim();
    const key = clean.toLowerCase();
    if (clean && !seen.has(key)) {
      seen.add(key);
      parts.push(clean);
    }
  }
  return parts.length > 0 ? parts.join(', ') : 'Philippines';
}

/**
 * Strips exact street/building/subdivision address fields when a listing uses
 * "General Area Only" privacy and the viewer is not a broker, agent, or admin.
 * Preserves map coordinates and general area (barangay, city, province).
 */
export function redactHiddenPropertyAddress<T>(property: T, userRole?: string | null): T {
  if (!property || typeof property !== 'object') return property;
  if (!isListingAddressHidden(property) || canViewHiddenAddress(userRole)) {
    return property;
  }

  const p = property as Record<string, any>;
  const generalArea = buildGeneralAreaAddress(p);
  const next: Record<string, any> = { ...p };

  if (p.location && typeof p.location === 'object') {
    next.location = {
      ...p.location,
      address: generalArea,
      unparsedAddress: generalArea,
      buildingName: null,
      building_name: null,
      subdivisionName: null,
      ...(Object.prototype.hasOwnProperty.call(p.location, 'subdivision_name')
        ? { subdivision_name: null }
        : {}),
    };
  } else if (typeof p.location === 'string') {
    next.location = generalArea;
  }

  if (Object.prototype.hasOwnProperty.call(p, 'address')) next.address = generalArea;
  if (Object.prototype.hasOwnProperty.call(p, 'unparsed_address')) next.unparsed_address = generalArea;
  if (Object.prototype.hasOwnProperty.call(p, 'UnparsedAddress')) next.UnparsedAddress = generalArea;
  if (Object.prototype.hasOwnProperty.call(p, 'street_address')) next.street_address = null;
  if (Object.prototype.hasOwnProperty.call(p, 'streetAddress')) next.streetAddress = null;
  if (Object.prototype.hasOwnProperty.call(p, 'building_name')) next.building_name = null;
  if (Object.prototype.hasOwnProperty.call(p, 'buildingName')) next.buildingName = null;
  if (Object.prototype.hasOwnProperty.call(p, 'subdivision_name')) next.subdivision_name = null;
  if (Object.prototype.hasOwnProperty.call(p, 'subdivisionName')) next.subdivisionName = null;
  if (Object.prototype.hasOwnProperty.call(p, 'SubdivisionName')) next.SubdivisionName = null;

  return next as T;
}

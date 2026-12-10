export const MAX_PLACES_PER_CATEGORY = 3;

export const NEARBY_CATEGORIES = [
  {
    value: 'school',
    label: 'School',
    groupLabel: 'Schools',
    pinColor: '#1D4ED8',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
    example: 'e.g. De La Salle Santiago Zobel',
  },
  {
    value: 'hospital',
    label: 'Hospital',
    groupLabel: 'Hospitals',
    pinColor: '#DC2626',
    badgeClass: 'bg-red-50 text-red-600 border-red-200',
    example: 'e.g. Asian Hospital and Medical Center',
  },
  {
    value: 'mall_grocery',
    label: 'Mall & Grocery',
    groupLabel: 'Malls & Groceries',
    pinColor: '#D97706',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
    example: 'e.g. Alabang Town Center',
  },
  {
    value: 'transit_highway',
    label: 'Transit & Highway',
    groupLabel: 'Transit & Highways',
    pinColor: '#0F766E',
    badgeClass: 'bg-teal-50 text-teal-700 border-teal-200',
    example: 'e.g. SLEX Alabang Exit / MRT Ayala',
  },
  {
    value: 'workplace_cbd',
    label: 'Workplace & CBD',
    groupLabel: 'Workplaces & CBDs',
    pinColor: '#475569',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
    example: 'e.g. Filinvest Corporate City / BGC',
  },
  {
    value: 'park_lifestyle',
    label: 'Park & Lifestyle',
    groupLabel: 'Parks & Lifestyle',
    pinColor: '#15803D',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    example: 'e.g. Ayala Triangle Gardens',
  },
  {
    value: 'custom',
    label: 'Custom',
    groupLabel: 'Other Landmarks',
    pinColor: '#F68E61',
    badgeClass: 'bg-orange-50 text-orange-700 border-orange-200',
    example: 'e.g. St. James Parish / Village Gate',
  },
];

export function getNearbyCategoryMeta(category) {
  return (
    NEARBY_CATEGORIES.find((c) => c.value === category) ||
    NEARBY_CATEGORIES[NEARBY_CATEGORIES.length - 1]
  );
}

export function calculateDistanceKm(lat1, lng1, lat2, lng2) {
  const aLat = Number(lat1);
  const aLng = Number(lng1);
  const bLat = Number(lat2);
  const bLng = Number(lng2);
  if (
    !Number.isFinite(aLat) ||
    !Number.isFinite(aLng) ||
    !Number.isFinite(bLat) ||
    !Number.isFinite(bLng)
  ) {
    return 0;
  }
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(bLat - aLat);
  const dLng = toRad(bLng - aLng);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLng / 2) ** 2;
  const km = 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(km * 10) / 10;
}

export function estimateTravelMetrics(originLat, originLng, destLat, destLng, preferredMode) {
  const distanceKm = calculateDistanceKm(originLat, originLng, destLat, destLng);
  const travelMode = preferredMode === 'walk' || preferredMode === 'drive'
    ? preferredMode
    : distanceKm <= 0.8
      ? 'walk'
      : 'drive';
  const roadKm = distanceKm * 1.25;
  const speedKmh = travelMode === 'walk' ? 4.5 : 22;
  const travelMins = Math.max(2, Math.round((roadKm / speedKmh) * 60));
  return { distanceKm, travelMins, travelMode };
}

export function normalizeNearbyPlaceItems(rawItems) {
  if (!Array.isArray(rawItems)) return [];
  const counts = {};
  const result = [];

  for (let i = 0; i < rawItems.length; i += 1) {
    const item = rawItems[i];
    if (!item || typeof item !== 'object') continue;
    const name = String(item.name || '').trim();
    if (!name) continue;

    const categoryMeta = getNearbyCategoryMeta(item.category);
    const cat = categoryMeta.value;
    counts[cat] = (counts[cat] || 0) + 1;
    if (counts[cat] > MAX_PLACES_PER_CATEGORY) continue;

    const lat = Number(item.lat);
    const lng = Number(item.lng);
    const distanceKm = Number(item.distanceKm);
    const travelMins = Number(item.travelMins);

    result.push({
      id: String(item.id || `${cat}-${i}-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`),
      name,
      category: cat,
      distanceKm: Number.isFinite(distanceKm) && distanceKm >= 0 ? Math.round(distanceKm * 10) / 10 : 0,
      travelMins: Number.isFinite(travelMins) && travelMins > 0 ? Math.round(travelMins) : 5,
      travelMode: item.travelMode === 'walk' ? 'walk' : 'drive',
      lat: Number.isFinite(lat) ? lat : null,
      lng: Number.isFinite(lng) ? lng : null,
      source:
        item.source === 'google_places' || item.source === 'openstreetmap'
          ? item.source
          : 'manual',
    });
  }

  return result;
}

export function mergeNearbyPlaceItems(existingItems = [], incomingItems = []) {
  const existing = normalizeNearbyPlaceItems(existingItems);
  const incoming = normalizeNearbyPlaceItems(incomingItems);
  const keptManualCount = existing.filter((item) => item.source === 'manual').length;

  const counts = {};
  const seenKeys = new Set();
  const merged = [];

  for (const item of existing) {
    const key = `${item.category}::${item.name.toLowerCase()}`;
    seenKeys.add(key);
    counts[item.category] = (counts[item.category] || 0) + 1;
    merged.push(item);
  }

  let addedCount = 0;
  for (const item of incoming) {
    const key = `${item.category}::${item.name.toLowerCase()}`;
    if (seenKeys.has(key)) continue;
    if ((counts[item.category] || 0) >= MAX_PLACES_PER_CATEGORY) continue;
    seenKeys.add(key);
    counts[item.category] = (counts[item.category] || 0) + 1;
    merged.push(item);
    addedCount += 1;
  }

  const categoryCount = new Set(merged.map((item) => item.category)).size;
  return { items: merged, addedCount, keptManualCount, categoryCount };
}

export function syncNearbyPinsFromItems(items = []) {
  return normalizeNearbyPlaceItems(items)
    .filter((item) => item.lat != null && item.lng != null)
    .map((item) => ({
      category: item.category,
      label: `${item.name} (${item.travelMins} mins ${item.travelMode})`,
      lat: item.lat,
      lng: item.lng,
    }));
}

export function groupNearbyPlaceItems(items = []) {
  const normalized = normalizeNearbyPlaceItems(items);
  return NEARBY_CATEGORIES.map((cat) => ({
    ...cat,
    items: normalized.filter((item) => item.category === cat.value),
  })).filter((group) => group.items.length > 0);
}

import phLocationService from '@/services/phLocationService';

function normalizeGeoToken(value = '') {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\b\d{4}\b/g, ' ')
    .replace(/\b(city of|municipality of|barangay|brgy\.?)\b/g, ' ')
    .replace(/\bcity\b/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function segmentMatches(segments, fullNormalized, candidateName) {
  const normCandidate = normalizeGeoToken(candidateName);
  if (!normCandidate || normCandidate.length < 3) return false;
  if (segments.some((seg) => seg === normCandidate)) return 3;
  if (segments.some((seg) => seg.includes(normCandidate))) return 2;
  if (fullNormalized.includes(normCandidate)) return 1;
  return 0;
}

/**
 * Matches a Google Maps formatted address string against Philippine PSA PSGC
 * Region, Province, City/Municipality, and Barangay records.
 */
export async function matchPsgcLocation(addressText, locationService = phLocationService) {
  const raw = String(addressText || '').trim();
  if (!raw) return null;

  const segments = raw
    .split(',')
    .map((s) => normalizeGeoToken(s))
    .filter(Boolean);
  const fullNormalized = normalizeGeoToken(raw);
  if (!fullNormalized) return null;

  const regions = locationService.getRegions() || [];
  let matchedRegion = null;
  let matchedProvince = null;

  // 1. Check NCR / Metro Manila first
  if (
    segments.some((s) => s === 'metro manila' || s === 'ncr' || s.includes('national capital')) ||
    fullNormalized.includes('metro manila')
  ) {
    matchedRegion =
      regions.find((r) => String(r.regionCode) === '13') ||
      regions.find((r) => normalizeGeoToken(r.regionName).includes('ncr')) ||
      null;
  }

  // 2. Otherwise look for an explicit Province match across regions
  if (!matchedRegion) {
    let bestProvScore = 0;
    for (const reg of regions) {
      const provs = locationService.getProvinces(reg.regionCode) || [];
      for (const prov of provs) {
        const score = segmentMatches(segments, fullNormalized, prov.provinceName);
        if (score > bestProvScore) {
          bestProvScore = score;
          matchedRegion = reg;
          matchedProvince = prov;
        }
      }
    }
  }

  // 3. Find matching City/Municipality
  let matchedCity = null;
  const findBestCity = (cities) => {
    let best = null;
    let bestScore = 0;
    for (const city of cities) {
      const score = segmentMatches(segments, fullNormalized, city.cityName);
      if (score > bestScore) {
        bestScore = score;
        best = city;
      }
    }
    return best;
  };

  if (matchedProvince) {
    matchedCity = findBestCity(
      locationService.getCities({
        regionCode: matchedRegion.regionCode,
        provinceCode: matchedProvince.provinceCode,
      }) || []
    );
  } else if (matchedRegion) {
    matchedCity = findBestCity(
      locationService.getCities({ regionCode: matchedRegion.regionCode }) || []
    );
  } else {
    // Fallback: search all regions & provinces if neither Metro Manila nor Province was explicitly named
    for (const reg of regions) {
      const isProvApp = locationService.isProvinceApplicable(reg.regionCode);
      if (!isProvApp) {
        const city = findBestCity(locationService.getCities({ regionCode: reg.regionCode }) || []);
        if (city) {
          matchedRegion = reg;
          matchedCity = city;
          break;
        }
      } else {
        const provs = locationService.getProvinces(reg.regionCode) || [];
        for (const prov of provs) {
          const city = findBestCity(
            locationService.getCities({
              regionCode: reg.regionCode,
              provinceCode: prov.provinceCode,
            }) || []
          );
          if (city) {
            matchedRegion = reg;
            matchedProvince = prov;
            matchedCity = city;
            break;
          }
        }
        if (matchedCity) break;
      }
    }
  }

  if (!matchedRegion && !matchedCity) return null;

  // 4. Match Barangay when a city was found
  let matchedBarangay = null;
  if (matchedCity?.cityCode) {
    try {
      const barangays = (await locationService.getBarangays(matchedCity.cityCode)) || [];
      let bestBrgyScore = 0;
      for (const brgy of barangays) {
        const score = segmentMatches(segments, fullNormalized, brgy.barangayName);
        if (score > bestBrgyScore) {
          bestBrgyScore = score;
          matchedBarangay = brgy;
        }
      }
    } catch {
      // Non-fatal: keep region/province/city match
    }
  }

  const isProvApplicable = matchedRegion
    ? locationService.isProvinceApplicable(matchedRegion.regionCode)
    : false;

  return {
    region: matchedRegion?.regionName || '',
    region_psgc_code: matchedRegion?.regionCode || '',
    province: isProvApplicable ? matchedProvince?.provinceName || '' : matchedRegion?.regionName || '',
    province_psgc_code: isProvApplicable ? matchedProvince?.provinceCode || '' : '',
    city: matchedCity?.cityName || '',
    city_psgc_code: matchedCity?.cityCode || '',
    barangay: matchedBarangay?.barangayName || '',
    barangay_psgc_code: matchedBarangay?.barangayCode || '',
  };
}

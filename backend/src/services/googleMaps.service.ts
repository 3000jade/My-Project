import axios from 'axios';
import { config } from '../config';
import logger from '../utils/logger';
import type { CommuteEstimate } from '../../../shared/types/integrations';

// Preset luxury lifestyle & commercial hubs in Metro Manila for luxury property commute analysis
const PRESET_DESTINATIONS = [
  { name: 'Bonifacio High Street (BGC Central)', address: 'Bonifacio High Street, Taguig', lat: 14.5509, lng: 121.0505 },
  { name: 'Ayala Avenue (Makati CBD)', address: 'Ayala Ave, Makati, Metro Manila', lat: 14.5547, lng: 121.0244 },
  { name: 'NAIA International Terminal 3', address: 'NAIA Terminal 3, Pasay', lat: 14.5204, lng: 121.0152 },
  { name: 'International School Manila (ISM)', address: 'University Parkway, BGC, Taguig', lat: 14.5528, lng: 121.0583 },
  { name: 'Manila Polo Club', address: 'McKinley Rd, Forbes Park, Makati', lat: 14.5441, lng: 121.0366 },
];

// Simple in-memory cache for Autocomplete to control API quota consumption
const autocompleteCache = new Map<string, { timestamp: number; data: any[] }>();
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

export class GoogleMapsService {
  /**
   * Geocode text address into exact coordinates
   */
  public static async geocodeAddress(address: string): Promise<{
    latitude: number;
    longitude: number;
    formattedAddress: string;
    postalCode?: string;
  }> {
    const { googleMapsApiKey, isMockMode } = config.integrations;

    if (isMockMode || !googleMapsApiKey) {
      logger.warn(`[GoogleMapsService] Mock mode active: geocoding address "${address}"`);
      // Deterministic mock coordinates centered around BGC / Makati luxury corridor
      return {
        latitude: 14.5489 + (address.length % 10) * 0.001,
        longitude: 121.0503 + (address.length % 7) * 0.001,
        formattedAddress: address.includes('BGC')
          ? '5th Ave & 28th St, Bonifacio Global City, Taguig, 1634 Metro Manila'
          : `${address}, Metro Manila, Philippines`,
        postalCode: '1634',
      };
    }

    try {
      const url = `https://maps.googleapis.com/maps/api/geocode/json`;
      const response = await axios.get(url, {
        params: {
          address,
          key: googleMapsApiKey,
        },
      });

      const result = response.data?.results?.[0];
      if (result) {
        const { lat, lng } = result.geometry.location;
        const postalObj = result.address_components?.find((c: any) => c.types.includes('postal_code'));

        return {
          latitude: lat,
          longitude: lng,
          formattedAddress: result.formatted_address,
          postalCode: postalObj?.long_name,
        };
      }

      // Legacy Geocoding API requires billing; fall back to Places API (New) Text Search
      const textResp = await axios.post(
        'https://places.googleapis.com/v1/places:searchText',
        { textQuery: address, regionCode: 'PH' },
        {
          headers: {
            'X-Goog-Api-Key': googleMapsApiKey,
            'X-Goog-FieldMask': 'places.formattedAddress,places.location,places.addressComponents',
            'Content-Type': 'application/json',
          },
        }
      );

      const place = textResp.data?.places?.[0];
      if (!place?.location) {
        throw new Error(`Address "${address}" could not be geocoded.`);
      }

      const postalObj = place.addressComponents?.find((c: any) => c.types?.includes('postal_code'));
      return {
        latitude: place.location.latitude,
        longitude: place.location.longitude,
        formattedAddress: place.formattedAddress || address,
        postalCode: postalObj?.longText || postalObj?.shortText,
      };
    } catch (err: any) {
      logger.error('[GoogleMapsService] Geocoding error:', err.message);
      throw err;
    }
  }

  /**
   * Places Autocomplete proxy with 5-minute memory caching
   */
  public static async placesAutocomplete(
    input: string,
    country: string = 'ph'
  ): Promise<Array<{ description: string; placeId: string; mainText: string; secondaryText: string }>> {
    const cacheKey = `${input.toLowerCase().trim()}_${country}`;
    const cached = autocompleteCache.get(cacheKey);

    if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
      return cached.data;
    }

    const { googleMapsApiKey, isMockMode } = config.integrations;

    if (isMockMode || !googleMapsApiKey) {
      const mockPredictions = [
        {
          description: `${input} - Bonifacio Global City, Taguig, Metro Manila`,
          placeId: 'ChIJmock_bgc_123',
          mainText: `${input} Residences`,
          secondaryText: 'Bonifacio Global City, Taguig',
        },
        {
          description: `${input} - Ayala Avenue, Makati CBD, Metro Manila`,
          placeId: 'ChIJmock_makati_456',
          mainText: `${input} Tower`,
          secondaryText: 'Ayala Avenue, Makati',
        },
        {
          description: `${input} - Rockwell Center, Makati, Metro Manila`,
          placeId: 'ChIJmock_rockwell_789',
          mainText: `${input} Penthouse`,
          secondaryText: 'Rockwell Center, Makati',
        },
      ];

      autocompleteCache.set(cacheKey, { timestamp: Date.now(), data: mockPredictions });
      return mockPredictions;
    }

    try {
      const response = await axios.post(
        'https://places.googleapis.com/v1/places:autocomplete',
        {
          input,
          ...(country ? { includedRegionCodes: [country.toLowerCase()] } : {}),
        },
        {
          headers: {
            'X-Goog-Api-Key': googleMapsApiKey,
            'Content-Type': 'application/json',
          },
        }
      );

      const predictions = (response.data?.suggestions || [])
        .map((s: any) => s.placePrediction)
        .filter(Boolean)
        .map((p: any) => ({
          description: p.text?.text || '',
          placeId: p.placeId || '',
          mainText: p.structuredFormat?.mainText?.text || p.text?.text || '',
          secondaryText: p.structuredFormat?.secondaryText?.text || '',
        }));

      autocompleteCache.set(cacheKey, { timestamp: Date.now(), data: predictions });
      return predictions;
    } catch (err: any) {
      logger.error('[GoogleMapsService] Autocomplete error:', err.message);
      return [];
    }
  }

  private static estimateCommuteFallback(origin: {
    latitude: number;
    longitude: number;
  }): CommuteEstimate[] {
    // shortcut: straight-line * 1.25 road factor at 22 km/h Metro Manila avg; upgrade to Routes API when enabled in GCP
    const toRad = (deg: number) => (deg * Math.PI) / 180;
    return PRESET_DESTINATIONS.map((dest) => {
      const dLat = toRad(dest.lat - origin.latitude);
      const dLng = toRad(dest.lng - origin.longitude);
      const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(toRad(origin.latitude)) * Math.cos(toRad(dest.lat)) * Math.sin(dLng / 2) ** 2;
      const straightKm = 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      const roadKm = Math.max(0.5, Math.round(straightKm * 1.25 * 10) / 10);
      const durationMin = Math.max(3, Math.round((roadKm / 22) * 60));
      return {
        destination: dest.address,
        destinationName: dest.name,
        distanceText: `${roadKm.toFixed(1)} km`,
        distanceMeters: Math.round(roadKm * 1000),
        durationText: `~${durationMin} mins`,
        durationSeconds: durationMin * 60,
        mode: 'driving',
      };
    });
  }

  /**
   * Calculate drive-time commute matrix to key luxury commercial hubs
   */
  public static async calculateCommuteMatrix(origin: {
    latitude: number;
    longitude: number;
  }): Promise<CommuteEstimate[]> {
    const { googleMapsApiKey, isMockMode } = config.integrations;

    if (isMockMode || !googleMapsApiKey) {
      return this.estimateCommuteFallback(origin);
    }

    try {
      const destinationsStr = PRESET_DESTINATIONS.map((d) => `${d.lat},${d.lng}`).join('|');
      const originStr = `${origin.latitude},${origin.longitude}`;

      const url = `https://maps.googleapis.com/maps/api/distancematrix/json`;
      const response = await axios.get(url, {
        params: {
          origins: originStr,
          destinations: destinationsStr,
          mode: 'driving',
          departure_time: 'now',
          key: googleMapsApiKey,
        },
      });

      if (response.data?.status !== 'OK') {
        logger.warn(
          `[GoogleMapsService] Distance Matrix returned ${response.data?.status}: ${response.data?.error_message || 'no details'}. Using coordinate estimate fallback.`
        );
        return this.estimateCommuteFallback(origin);
      }

      const elements = response.data?.rows?.[0]?.elements || [];
      const fallback = this.estimateCommuteFallback(origin);

      return PRESET_DESTINATIONS.map((dest, idx) => {
        const elem = elements[idx] || {};
        if (elem.status !== 'OK' || !elem.duration?.text) {
          return fallback[idx];
        }
        return {
          destination: dest.address,
          destinationName: dest.name,
          distanceText: elem.distance?.text || fallback[idx].distanceText,
          distanceMeters: elem.distance?.value || fallback[idx].distanceMeters,
          durationText: elem.duration_in_traffic?.text || elem.duration?.text,
          durationSeconds: elem.duration_in_traffic?.value || elem.duration?.value || fallback[idx].durationSeconds,
          mode: 'driving',
        };
      });
    } catch (err: any) {
      logger.warn('[GoogleMapsService] Distance Matrix error, using coordinate estimate fallback:', err.message);
      return this.estimateCommuteFallback(origin);
    }
  }

  /**
   * Check 360 Street View panorama coverage
   */
  public static async checkStreetViewCoverage(
    latitude: number,
    longitude: number
  ): Promise<{ available: boolean; status: string; panoId?: string }> {
    const { googleMapsApiKey, isMockMode } = config.integrations;

    if (isMockMode || !googleMapsApiKey) {
      return {
        available: true,
        status: 'OK',
        panoId: 'mock-street-view-pano-12345',
      };
    }

    try {
      const url = `https://maps.googleapis.com/maps/api/streetview/metadata`;
      const response = await axios.get(url, {
        params: {
          location: `${latitude},${longitude}`,
          key: googleMapsApiKey,
        },
      });

      const isOk = response.data?.status === 'OK';
      return {
        available: isOk,
        status: response.data?.status || 'UNKNOWN',
        panoId: response.data?.pano_id,
      };
    } catch (err: any) {
      logger.error('[GoogleMapsService] Street view metadata check error:', err.message);
      return { available: false, status: 'ERROR' };
    }
  }

  /**
   * Reverse geocode coordinates into a structured address via Google Maps Geocoding API
   */
  public static async reverseGeocode(
    latitude: number,
    longitude: number
  ): Promise<{
    latitude: number;
    longitude: number;
    formattedAddress: string;
    city?: string;
    subdivision?: string;
    postalCode?: string;
  }> {
    const { googleMapsApiKey, isMockMode } = config.integrations;

    if (isMockMode || !googleMapsApiKey) {
      return {
        latitude,
        longitude,
        formattedAddress: 'Metro Manila, Philippines',
        city: 'Makati',
        postalCode: '1200',
      };
    }

    try {
      const url = `https://maps.googleapis.com/maps/api/geocode/json`;
      const response = await axios.get(url, {
        params: {
          latlng: `${latitude},${longitude}`,
          key: googleMapsApiKey,
        },
      });

      const result = response.data?.results?.[0];
      if (!result) {
        return { latitude, longitude, formattedAddress: `${latitude.toFixed(5)}, ${longitude.toFixed(5)}` };
      }

      const components: any[] = result.address_components || [];
      const cityObj = components.find((c) => c.types.includes('locality') || c.types.includes('administrative_area_level_2'));
      const subObj = components.find((c) => c.types.includes('sublocality') || c.types.includes('neighborhood'));
      const postalObj = components.find((c) => c.types.includes('postal_code'));

      return {
        latitude,
        longitude,
        formattedAddress: result.formatted_address,
        city: cityObj?.long_name,
        subdivision: subObj?.long_name,
        postalCode: postalObj?.long_name,
      };
    } catch (err: any) {
      logger.error('[GoogleMapsService] Reverse geocode error:', err.message);
      return { latitude, longitude, formattedAddress: `${latitude.toFixed(5)}, ${longitude.toFixed(5)}` };
    }
  }

  /**
   * Generate Nearby Places (highway, transit, school, hospital, mall) + map coordinates
   * using Google Places Nearby Search and/or Groq AI, with clean Philippine city fallbacks.
   */
  /**
   * Fetch verified nearby landmarks around a property's coordinates using Google Places API.
   * Returns structured items across 6 core buyer categories (up to 3 each), plus backwards-compatible fields.
   */
  public static async suggestNearbyPlaces(context: {
    latitude?: number;
    longitude?: number;
    address?: string;
    barangay?: string;
    city?: string;
    province?: string;
    region?: string;
  }): Promise<{
    highway: string;
    transit: string;
    school: string;
    hospital: string;
    mall: string;
    items: Array<{
      id: string;
      name: string;
      category: string;
      distanceKm: number;
      travelMins: number;
      travelMode: 'drive' | 'walk';
      lat: number;
      lng: number;
      source: 'google_places' | 'openstreetmap';
    }>;
    nearbyPins: Array<{ category: string; label: string; lat: number; lng: number }>;
    source: string;
    notice?: string;
  }> {
    let baseLat = Number(context.latitude);
    let baseLng = Number(context.longitude);
    let hasCoords = Number.isFinite(baseLat) && Number.isFinite(baseLng) && (baseLat !== 0 || baseLng !== 0);
    const { googleMapsApiKey, isMockMode } = config.integrations;
    const locationParts = [context.address, context.barangay, context.city, context.province, context.region]
      .filter((part) => Boolean(part && String(part).trim()));
    const cityLabel = locationParts.join(', ') || 'Metro Manila, Philippines';

    const emptyResponse = (notice: string) => ({
      highway: '',
      transit: '',
      school: '',
      hospital: '',
      mall: '',
      items: [],
      nearbyPins: [],
      source: 'unavailable',
      notice,
    });

    // If no map pin was dropped yet, resolve coordinates via Google Geocoding -> OpenStreetMap Nominatim
    if (!hasCoords && locationParts.length > 0) {
      try {
        const geocoded = await this.geocodeAddress(`${cityLabel}, Philippines`);
        if (Number.isFinite(geocoded.latitude) && Number.isFinite(geocoded.longitude)) {
          baseLat = geocoded.latitude;
          baseLng = geocoded.longitude;
          hasCoords = true;
        }
      } catch {
        // Fall through to free Nominatim geocoding
      }

      if (!hasCoords) {
        try {
          const nomResp = await axios.get('https://nominatim.openstreetmap.org/search', {
            params: {
              q: `${cityLabel}, Philippines`,
              format: 'json',
              limit: 1,
              countrycodes: 'ph',
            },
            headers: { 'User-Agent': 'HumanShelterRealty/1.0' },
            timeout: 8000,
          });
          const hit = Array.isArray(nomResp.data) ? nomResp.data[0] : null;
          if (hit && Number.isFinite(Number(hit.lat)) && Number.isFinite(Number(hit.lon))) {
            baseLat = Number(hit.lat);
            baseLng = Number(hit.lon);
            hasCoords = true;
          }
        } catch (nomErr: any) {
          logger.warn('[GoogleMapsService] Nominatim geocode fallback failed:', nomErr.message);
        }
      }
    }

    if (!hasCoords) {
      return emptyResponse('Could not locate that address on the map. Drop a property pin or enter a specific city/barangay first.');
    }

    const calcDistanceKm = (lat1: number, lng1: number, lat2: number, lng2: number): number => {
      const toRad = (deg: number) => (deg * Math.PI) / 180;
      const dLat = toRad(lat2 - lat1);
      const dLng = toRad(lng2 - lng1);
      const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
      const km = 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      return Math.round(km * 10) / 10;
    };

    const makeItem = (
      id: string,
      name: string,
      category: string,
      pLat: number,
      pLng: number,
      source: 'google_places' | 'openstreetmap'
    ) => {
      const distanceKm = calcDistanceKm(baseLat, baseLng, pLat, pLng);
      const travelMode: 'drive' | 'walk' = distanceKm <= 0.8 ? 'walk' : 'drive';
      const roadKm = distanceKm * 1.25;
      const speedKmh = travelMode === 'walk' ? 4.5 : 22;
      const travelMins = Math.max(2, Math.round((roadKm / speedKmh) * 60));
      return {
        id,
        name: String(name).trim(),
        category,
        distanceKm,
        travelMins,
        travelMode,
        lat: pLat,
        lng: pLng,
        source,
      };
    };

    const buildResponse = (
      items: Array<ReturnType<typeof makeItem>>,
      source: 'google_places' | 'openstreetmap'
    ) => {
      const firstLabel = (cat: string) => {
        const hit = items.find((item) => item.category === cat);
        return hit ? `${hit.name} (${hit.travelMins} mins)` : '';
      };

      const nearbyPins = items.map((item) => ({
        category: item.category,
        label: `${item.name} (${item.travelMins} mins ${item.travelMode})`,
        lat: item.lat,
        lng: item.lng,
      }));

      return {
        highway: firstLabel('transit_highway'),
        transit: firstLabel('transit_highway'),
        school: firstLabel('school'),
        hospital: firstLabel('hospital'),
        mall: firstLabel('mall_grocery'),
        items,
        nearbyPins,
        source,
      };
    };

    // 1. Primary: Google Places API (New) — places.googleapis.com/v1/places:searchNearby
    if (!isMockMode && googleMapsApiKey) {
      const GOOGLE_NEW_QUERIES: Array<{ category: string; includedTypes: string[]; radius: number }> = [
        { category: 'school', includedTypes: ['school', 'university'], radius: 4000 },
        { category: 'hospital', includedTypes: ['hospital'], radius: 5000 },
        { category: 'mall_grocery', includedTypes: ['shopping_mall', 'supermarket'], radius: 4000 },
        { category: 'transit_highway', includedTypes: ['transit_station', 'train_station', 'bus_station'], radius: 4000 },
        { category: 'workplace_cbd', includedTypes: ['corporate_office', 'bank'], radius: 5000 },
        { category: 'park_lifestyle', includedTypes: ['park'], radius: 4000 },
      ];

      try {
        const results = await Promise.all(
          GOOGLE_NEW_QUERIES.map(async ({ category, includedTypes, radius }) => {
            const response = await axios.post(
              'https://places.googleapis.com/v1/places:searchNearby',
              {
                includedTypes,
                maxResultCount: 3,
                rankPreference: 'DISTANCE',
                locationRestriction: {
                  circle: {
                    center: { latitude: baseLat, longitude: baseLng },
                    radius,
                  },
                },
              },
              {
                headers: {
                  'Content-Type': 'application/json',
                  'X-Goog-Api-Key': googleMapsApiKey,
                  'X-Goog-FieldMask': 'places.id,places.displayName,places.location',
                },
                timeout: 8000,
              }
            );
            const rawList = Array.isArray(response.data?.places) ? response.data.places : [];
            return rawList
              .filter((p: any) => p?.displayName?.text && p?.location)
              .slice(0, 3)
              .map((p: any, idx: number) =>
                makeItem(
                  p.id || `gp-${category}-${idx}`,
                  p.displayName.text,
                  category,
                  Number(p.location.latitude),
                  Number(p.location.longitude),
                  'google_places'
                )
              );
          })
        );

        const googleItems = results.flat();
        if (googleItems.length > 0) {
          return buildResponse(googleItems, 'google_places');
        }
      } catch (err: any) {
        logger.warn('[GoogleMapsService] Google Places (New) unavailable, falling back to OpenStreetMap:', err.message);
      }
    }

    // 2. Free Verified Fallback: OpenStreetMap Overpass API (real GPS coordinates within 3.5 km)
    const radiusMeters = 3500;
    const overpassQuery = `[out:json][timeout:12];
(
  nwr["amenity"~"^(school|college|university|hospital|clinic|bus_station)$"]["name"](around:${radiusMeters},${baseLat},${baseLng});
  nwr["shop"~"^(mall|supermarket|department_store)$"]["name"](around:${radiusMeters},${baseLat},${baseLng});
  nwr["railway"~"^(station|halt|subway_entrance)$"]["name"](around:${radiusMeters},${baseLat},${baseLng});
  nwr["highway"="motorway_junction"]["name"](around:${radiusMeters},${baseLat},${baseLng});
  nwr["office"]["name"](around:${radiusMeters},${baseLat},${baseLng});
  nwr["leisure"~"^(park|garden|playground)$"]["name"](around:${radiusMeters},${baseLat},${baseLng});
);
out center 120;`;

    const classifyOsmElement = (tags: Record<string, string>): string | null => {
      if (['school', 'college', 'university'].includes(tags.amenity)) return 'school';
      if (['hospital', 'clinic'].includes(tags.amenity)) return 'hospital';
      if (['mall', 'supermarket', 'department_store'].includes(tags.shop)) return 'mall_grocery';
      if (
        tags.amenity === 'bus_station' ||
        ['station', 'halt', 'subway_entrance'].includes(tags.railway) ||
        tags.highway === 'motorway_junction'
      ) {
        return 'transit_highway';
      }
      if (tags.office) return 'workplace_cbd';
      if (['park', 'garden', 'playground'].includes(tags.leisure)) return 'park_lifestyle';
      return null;
    };

    const overpassEndpoints = [
      'https://overpass-api.de/api/interpreter',
      'https://overpass.kumi.systems/api/interpreter',
    ];

    for (const endpoint of overpassEndpoints) {
      try {
        const resp = await axios.post(endpoint, `data=${encodeURIComponent(overpassQuery)}`, {
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            'User-Agent': 'HumanShelterRealty/1.0',
          },
          timeout: 12000,
        });

        const elements = Array.isArray(resp.data?.elements) ? resp.data.elements : [];
        const byCategory = new Map<string, Array<ReturnType<typeof makeItem>>>();
        const seenNames = new Set<string>();

        for (const el of elements) {
          const tags = el?.tags || {};
          const name = String(tags.name || '').trim();
          if (!name) continue;
          const category = classifyOsmElement(tags);
          if (!category) continue;
          const pLat = Number(el.lat ?? el.center?.lat);
          const pLng = Number(el.lon ?? el.center?.lon);
          if (!Number.isFinite(pLat) || !Number.isFinite(pLng)) continue;

          const dedupeKey = `${category}::${name.toLowerCase()}`;
          if (seenNames.has(dedupeKey)) continue;
          seenNames.add(dedupeKey);

          const item = makeItem(`osm-${el.type}-${el.id}`, name, category, pLat, pLng, 'openstreetmap');
          const list = byCategory.get(category) || [];
          list.push(item);
          byCategory.set(category, list);
        }

        const osmItems: Array<ReturnType<typeof makeItem>> = [];
        for (const list of byCategory.values()) {
          list.sort((a, b) => a.distanceKm - b.distanceKm);
          osmItems.push(...list.slice(0, 3));
        }

        if (osmItems.length > 0) {
          return buildResponse(osmItems, 'openstreetmap');
        }
      } catch (osmErr: any) {
        logger.warn(`[GoogleMapsService] Overpass lookup failed on ${endpoint}:`, osmErr.message);
      }
    }

    return emptyResponse('No verified nearby landmarks were found in this area. Use Add Place to drop custom pins.');
  }
}

export default GoogleMapsService;

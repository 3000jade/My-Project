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
      if (!result) {
        throw new Error(`Address "${address}" could not be geocoded.`);
      }

      const { lat, lng } = result.geometry.location;
      const postalObj = result.address_components?.find((c: any) => c.types.includes('postal_code'));

      return {
        latitude: lat,
        longitude: lng,
        formattedAddress: result.formatted_address,
        postalCode: postalObj?.long_name,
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
      const url = `https://maps.googleapis.com/maps/api/place/autocomplete/json`;
      const response = await axios.get(url, {
        params: {
          input,
          components: country ? `country:${country}` : undefined,
          key: googleMapsApiKey,
        },
      });

      const predictions = (response.data?.predictions || []).map((p: any) => ({
        description: p.description,
        placeId: p.place_id,
        mainText: p.structured_formatting?.main_text || p.description,
        secondaryText: p.structured_formatting?.secondary_text || '',
      }));

      autocompleteCache.set(cacheKey, { timestamp: Date.now(), data: predictions });
      return predictions;
    } catch (err: any) {
      logger.error('[GoogleMapsService] Autocomplete error:', err.message);
      return [];
    }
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
      return PRESET_DESTINATIONS.map((dest, i) => {
        const estDistanceKm = (2.5 + i * 2.8).toFixed(1);
        const estDurationMin = Math.round(8 + i * 9);
        return {
          destination: dest.address,
          destinationName: dest.name,
          distanceText: `${estDistanceKm} km`,
          distanceMeters: Math.round(parseFloat(estDistanceKm) * 1000),
          durationText: `${estDurationMin} mins`,
          durationSeconds: estDurationMin * 60,
          mode: 'driving',
        };
      });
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

      const elements = response.data?.rows?.[0]?.elements || [];

      return PRESET_DESTINATIONS.map((dest, idx) => {
        const elem = elements[idx] || {};
        return {
          destination: dest.address,
          destinationName: dest.name,
          distanceText: elem.distance?.text || 'N/A',
          distanceMeters: elem.distance?.value || 0,
          durationText: elem.duration_in_traffic?.text || elem.duration?.text || 'N/A',
          durationSeconds: elem.duration_in_traffic?.value || elem.duration?.value || 0,
          mode: 'driving',
        };
      });
    } catch (err: any) {
      logger.error('[GoogleMapsService] Distance Matrix error:', err.message);
      return [];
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
      source: 'google_places' | 'ai_fallback';
    }>;
    nearbyPins: Array<{ category: string; label: string; lat: number; lng: number }>;
    source: string;
    notice?: string;
  }> {
    const baseLat = Number(context.latitude);
    const baseLng = Number(context.longitude);
    const hasCoords = Number.isFinite(baseLat) && Number.isFinite(baseLng) && (baseLat !== 0 || baseLng !== 0);
    const { googleMapsApiKey, isMockMode } = config.integrations;
    const cityLabel = [context.barangay, context.city, context.province, context.region]
      .filter(Boolean)
      .join(', ') || 'Metro Manila, Philippines';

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

    if (!hasCoords) {
      return emptyResponse('Drop the property pin on the map first so nearby landmarks can be found around the exact location.');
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

    const buildResponse = (
      items: Array<{
        id: string;
        name: string;
        category: string;
        distanceKm: number;
        travelMins: number;
        travelMode: 'drive' | 'walk';
        lat: number;
        lng: number;
        source: 'google_places' | 'ai_fallback';
      }>,
      source: 'google_places' | 'ai_fallback'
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

    const CATEGORY_QUERIES: Array<{
      category: string;
      params: Record<string, string | number>;
    }> = [
      { category: 'school', params: { type: 'school', rankby: 'distance' } },
      { category: 'hospital', params: { type: 'hospital', rankby: 'distance' } },
      { category: 'mall_grocery', params: { keyword: 'mall OR supermarket OR grocery', rankby: 'distance' } },
      { category: 'transit_highway', params: { keyword: 'station OR terminal OR highway exit', rankby: 'distance' } },
      { category: 'workplace_cbd', params: { keyword: 'business park OR corporate center OR IT park', radius: 6000 } },
      { category: 'park_lifestyle', params: { type: 'park', rankby: 'distance' } },
    ];

    // 1. Primary: Google Places Nearby Search API
    if (!isMockMode && googleMapsApiKey) {
      try {
        const results = await Promise.all(
          CATEGORY_QUERIES.map(async ({ category, params }) => {
            const response = await axios.get('https://maps.googleapis.com/maps/api/place/nearbysearch/json', {
              params: {
                location: `${baseLat},${baseLng}`,
                ...params,
                key: googleMapsApiKey,
              },
              timeout: 8000,
            });
            const status = response.data?.status;
            if (status && status !== 'OK' && status !== 'ZERO_RESULTS') {
              logger.warn(`[GoogleMapsService] Places nearbysearch (${category}) status: ${status}`);
              return [];
            }
            const rawList = Array.isArray(response.data?.results) ? response.data.results : [];
            return rawList
              .filter((place: any) => place?.name && place?.geometry?.location)
              .slice(0, 3)
              .map((place: any, idx: number) => {
                const pLat = Number(place.geometry.location.lat);
                const pLng = Number(place.geometry.location.lng);
                const distanceKm = calcDistanceKm(baseLat, baseLng, pLat, pLng);
                const travelMode: 'drive' | 'walk' = distanceKm <= 0.8 ? 'walk' : 'drive';
                const roadKm = distanceKm * 1.25;
                const speedKmh = travelMode === 'walk' ? 4.5 : 22;
                const travelMins = Math.max(2, Math.round((roadKm / speedKmh) * 60));
                return {
                  id: place.place_id || `${category}-${idx}-${Date.now()}`,
                  name: String(place.name).trim(),
                  category,
                  distanceKm,
                  travelMins,
                  travelMode,
                  lat: pLat,
                  lng: pLng,
                  source: 'google_places' as const,
                };
              });
          })
        );

        const googleItems = results.flat();
        if (googleItems.length > 0) {
          return buildResponse(googleItems, 'google_places');
        }
      } catch (err: any) {
        logger.warn('[GoogleMapsService] Google Places nearby lookup failed, trying AI fallback:', err.message);
      }
    }

    // 2. Fallback: Use AI model when Google Places API has no key or no response
    const groqKey = config.groqApiKey || (config.xaiApiKey?.startsWith('gsk_') ? config.xaiApiKey : '');
    if (groqKey) {
      try {
        const prompt = `Given this Philippine property location: "${context.address || ''} ${cityLabel}" (lat: ${baseLat}, lng: ${baseLng}), find real nearby landmarks from public map knowledge across these categories: "school", "hospital", "mall_grocery", "transit_highway", "workplace_cbd", "park_lifestyle".
Return strictly valid JSON with a single key "items": an array of up to 2 real places per category, each object having:
{ "name": string, "category": "school"|"hospital"|"mall_grocery"|"transit_highway"|"workplace_cbd"|"park_lifestyle", "lat": number, "lng": number }.
Use accurate coordinates near (${baseLat}, ${baseLng}).`;

        const aiResp = await axios.post(
          'https://api.groq.com/openai/v1/chat/completions',
          {
            model: config.aiModel || 'openai/gpt-oss-120b',
            temperature: 0.2,
            response_format: { type: 'json_object' },
            messages: [
              { role: 'system', content: 'You are a Philippine real estate location assistant. Return only valid JSON.' },
              { role: 'user', content: prompt },
            ],
          },
          {
            headers: {
              Authorization: `Bearer ${groqKey}`,
              'Content-Type': 'application/json',
            },
            timeout: 10000,
          }
        );

        const rawJson = aiResp.data?.choices?.[0]?.message?.content;
        if (rawJson) {
          const parsed = JSON.parse(rawJson);
          const validCategories = new Set([
            'school',
            'hospital',
            'mall_grocery',
            'transit_highway',
            'workplace_cbd',
            'park_lifestyle',
          ]);
          const aiList = Array.isArray(parsed?.items) ? parsed.items : [];
          const aiItems = aiList
            .filter((p: any) => p?.name && validCategories.has(p.category) && Number.isFinite(Number(p.lat)) && Number.isFinite(Number(p.lng)))
            .map((p: any, idx: number) => {
              const pLat = Number(p.lat);
              const pLng = Number(p.lng);
              const distanceKm = calcDistanceKm(baseLat, baseLng, pLat, pLng);
              const travelMode: 'drive' | 'walk' = distanceKm <= 0.8 ? 'walk' : 'drive';
              const roadKm = distanceKm * 1.25;
              const speedKmh = travelMode === 'walk' ? 4.5 : 22;
              const travelMins = Math.max(2, Math.round((roadKm / speedKmh) * 60));
              return {
                id: `ai-${p.category}-${idx}-${Date.now()}`,
                name: String(p.name).trim(),
                category: String(p.category),
                distanceKm,
                travelMins,
                travelMode,
                lat: pLat,
                lng: pLng,
                source: 'ai_fallback' as const,
              };
            });

          if (aiItems.length > 0) {
            return buildResponse(aiItems, 'ai_fallback');
          }
        }
      } catch (aiErr: any) {
        logger.warn('[GoogleMapsService] AI nearby fallback failed:', aiErr.message);
      }
    }

    return emptyResponse('Google Places and AI lookup are unavailable right now. Add nearby places manually with the pin picker.');
  }
}

export default GoogleMapsService;

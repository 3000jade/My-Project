import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { isGoogleMapsConfigured, loadGoogleMapsApi } from '@/services/googleMapsLoader';
import { LUXURY_MAP_STYLES } from '@/components/ui/map/GooglePropertyMap';
import {
  createPriceBadgeElement,
  createTeardropPinElement,
  formatPriceBadge,
} from '@/components/ui/map/googleMapMarkers';
import { parseNumericAmount } from '@/lib/amortization';
import { getNearbyCategoryMeta } from '@/lib/nearbyPlaces';

// Street-level zoom switches from price pill to exact teardrop pin for pinpoint placement
const EXACT_PIN_MIN_ZOOM = 17;

// Clean white 24x24 Lucide-style inner glyphs scaled into 28x28 circular category dots
const CATEGORY_DOT_PATHS = {
  school: '<path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c0 1.7 2.7 3 6 3s6-1.3 6-3v-5"/>',
  hospital: '<path d="M12 6v4m-2-2h4"/><path d="M14 21v-3a2 2 0 0 0-4 0v3"/><path d="M18 11h2a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2h2"/><path d="M18 21V5a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16"/>',
  mall_grocery: '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/>',
  transit_highway: '<rect width="16" height="16" x="4" y="3" rx="2"/><path d="M4 11h16"/><path d="M12 3v8"/><path d="m8 19-2 3"/><path d="m18 22-2-3"/><circle cx="8" cy="15" r="1"/><circle cx="16" cy="15" r="1"/>',
  workplace_cbd: '<path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z"/><path d="M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2"/><path d="M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2"/><path d="M10 6h4"/><path d="M10 10h4"/><path d="M10 14h4"/><path d="M10 18h4"/>',
  park_lifestyle: '<path d="m17 14 3 3.3a1 1 0 0 1-.7 1.7H4.7a1 1 0 0 1-.7-1.7L7 14h-.3a1 1 0 0 1-.7-1.7L9 9h-.2A1 1 0 0 1 8 7.3L12 3l4 4.3a1 1 0 0 1-.8 1.7H15l3 3.3a1 1 0 0 1-.7 1.7H17Z"/><path d="M12 22v-3"/>',
  property: '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
  custom: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
};

function buildCategoryDotSvg(category, isFocused = false) {
  const fill = category === 'property' ? '#0F766E' : getNearbyCategoryMeta(category).pinColor;
  const glyph = CATEGORY_DOT_PATHS[category] || CATEGORY_DOT_PATHS.custom;
  if (isFocused) {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 36 36">
      <circle cx="18" cy="18" r="16" fill="#F68E61" fill-opacity="0.22" stroke="#F68E61" stroke-width="2.5"/>
      <circle cx="18" cy="18" r="12" fill="${fill}" stroke="#FFFFFF" stroke-width="2"/>
      <g transform="translate(11 11) scale(0.5833)" fill="none" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
        ${glyph}
      </g>
    </svg>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 28 28">
    <circle cx="14" cy="14" r="12.5" fill="${fill}" stroke="#FFFFFF" stroke-width="2"/>
    <g transform="translate(7 7) scale(0.5833)" fill="none" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
      ${glyph}
    </g>
  </svg>`;
}

function buildGooglePinIcon(google, { showPricePin, priceLabel }) {
  if (showPricePin) {
    const safeLabel = String(priceLabel).replace(/&/g, '&amp;').replace(/</g, '&lt;');
    const width = Math.max(76, safeLabel.length * 9 + 26);
    const height = 34;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
      <rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="${(height - 2) / 2}" fill="#0F766E" stroke="#FFFFFF" stroke-width="2"/>
      <text x="${width / 2}" y="${height / 2 + 4}" text-anchor="middle" fill="#FFFFFF" font-family="Figtree, Inter, sans-serif" font-size="12" font-weight="700">${safeLabel}</text>
    </svg>`;
    return {
      url: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`,
      scaledSize: new google.maps.Size(width, height),
      anchor: new google.maps.Point(width / 2, height / 2),
    };
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="28" height="36" viewBox="0 0 28 36" fill="none">
    <path d="M14 0C6.268 0 0 6.268 0 14C0 24.5 14 36 14 36C14 36 28 24.5 28 14C28 6.268 21.732 0 14 0Z" fill="#0F766E" stroke="#0B5953" stroke-width="1.5"/>
    <circle cx="14" cy="14" r="5" fill="#FFFFFF"/>
    <circle cx="14" cy="14" r="2.5" fill="#F68E61"/>
  </svg>`;
  return {
    url: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`,
    scaledSize: new google.maps.Size(28, 36),
    anchor: new google.maps.Point(14, 36),
  };
}

function buildLeafletPinIcon({ showPricePin, numericPrice, title }) {
  const prop = {
    id: 'listing-pin',
    price_raw: numericPrice,
    price: numericPrice,
    title: title || 'Property Location',
  };

  if (showPricePin) {
    const el = createPriceBadgeElement(prop, { isSelected: true });
    return L.divIcon({
      html: el,
      className: 'location-pin-price-wrapper',
      iconSize: [104, 32],
      iconAnchor: [52, 16],
    });
  }

  const el = createTeardropPinElement(prop, { isSelected: true });
  return L.divIcon({
    html: el,
    className: 'location-pin-exact-wrapper',
    iconSize: [28, 36],
    iconAnchor: [14, 36],
  });
}

/**
 * Interactive location picker & viewer powered by Google Maps JS API (when configured)
 * with vanilla Leaflet fallback (using Google Maps road tiles — no react-leaflet or OSM).
 * Switches between a price pill pin (zoom < 17) and an exact teardrop pin (zoom >= 17).
 */
export default function LocationPinMap({
  position = [14.5995, 120.9842],
  zoom = 13,
  price = '',
  title = '',
  interactive = true,
  showApproximateCircle = false,
  onChange,
  extraPins = [],
  focusTarget = null,
  className = 'h-72 w-full',
}) {
  const containerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markerRef = useRef(null);
  const circleRef = useRef(null);
  const extraMarkersRef = useRef([]);
  const modeRef = useRef(null);
  const [currentZoom, setCurrentZoom] = useState(zoom);

  const lat = Number(position?.[0]) || 14.5995;
  const lng = Number(position?.[1]) || 120.9842;
  const numericPrice = parseNumericAmount(price);
  const priceLabel = numericPrice > 0 ? formatPriceBadge(numericPrice, 'PHP') : '';
  const showPricePin = Boolean(priceLabel) && currentZoom < EXACT_PIN_MIN_ZOOM;

  useEffect(() => {
    let cancelled = false;
    const container = containerRef.current;
    if (!container) return;

    const cleanup = () => {
      extraMarkersRef.current.forEach((m) => (m.setMap ? m.setMap(null) : m.remove?.()));
      extraMarkersRef.current = [];
      if (circleRef.current) {
        if (circleRef.current.setMap) circleRef.current.setMap(null);
        else circleRef.current.remove?.();
        circleRef.current = null;
      }
      if (markerRef.current) {
        if (markerRef.current.setMap) markerRef.current.setMap(null);
        else markerRef.current.remove?.();
        markerRef.current = null;
      }
      if (mapInstanceRef.current && modeRef.current === 'leaflet') {
        mapInstanceRef.current.remove();
      }
      mapInstanceRef.current = null;
      modeRef.current = null;
    };

    async function initMap() {
      if (isGoogleMapsConfigured()) {
        try {
          const google = await loadGoogleMapsApi();
          if (cancelled || !google?.maps || !container) return;

          modeRef.current = 'google';
          const map = new google.maps.Map(container, {
            center: { lat, lng },
            zoom,
            styles: LUXURY_MAP_STYLES,
            disableDefaultUI: false,
            streetViewControl: false,
            mapTypeControl: false,
          });
          mapInstanceRef.current = map;

          const hideCenterPin = showApproximateCircle && !interactive;
          const marker = new google.maps.Marker({
            position: { lat, lng },
            map,
            draggable: interactive,
            visible: !hideCenterPin,
            opacity: showApproximateCircle ? 0.55 : 1,
            title: title || 'Property Location',
            icon: buildGooglePinIcon(google, { showPricePin, priceLabel }),
          });
          markerRef.current = marker;

          map.addListener('zoom_changed', () => {
            const nextZoom = map.getZoom();
            if (typeof nextZoom === 'number') setCurrentZoom(nextZoom);
          });

          if (interactive) {
            map.addListener('click', (e) => {
              const next = [e.latLng.lat(), e.latLng.lng()];
              marker.setPosition({ lat: next[0], lng: next[1] });
              onChange?.(next);
            });
            marker.addListener('dragend', (e) => {
              const next = [e.latLng.lat(), e.latLng.lng()];
              onChange?.(next);
            });
          }

          return;
        } catch {
          // Fall through cleanly to vanilla Leaflet
        }
      }

      if (cancelled || !container) return;

      modeRef.current = 'leaflet';
      const map = L.map(container, {
        center: [lat, lng],
        zoom,
        zoomControl: true,
      });
      mapInstanceRef.current = map;

      L.tileLayer('https://mt1.google.com/vt/lyrs=m&x={x}&y={y}&z={z}', {
        attribution: '&copy; Google Maps',
        maxZoom: 20,
      }).addTo(map);

      const hideCenterPin = showApproximateCircle && !interactive;
      const marker = L.marker([lat, lng], {
        draggable: interactive,
        opacity: hideCenterPin ? 0 : showApproximateCircle ? 0.55 : 1,
        icon: buildLeafletPinIcon({ showPricePin, numericPrice, title }),
      }).addTo(map);
      markerRef.current = marker;

      map.on('zoomend', () => {
        const nextZoom = map.getZoom();
        if (typeof nextZoom === 'number') setCurrentZoom(nextZoom);
      });

      if (interactive) {
        map.on('click', (e) => {
          const next = [e.latlng.lat, e.latlng.lng];
          marker.setLatLng(next);
          onChange?.(next);
        });
        marker.on('dragend', () => {
          const pos = marker.getLatLng();
          onChange?.([pos.lat, pos.lng]);
        });
      }
    }

    initMap();
    return () => {
      cancelled = true;
      cleanup();
    };
  }, [interactive]);

  // Sync center & primary marker position smoothly when props change
  useEffect(() => {
    const map = mapInstanceRef.current;
    const marker = markerRef.current;
    if (!map || !marker) return;

    if (modeRef.current === 'google') {
      marker.setPosition({ lat, lng });
      map.panTo({ lat, lng });
      if (zoom) {
        map.setZoom(zoom);
        setCurrentZoom(zoom);
      }
    } else if (modeRef.current === 'leaflet') {
      marker.setLatLng([lat, lng]);
      const nextZoom = zoom || map.getZoom();
      map.setView([lat, lng], nextZoom);
      setCurrentZoom(nextZoom);
    }
  }, [lat, lng, zoom]);

  // Update pin appearance when zoom level, price, or title changes
  useEffect(() => {
    const marker = markerRef.current;
    if (!marker) return;

    if (modeRef.current === 'google' && window.google?.maps) {
      marker.setIcon(buildGooglePinIcon(window.google, { showPricePin, priceLabel }));
      marker.setTitle(title || 'Property Location');
    } else if (modeRef.current === 'leaflet') {
      marker.setIcon(buildLeafletPinIcon({ showPricePin, numericPrice, title }));
    }
  }, [showPricePin, priceLabel, numericPrice, title]);

  // Render optional 250m privacy circle when Neighborhood Only mode is active
  useEffect(() => {
    const map = mapInstanceRef.current;
    const marker = markerRef.current;
    if (!map) return;

    if (circleRef.current) {
      if (circleRef.current.setMap) circleRef.current.setMap(null);
      else circleRef.current.remove?.();
      circleRef.current = null;
    }

    if (!showApproximateCircle) {
      if (marker?.setVisible) marker.setVisible(true);
      if (marker?.setOpacity) marker.setOpacity(1);
      return;
    }

    if (!interactive) {
      if (marker?.setVisible) marker.setVisible(false);
      if (marker?.setOpacity) marker.setOpacity(0);
    } else {
      if (marker?.setVisible) marker.setVisible(true);
      if (marker?.setOpacity) marker.setOpacity(0.55);
    }

    if (modeRef.current === 'google' && window.google?.maps) {
      circleRef.current = new window.google.maps.Circle({
        map,
        center: { lat, lng },
        radius: 250,
        fillColor: '#0F766E',
        fillOpacity: 0.16,
        strokeColor: '#0F766E',
        strokeOpacity: 0.7,
        strokeWeight: 2,
        clickable: false,
      });
    } else if (modeRef.current === 'leaflet') {
      circleRef.current = L.circle([lat, lng], {
        radius: 250,
        color: '#0F766E',
        weight: 2,
        opacity: 0.7,
        fillColor: '#0F766E',
        fillOpacity: 0.16,
        interactive: false,
      }).addTo(map);
    }
  }, [lat, lng, showApproximateCircle, interactive]);

  // Render optional secondary pins (Nearby Places)
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    extraMarkersRef.current.forEach((m) => (m.setMap ? m.setMap(null) : m.remove?.()));
    extraMarkersRef.current = [];

    const validPins = (extraPins || []).filter(
      (p) => !isNaN(Number(p.lat)) && !isNaN(Number(p.lng))
    );

    const focusedPins = (focusTarget?.pins || []).filter(
      (p) => !isNaN(Number(p.lat)) && !isNaN(Number(p.lng))
    );
    const isPinFocused = (pin) =>
      focusedPins.some(
        (fp) =>
          Math.abs(Number(fp.lat) - Number(pin.lat)) < 1e-5 &&
          Math.abs(Number(fp.lng) - Number(pin.lng)) < 1e-5
      );

    if (modeRef.current === 'google' && window.google?.maps) {
      validPins.forEach((pin) => {
        const focused = isPinFocused(pin);
        const size = focused ? 36 : 28;
        const half = size / 2;
        const svg = buildCategoryDotSvg(pin.category, focused);
        const gm = new window.google.maps.Marker({
          position: { lat: Number(pin.lat), lng: Number(pin.lng) },
          map,
          title: pin.label || pin.category,
          zIndex: focused ? 20 : 10,
          icon: {
            url: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`,
            scaledSize: new window.google.maps.Size(size, size),
            anchor: new window.google.maps.Point(half, half),
          },
        });
        extraMarkersRef.current.push(gm);
      });
    } else if (modeRef.current === 'leaflet') {
      validPins.forEach((pin) => {
        const focused = isPinFocused(pin);
        const size = focused ? 36 : 28;
        const half = size / 2;
        const svg = buildCategoryDotSvg(pin.category, focused);
        const icon = L.divIcon({
          html: `<div class="flex items-center justify-center drop-shadow-sm transition-transform duration-150 hover:scale-110" style="width:${size}px;height:${size}px">${svg}</div>`,
          className: 'location-pin-category-dot',
          iconSize: [size, size],
          iconAnchor: [half, half],
        });
        const cm = L.marker([Number(pin.lat), Number(pin.lng)], {
          icon,
          zIndexOffset: focused ? 500 : 0,
        })
          .bindTooltip(pin.label || pin.category, { direction: 'top', offset: [0, -10] })
          .addTo(map);
        extraMarkersRef.current.push(cm);
      });
    }
  }, [extraPins, focusTarget, lat, lng]);

  // Focus & position map when a nearby category or place is selected
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !focusTarget) return;

    const validPins = (focusTarget.pins || []).filter(
      (p) => !isNaN(Number(p.lat)) && !isNaN(Number(p.lng))
    );

    if (validPins.length === 0) {
      if (modeRef.current === 'google') {
        map.panTo({ lat, lng });
        if (zoom) {
          map.setZoom(zoom);
          setCurrentZoom(zoom);
        }
      } else if (modeRef.current === 'leaflet') {
        const nextZoom = zoom || 15;
        map.setView([lat, lng], nextZoom);
        setCurrentZoom(nextZoom);
      }
      return;
    }

    if (validPins.length === 1) {
      const targetLat = Number(validPins[0].lat);
      const targetLng = Number(validPins[0].lng);
      if (modeRef.current === 'google') {
        map.panTo({ lat: targetLat, lng: targetLng });
        map.setZoom(16);
        setCurrentZoom(16);
      } else if (modeRef.current === 'leaflet') {
        map.setView([targetLat, targetLng], 16, { animate: true });
        setCurrentZoom(16);
      }
      return;
    }

    if (modeRef.current === 'google' && window.google?.maps) {
      const bounds = new window.google.maps.LatLngBounds();
      validPins.forEach((p) => bounds.extend({ lat: Number(p.lat), lng: Number(p.lng) }));
      map.fitBounds(bounds, 48);
    } else if (modeRef.current === 'leaflet') {
      const bounds = L.latLngBounds(validPins.map((p) => [Number(p.lat), Number(p.lng)]));
      map.fitBounds(bounds, { padding: [40, 40], maxZoom: 16, animate: true });
    }
  }, [focusTarget, lat, lng, zoom]);

  return (
    <div className="relative">
      <div
        ref={containerRef}
        data-testid="location-pin-map"
        className={`${className}${interactive ? ' touch-none' : ''}`}
        style={{ isolation: 'isolate', zIndex: 0 }}
      />
      <div
        data-testid="location-pin-zoom-badge"
        className="pointer-events-none absolute bottom-2 left-2 z-10 inline-flex items-center gap-2 rounded-lg border border-outline bg-surface/95 px-2 py-1 text-xs font-medium text-on-surface shadow-xs backdrop-blur-xs tabular-nums"
      >
        <span>Zoom {Math.round(currentZoom)}</span>
        <span className="text-on-surface-variant" aria-hidden="true">•</span>
        <span className="text-primary font-semibold">
          {showApproximateCircle && !interactive
            ? 'Approximate Area (250m)'
            : showPricePin
              ? `Price Pin (${priceLabel})`
              : 'Exact Pin'}
        </span>
      </div>
    </div>
  );
}

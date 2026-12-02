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

// Street-level zoom switches from price pill to exact teardrop pin for pinpoint placement
const EXACT_PIN_MIN_ZOOM = 17;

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
    <circle cx="14" cy="14" r="2.5" fill="#FF8559"/>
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

          const marker = new google.maps.Marker({
            position: { lat, lng },
            map,
            draggable: interactive,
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

      const marker = L.marker([lat, lng], {
        draggable: interactive,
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
      if (marker && marker.setOpacity) marker.setOpacity(1);
      return;
    }

    if (marker && marker.setOpacity) {
      marker.setOpacity(0.55);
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
  }, [lat, lng, showApproximateCircle]);

  // Render optional secondary pins (Nearby Places)
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    extraMarkersRef.current.forEach((m) => (m.setMap ? m.setMap(null) : m.remove?.()));
    extraMarkersRef.current = [];

    const validPins = (extraPins || []).filter(
      (p) => !isNaN(Number(p.lat)) && !isNaN(Number(p.lng))
    );

    if (modeRef.current === 'google' && window.google?.maps) {
      validPins.forEach((pin) => {
        const gm = new window.google.maps.Marker({
          position: { lat: Number(pin.lat), lng: Number(pin.lng) },
          map,
          title: pin.label || pin.category,
          icon: {
            path: window.google.maps.SymbolPath.CIRCLE,
            scale: 7,
            fillColor: '#0F766E',
            fillOpacity: 1,
            strokeColor: '#FFFFFF',
            strokeWeight: 2,
          },
        });
        extraMarkersRef.current.push(gm);
      });
    } else if (modeRef.current === 'leaflet') {
      validPins.forEach((pin) => {
        const cm = L.circleMarker([Number(pin.lat), Number(pin.lng)], {
          radius: 7,
          fillColor: '#0F766E',
          color: '#FFFFFF',
          weight: 2,
          opacity: 1,
          fillOpacity: 0.95,
        })
          .bindTooltip(pin.label || pin.category, { direction: 'top' })
          .addTo(map);
        extraMarkersRef.current.push(cm);
      });
    }
  }, [extraPins, lat, lng]);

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
          {showPricePin ? `Price Pin (${priceLabel})` : 'Exact Pin'}
        </span>
      </div>
    </div>
  );
}

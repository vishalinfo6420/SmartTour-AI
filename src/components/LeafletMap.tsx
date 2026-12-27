import { useEffect, useRef } from 'react';
import L from 'leaflet';

export interface MapMarkerItem {
  id: string;
  label: string;
  sublabel?: string;
  lat: number;
  lon: number;
  kind?: 'city' | 'destination' | 'hotel' | 'restaurant' | 'event' | 'stop';
  orderNumber?: number;
}

interface LeafletMapProps {
  markers: MapMarkerItem[];
  center?: [number, number];
  zoom?: number;
  showRouteLine?: boolean;
  heightClass?: string;
  onSelectMarker?: (marker: MapMarkerItem) => void;
}

const COLOR_MAP: Record<NonNullable<MapMarkerItem['kind']>, string> = {
  city: '#1e3a5f',
  destination: '#1e3a5f',
  hotel: '#0f766e',
  restaurant: '#b45309',
  event: '#9f1239',
  stop: '#1e3a5f',
};

export function LeafletMap({
  markers,
  center = [26.45, 80.95],
  zoom = 7,
  showRouteLine = false,
  heightClass = 'h-[420px]',
  onSelectMarker,
}: LeafletMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center,
      zoom,
      scrollWheelZoom: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);

    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    const validMarkers = markers.filter(
      (m) => Number.isFinite(m.lat) && Number.isFinite(m.lon)
    );

    if (showRouteLine && validMarkers.length >= 2) {
      const latlngs: [number, number][] = validMarkers.map((m) => [m.lat, m.lon]);
      L.polyline(latlngs, {
        color: '#1e3a5f',
        weight: 3,
        opacity: 0.78,
        dashArray: '6, 8',
      }).addTo(group);
    }

    validMarkers.forEach((m) => {
      const color = COLOR_MAP[m.kind ?? 'destination'];
      const badgeHtml =
        typeof m.orderNumber === 'number'
          ? `<div style="width:26px;height:26px;border-radius:999px;background:${color};color:#fff;font-size:12px;font-weight:700;display:flex;align-items:center;justify-content:center;border:2px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,0.28);">${m.orderNumber}</div>`
          : `<div style="width:16px;height:16px;border-radius:999px;background:${color};border:2.5px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,0.28);"></div>`;

      const icon = L.divIcon({
        className: 'smarttour-custom-pin',
        html: badgeHtml,
        iconSize: typeof m.orderNumber === 'number' ? [26, 26] : [16, 16],
        iconAnchor: typeof m.orderNumber === 'number' ? [13, 13] : [8, 8],
      });

      const marker = L.marker([m.lat, m.lon], { icon }).addTo(group);

      const safeLabel = m.label.replace(/</g, '&lt;').replace(/>/g, '&gt;');
      const safeSub = (m.sublabel ?? '').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      marker.bindPopup(
        `<div style="min-width:160px;font-family:Plus Jakarta Sans,sans-serif;">
          <div style="font-weight:600;color:#18181b;font-size:13px;line-height:1.3;">${safeLabel}</div>
          ${safeSub ? `<div style="color:#52525b;font-size:11px;margin-top:3px;">${safeSub}</div>` : ''}
          <div style="color:#71717a;font-size:10px;margin-top:4px;font-family:JetBrains Mono,monospace;">${m.lat.toFixed(4)}, ${m.lon.toFixed(4)}</div>
        </div>`
      );

      if (onSelectMarker) {
        marker.on('click', () => onSelectMarker(m));
      }
    });

    if (validMarkers.length === 1) {
      map.setView([validMarkers[0].lat, validMarkers[0].lon], 13, { animate: true });
    } else if (validMarkers.length > 1) {
      const bounds = L.latLngBounds(validMarkers.map((m) => [m.lat, m.lon]));
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 13 });
    } else {
      map.setView(center, zoom);
    }

    setTimeout(() => map.invalidateSize(), 120);
  }, [markers, showRouteLine]);

  return (
    <div
      ref={containerRef}
      className={`w-full ${heightClass} rounded-xl border border-line overflow-hidden bg-surface-subtle`}
      aria-label="Interactive Uttar Pradesh map"
    />
  );
}

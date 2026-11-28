'use client';
// Leaflet implementation of the <LocationPicker> contract: click or drag to place a pin.
import { useEffect, useRef, useState } from 'react';

export default function LeafletLocationPicker({ lat, lng, center, onChange, height = 320 }) {
  const el = useRef(null);
  const S = useRef({});
  const cb = useRef(onChange);
  cb.current = onChange;
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let ro;
    (async () => {
      const L = (await import('leaflet')).default;
      if (cancelled || !el.current) return;
      const start = lat != null && lng != null ? [lat, lng] : [center?.lat ?? 30.0444, center?.lng ?? 31.2357];
      const map = L.map(el.current, { zoomControl: true }).setView(start, lat != null ? 16 : center?.zoom || 12);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }).addTo(map);
      const icon = L.divIcon({ className: 'tz-pin-wrap', html: '<div class="pin sel" style="font-size:16px;padding:4px 9px">📍</div>', iconSize: [0, 0] });
      const marker = L.marker(start, { draggable: true, icon, opacity: lat != null ? 1 : 0 }).addTo(map);
      const place = (ll) => {
        marker.setLatLng(ll).setOpacity(1);
        cb.current?.(Number(ll.lat.toFixed(6)), Number(ll.lng.toFixed(6)));
      };
      marker.on('dragend', () => place(marker.getLatLng()));
      map.on('click', (e) => place(e.latlng));
      S.current = { L, map, marker };
      ro = new ResizeObserver(() => map.invalidateSize());
      ro.observe(el.current);
      setReady(true);
    })();
    return () => {
      cancelled = true;
      ro?.disconnect();
      S.current.map?.remove();
      S.current = {};
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // external changes (typing coordinates, "use my location", choosing an area)
  useEffect(() => {
    const { map, marker } = S.current;
    if (!ready || !map || lat == null || lng == null) return;
    const cur = marker.getLatLng();
    if (Math.abs(cur.lat - lat) > 1e-6 || Math.abs(cur.lng - lng) > 1e-6 || marker.options.opacity === 0) {
      marker.setLatLng([lat, lng]).setOpacity(1);
      map.setView([lat, lng], Math.max(map.getZoom(), 15), { animate: false });
    }
  }, [ready, lat, lng]);

  useEffect(() => {
    const { map } = S.current;
    if (!ready || !map || !center || (lat != null && lng != null)) return;
    map.setView([center.lat, center.lng], center.zoom || 13, { animate: false });
  }, [ready, center?.lat, center?.lng]); // eslint-disable-line react-hooks/exhaustive-deps

  return <div ref={el} className="picker-map" style={{ height }} />;
}

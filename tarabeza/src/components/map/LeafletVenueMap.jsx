'use client';
// Leaflet + OpenStreetMap implementation of the <VenueMap> contract (see ./index.jsx).
// No API key needed. To switch to Google Maps, implement the same props in GoogleVenueMap.jsx.
import { useEffect, useRef, useState } from 'react';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const COMPACT_BELOW_ZOOM = 13;

function pinHtml(v, compact, sel) {
  const r = v.rating ? `<span class="pr">★${Number(v.rating).toFixed(1)}</span>` : '';
  const cls = `pin ${compact ? 'compact' : ''} ${sel ? 'sel' : ''} ${v.featured ? 'feat' : ''}`;
  if (compact) return `<div class="${cls}">${r || '<span class="pp">●</span>'}</div>`;
  return `<div class="${cls}"><span class="pn">${esc(v.name)}</span>${r}<span class="pp">${'$'.repeat(v.price_level)}</span></div>`;
}

export default function LeafletVenueMap({ venues, selectedId, onSelect, userLocation, focus, fitKey, onUserMove }) {
  const el = useRef(null);
  const S = useRef({ markers: new Map(), lastProg: 0 });
  const latest = useRef({});
  latest.current = { venues, selectedId, onSelect, onUserMove, userLocation };
  const [ready, setReady] = useState(false);
  const [zoomBucket, setZoomBucket] = useState(false);

  // create the map once
  useEffect(() => {
    let cancelled = false;
    let ro;
    (async () => {
      const L = (await import('leaflet')).default;
      if (cancelled || !el.current) return;
      const map = L.map(el.current, { zoomControl: false, worldCopyJump: true }).setView([30.0444, 31.2357], 11);
      L.control.zoom({ position: 'topright' }).addTo(map);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }).addTo(map);
      map.on('moveend', () => {
        if (Date.now() - S.current.lastProg < 700) return;
        const b = map.getBounds();
        latest.current.onUserMove?.({ south: b.getSouth(), west: b.getWest(), north: b.getNorth(), east: b.getEast() });
      });
      map.on('zoomend', () => setZoomBucket(map.getZoom() < COMPACT_BELOW_ZOOM));
      map.on('click', () => latest.current.onSelect?.(null));
      S.current.L = L;
      S.current.map = map;
      setZoomBucket(map.getZoom() < COMPACT_BELOW_ZOOM);
      ro = new ResizeObserver(() => map.invalidateSize());
      ro.observe(el.current);
      setReady(true);
    })();
    return () => {
      cancelled = true;
      ro?.disconnect();
      S.current.map?.remove();
      S.current = { markers: new Map(), lastProg: 0 };
    };
  }, []);

  // keep markers in sync with venues / selection / zoom level
  useEffect(() => {
    const { L, map, markers } = S.current;
    if (!ready || !map) return;
    const ids = new Set(venues.map((v) => v.id));
    for (const [id, m] of markers) {
      if (!ids.has(id)) {
        m.marker.remove();
        markers.delete(id);
      }
    }
    for (const v of venues) {
      const sel = v.id === selectedId;
      const key = `${zoomBucket}|${sel}|${v.name}|${v.rating}|${v.price_level}|${v.featured}`;
      const cur = markers.get(v.id);
      if (cur && cur.key === key) continue;
      const icon = L.divIcon({ className: 'tz-pin-wrap', html: pinHtml(v, zoomBucket, sel), iconSize: [0, 0], iconAnchor: [0, 0] });
      if (cur) {
        cur.marker.setIcon(icon).setZIndexOffset(sel ? 1000 : 0);
        cur.key = key;
      } else {
        const marker = L.marker([v.lat, v.lng], { icon, zIndexOffset: sel ? 1000 : 0, title: v.name, keyboard: true });
        marker.on('click', () => latest.current.onSelect?.(v.id));
        marker.addTo(map);
        markers.set(v.id, { marker, key });
      }
    }
  }, [ready, venues, selectedId, zoomBucket]);

  // the visitor's own position
  useEffect(() => {
    const { L, map } = S.current;
    if (!ready || !map) return;
    S.current.me?.remove();
    S.current.me = null;
    if (userLocation) {
      S.current.me = L.marker([userLocation.lat, userLocation.lng], {
        icon: L.divIcon({ className: 'tz-pin-wrap', html: '<div class="me-dot" style="position:absolute;transform:translate(-50%,-50%)"></div>', iconSize: [0, 0] }),
        interactive: false,
        zIndexOffset: -500,
      }).addTo(map);
    }
  }, [ready, userLocation?.lat, userLocation?.lng]); // eslint-disable-line react-hooks/exhaustive-deps

  // re-fit when the result set changes (fitKey) or when asked to focus somewhere
  useEffect(() => {
    const { L, map } = S.current;
    if (!ready || !map) return;
    S.current.lastProg = Date.now();
    const vs = latest.current.venues;
    if (vs.length) {
      map.fitBounds(L.latLngBounds(vs.map((v) => [v.lat, v.lng])), { padding: [50, 50], maxZoom: 15, animate: false });
    } else if (focus) {
      map.setView([focus.lat, focus.lng], focus.zoom || 13, { animate: false });
    }
  }, [ready, fitKey]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const { map } = S.current;
    if (!ready || !map || !focus) return;
    S.current.lastProg = Date.now();
    map.setView([focus.lat, focus.lng], focus.zoom || 13, { animate: false });
  }, [ready, focus?.key]); // eslint-disable-line react-hooks/exhaustive-deps

  // bring a newly-selected pin into view
  useEffect(() => {
    const { map } = S.current;
    if (!ready || !map || !selectedId) return;
    const v = latest.current.venues.find((x) => x.id === selectedId);
    if (v && !map.getBounds().pad(-0.15).contains([v.lat, v.lng])) {
      S.current.lastProg = Date.now();
      map.panTo([v.lat, v.lng]);
    }
  }, [ready, selectedId]);

  return <div ref={el} className="map-canvas" style={{ height: '100%' }} />;
}

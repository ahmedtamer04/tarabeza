'use client';
import { useCallback, useEffect, useRef, useState } from 'react';

/** Browser geolocation with permission awareness. status: idle | asking | granted | denied | unavailable */
export function useGeo() {
  const [status, setStatus] = useState('idle');
  const [pos, setPos] = useState(null);
  const reqRef = useRef(null);

  const request = useCallback(
    () =>
      new Promise((resolve) => {
        if (typeof navigator === 'undefined' || !navigator.geolocation) {
          setStatus('unavailable');
          return resolve(null);
        }
        setStatus('asking');
        navigator.geolocation.getCurrentPosition(
          (p) => {
            const v = { lat: p.coords.latitude, lng: p.coords.longitude };
            setPos(v);
            setStatus('granted');
            try {
              sessionStorage.setItem('tz_pos', JSON.stringify(v));
            } catch {}
            resolve(v);
          },
          (err) => {
            setStatus(err.code === 1 ? 'denied' : 'unavailable');
            resolve(null);
          },
          { enableHighAccuracy: false, timeout: 12000, maximumAge: 300000 },
        );
      }),
    [],
  );
  reqRef.current = request;

  useEffect(() => {
    try {
      const cached = JSON.parse(sessionStorage.getItem('tz_pos') || 'null');
      if (cached?.lat) {
        setPos(cached);
        setStatus('granted');
      }
    } catch {}
    let perm;
    (async () => {
      try {
        perm = await navigator.permissions?.query({ name: 'geolocation' });
        if (!perm) return;
        const sync = () => {
          if (perm.state === 'granted') reqRef.current();
          else if (perm.state === 'denied') setStatus('denied');
        };
        sync();
        perm.onchange = sync;
      } catch {}
    })();
    return () => {
      if (perm) perm.onchange = null;
    };
  }, []);

  return { status, pos, request };
}

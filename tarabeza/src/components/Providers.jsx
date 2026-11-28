'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { I18nProvider } from '@/i18n/I18nProvider';
import { api } from '@/lib/client';

/* ---------- toasts ---------- */
const ToastCtx = createContext(null);
function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const idRef = useRef(0);
  const toast = useCallback((message, type = '') => {
    const id = ++idRef.current;
    setItems((s) => [...s, { id, message, type }]);
    setTimeout(() => setItems((s) => s.filter((x) => x.id !== id)), 4200);
  }, []);
  return (
    <ToastCtx.Provider value={toast}>
      {children}
      <div className="toast-stack" role="status" aria-live="polite">
        {items.map((i) => (
          <div key={i.id} className={`toast ${i.type}`}>{i.message}</div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
export const useToast = () => useContext(ToastCtx);

/* ---------- auth ---------- */
const AuthCtx = createContext(null);
function AuthProvider({ children }) {
  const [state, setState] = useState({ loading: true, user: null, favorites: new Set(), unread: 0 });

  const refresh = useCallback(async () => {
    try {
      const d = await api('/api/auth/me');
      setState({ loading: false, user: d.user, favorites: new Set(d.favorites || []), unread: d.unread || 0 });
      return d.user;
    } catch {
      setState((s) => ({ ...s, loading: false }));
      return null;
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const value = useMemo(
    () => ({
      ...state,
      refresh,
      login: async (email, password) => {
        await api('/api/auth/login', { method: 'POST', body: { email, password } });
        return refresh();
      },
      signup: async (payload) => {
        await api('/api/auth/signup', { method: 'POST', body: payload });
        return refresh();
      },
      logout: async () => {
        await api('/api/auth/logout', { method: 'POST' });
        setState({ loading: false, user: null, favorites: new Set(), unread: 0 });
      },
      setUnread: (n) => setState((s) => ({ ...s, unread: n })),
      // optimistic favourite toggle; returns false if the visitor is not signed in
      toggleFavorite: async (venueId) => {
        if (!state.user) return false;
        const has = state.favorites.has(venueId);
        setState((s) => {
          const f = new Set(s.favorites);
          has ? f.delete(venueId) : f.add(venueId);
          return { ...s, favorites: f };
        });
        try {
          if (has) await api(`/api/favorites?venue_id=${venueId}`, { method: 'DELETE' });
          else await api('/api/favorites', { method: 'POST', body: { venue_id: venueId } });
        } catch {
          refresh();
        }
        return true;
      },
    }),
    [state, refresh],
  );
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}
export const useAuth = () => useContext(AuthCtx);

/* ---------- lookups (categories, cuisines, areas, features) ---------- */
const MetaCtx = createContext(null);
let metaCache = null;
function MetaProvider({ children }) {
  const [meta, setMeta] = useState(metaCache);
  const reload = useCallback(async () => {
    try {
      const d = await api('/api/meta');
      metaCache = d;
      setMeta(d);
    } catch {}
  }, []);
  useEffect(() => {
    reload();
  }, [reload]);
  const value = useMemo(() => {
    const m = meta || { categories: [], cuisines: [], areas: [], features: [], price_ranges: {} };
    const by = (arr) => new Map(arr.map((x) => [x.id, x]));
    return {
      ...m,
      loading: !meta,
      reload,
      catById: by(m.categories),
      cuisineById: by(m.cuisines),
      areaById: by(m.areas),
      featureById: by(m.features),
      shortcuts: m.areas.filter((a) => a.shortcut > 0).sort((a, b) => a.shortcut - b.shortcut),
      ambiance: m.features.filter((f) => f.kind === 'ambiance' || f.kind === 'both'),
      amenities: m.features.filter((f) => f.kind === 'feature' || f.kind === 'both'),
    };
  }, [meta, reload]);
  return <MetaCtx.Provider value={value}>{children}</MetaCtx.Provider>;
}
export const useMeta = () => useContext(MetaCtx);

export default function Providers({ initialLang, children }) {
  return (
    <I18nProvider initialLang={initialLang}>
      <ToastProvider>
        <AuthProvider>
          <MetaProvider>{children}</MetaProvider>
        </AuthProvider>
      </ToastProvider>
    </I18nProvider>
  );
}

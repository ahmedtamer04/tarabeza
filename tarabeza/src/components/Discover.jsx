'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import Icon from './Icon';
import FilterPanel from './FilterPanel';
import VenueCard, { VenueCardSkeleton } from './VenueCard';
import { VenueMap } from './map';
import { useGeo } from './useGeo';
import { useMeta } from './Providers';
import { Empty, PriceLevel, useDebounced } from './ui';
import { OpenStatus, DistanceLabel } from './VenueBits';
import { useI18n } from '@/i18n/I18nProvider';
import { api } from '@/lib/client';
import { DEFAULT_FILTERS, countActive, filtersFromUrl, filtersToQuery, toggleIn } from '@/lib/filters';

function MiniCard({ venue, origin, onClose }) {
  const { t, tr, money } = useI18n();
  const { catById } = useMeta();
  return (
    <div className="mini-card" role="dialog" aria-label={tr(venue)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="thumb" src={venue.cover || '/api/placeholder/cafe?v=1'} alt="" />
      <div className="grow col gap-4" style={{ minWidth: 0 }}>
        <div className="row between start">
          <div className="bold ellipsis" style={{ fontFamily: 'var(--font-display)', fontSize: '1.05rem' }}>{tr(venue)}</div>
          <button className="btn btn-ghost btn-sm btn-icon" onClick={onClose} aria-label={t('common.close')} style={{ marginInlineEnd: -6, marginTop: -6 }}><Icon name="x" /></button>
        </div>
        <div className="muted small ellipsis">{tr(catById.get(venue.category_ids[0]))}{venue.area ? ` · ${tr(venue.area)}` : ''}</div>
        <div className="row wrap gap-6 small">
          {venue.rating !== null && <span className="rating"><Icon name="star" size={14} /> {venue.rating.toFixed(1)}</span>}
          <PriceLevel level={venue.price_level} />
          {venue.avg_price ? <span className="muted xs">~{money(venue.avg_price)}</span> : null}
          <span className="muted xs"><DistanceLabel venue={venue} origin={origin} /></span>
        </div>
        <div className="row between" style={{ marginTop: 'auto' }}>
          <span className="xs"><OpenStatus venue={venue} short /></span>
          <Link href={`/venues/${venue.slug || venue.id}`} className="btn btn-primary btn-sm">{t('common.view')}</Link>
        </div>
      </div>
    </div>
  );
}

function LocationBar({ geo, origin, filtersArea, manualArea, setManualArea, useGps, setUseGps }) {
  const { t, tr } = useI18n();
  const { areas } = useMeta();
  const select = (
    <select className="select" style={{ width: 'auto', minHeight: 36, padding: '4px 10px' }} value={manualArea} onChange={(e) => { setManualArea(e.target.value); setUseGps(false); }} aria-label={t('loc.pick_area')}>
      <option value="">{t('loc.pick_area')}</option>
      {areas.map((a) => <option key={a.id} value={a.slug}>{tr(a)}</option>)}
    </select>
  );
  if (geo.status === 'granted' && geo.pos && useGps) {
    return (
      <div className="loc-bar">
        <Icon name="locate" /> <span className="bold small">{t('loc.using')}</span>
        <span className="muted small">{t('loc.or_area')}</span> {select}
      </div>
    );
  }
  return (
    <div className="loc-bar">
      <Icon name="pin" />
      {origin?.type === 'area' ? (
        <span className="bold small">{t('loc.from_area', { area: origin.name })}</span>
      ) : geo.status === 'denied' || geo.status === 'unavailable' ? (
        <span className="small">{t(geo.status === 'denied' ? 'loc.denied' : 'loc.unavailable')}</span>
      ) : (
        <span className="small">{t('loc.prompt')}</span>
      )}
      {geo.status !== 'denied' && geo.status !== 'unavailable' && (
        <button className="btn btn-primary btn-sm" disabled={geo.status === 'asking'} onClick={async () => { const p = await geo.request(); if (p) { setUseGps(true); setManualArea(''); } }}>
          <Icon name="locate" /> {geo.status === 'asking' ? t('loc.asking') : t('loc.use')}
        </button>
      )}
      <span className="muted small">{t('loc.or_area')}</span> {select}
    </div>
  );
}

export default function Discover() {
  const { t, tn, tr } = useI18n();
  const meta = useMeta();
  const geo = useGeo();

  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [view, setView] = useState('list');
  const [sortChoice, setSortChoice] = useState('');
  const [hydrated, setHydrated] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [data, setData] = useState({ venues: [], total: 0 });
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [selectedId, setSelectedId] = useState(null);
  const [hoverId, setHoverId] = useState(null);
  const [moved, setMoved] = useState(null);
  const [manualArea, setManualArea] = useState('');
  const [useGps, setUseGps] = useState(true);
  const [focus, setFocus] = useState(null);

  // read filters from the URL once (shareable links)
  useEffect(() => {
    const u = filtersFromUrl(window.location.search);
    setFilters(u.filters);
    setView(u.view);
    setSortChoice(u.sort);
    setHydrated(true);
  }, []);

  const debouncedQ = useDebounced(filters.q, 300);
  const areaBySlug = useMemo(() => new Map(meta.areas.map((a) => [a.slug, a])), [meta.areas]);

  // where distances are measured from: real GPS first, otherwise a chosen / implied area
  const origin = useMemo(() => {
    if (useGps && geo.status === 'granted' && geo.pos) return { type: 'gps', lat: +geo.pos.lat.toFixed(4), lng: +geo.pos.lng.toFixed(4) };
    const slug = manualArea || filters.area;
    const a = slug && areaBySlug.get(slug);
    if (a) return { type: 'area', lat: a.lat, lng: a.lng, name: tr(a), slug };
    return null;
  }, [useGps, geo.status, geo.pos, manualArea, filters.area, areaBySlug, tr]);

  const sort = sortChoice && !(sortChoice === 'nearest' && !origin) ? sortChoice : origin ? 'nearest' : 'popular';

  // keep the URL in sync
  useEffect(() => {
    if (!hydrated) return;
    const qs = filtersToQuery(filters, { sort: sortChoice, view });
    window.history.replaceState(null, '', qs ? `?${qs}` : window.location.pathname);
  }, [filters, sortChoice, view, hydrated]);

  // fetch results
  const apiQuery = useMemo(
    () => filtersToQuery({ ...filters, q: debouncedQ }, { origin, sort, forApi: true }),
    [filters, debouncedQ, origin, sort],
  );
  useEffect(() => {
    if (!hydrated) return undefined;
    const ctl = new AbortController();
    setLoading(true);
    api(`/api/venues?${apiQuery}`, { signal: ctl.signal })
      .then((d) => {
        if (!d || !Array.isArray(d.venues)) throw new Error('bad response');
        setData(d);
        setFailed(false);
        setLoading(false);
      })
      .catch((e) => {
        if (e?.name === 'AbortError') return;
        setFailed(true);
        setLoading(false);
      });
    return () => ctl.abort();
  }, [apiQuery, hydrated]);

  const venues = data.venues;
  const selected = venues.find((v) => v.id === selectedId) || null;
  useEffect(() => {
    if (selectedId && !venues.some((v) => v.id === selectedId)) setSelectedId(null);
  }, [venues, selectedId]);

  // map refits when the result set changes - but not while a "search this area" box is active
  const idsKey = venues.map((v) => v.id).join(',');
  const fitRef = useRef('');
  if (!filters.bbox) fitRef.current = idsKey;

  const mapVenues = useMemo(
    () => venues.map((v) => ({ id: v.id, lat: v.lat, lng: v.lng, name: tr(v), rating: v.rating, price_level: v.price_level, featured: v.featured })),
    [venues, tr],
  );

  // fly to a chosen area / the visitor's location
  useEffect(() => {
    const a = filters.area && areaBySlug.get(filters.area);
    if (a) setFocus({ lat: a.lat, lng: a.lng, zoom: a.zoom, key: `area-${a.slug}` });
  }, [filters.area, areaBySlug]);

  const setF = useCallback((updater) => {
    setFilters(updater);
    setMoved(null);
  }, []);
  const clearAll = () => {
    setFilters(DEFAULT_FILTERS);
    setMoved(null);
  };
  const activeCount = countActive(filters);

  const nearMe = async () => {
    let p = geo.pos;
    if (!p || geo.status !== 'granted') p = await geo.request();
    if (!p) return;
    setUseGps(true);
    setManualArea('');
    setFilters((f) => ({ ...f, area: '', dist: f.dist === 5 ? null : 5, bbox: null }));
    setFocus({ lat: p.lat, lng: p.lng, zoom: 14, key: `gps-${Date.now()}` });
  };

  const chips = [];
  const addChip = (label, remove) => chips.push({ label, remove });
  if (filters.q.trim()) addChip(`“${filters.q.trim()}”`, () => setF((f) => ({ ...f, q: '' })));
  if (filters.area) addChip(tr(areaBySlug.get(filters.area)) || filters.area, () => setF((f) => ({ ...f, area: '' })));
  filters.cat.forEach((s) => addChip(tr(meta.categories.find((c) => c.slug === s)) || s, () => setF((f) => ({ ...f, cat: f.cat.filter((x) => x !== s) }))));
  filters.cuisine.forEach((s) => addChip(tr(meta.cuisines.find((c) => c.slug === s)) || s, () => setF((f) => ({ ...f, cuisine: f.cuisine.filter((x) => x !== s) }))));
  filters.price.forEach((p) => addChip('$'.repeat(p), () => setF((f) => ({ ...f, price: f.price.filter((x) => x !== p) }))));
  if (filters.dist) addChip(t('filters.within_km', { n: filters.dist }), () => setF((f) => ({ ...f, dist: null })));
  if (filters.rating) addChip(`★ ${filters.rating}+`, () => setF((f) => ({ ...f, rating: null })));
  filters.amb.forEach((s) => addChip(tr(meta.features.find((c) => c.slug === s)) || s, () => setF((f) => ({ ...f, amb: f.amb.filter((x) => x !== s) }))));
  filters.feat.forEach((s) => addChip(tr(meta.features.find((c) => c.slug === s)) || s, () => setF((f) => ({ ...f, feat: f.feat.filter((x) => x !== s) }))));
  if (filters.open) addChip(t('filters.open_now'), () => setF((f) => ({ ...f, open: false })));
  if (filters.res) addChip(t('filters.takes_res'), () => setF((f) => ({ ...f, res: false })));
  if (filters.instant) addChip(t('filters.instant'), () => setF((f) => ({ ...f, instant: false })));
  if (filters.alcohol) addChip(`${t('filters.alcohol')} (18+)`, () => setF((f) => ({ ...f, alcohol: false })));
  if (filters.bbox) addChip(t('map.area_filter'), () => setF((f) => ({ ...f, bbox: null })));

  const resultsList = (compact) => {
    if (loading && !venues.length) return <div className={compact ? 'col' : 'grid cards'}>{Array.from({ length: 6 }, (_, i) => <VenueCardSkeleton key={i} />)}</div>;
    if (failed) return <Empty icon="⚠️" title={t('err.generic')}><button className="btn btn-primary mt-16" onClick={() => setFilters((f) => ({ ...f }))}>{t('common.retry')}</button></Empty>;
    if (!venues.length)
      return (
        <Empty icon="🔎" title={t('results.none')}>
          <p>{t('results.none_hint')}</p>
          {activeCount > 0 && <button className="btn btn-primary" onClick={clearAll}>{t('filters.clear_all')}</button>}
        </Empty>
      );
    return (
      <div className={compact ? 'col' : 'grid cards'} style={loading ? { opacity: 0.55, transition: 'opacity .15s' } : undefined}>
        {venues.map((v) => (
          <VenueCard key={v.id} venue={v} origin={origin} highlight={compact && (v.id === selectedId || v.id === hoverId)} onHover={compact ? (id) => { setHoverId(id); } : undefined} />
        ))}
      </div>
    );
  };

  return (
    <>
      <section className="hero">
        <div className="container">
          <h1>{t('hero.title')}</h1>
          <p className="lead">{t('hero.subtitle')}</p>
          <div className="search-input">
            <Icon name="search" />
            <input
              className="input"
              type="search"
              value={filters.q}
              onChange={(e) => setF((f) => ({ ...f, q: e.target.value }))}
              placeholder={t('search.placeholder')}
              aria-label={t('search.placeholder')}
            />
          </div>
          <div className="shortcuts" role="group" aria-label={t('shortcuts.title')}>
            <button className={`shortcut ${filters.dist === 5 && origin?.type === 'gps' ? 'active' : ''}`} onClick={nearMe}>
              📍 {t('shortcuts.near_me')}
            </button>
            {meta.shortcuts.map((a) => (
              <button key={a.id} className={`shortcut ${filters.area === a.slug ? 'active' : ''}`} onClick={() => setF((f) => ({ ...f, area: f.area === a.slug ? '' : a.slug, bbox: null }))} aria-pressed={filters.area === a.slug}>
                <span aria-hidden="true">{a.icon}</span> {tr(a)}
              </button>
            ))}
          </div>
        </div>
      </section>

      <div className="container">
        <div className="toolbar">
          <span className="count" aria-live="polite">{loading && !venues.length ? '…' : tn('results', data.total)}</span>
          <div className="grow" />
          <button className="btn btn-ghost btn-sm filters-btn" onClick={() => setShowFilters(true)}>
            <Icon name="filter" /> {t('filters.title')}{activeCount > 0 && <span className="badge brand">{activeCount}</span>}
          </button>
          <select className="select" style={{ width: 'auto', minHeight: 38, padding: '4px 12px' }} value={sort} onChange={(e) => {
            if (e.target.value === 'nearest' && !origin) { nearMe(); return; }
            setSortChoice(e.target.value);
          }} aria-label={t('sort.label')}>
            <option value="nearest">{t('sort.nearest')}</option>
            <option value="rating">{t('sort.rating')}</option>
            <option value="price_asc">{t('sort.price_asc')}</option>
            <option value="price_desc">{t('sort.price_desc')}</option>
            <option value="popular">{t('sort.popular')}</option>
          </select>
          <div className="seg" role="group" aria-label={t('view.label')}>
            <button className={view === 'list' ? 'active' : ''} onClick={() => setView('list')} aria-pressed={view === 'list'}><Icon name="list" /> {t('view.list')}</button>
            <button className={view === 'map' ? 'active' : ''} onClick={() => setView('map')} aria-pressed={view === 'map'}><Icon name="map" /> {t('view.map')}</button>
          </div>
        </div>

        <LocationBar geo={geo} origin={origin} filtersArea={filters.area} manualArea={manualArea} setManualArea={setManualArea} useGps={useGps} setUseGps={setUseGps} />

        {chips.length > 0 && (
          <div className="active-filters">
            {chips.map((c, i) => (
              <button key={i} className="chip sm active" onClick={c.remove} aria-label={`${t('common.remove')} ${c.label}`}>{c.label} <Icon name="x" size={12} /></button>
            ))}
            <button className="link-btn small" onClick={clearAll}>{t('filters.clear_all')}</button>
          </div>
        )}
        {filters.alcohol && <div className="notice mb-16">🍸 {t('alcohol.notice')}</div>}

        <div className="discover">
          <aside className="filters-side" aria-label={t('filters.title')}>
            <FilterPanel filters={filters} setFilters={setF} origin={origin} onClear={clearAll} activeCount={activeCount} />
          </aside>

          <div>
            {view === 'list' ? (
              resultsList(false)
            ) : (
              <div className="map-split">
                <div className="split-list hide-mobile">{resultsList(true)}</div>
                <div className="map-wrap" style={{ height: 'min(72vh, 680px)', minHeight: 420 }}>
                  <VenueMap
                    venues={mapVenues}
                    selectedId={selectedId}
                    onSelect={setSelectedId}
                    userLocation={useGps && geo.status === 'granted' ? geo.pos : null}
                    focus={focus}
                    fitKey={fitRef.current}
                    onUserMove={(b) => setMoved(b)}
                  />
                  {moved && (
                    <button className="btn btn-primary btn-sm map-search-btn" onClick={() => { setFilters((f) => ({ ...f, bbox: [moved.south, moved.west, moved.north, moved.east].map((n) => +n.toFixed(5)) })); setMoved(null); }}>
                      <Icon name="search" /> {t('map.search_area')}
                    </button>
                  )}
                  <button className="btn btn-sm map-locate-btn" onClick={async () => { const p = await geo.request(); if (p) { setUseGps(true); setFocus({ lat: p.lat, lng: p.lng, zoom: 15, key: `gps-${Date.now()}` }); } }} aria-label={t('loc.use')}>
                    <Icon name="locate" /> <span className="hide-mobile">{t('loc.use')}</span>
                  </button>
                  {loading && <div style={{ position: 'absolute', top: 12, insetInlineStart: 12, zIndex: 500 }} className="badge dark">{t('common.loading')}</div>}
                  {selected && <MiniCard venue={selected} origin={origin} onClose={() => setSelectedId(null)} />}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {showFilters && (
        <>
          <div className="drawer-backdrop" onClick={() => setShowFilters(false)} />
          <div className="drawer" role="dialog" aria-modal="true" aria-label={t('filters.title')}>
            <div className="drawer-head">
              <h3 style={{ margin: 0 }}>{t('filters.title')}</h3>
              <button className="btn btn-ghost btn-sm btn-icon" onClick={() => setShowFilters(false)} aria-label={t('common.close')}><Icon name="x" /></button>
            </div>
            <div className="drawer-body">
              <FilterPanel filters={filters} setFilters={setF} origin={origin} onClear={clearAll} activeCount={activeCount} />
            </div>
            <div className="drawer-foot">
              <button className="btn btn-ghost" onClick={clearAll} disabled={!activeCount}>{t('filters.clear_all')}</button>
              <button className="btn btn-primary" onClick={() => setShowFilters(false)}>{t('filters.show_results', { n: data.total })}</button>
            </div>
          </div>
        </>
      )}
    </>
  );
}

'use client';
import Icon from './Icon';
import { useMeta } from './Providers';
import { useI18n } from '@/i18n/I18nProvider';
import { toggleIn } from '@/lib/filters';

function Group({ title, children }) {
  return (
    <div className="filter-group">
      <h4>{title}</h4>
      {children}
    </div>
  );
}

export default function FilterPanel({ filters, setFilters, origin, onClear, activeCount }) {
  const { t, tr, money } = useI18n();
  const { categories, cuisines, areas, ambiance, amenities, price_ranges } = useMeta();
  const set = (patch) => setFilters((f) => ({ ...f, ...patch }));
  const rangeText = (lvl) => {
    const r = price_ranges?.[lvl];
    if (!r) return '';
    return r.max === null ? `${money(r.min)}+` : r.min === 0 ? `< ${money(r.max)}` : `${r.min}–${money(r.max)}`;
  };

  return (
    <div className="filter-card">
      <div className="row between">
        <h3 style={{ margin: 0 }}>{t('filters.title')}</h3>
        {activeCount > 0 && (
          <button className="link-btn" onClick={onClear}>{t('filters.clear')}</button>
        )}
      </div>

      <Group title={t('filters.area')}>
        <select className="select" value={filters.area} onChange={(e) => set({ area: e.target.value })} aria-label={t('filters.area')}>
          <option value="">{t('filters.all_areas')}</option>
          <optgroup label={t('filters.districts')}>
            {areas.filter((a) => a.kind === 'district').map((a) => <option key={a.id} value={a.slug}>{tr(a)}</option>)}
          </optgroup>
          <optgroup label={t('filters.landmarks')}>
            {areas.filter((a) => a.kind === 'landmark').map((a) => <option key={a.id} value={a.slug}>{tr(a)}</option>)}
          </optgroup>
        </select>
      </Group>

      <Group title={t('filters.category')}>
        <div className="chip-row">
          {categories.map((c) => (
            <button key={c.id} className={`chip sm ${filters.cat.includes(c.slug) ? 'active' : ''}`} onClick={() => set({ cat: toggleIn(filters.cat, c.slug) })} aria-pressed={filters.cat.includes(c.slug)}>
              {c.icon} {tr(c)}
            </button>
          ))}
        </div>
      </Group>

      <Group title={t('filters.cuisine')}>
        <div className="chip-row">
          {cuisines.map((c) => (
            <button key={c.id} className={`chip sm ${filters.cuisine.includes(c.slug) ? 'active' : ''}`} onClick={() => set({ cuisine: toggleIn(filters.cuisine, c.slug) })} aria-pressed={filters.cuisine.includes(c.slug)}>
              {c.icon} {tr(c)}
            </button>
          ))}
        </div>
      </Group>

      <Group title={t('filters.price')}>
        <div className="col gap-6">
          {[1, 2, 3, 4].map((lvl) => (
            <button key={lvl} className={`chip ${filters.price.includes(lvl) ? 'active' : ''}`} style={{ justifyContent: 'space-between' }} onClick={() => set({ price: toggleIn(filters.price, lvl) })} aria-pressed={filters.price.includes(lvl)}>
              <span style={{ fontWeight: 800 }}>{'$'.repeat(lvl)}</span>
              <span style={{ fontWeight: 600, opacity: 0.85 }} className="small">{rangeText(lvl)} {t('filters.per_person')}</span>
            </button>
          ))}
        </div>
      </Group>

      <Group title={t('filters.distance')}>
        <div className="chip-row">
          {[1, 3, 5, 10].map((km) => (
            <button key={km} className={`chip sm ${filters.dist === km ? 'active' : ''}`} disabled={!origin} style={!origin ? { opacity: 0.5, cursor: 'not-allowed' } : undefined} onClick={() => set({ dist: filters.dist === km ? null : km })}>
              {t('filters.within_km', { n: km })}
            </button>
          ))}
        </div>
        {!origin && <p className="hint mt-8">{t('filters.distance_hint')}</p>}
      </Group>

      <Group title={t('filters.rating')}>
        <div className="chip-row">
          {[3, 4, 4.5].map((r) => (
            <button key={r} className={`chip sm ${filters.rating === r ? 'active' : ''}`} onClick={() => set({ rating: filters.rating === r ? null : r })}>
              <Icon name="star" size={13} style={{ fill: 'currentColor' }} /> {r}+
            </button>
          ))}
        </div>
      </Group>

      <Group title={t('filters.ambiance')}>
        <div className="chip-row">
          {ambiance.map((f) => (
            <button key={f.id} className={`chip sm ${filters.amb.includes(f.slug) ? 'active' : ''}`} onClick={() => set({ amb: toggleIn(filters.amb, f.slug) })} aria-pressed={filters.amb.includes(f.slug)}>
              {f.icon} {tr(f)}
            </button>
          ))}
        </div>
        <p className="hint mt-8">{t('filters.match_any')}</p>
      </Group>

      <Group title={t('filters.features')}>
        <div className="chip-row">
          {amenities.map((f) => (
            <button key={f.id} className={`chip sm ${filters.feat.includes(f.slug) ? 'active' : ''}`} onClick={() => set({ feat: toggleIn(filters.feat, f.slug) })} aria-pressed={filters.feat.includes(f.slug)}>
              {f.icon} {tr(f)}
            </button>
          ))}
        </div>
        <p className="hint mt-8">{t('filters.match_all')}</p>
      </Group>

      <Group title={t('filters.more')}>
        <div className="col">
          <label className="check"><input type="checkbox" checked={filters.open} onChange={(e) => set({ open: e.target.checked })} /> {t('filters.open_now')}</label>
          <label className="check"><input type="checkbox" checked={filters.res} onChange={(e) => set({ res: e.target.checked })} /> {t('filters.takes_res')}</label>
          <label className="check"><input type="checkbox" checked={filters.instant} onChange={(e) => set({ instant: e.target.checked })} /> {t('filters.instant')}</label>
          <label className="check"><input type="checkbox" checked={filters.alcohol} onChange={(e) => set({ alcohol: e.target.checked })} /> {t('filters.alcohol')} <span className="badge dark">18+</span></label>
          {filters.alcohol && <div className="notice">🍸 {t('alcohol.notice')}</div>}
        </div>
      </Group>
    </div>
  );
}

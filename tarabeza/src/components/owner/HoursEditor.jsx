'use client';
import Icon from '../Icon';
import { DAY_KEYS } from '../VenueBits';
import { useI18n } from '@/i18n/I18nProvider';

const ORDER = [6, 0, 1, 2, 3, 4, 5]; // Saturday first, like the Egyptian week

export default function HoursEditor({ value, onChange }) {
  const { t } = useI18n();
  const set = (d, ranges) => onChange({ ...value, [d]: ranges });
  const copyAll = (d) => {
    const next = {};
    for (let i = 0; i < 7; i++) next[i] = (value[d] || []).map((r) => [...r]);
    onChange(next);
  };
  return (
    <div className="hours-editor">
      {ORDER.map((d) => {
        const ranges = value[d] || [];
        const open = ranges.length > 0;
        return (
          <div className="day" key={d}>
            <label className="check" style={{ paddingTop: 8 }}>
              <input type="checkbox" checked={open} onChange={(e) => set(d, e.target.checked ? [['12:00', '00:00']] : [])} />
              {t(`day.${DAY_KEYS[d]}`)}
            </label>
            <div className="ranges">
              {!open && <span className="muted" style={{ paddingTop: 8 }}>{t('hours.closed')}</span>}
              {ranges.map((r, i) => (
                <div className="row wrap" key={i}>
                  <input type="time" className="input" style={{ width: 130 }} value={r[0]} onChange={(e) => set(d, ranges.map((x, k) => (k === i ? [e.target.value, x[1]] : x)))} aria-label={t('vf.opens')} />
                  <span>→</span>
                  <input type="time" className="input" style={{ width: 130 }} value={r[1]} onChange={(e) => set(d, ranges.map((x, k) => (k === i ? [x[0], e.target.value] : x)))} aria-label={t('vf.closes')} />
                  {ranges.length > 1 && <button type="button" className="btn btn-ghost btn-sm btn-icon" onClick={() => set(d, ranges.filter((_, k) => k !== i))} aria-label={t('common.remove')}><Icon name="x" /></button>}
                </div>
              ))}
              {open && (
                <div className="row gap-6">
                  {ranges.length < 2 && <button type="button" className="link-btn small" onClick={() => set(d, [...ranges, ['18:00', '23:00']])}>+ {t('vf.add_range')}</button>}
                  <button type="button" className="link-btn small" onClick={() => copyAll(d)}>{t('vf.copy_all')}</button>
                </div>
              )}
            </div>
          </div>
        );
      })}
      <p className="hint mt-8">{t('vf.hours_hint')}</p>
    </div>
  );
}

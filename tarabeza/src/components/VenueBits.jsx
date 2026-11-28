'use client';
import { useI18n } from '@/i18n/I18nProvider';

export const DAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

export function distanceText(km, t) {
  if (km === undefined || km === null) return '';
  if (km < 1) return `${Math.max(50, Math.round((km * 1000) / 50) * 50)}\u00a0${t('unit.m')}`;
  return `${km}\u00a0${t('unit.km')}`;
}

export function OpenStatus({ venue, pill, short }) {
  const { t, fmtTime } = useI18n();
  let text;
  if (venue.open_now) {
    text = short || !venue.open_until ? t('open.now') : `${t('open.now')} · ${t('open.until', { time: fmtTime(venue.open_until) })}`;
  } else if (venue.opens_at && !short) {
    const { dayOffset, time } = venue.opens_at;
    const when = dayOffset === 0 ? t('open.today', { time: fmtTime(time) }) : dayOffset === 1 ? t('open.tomorrow', { time: fmtTime(time) }) : t('open.soon');
    text = `${t('open.closed')} · ${when}`;
  } else text = t('open.closed');
  if (pill) return <span className={`open-pill ${venue.open_now ? 'open' : 'closed'}`}>{text}</span>;
  return <span style={{ color: venue.open_now ? 'var(--ok)' : 'var(--bad)', fontWeight: 700 }}>{text}</span>;
}

export function DistanceLabel({ venue, origin }) {
  const { t } = useI18n();
  if (venue.distance_km === undefined) return null;
  const d = distanceText(venue.distance_km, t);
  if (origin?.type === 'area') return <span>{t('dist.from', { d, area: origin.name })}</span>;
  return <span>{t('dist.away', { d })}</span>;
}

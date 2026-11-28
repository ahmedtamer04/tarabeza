import { handler } from '@/lib/api';
import { q } from '@/lib/db';
import { cairoNow, addDays } from '@/lib/hours';

export const dynamic = 'force-dynamic';

export const GET = handler(async ({ user }) => {
  const today = cairoNow().date;
  const end = addDays(today, 6);
  const mine = await q('SELECT id, name_en, name_ar, status FROM venues WHERE owner_id=?', [user.id]);
  const ids = mine.map((v) => v.id);
  const empty = {
    reservations_week: 0, pending: 0, views_7d: 0, avg_rating: null, review_count: 0,
    days: Array.from({ length: 7 }, (_, i) => ({ date: addDays(today, i), reservations: 0, guests: 0 })),
    venues: [],
  };
  if (!ids.length) return empty;
  const inList = ids.map(() => '?').join(',');

  const [week, pending, views, rating, daily, perVenue] = await Promise.all([
    q(`SELECT COUNT(*) AS c FROM reservations WHERE venue_id IN (${inList}) AND date BETWEEN ? AND ? AND status IN ('pending','confirmed','suggested')`, [...ids, today, end]),
    q(`SELECT COUNT(*) AS c FROM reservations WHERE venue_id IN (${inList}) AND status='pending' AND date >= ?`, [...ids, today]),
    q(`SELECT COALESCE(SUM(count),0) AS c FROM venue_views WHERE venue_id IN (${inList}) AND day >= ?`, [...ids, addDays(today, -6)]),
    q(`SELECT ROUND(AVG(rating),2) AS a, COUNT(*) AS c FROM reviews WHERE venue_id IN (${inList}) AND hidden=0`, ids),
    q(`SELECT date, COUNT(*) AS reservations, COALESCE(SUM(guests),0) AS guests FROM reservations WHERE venue_id IN (${inList}) AND date BETWEEN ? AND ? AND status IN ('pending','confirmed','suggested') GROUP BY date`, [...ids, today, end]),
    q(`SELECT v.id,
        (SELECT COUNT(*) FROM reservations r WHERE r.venue_id=v.id AND r.date BETWEEN ? AND ? AND r.status IN ('pending','confirmed','suggested')) AS reservations_week,
        (SELECT COALESCE(SUM(count),0) FROM venue_views w WHERE w.venue_id=v.id AND w.day >= ?) AS views_7d,
        (SELECT ROUND(AVG(rating),2) FROM reviews x WHERE x.venue_id=v.id AND x.hidden=0) AS rating,
        (SELECT COUNT(*) FROM reviews x WHERE x.venue_id=v.id AND x.hidden=0) AS review_count
       FROM venues v WHERE v.owner_id=?`, [today, end, addDays(today, -6), user.id]),
  ]);
  const dm = new Map(daily.map((d) => [d.date, d]));
  return {
    reservations_week: week[0].c,
    pending: pending[0].c,
    views_7d: views[0].c,
    avg_rating: rating[0].a,
    review_count: rating[0].c,
    days: empty.days.map((d) => ({ date: d.date, reservations: dm.get(d.date)?.reservations || 0, guests: dm.get(d.date)?.guests || 0 })),
    venues: mine.map((v) => ({ ...v, ...(perVenue.find((p) => p.id === v.id) || {}) })),
  };
}, { roles: ['owner'] });

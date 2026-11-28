import { handler } from '@/lib/api';
import { q, one } from '@/lib/db';
import { cairoNow, addDays } from '@/lib/hours';

export const dynamic = 'force-dynamic';

export const GET = handler(async () => {
  const today = cairoNow().date;
  const c = async (sql, args = []) => (await one(sql, args)).c;
  const [venues, pending, featured, users, owners, reservations, reservationsToday, reviews, reported, topAreas, perDay, recent] = await Promise.all([
    c("SELECT COUNT(*) AS c FROM venues WHERE status='approved'"),
    c("SELECT COUNT(*) AS c FROM venues WHERE status='pending'"),
    c('SELECT COUNT(*) AS c FROM venues WHERE featured=1'),
    c("SELECT COUNT(*) AS c FROM users WHERE role='user'"),
    c("SELECT COUNT(*) AS c FROM users WHERE role='owner'"),
    c('SELECT COUNT(*) AS c FROM reservations'),
    c('SELECT COUNT(*) AS c FROM reservations WHERE date=?', [today]),
    c('SELECT COUNT(*) AS c FROM reviews'),
    c('SELECT COUNT(*) AS c FROM reviews WHERE reported=1'),
    q(`SELECT a.id, a.name_en, a.name_ar, COUNT(DISTINCT v.id) AS venues,
         (SELECT COUNT(*) FROM reservations r JOIN venues vv ON vv.id=r.venue_id WHERE vv.area_id=a.id) AS reservations
       FROM areas a JOIN venues v ON v.area_id=a.id AND v.status='approved'
       GROUP BY a.id ORDER BY venues DESC, reservations DESC LIMIT 8`),
    q('SELECT date, COUNT(*) AS c FROM reservations WHERE date BETWEEN ? AND ? GROUP BY date', [addDays(today, -6), addDays(today, 7)]),
    q(`SELECT r.id, r.date, r.time, r.guests, r.status, r.name, v.name_en, v.name_ar
       FROM reservations r JOIN venues v ON v.id=r.venue_id ORDER BY r.id DESC LIMIT 8`),
  ]);
  const pd = new Map(perDay.map((d) => [d.date, d.c]));
  const days = Array.from({ length: 14 }, (_, i) => {
    const date = addDays(today, i - 6);
    return { date, count: pd.get(date) || 0 };
  });
  return { totals: { venues, pending, featured, users, owners, reservations, reservationsToday, reviews, reported }, topAreas, days, recent };
}, { roles: ['admin'] });

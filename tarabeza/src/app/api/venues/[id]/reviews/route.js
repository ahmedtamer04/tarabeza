import { handler } from '@/lib/api';
import { q, one, run } from '@/lib/db';
import { getVenueRow } from '@/lib/venues';
import { cairoNow } from '@/lib/hours';
import { HttpError, readJson, bad, int, nstr } from '@/lib/util';

export const dynamic = 'force-dynamic';

const shortName = (n) => {
  const parts = String(n || '').trim().split(/\s+/);
  return parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1][0]}.` : parts[0] || '';
};

export const GET = handler(async ({ params, user }) => {
  const row = await getVenueRow(params.id);
  if (!row || row.status !== 'approved') throw new HttpError(404, 'not_found');
  const today = cairoNow().date;
  const rows = await q(
    `SELECT r.id, r.rating, r.comment, r.owner_reply, r.replied_at, r.created_at, r.user_id, u.name AS user_name,
       EXISTS (SELECT 1 FROM reservations x WHERE x.venue_id=r.venue_id AND x.user_id=r.user_id AND x.status='confirmed' AND x.date < ?) AS verified_visit
     FROM reviews r JOIN users u ON u.id = r.user_id
     WHERE r.venue_id=? AND r.hidden=0 ORDER BY r.created_at DESC, r.id DESC LIMIT 200`,
    [today, row.id],
  );
  return {
    reviews: rows.map((r) => ({
      id: r.id, rating: r.rating, comment: r.comment, owner_reply: r.owner_reply, replied_at: r.replied_at,
      created_at: r.created_at, user_name: shortName(r.user_name), verified_visit: !!r.verified_visit,
      mine: !!user && r.user_id === user.id,
    })),
  };
});

/** One review per user per venue: posting again edits your existing review. */
export const POST = handler(async ({ req, params, user }) => {
  const row = await getVenueRow(params.id);
  if (!row || row.status !== 'approved') throw new HttpError(404, 'not_found');
  if (row.owner_id === user.id) throw new HttpError(403, 'cannot_review_own');
  const b = await readJson(req);
  const rating = int(b.rating, 0);
  if (rating < 1 || rating > 5) throw bad('rating_invalid');
  const comment = nstr(b.comment, 1200);
  const existing = await one('SELECT id FROM reviews WHERE venue_id=? AND user_id=?', [row.id, user.id]);
  if (existing) {
    await run('UPDATE reviews SET rating=?, comment=? WHERE id=?', [rating, comment, existing.id]);
  } else {
    await run('INSERT INTO reviews (venue_id,user_id,rating,comment) VALUES (?,?,?,?)', [row.id, user.id, rating, comment]);
  }
  return { ok: true, edited: !!existing };
}, { roles: ['user', 'owner', 'admin'] });

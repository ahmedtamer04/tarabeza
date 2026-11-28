import { handler } from '@/lib/api';
import { q, one, run } from '@/lib/db';
import { fetchVenues, getVenueRow, canManage } from '@/lib/venues';
import { updateVenue, deleteVenue } from '@/lib/venue-write';
import { readJson, HttpError } from '@/lib/util';
import { cairoNow } from '@/lib/hours';

export const dynamic = 'force-dynamic';

export const GET = handler(async ({ url, params, user }) => {
  const row = await getVenueRow(params.id);
  if (!row) throw new HttpError(404, 'not_found');
  const mine = canManage(user, row);
  if (row.status !== 'approved' && !mine) throw new HttpError(404, 'not_found');
  const [venue] = await fetchVenues('v.id=?', [row.id], { forOwner: mine });
  const today = cairoNow().date;
  const [photos, breakdown, blocked] = await Promise.all([
    q('SELECT id,url,kind FROM venue_photos WHERE venue_id=? ORDER BY sort,id', [row.id]),
    q('SELECT rating, COUNT(*) AS c FROM reviews WHERE venue_id=? AND hidden=0 GROUP BY rating', [row.id]),
    q('SELECT date, reason FROM blocked_dates WHERE venue_id=? AND date>=? ORDER BY date', [row.id, today]),
  ]);
  let my_review = null;
  let is_favorite = false;
  if (user) {
    my_review = await one('SELECT id,rating,comment,hidden FROM reviews WHERE venue_id=? AND user_id=?', [row.id, user.id]);
    is_favorite = !!(await one('SELECT 1 AS x FROM favorites WHERE user_id=? AND venue_id=?', [user.id, row.id]));
  }
  if (row.status === 'approved' && !mine && url.searchParams.get('view') === '1') {
    await run(
      'INSERT INTO venue_views (venue_id, day, count) VALUES (?,?,1) ON CONFLICT(venue_id, day) DO UPDATE SET count = count + 1',
      [row.id, today],
    );
  }
  const bd = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  for (const b of breakdown) bd[b.rating] = b.c;
  return {
    venue: {
      ...venue,
      photos: photos.filter((p) => p.kind === 'photo').map((p) => p.url),
      menu_images: photos.filter((p) => p.kind === 'menu').map((p) => p.url),
      rating_breakdown: bd,
      blocked_dates: blocked,
    },
    my_review,
    is_favorite,
    can_manage: mine,
  };
});

export const PUT = handler(async ({ req, params, user }) => {
  const row = await getVenueRow(params.id);
  if (!row) throw new HttpError(404, 'not_found');
  if (!canManage(user, row)) throw new HttpError(403, 'forbidden');
  await updateVenue(row, await readJson(req), user);
  return { ok: true, id: row.id };
}, { roles: ['owner', 'admin'] });

export const DELETE = handler(async ({ params, user }) => {
  const row = await getVenueRow(params.id);
  if (!row) throw new HttpError(404, 'not_found');
  if (!canManage(user, row)) throw new HttpError(403, 'forbidden');
  if (user.role !== 'admin' && row.status === 'approved') throw new HttpError(403, 'only_admin_can_delete_live');
  await deleteVenue(row.id);
  return { ok: true };
}, { roles: ['owner', 'admin'] });

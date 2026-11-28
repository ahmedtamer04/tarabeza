import { handler } from '@/lib/api';
import { q, run } from '@/lib/db';
import { fetchVenues } from '@/lib/venues';
import { HttpError, int } from '@/lib/util';

export const dynamic = 'force-dynamic';

export const GET = handler(async ({ user }) => {
  const rows = await q('SELECT venue_id FROM favorites WHERE user_id=? ORDER BY created_at DESC', [user.id]);
  const ids = rows.map((r) => r.venue_id);
  if (!ids.length) return { ids: [], venues: [] };
  const venues = await fetchVenues(`v.status='approved' AND v.id IN (${ids.map(() => '?').join(',')})`, ids);
  venues.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
  return { ids, venues };
}, { roles: ['user', 'owner', 'admin'] });

export const POST = handler(async ({ req, user }) => {
  const b = await req.json().catch(() => ({}));
  const id = int(b.venue_id, null);
  if (!id) throw new HttpError(400, 'venue_required');
  await run('INSERT OR IGNORE INTO favorites (user_id, venue_id) VALUES (?,?)', [user.id, id]);
  return { ok: true };
}, { roles: ['user', 'owner', 'admin'] });

export const DELETE = handler(async ({ url, user }) => {
  const id = int(url.searchParams.get('venue_id'), null);
  if (!id) throw new HttpError(400, 'venue_required');
  await run('DELETE FROM favorites WHERE user_id=? AND venue_id=?', [user.id, id]);
  return { ok: true };
}, { roles: ['user', 'owner', 'admin'] });

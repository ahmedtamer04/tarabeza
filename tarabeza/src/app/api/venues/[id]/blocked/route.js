import { handler } from '@/lib/api';
import { q, run } from '@/lib/db';
import { getVenueRow, canManage } from '@/lib/venues';
import { HttpError, isDate, readJson, nstr, bad } from '@/lib/util';
import { cairoNow } from '@/lib/hours';

export const dynamic = 'force-dynamic';

async function own(params, user) {
  const row = await getVenueRow(params.id);
  if (!row) throw new HttpError(404, 'not_found');
  if (!canManage(user, row)) throw new HttpError(403, 'forbidden');
  return row;
}

export const GET = handler(async ({ params, user }) => {
  const row = await own(params, user);
  return { dates: await q('SELECT date, reason FROM blocked_dates WHERE venue_id=? AND date>=? ORDER BY date', [row.id, cairoNow().date]) };
}, { roles: ['owner', 'admin'] });

export const POST = handler(async ({ req, params, user }) => {
  const row = await own(params, user);
  const b = await readJson(req);
  if (!isDate(b.date)) throw bad('date_invalid');
  await run('INSERT OR REPLACE INTO blocked_dates (venue_id,date,reason) VALUES (?,?,?)', [row.id, b.date, nstr(b.reason, 120)]);
  return { ok: true };
}, { roles: ['owner', 'admin'] });

export const DELETE = handler(async ({ url, params, user }) => {
  const row = await own(params, user);
  const date = url.searchParams.get('date');
  if (!isDate(date)) throw bad('date_invalid');
  await run('DELETE FROM blocked_dates WHERE venue_id=? AND date=?', [row.id, date]);
  return { ok: true };
}, { roles: ['owner', 'admin'] });

import { handler } from '@/lib/api';
import { q, one, run } from '@/lib/db';
import { getVenueRow } from '@/lib/venues';
import { assertSlotBookable, refCode } from '@/lib/booking';
import { notify } from '@/lib/notify';
import { HttpError, readJson, bad, str, nstr, int, isDate, isTime, digits } from '@/lib/util';

export const dynamic = 'force-dynamic';

export const GET = handler(async ({ url, user }) => {
  const sp = url.searchParams;
  const scope = sp.get('scope');
  const where = [];
  const args = [];
  if (scope === 'owner') {
    if (user.role !== 'owner' && user.role !== 'admin') throw new HttpError(403, 'forbidden');
    if (user.role === 'owner') {
      where.push('v.owner_id = ?');
      args.push(user.id);
    }
    const vid = int(sp.get('venue_id'), null);
    if (vid) {
      where.push('r.venue_id = ?');
      args.push(vid);
    }
  } else {
    where.push('r.user_id = ?');
    args.push(user.id);
  }
  const status = sp.get('status');
  if (status && ['pending', 'confirmed', 'declined', 'suggested', 'cancelled'].includes(status)) {
    where.push('r.status = ?');
    args.push(status);
  }
  if (isDate(sp.get('from'))) {
    where.push('r.date >= ?');
    args.push(sp.get('from'));
  }
  if (isDate(sp.get('to'))) {
    where.push('r.date <= ?');
    args.push(sp.get('to'));
  }
  const rows = await q(
    `SELECT r.*, v.name_en, v.name_ar, v.slug, v.phone AS venue_phone, v.whatsapp AS venue_whatsapp,
            v.lat, v.lng, u.email AS user_email
     FROM reservations r JOIN venues v ON v.id = r.venue_id JOIN users u ON u.id = r.user_id
     ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
     ORDER BY r.date DESC, r.time DESC, r.id DESC LIMIT 400`,
    args,
  );
  return { reservations: rows.map((r) => ({ ...r, ref: refCode(r.id) })) };
}, { roles: ['user', 'owner', 'admin'] });

export const POST = handler(async ({ req, user }) => {
  const b = await readJson(req);
  const venue = await getVenueRow(b.venue_id);
  if (!venue || venue.status !== 'approved') throw new HttpError(404, 'not_found');
  if (!venue.takes_reservations) throw new HttpError(400, 'no_reservations');
  const name = str(b.name, 80);
  const phone = str(b.phone, 30);
  const guests = int(b.guests, 0);
  if (name.length < 2) throw bad('name_required');
  if (digits(phone).length < 8) throw bad('phone_invalid');
  if (!isDate(b.date)) throw bad('date_invalid');
  if (!isTime(b.time)) throw bad('time_invalid');
  if (guests < 1 || guests > venue.max_party) throw bad('guests_invalid', { max: venue.max_party });

  await assertSlotBookable(venue, b.date, b.time, guests);

  const dup = await one(
    `SELECT id FROM reservations WHERE user_id=? AND venue_id=? AND date=? AND time=? AND status IN ('pending','confirmed','suggested')`,
    [user.id, venue.id, b.date, b.time],
  );
  if (dup) throw new HttpError(409, 'duplicate_reservation');

  const status = venue.instant_confirm ? 'confirmed' : 'pending';
  const res = await run(
    'INSERT INTO reservations (venue_id,user_id,name,phone,date,time,guests,note,status) VALUES (?,?,?,?,?,?,?,?,?)',
    [venue.id, user.id, name, phone, b.date, b.time, guests, nstr(b.note, 500), status],
  );
  const ref = refCode(res.id);
  const when = `${b.date} ${b.time}`;

  await notify(user.id, {
    type: 'reservation',
    title_en: status === 'confirmed' ? `Reservation confirmed - ${venue.name_en}` : `Request sent to ${venue.name_en}`,
    title_ar: status === 'confirmed' ? `تم تأكيد الحجز - ${venue.name_ar}` : `تم إرسال طلب الحجز إلى ${venue.name_ar}`,
    body_en: `${ref}: ${guests} guests on ${when}.${status === 'pending' ? ' The venue will reply soon.' : ''}`,
    body_ar: `${ref}: ${guests} أشخاص بتاريخ ${when}.${status === 'pending' ? ' سيرد المكان قريباً.' : ''}`,
    link: '/reservations',
  });
  if (venue.owner_id) {
    await notify(venue.owner_id, {
      type: 'reservation_new',
      title_en: `New reservation ${status === 'confirmed' ? '(auto-confirmed)' : 'request'} - ${venue.name_en}`,
      title_ar: `حجز جديد ${status === 'confirmed' ? '(مؤكد تلقائياً)' : ''} - ${venue.name_ar}`,
      body_en: `${name}, ${guests} guests, ${when}. ${b.note ? `Note: ${str(b.note, 200)}` : ''}`,
      body_ar: `${name}، ${guests} أشخاص، ${when}. ${b.note ? `ملاحظة: ${str(b.note, 200)}` : ''}`,
      link: '/owner?tab=reservations',
    });
  }
  return { id: res.id, ref, status };
}, { roles: ['user', 'owner', 'admin'] });

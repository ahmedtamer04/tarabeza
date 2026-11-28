import { handler } from '@/lib/api';
import { one, run } from '@/lib/db';
import { assertSlotBookable, refCode } from '@/lib/booking';
import { notify } from '@/lib/notify';
import { HttpError, readJson, bad, nstr, isDate, isTime } from '@/lib/util';

export const dynamic = 'force-dynamic';

export const PATCH = handler(async ({ req, params, user }) => {
  const r = await one(
    `SELECT r.*, v.owner_id, v.name_en, v.name_ar, v.slug, v.capacity_per_slot, v.slot_overrides, v.slot_minutes,
            v.hours, v.max_party, v.status AS venue_status
     FROM reservations r JOIN venues v ON v.id=r.venue_id WHERE r.id=?`,
    [params.id],
  );
  if (!r) throw new HttpError(404, 'not_found');
  const b = await readJson(req);
  const isGuest = r.user_id === user.id;
  const isManager = user.role === 'admin' || (user.role === 'owner' && r.owner_id === user.id);
  const ref = refCode(r.id);
  const when = `${r.date} ${r.time}`;
  const msg = nstr(b.message, 400);
  const toGuest = (type, en, ar, bodyEn, bodyAr) =>
    notify(r.user_id, { type, title_en: en, title_ar: ar, body_en: bodyEn, body_ar: bodyAr, link: '/reservations' });
  const toOwner = (en, ar, bodyEn, bodyAr) =>
    r.owner_id && notify(r.owner_id, { type: 'reservation_update', title_en: en, title_ar: ar, body_en: bodyEn, body_ar: bodyAr, link: '/owner?tab=reservations' });

  switch (b.action) {
    case 'cancel': {
      if (!isGuest && !isManager) throw new HttpError(403, 'forbidden');
      if (!['pending', 'confirmed', 'suggested'].includes(r.status)) throw new HttpError(409, 'invalid_state');
      await run("UPDATE reservations SET status='cancelled', owner_message=COALESCE(?, owner_message), updated_at=datetime('now') WHERE id=?", [msg, r.id]);
      if (isGuest && !isManager) {
        await toOwner(`Reservation cancelled - ${r.name_en}`, `تم إلغاء حجز - ${r.name_ar}`, `${ref} (${when}) was cancelled by the guest.`, `${ref} (${when}) ألغاه الضيف.`);
      } else {
        await toGuest('reservation_cancelled', `Reservation cancelled - ${r.name_en}`, `تم إلغاء الحجز - ${r.name_ar}`, `${ref} (${when}) was cancelled by the venue. ${msg || ''}`, `${ref} (${when}) ألغاه المكان. ${msg || ''}`);
      }
      return { ok: true, status: 'cancelled' };
    }
    case 'accept': {
      if (!isGuest) throw new HttpError(403, 'forbidden');
      if (r.status !== 'suggested' || !r.suggested_date || !r.suggested_time) throw new HttpError(409, 'invalid_state');
      await assertSlotBookable(r, r.suggested_date, r.suggested_time, r.guests, r.id);
      await run("UPDATE reservations SET status='confirmed', date=?, time=?, suggested_date=NULL, suggested_time=NULL, updated_at=datetime('now') WHERE id=?", [r.suggested_date, r.suggested_time, r.id]);
      await toOwner(`New time accepted - ${r.name_en}`, `تم قبول الموعد الجديد - ${r.name_ar}`, `${ref} is confirmed for ${r.suggested_date} ${r.suggested_time}.`, `${ref} مؤكد في ${r.suggested_date} ${r.suggested_time}.`);
      return { ok: true, status: 'confirmed' };
    }
    case 'confirm': {
      if (!isManager) throw new HttpError(403, 'forbidden');
      if (r.status !== 'pending') throw new HttpError(409, 'invalid_state');
      await run("UPDATE reservations SET status='confirmed', owner_message=?, updated_at=datetime('now') WHERE id=?", [msg, r.id]);
      await toGuest('reservation_confirmed', `Reservation confirmed - ${r.name_en}`, `تم تأكيد حجزك - ${r.name_ar}`, `${ref}: ${r.guests} guests on ${when}. ${msg || ''}`, `${ref}: ${r.guests} أشخاص بتاريخ ${when}. ${msg || ''}`);
      return { ok: true, status: 'confirmed' };
    }
    case 'decline': {
      if (!isManager) throw new HttpError(403, 'forbidden');
      if (!['pending', 'confirmed', 'suggested'].includes(r.status)) throw new HttpError(409, 'invalid_state');
      await run("UPDATE reservations SET status='declined', owner_message=?, updated_at=datetime('now') WHERE id=?", [msg, r.id]);
      await toGuest('reservation_declined', `Reservation declined - ${r.name_en}`, `تعذر قبول الحجز - ${r.name_ar}`, `${ref} (${when}) could not be accepted. ${msg || ''}`, `تعذر قبول ${ref} (${when}). ${msg || ''}`);
      return { ok: true, status: 'declined' };
    }
    case 'suggest': {
      if (!isManager) throw new HttpError(403, 'forbidden');
      if (!['pending', 'confirmed'].includes(r.status)) throw new HttpError(409, 'invalid_state');
      if (!isDate(b.date) || !isTime(b.time)) throw bad('date_invalid');
      await assertSlotBookable(r, b.date, b.time, r.guests, r.id);
      await run("UPDATE reservations SET status='suggested', suggested_date=?, suggested_time=?, owner_message=?, updated_at=datetime('now') WHERE id=?", [b.date, b.time, msg, r.id]);
      await toGuest('reservation_suggested', `New time suggested - ${r.name_en}`, `اقتراح موعد بديل - ${r.name_ar}`, `${r.name_en} suggests ${b.date} ${b.time} instead of ${when}. Open My reservations to accept. ${msg || ''}`, `يقترح ${r.name_ar} موعد ${b.date} ${b.time} بدلاً من ${when}. افتح حجوزاتي للقبول. ${msg || ''}`);
      return { ok: true, status: 'suggested' };
    }
    default:
      throw bad('action_invalid');
  }
}, { roles: ['user', 'owner', 'admin'] });

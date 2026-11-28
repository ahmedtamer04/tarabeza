import { handler } from '@/lib/api';
import { one, run } from '@/lib/db';
import { notify } from '@/lib/notify';
import { HttpError, readJson, bad, nstr, str } from '@/lib/util';

export const dynamic = 'force-dynamic';

async function load(id) {
  const r = await one(
    `SELECT r.*, v.owner_id, v.name_en, v.name_ar, v.slug FROM reviews r JOIN venues v ON v.id=r.venue_id WHERE r.id=?`,
    [id],
  );
  if (!r) throw new HttpError(404, 'not_found');
  return r;
}

export const PATCH = handler(async ({ req, params, user }) => {
  const r = await load(params.id);
  const b = await readJson(req);
  const isAdmin = user.role === 'admin';
  const isVenueOwner = user.role === 'owner' && r.owner_id === user.id;
  switch (b.action) {
    case 'reply': {
      if (!isAdmin && !isVenueOwner) throw new HttpError(403, 'forbidden');
      const reply = nstr(b.reply, 1000);
      await run('UPDATE reviews SET owner_reply=?, replied_at=? WHERE id=?', [reply, reply ? new Date().toISOString() : null, r.id]);
      if (reply) {
        await notify(r.user_id, {
          type: 'review_reply',
          title_en: `${r.name_en} replied to your review`,
          title_ar: `${r.name_ar} ردّ على تقييمك`,
          body_en: reply, body_ar: reply, link: `/venues/${r.slug || r.venue_id}`,
        });
      }
      return { ok: true };
    }
    case 'report': {
      if (r.user_id === user.id) throw new HttpError(403, 'forbidden');
      await run('UPDATE reviews SET reported=1, report_reason=? WHERE id=?', [nstr(str(b.reason, 300)), r.id]);
      return { ok: true };
    }
    case 'hide':
    case 'unhide':
    case 'dismiss': {
      if (!isAdmin) throw new HttpError(403, 'forbidden');
      if (b.action === 'hide') await run('UPDATE reviews SET hidden=1, reported=0 WHERE id=?', [r.id]);
      if (b.action === 'unhide') await run('UPDATE reviews SET hidden=0 WHERE id=?', [r.id]);
      if (b.action === 'dismiss') await run('UPDATE reviews SET reported=0, report_reason=NULL WHERE id=?', [r.id]);
      return { ok: true };
    }
    default:
      throw bad('action_invalid');
  }
}, { roles: ['user', 'owner', 'admin'] });

export const DELETE = handler(async ({ params, user }) => {
  const r = await load(params.id);
  if (user.role !== 'admin' && r.user_id !== user.id) throw new HttpError(403, 'forbidden');
  await run('DELETE FROM reviews WHERE id=?', [r.id]);
  return { ok: true };
}, { roles: ['user', 'owner', 'admin'] });

import { handler } from '@/lib/api';
import { one, run } from '@/lib/db';
import { notify } from '@/lib/notify';
import { HttpError, readJson, bool, nstr } from '@/lib/util';

export const dynamic = 'force-dynamic';

export const PATCH = handler(async ({ req, params, user }) => {
  const v = await one('SELECT * FROM venues WHERE id=?', [params.id]);
  if (!v) throw new HttpError(404, 'not_found');
  const b = await readJson(req);
  const sets = [];
  const args = [];
  if (['pending', 'approved', 'rejected'].includes(b.status) && b.status !== v.status) {
    sets.push('status=?', 'reject_reason=?');
    args.push(b.status, b.status === 'rejected' ? nstr(b.reject_reason, 300) : null);
  }
  if (b.featured !== undefined) { sets.push('featured=?'); args.push(bool(b.featured)); }
  if (b.verified !== undefined) { sets.push('verified=?'); args.push(bool(b.verified)); }
  if (!sets.length) return { ok: true };
  await run(`UPDATE venues SET ${sets.join(',')}, updated_at=datetime('now') WHERE id=?`, [...args, v.id]);
  if (b.status && b.status !== v.status && v.owner_id) {
    if (b.status === 'approved') {
      await notify(v.owner_id, {
        type: 'venue_approved', title_en: `${v.name_en} is now live!`, title_ar: `${v.name_ar} أصبح متاحاً الآن!`,
        body_en: 'Your venue was approved and is visible to everyone.', body_ar: 'تمت الموافقة على مكانك وأصبح ظاهراً للجميع.', link: `/venues/${v.slug || v.id}`,
      });
    } else if (b.status === 'rejected') {
      await notify(v.owner_id, {
        type: 'venue_rejected', title_en: `${v.name_en} needs changes`, title_ar: `${v.name_ar} يحتاج إلى تعديلات`,
        body_en: nstr(b.reject_reason, 300) || 'Your venue was not approved. Edit it and it will be reviewed again.',
        body_ar: nstr(b.reject_reason, 300) || 'لم تتم الموافقة على مكانك. عدّل البيانات وسيتم مراجعته مرة أخرى.', link: '/owner?tab=venues',
      });
    }
  }
  return { ok: true };
}, { roles: ['admin'] });

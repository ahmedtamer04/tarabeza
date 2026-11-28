import { handler } from '@/lib/api';
import { one, run, tx, S } from '@/lib/db';
import { HttpError, readJson, bool } from '@/lib/util';

export const dynamic = 'force-dynamic';

export const PATCH = handler(async ({ req, params, user }) => {
  const u = await one('SELECT * FROM users WHERE id=?', [params.id]);
  if (!u) throw new HttpError(404, 'not_found');
  const b = await readJson(req);
  if (u.id === user.id) throw new HttpError(400, 'cannot_modify_self');
  if (b.role && ['user', 'owner', 'admin'].includes(b.role)) await run('UPDATE users SET role=? WHERE id=?', [b.role, u.id]);
  if (b.banned !== undefined) await run('UPDATE users SET banned=? WHERE id=?', [bool(b.banned), u.id]);
  return { ok: true };
}, { roles: ['admin'] });

export const DELETE = handler(async ({ params, user }) => {
  const u = await one('SELECT * FROM users WHERE id=?', [params.id]);
  if (!u) throw new HttpError(404, 'not_found');
  if (u.id === user.id) throw new HttpError(400, 'cannot_modify_self');
  await tx([
    S('UPDATE venues SET owner_id=NULL WHERE owner_id=?', [u.id]),
    S('DELETE FROM reviews WHERE user_id=?', [u.id]),
    S('DELETE FROM reservations WHERE user_id=?', [u.id]),
    S('DELETE FROM favorites WHERE user_id=?', [u.id]),
    S('DELETE FROM notifications WHERE user_id=?', [u.id]),
    S('DELETE FROM users WHERE id=?', [u.id]),
  ]);
  return { ok: true };
}, { roles: ['admin'] });

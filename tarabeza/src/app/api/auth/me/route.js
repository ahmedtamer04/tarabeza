import { handler } from '@/lib/api';
import { q, one, run } from '@/lib/db';
import { publicUser, checkPassword, hashPassword } from '@/lib/auth';
import { readJson, bad, str, nstr, HttpError } from '@/lib/util';

export const dynamic = 'force-dynamic';

export const GET = handler(async ({ user }) => {
  if (!user) return { user: null, favorites: [], unread: 0 };
  const favs = await q('SELECT venue_id FROM favorites WHERE user_id=?', [user.id]);
  const n = await one('SELECT COUNT(*) AS c FROM notifications WHERE user_id=? AND read=0', [user.id]);
  return { user: publicUser(user), favorites: favs.map((f) => f.venue_id), unread: n.c };
});

export const PATCH = handler(async ({ req, user }) => {
  const b = await readJson(req);
  if (b.new_password) {
    const row = await one('SELECT password_hash FROM users WHERE id=?', [user.id]);
    if (!(await checkPassword(String(b.current_password || ''), row.password_hash))) throw new HttpError(400, 'wrong_password');
    if (String(b.new_password).length < 8) throw bad('password_short');
    await run('UPDATE users SET password_hash=? WHERE id=?', [await hashPassword(String(b.new_password)), user.id]);
  }
  const name = b.name !== undefined ? str(b.name, 80) : user.name;
  if (name.length < 2) throw bad('name_required');
  const phone = b.phone !== undefined ? nstr(b.phone, 30) : user.phone;
  const lang = b.lang === 'ar' || b.lang === 'en' ? b.lang : user.lang;
  await run('UPDATE users SET name=?, phone=?, lang=? WHERE id=?', [name, phone, lang, user.id]);
  return { user: publicUser({ ...user, name, phone, lang }) };
}, { roles: ['user', 'owner', 'admin'] });

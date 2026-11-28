import { handler } from '@/lib/api';
import { one, run } from '@/lib/db';
import { hashPassword, startSession, publicUser } from '@/lib/auth';
import { readJson, bad, str, nstr, isEmail, HttpError } from '@/lib/util';
import { limited } from '@/lib/ratelimit';

export const dynamic = 'force-dynamic';

export const POST = handler(async ({ req }) => {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0] || 'local';
  if (limited(`signup:${ip}`, 20, 60 * 60 * 1000)) throw new HttpError(429, 'too_many_attempts');
  const b = await readJson(req);
  const name = str(b.name, 80);
  const email = str(b.email, 160).toLowerCase();
  const password = String(b.password || '');
  const role = b.role === 'owner' ? 'owner' : 'user';
  if (name.length < 2) throw bad('name_required');
  if (!isEmail(email)) throw bad('email_invalid');
  if (password.length < 8) throw bad('password_short');
  if (await one('SELECT id FROM users WHERE email=?', [email])) throw new HttpError(409, 'email_taken');
  const res = await run('INSERT INTO users (name,email,phone,password_hash,role,lang) VALUES (?,?,?,?,?,?)', [
    name, email, nstr(b.phone, 30), await hashPassword(password), role, b.lang === 'ar' ? 'ar' : 'en',
  ]);
  const user = await one('SELECT id,name,email,phone,role,lang FROM users WHERE id=?', [res.id]);
  await startSession(user);
  return { user: publicUser(user) };
});

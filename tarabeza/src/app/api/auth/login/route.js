import { handler } from '@/lib/api';
import { one } from '@/lib/db';
import { checkPassword, startSession, publicUser } from '@/lib/auth';
import { readJson, bad, str, HttpError } from '@/lib/util';
import { limited } from '@/lib/ratelimit';

export const dynamic = 'force-dynamic';

export const POST = handler(async ({ req }) => {
  const b = await readJson(req);
  const email = str(b.email, 160).toLowerCase();
  const password = String(b.password || '');
  if (!email || !password) throw bad('credentials_required');
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0] || 'local';
  if (limited(`login:${ip}:${email}`, 10)) throw new HttpError(429, 'too_many_attempts');
  const u = await one('SELECT * FROM users WHERE email=?', [email]);
  if (!u || !(await checkPassword(password, u.password_hash))) throw new HttpError(401, 'invalid_credentials');
  if (u.banned) throw new HttpError(403, 'banned');
  await startSession(u);
  return { user: publicUser(u) };
});

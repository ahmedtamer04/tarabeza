import { handler } from '@/lib/api';
import { q, run, one } from '@/lib/db';
import { readJson, int } from '@/lib/util';

export const dynamic = 'force-dynamic';

export const GET = handler(async ({ user }) => {
  const items = await q('SELECT * FROM notifications WHERE user_id=? ORDER BY id DESC LIMIT 30', [user.id]);
  const n = await one('SELECT COUNT(*) AS c FROM notifications WHERE user_id=? AND read=0', [user.id]);
  return { items, unread: n.c };
}, { roles: ['user', 'owner', 'admin'] });

export const POST = handler(async ({ req, user }) => {
  const b = await readJson(req);
  if (b.all) await run('UPDATE notifications SET read=1 WHERE user_id=?', [user.id]);
  else if (int(b.id, null)) await run('UPDATE notifications SET read=1 WHERE user_id=? AND id=?', [user.id, int(b.id)]);
  return { ok: true };
}, { roles: ['user', 'owner', 'admin'] });

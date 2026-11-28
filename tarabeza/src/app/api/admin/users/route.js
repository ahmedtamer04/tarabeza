import { handler } from '@/lib/api';
import { q } from '@/lib/db';
import { normalizeText } from '@/lib/text';

export const dynamic = 'force-dynamic';

export const GET = handler(async ({ url }) => {
  const role = url.searchParams.get('role');
  const text = normalizeText(url.searchParams.get('q'));
  let users = await q(
    `SELECT u.id, u.name, u.email, u.phone, u.role, u.banned, u.created_at,
       (SELECT COUNT(*) FROM reservations r WHERE r.user_id=u.id) AS reservations,
       (SELECT COUNT(*) FROM venues v WHERE v.owner_id=u.id) AS venues,
       (SELECT COUNT(*) FROM reviews w WHERE w.user_id=u.id) AS reviews
     FROM users u ${['user', 'owner', 'admin'].includes(role) ? 'WHERE u.role = ?' : ''} ORDER BY u.id DESC LIMIT 500`,
    ['user', 'owner', 'admin'].includes(role) ? [role] : [],
  );
  if (text) users = users.filter((u) => normalizeText(`${u.name} ${u.email}`).includes(text));
  return { users };
}, { roles: ['admin'] });

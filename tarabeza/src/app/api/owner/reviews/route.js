import { handler } from '@/lib/api';
import { q } from '@/lib/db';

export const dynamic = 'force-dynamic';

export const GET = handler(async ({ user }) => {
  const reviews = await q(
    `SELECT r.id, r.rating, r.comment, r.owner_reply, r.replied_at, r.created_at, r.reported, u.name AS user_name,
            v.id AS venue_id, v.name_en, v.name_ar
     FROM reviews r JOIN venues v ON v.id=r.venue_id JOIN users u ON u.id=r.user_id
     WHERE v.owner_id=? AND r.hidden=0 ORDER BY (r.owner_reply IS NULL) DESC, r.id DESC LIMIT 200`,
    [user.id],
  );
  return { reviews };
}, { roles: ['owner'] });

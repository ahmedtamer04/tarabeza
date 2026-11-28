import { handler } from '@/lib/api';
import { q } from '@/lib/db';

export const dynamic = 'force-dynamic';

export const GET = handler(async ({ url }) => {
  const f = url.searchParams.get('filter') || 'reported';
  const where = f === 'reported' ? 'r.reported=1' : f === 'hidden' ? 'r.hidden=1' : '1=1';
  const reviews = await q(
    `SELECT r.id, r.rating, r.comment, r.owner_reply, r.reported, r.report_reason, r.hidden, r.created_at,
            u.name AS user_name, u.email AS user_email, v.id AS venue_id, v.name_en, v.name_ar
     FROM reviews r JOIN users u ON u.id=r.user_id JOIN venues v ON v.id=r.venue_id
     WHERE ${where} ORDER BY r.reported DESC, r.id DESC LIMIT 200`,
  );
  return { reviews };
}, { roles: ['admin'] });

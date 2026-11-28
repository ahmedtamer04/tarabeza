import { handler } from '@/lib/api';
import { q } from '@/lib/db';
import { fetchVenues } from '@/lib/venues';

export const dynamic = 'force-dynamic';

export const GET = handler(async ({ user }) => {
  const venues = await fetchVenues('v.owner_id = ?', [user.id], { forOwner: true });
  const pend = await q(
    `SELECT venue_id, COUNT(*) AS c FROM reservations WHERE status='pending' AND venue_id IN (SELECT id FROM venues WHERE owner_id=?) GROUP BY venue_id`,
    [user.id],
  );
  const m = new Map(pend.map((p) => [p.venue_id, p.c]));
  return { venues: venues.map((v) => ({ ...v, pending_reservations: m.get(v.id) || 0 })) };
}, { roles: ['owner'] });

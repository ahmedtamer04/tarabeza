import { handler } from '@/lib/api';
import { q } from '@/lib/db';
import { fetchVenues } from '@/lib/venues';
import { normalizeText } from '@/lib/text';

export const dynamic = 'force-dynamic';

export const GET = handler(async ({ url }) => {
  const status = url.searchParams.get('status');
  const text = normalizeText(url.searchParams.get('q'));
  let venues = await fetchVenues(status && ['pending', 'approved', 'rejected'].includes(status) ? 'v.status = ?' : '1=1',
    status && ['pending', 'approved', 'rejected'].includes(status) ? [status] : [], { forOwner: true });
  const users = await q('SELECT id, name, email FROM users');
  const um = new Map(users.map((u) => [u.id, u]));
  venues = venues.map((v) => ({ ...v, owner: v.owner_id ? um.get(v.owner_id) || null : null }));
  if (text) {
    venues = venues.filter((v) => normalizeText(`${v.name_en} ${v.name_ar} ${v.owner?.email || ''} ${v.area?.name_en || ''}`).includes(text));
  }
  venues.sort((a, b) => (a.status === 'pending' ? -1 : 0) - (b.status === 'pending' ? -1 : 0) || b.id - a.id);
  return { venues };
}, { roles: ['admin'] });

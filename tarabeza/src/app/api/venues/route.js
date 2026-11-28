import { handler } from '@/lib/api';
import { searchVenues } from '@/lib/venues';
import { createVenue } from '@/lib/venue-write';
import { readJson } from '@/lib/util';

export const dynamic = 'force-dynamic';

export const GET = handler(async ({ url }) => searchVenues(url.searchParams));

export const POST = handler(async ({ req, user }) => {
  const id = await createVenue(await readJson(req), user);
  return { id };
}, { roles: ['owner', 'admin'] });

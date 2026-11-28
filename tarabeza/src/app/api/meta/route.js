import { handler } from '@/lib/api';
import { loadLookups, PRICE_RANGES } from '@/lib/venues';

export const dynamic = 'force-dynamic';

export const GET = handler(async () => ({ ...(await loadLookups()), price_ranges: PRICE_RANGES }));

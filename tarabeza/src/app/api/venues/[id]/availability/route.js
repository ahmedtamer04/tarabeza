import { handler } from '@/lib/api';
import { getVenueRow } from '@/lib/venues';
import { availability, dateRangeError } from '@/lib/booking';
import { HttpError, isDate, int } from '@/lib/util';
import { cairoNow } from '@/lib/hours';

export const dynamic = 'force-dynamic';

export const GET = handler(async ({ url, params }) => {
  const row = await getVenueRow(params.id);
  if (!row || row.status !== 'approved') throw new HttpError(404, 'not_found');
  const date = url.searchParams.get('date') || cairoNow().date;
  if (!isDate(date)) throw new HttpError(400, 'date_invalid');
  const err = dateRangeError(date);
  if (err) throw new HttpError(400, err);
  return availability(row, date, int(url.searchParams.get('guests'), 1));
});

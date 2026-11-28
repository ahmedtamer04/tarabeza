import { handler } from '@/lib/api';
import { q, run } from '@/lib/db';
import { readJson, HttpError } from '@/lib/util';
import { TABLES, cleanRow } from '@/lib/lookups';

export const dynamic = 'force-dynamic';

export const GET = handler(async ({ params }) => {
  const t = TABLES[params.table];
  if (!t) throw new HttpError(404, 'not_found');
  return { rows: await q(`SELECT * FROM ${params.table} ORDER BY sort, id`) };
}, { roles: ['admin'] });

export const POST = handler(async ({ req, params }) => {
  const t = TABLES[params.table];
  if (!t) throw new HttpError(404, 'not_found');
  const row = cleanRow(params.table, await readJson(req));
  const cols = Object.keys(row);
  try {
    const res = await run(`INSERT INTO ${params.table} (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`, cols.map((c) => row[c]));
    return { id: res.id };
  } catch (e) {
    if (/UNIQUE/i.test(String(e?.message))) throw new HttpError(409, 'slug_taken');
    throw e;
  }
}, { roles: ['admin'] });

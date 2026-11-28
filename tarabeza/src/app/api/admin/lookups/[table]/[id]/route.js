import { handler } from '@/lib/api';
import { one, run, tx, S } from '@/lib/db';
import { readJson, HttpError } from '@/lib/util';
import { TABLES, cleanRow } from '@/lib/lookups';

export const dynamic = 'force-dynamic';

export const PUT = handler(async ({ req, params }) => {
  const t = TABLES[params.table];
  if (!t) throw new HttpError(404, 'not_found');
  const row = cleanRow(params.table, await readJson(req));
  const cols = Object.keys(row);
  try {
    await run(`UPDATE ${params.table} SET ${cols.map((c) => `${c}=?`).join(',')} WHERE id=?`, [...cols.map((c) => row[c]), params.id]);
    return { ok: true };
  } catch (e) {
    if (/UNIQUE/i.test(String(e?.message))) throw new HttpError(409, 'slug_taken');
    throw e;
  }
}, { roles: ['admin'] });

export const DELETE = handler(async ({ url, params }) => {
  const t = TABLES[params.table];
  if (!t) throw new HttpError(404, 'not_found');
  const used = (await one(t.usage, [params.id])).c;
  if (used > 0 && url.searchParams.get('force') !== '1') throw new HttpError(409, 'in_use', { count: used });
  await tx([...(t.cleanup || []).map((sql) => S(sql, [params.id])), S(`DELETE FROM ${params.table} WHERE id=?`, [params.id])]);
  return { ok: true };
}, { roles: ['admin'] });

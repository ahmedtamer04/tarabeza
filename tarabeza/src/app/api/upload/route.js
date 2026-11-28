import { handler } from '@/lib/api';
import { run } from '@/lib/db';
import { HttpError } from '@/lib/util';

export const dynamic = 'force-dynamic';

const MAX = 3 * 1024 * 1024; // Vercel's request limit is ~4.5 MB; images are shrunk in the browser first.

function detect(buf) {
  const h = (...b) => b.every((x, i) => buf[i] === x);
  if (h(0xff, 0xd8, 0xff)) return 'image/jpeg';
  if (h(0x89, 0x50, 0x4e, 0x47)) return 'image/png';
  if (h(0x52, 0x49, 0x46, 0x46) && buf.slice(8, 12).toString() === 'WEBP') return 'image/webp';
  if (h(0x25, 0x50, 0x44, 0x46)) return 'application/pdf';
  return null;
}

export const POST = handler(async ({ req, user }) => {
  const form = await req.formData().catch(() => null);
  const file = form?.get('file');
  if (!file || typeof file === 'string') throw new HttpError(400, 'file_required');
  if (file.size > MAX) throw new HttpError(413, 'file_too_large');
  const buf = Buffer.from(await file.arrayBuffer());
  const mime = detect(buf);
  if (!mime) throw new HttpError(400, 'file_type_unsupported');
  const res = await run('INSERT INTO uploads (user_id, mime, data, bytes) VALUES (?,?,?,?)', [user.id, mime, buf.toString('base64'), buf.length]);
  return { id: res.id, url: `/api/uploads/${res.id}`, mime };
}, { roles: ['owner', 'admin'] });

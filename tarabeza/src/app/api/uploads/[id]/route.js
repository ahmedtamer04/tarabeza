import { ready, one } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET(_req, ctx) {
  try {
    await ready();
    const { id } = await ctx.params;
    const row = await one('SELECT mime, data FROM uploads WHERE id=?', [Number.parseInt(id, 10) || 0]);
    if (!row) return new Response('Not found', { status: 404 });
    return new Response(Buffer.from(row.data, 'base64'), {
      headers: {
        'Content-Type': row.mime,
        'Cache-Control': 'public, max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox",
      },
    });
  } catch (e) {
    console.error(e);
    return new Response('Error', { status: 500 });
  }
}

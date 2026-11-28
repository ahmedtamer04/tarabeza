import { ready } from './db.js';
import { getUser } from './auth.js';
import { HttpError } from './util.js';

/**
 * Wraps a route handler: boots the DB, loads the session user, checks roles and turns thrown
 * HttpErrors into JSON responses.   handler(async ({ req, url, params, user }) => data, { roles: ['admin'] })
 */
export function handler(fn, { roles } = {}) {
  return async (req, ctx) => {
    try {
      await ready();
      const user = await getUser();
      if (roles) {
        if (!user) throw new HttpError(401, 'unauthorized');
        if (!roles.includes(user.role)) throw new HttpError(403, 'forbidden');
      }
      const params = ctx?.params ? await ctx.params : {};
      const out = await fn({ req, url: new URL(req.url), params, user });
      if (out instanceof Response) return out;
      return Response.json(out ?? { ok: true }, { headers: { 'Cache-Control': 'no-store' } });
    } catch (e) {
      if (e instanceof HttpError) {
        return Response.json({ error: e.code, details: e.details }, { status: e.status });
      }
      console.error('[api error]', e);
      return Response.json({ error: 'server_error', message: String(e?.message || e) }, { status: 500 });
    }
  };
}

// Tiny in-memory limiter (per server instance). Good enough to slow down password guessing.
const hits = (globalThis.__tzRate ||= new Map());
export function limited(key, max = 10, windowMs = 10 * 60 * 1000) {
  const now = Date.now();
  const h = hits.get(key);
  if (!h || h.reset < now) {
    hits.set(key, { count: 1, reset: now + windowMs });
    return false;
  }
  h.count += 1;
  if (hits.size > 5000) for (const [k, v] of hits) if (v.reset < now) hits.delete(k);
  return h.count > max;
}

import { q, one } from './db.js';
import { haversineKm } from './geo.js';
import { cairoNow, openInfo, parseHours } from './hours.js';
import { normalizeText } from './text.js';
import { csv, csvInts, int, num } from './util.js';

export const PRICE_RANGES = {
  1: { min: 0, max: 200 },
  2: { min: 200, max: 500 },
  3: { min: 500, max: 1000 },
  4: { min: 1000, max: null },
};

export async function loadLookups() {
  const [categories, cuisines, areas, features] = await Promise.all([
    q('SELECT * FROM categories ORDER BY sort, id'),
    q('SELECT * FROM cuisines ORDER BY sort, id'),
    q('SELECT * FROM areas ORDER BY sort, id'),
    q('SELECT * FROM features ORDER BY sort, id'),
  ]);
  return { categories, cuisines, areas, features };
}

const BASE_SELECT = `
SELECT v.*,
  a.slug AS area_slug, a.name_en AS area_name_en, a.name_ar AS area_name_ar,
  (SELECT ROUND(AVG(r.rating), 2) FROM reviews r WHERE r.venue_id = v.id AND r.hidden = 0) AS rating,
  (SELECT COUNT(*) FROM reviews r WHERE r.venue_id = v.id AND r.hidden = 0) AS review_count,
  (SELECT COUNT(*) FROM reservations x WHERE x.venue_id = v.id AND x.status IN ('confirmed','pending')) AS res_count,
  (SELECT COALESCE(SUM(w.count), 0) FROM venue_views w WHERE w.venue_id = v.id) AS views,
  (SELECT p.url FROM venue_photos p WHERE p.venue_id = v.id AND p.kind = 'photo' ORDER BY p.sort, p.id LIMIT 1) AS cover
FROM venues v LEFT JOIN areas a ON a.id = v.area_id`;

function group(rows, key, val) {
  const m = new Map();
  for (const r of rows) {
    if (!m.has(r[key])) m.set(r[key], []);
    m.get(r[key]).push(r[val]);
  }
  return m;
}

/** Loads venues (with rating, relations, open-now) matching a SQL WHERE clause. */
export async function fetchVenues(where = '1=1', args = [], { forOwner = false } = {}) {
  const rows = await q(`${BASE_SELECT} WHERE ${where}`, args);
  if (!rows.length) return [];
  const [vc, vu, vf] = await Promise.all([
    q('SELECT venue_id, category_id FROM venue_categories'),
    q('SELECT venue_id, cuisine_id FROM venue_cuisines'),
    q('SELECT venue_id, feature_id FROM venue_features'),
  ]);
  const cats = group(vc, 'venue_id', 'category_id');
  const cuis = group(vu, 'venue_id', 'cuisine_id');
  const feats = group(vf, 'venue_id', 'feature_id');
  const now = cairoNow();
  return rows.map((v) => shape(v, { cats, cuis, feats, now, forOwner }));
}

function shape(v, { cats, cuis, feats, now, forOwner }) {
  const hours = parseHours(v.hours);
  const info = openInfo(hours, now);
  const out = {
    id: v.id,
    slug: v.slug,
    name_en: v.name_en,
    name_ar: v.name_ar,
    description_en: v.description_en,
    description_ar: v.description_ar,
    price_level: v.price_level,
    avg_price: v.avg_price,
    area: v.area_id ? { id: v.area_id, slug: v.area_slug, name_en: v.area_name_en, name_ar: v.area_name_ar } : null,
    address_en: v.address_en,
    address_ar: v.address_ar,
    lat: v.lat,
    lng: v.lng,
    phone: v.phone,
    whatsapp: v.whatsapp,
    instagram: v.instagram,
    website: v.website,
    menu_url: v.menu_url,
    hours,
    takes_reservations: !!v.takes_reservations,
    instant_confirm: !!v.instant_confirm,
    serves_alcohol: !!v.serves_alcohol,
    featured: !!v.featured,
    verified: !!v.verified,
    status: v.status,
    rating: v.rating === null || v.rating === undefined ? null : Number(v.rating),
    review_count: v.review_count,
    views: v.views,
    cover: v.cover,
    category_ids: cats.get(v.id) || [],
    cuisine_ids: cuis.get(v.id) || [],
    feature_ids: feats.get(v.id) || [],
    open_now: info.open,
    open_until: info.open ? info.until : null,
    opens_at: info.open ? null : info.opensAt,
    popularity: v.review_count * 3 + v.res_count * 2 + v.views / 10 + (v.featured ? 15 : 0),
  };
  if (forOwner) {
    out.owner_id = v.owner_id;
    out.reject_reason = v.reject_reason;
    out.capacity_per_slot = v.capacity_per_slot;
    out.slot_minutes = v.slot_minutes;
    out.max_party = v.max_party;
    out.slot_overrides = safeJson(v.slot_overrides);
    out.created_at = v.created_at;
  }
  return out;
}

export function safeJson(s, def = {}) {
  try {
    return s ? JSON.parse(s) : def;
  } catch {
    return def;
  }
}

/** Landmarks a venue falls in (by feature or radius) - used so searching "Pyramids" finds nearby venues. */
function landmarksFor(v, areas, featureSlugById) {
  const out = [];
  for (const a of areas) {
    if (a.kind !== 'landmark') continue;
    if (a.feature_slug) {
      if (v.feature_ids.some((id) => featureSlugById.get(id) === a.feature_slug)) out.push(a);
    } else if (a.radius_km && haversineKm(v.lat, v.lng, a.lat, a.lng) <= a.radius_km) out.push(a);
  }
  return out;
}

/** Public search used by the home page and the map. */
export async function searchVenues(params) {
  const lookups = await loadLookups();
  const { categories, cuisines, areas, features } = lookups;
  let venues = await fetchVenues("v.status = 'approved'");

  const featureSlugById = new Map(features.map((f) => [f.id, f.slug]));
  const featureIdBySlug = new Map(features.map((f) => [f.slug, f.id]));
  const catIdBySlug = new Map(categories.map((c) => [c.slug, c.id]));
  const cuiIdBySlug = new Map(cuisines.map((c) => [c.slug, c.id]));
  const cuiById = new Map(cuisines.map((c) => [c.id, c]));
  const catById = new Map(categories.map((c) => [c.id, c]));

  const lat = num(params.get('lat'));
  const lng = num(params.get('lng'));
  const hasOrigin = lat !== null && lng !== null;

  // free-text search
  const text = normalizeText(params.get('q'));
  if (text) {
    const tokens = text.split(' ');
    venues = venues.filter((v) => {
      const hay = normalizeText(
        [
          v.name_en, v.name_ar, v.address_en, v.address_ar, v.description_en, v.description_ar,
          v.area?.name_en, v.area?.name_ar,
          ...landmarksFor(v, areas, featureSlugById).flatMap((a) => [a.name_en, a.name_ar]),
          ...v.cuisine_ids.flatMap((id) => [cuiById.get(id)?.name_en, cuiById.get(id)?.name_ar]),
          ...v.category_ids.flatMap((id) => [catById.get(id)?.name_en, catById.get(id)?.name_ar]),
        ].join(' '),
      );
      return tokens.every((t) => hay.includes(t));
    });
  }

  // area / landmark
  const areaSlug = params.get('area');
  if (areaSlug) {
    const area = areas.find((a) => a.slug === areaSlug);
    if (area) {
      venues = venues.filter((v) => {
        if (area.kind === 'district') return v.area?.id === area.id;
        if (area.feature_slug) return v.feature_ids.includes(featureIdBySlug.get(area.feature_slug));
        if (area.radius_km) return haversineKm(v.lat, v.lng, area.lat, area.lng) <= area.radius_km;
        return false;
      });
    }
  }

  const cats = csv(params.get('cat')).map((s) => catIdBySlug.get(s)).filter(Boolean);
  if (cats.length) venues = venues.filter((v) => v.category_ids.some((id) => cats.includes(id)));

  const cuis = csv(params.get('cuisine')).map((s) => cuiIdBySlug.get(s)).filter(Boolean);
  if (cuis.length) venues = venues.filter((v) => v.cuisine_ids.some((id) => cuis.includes(id)));

  const prices = csvInts(params.get('price'));
  if (prices.length) venues = venues.filter((v) => prices.includes(v.price_level));

  const minRating = num(params.get('rating'));
  if (minRating) venues = venues.filter((v) => v.rating !== null && v.rating >= minRating);

  // ambiance: match ANY selected
  const amb = csv(params.get('amb')).map((s) => featureIdBySlug.get(s)).filter(Boolean);
  if (amb.length) venues = venues.filter((v) => v.feature_ids.some((id) => amb.includes(id)));

  // features: must have ALL selected
  const feat = csv(params.get('feat')).map((s) => featureIdBySlug.get(s)).filter(Boolean);
  if (feat.length) venues = venues.filter((v) => feat.every((id) => v.feature_ids.includes(id)));

  if (params.get('open') === '1') venues = venues.filter((v) => v.open_now);
  if (params.get('res') === '1') venues = venues.filter((v) => v.takes_reservations);
  if (params.get('instant') === '1') venues = venues.filter((v) => v.takes_reservations && v.instant_confirm);
  if (params.get('alcohol') === '1') venues = venues.filter((v) => v.serves_alcohol);

  const bbox = csv(params.get('bbox')).map(Number);
  if (bbox.length === 4 && bbox.every(Number.isFinite)) {
    const [s, w, n, e] = bbox;
    venues = venues.filter((v) => v.lat >= s && v.lat <= n && v.lng >= w && v.lng <= e);
  }

  // distance
  if (hasOrigin) {
    for (const v of venues) v.distance_km = Math.round(haversineKm(lat, lng, v.lat, v.lng) * 10) / 10;
    const maxKm = num(params.get('dist'));
    if (maxKm) venues = venues.filter((v) => v.distance_km <= maxKm);
  }

  const sort = params.get('sort') || (hasOrigin ? 'nearest' : 'popular');
  const byRating = (a, b) => (b.rating ?? 0) - (a.rating ?? 0) || b.review_count - a.review_count;
  const sorters = {
    nearest: (a, b) => (a.distance_km ?? 1e9) - (b.distance_km ?? 1e9) || byRating(a, b),
    rating: byRating,
    price_asc: (a, b) => (a.avg_price ?? a.price_level * 250) - (b.avg_price ?? b.price_level * 250),
    price_desc: (a, b) => (b.avg_price ?? b.price_level * 250) - (a.avg_price ?? a.price_level * 250),
    popular: (a, b) => b.popularity - a.popularity,
  };
  venues.sort(sorters[sort] || sorters.popular);

  const limit = Math.min(int(params.get('limit'), 300), 500);
  return { total: venues.length, venues: venues.slice(0, limit) };
}

/** Is this user allowed to manage the venue? (owner of it, or admin) */
export function canManage(user, venue) {
  return !!user && (user.role === 'admin' || (user.role === 'owner' && venue.owner_id === user.id));
}

export async function getVenueRow(idOrSlug) {
  const n = Number.parseInt(idOrSlug, 10);
  if (Number.isFinite(n) && String(n) === String(idOrSlug)) return one('SELECT * FROM venues WHERE id=?', [n]);
  return one('SELECT * FROM venues WHERE slug=?', [String(idOrSlug)]);
}

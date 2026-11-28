import { q, one, run, tx, S } from './db.js';
import { isTime, bad, str, nstr, int, num, bool, ids, slugify, safeUrl, HttpError } from './util.js';

function cleanHours(h) {
  const out = {};
  for (let d = 0; d < 7; d++) {
    const arr = h && Array.isArray(h[d]) ? h[d] : [];
    out[d] = arr
      .filter((r) => Array.isArray(r) && isTime(r[0]) && isTime(r[1]))
      .slice(0, 3)
      .map((r) => [r[0], r[1]]);
  }
  return out;
}

function cleanOverrides(o) {
  const out = {};
  if (o && typeof o === 'object') {
    for (const [k, v] of Object.entries(o)) {
      const n = int(v, null);
      if (isTime(k) && n !== null && n >= 0 && n <= 1000) out[k] = n;
    }
  }
  return out;
}

function cleanUrls(arr, max = 12) {
  if (!Array.isArray(arr)) return [];
  return arr.map((x) => safeUrl(typeof x === 'string' ? x : x?.url)).filter(Boolean).slice(0, max);
}

async function uniqueSlug(base) {
  let slug = slugify(base);
  if (await one('SELECT 1 AS x FROM venues WHERE slug=?', [slug])) {
    slug = `${slug}-${Math.random().toString(36).slice(2, 6)}`;
  }
  return slug;
}

function relationStatements(venueId, { categories, cuisines, features }) {
  return [
    ...categories.map((id) => S('INSERT OR IGNORE INTO venue_categories (venue_id, category_id) VALUES (?,?)', [venueId, id])),
    ...cuisines.map((id) => S('INSERT OR IGNORE INTO venue_cuisines (venue_id, cuisine_id) VALUES (?,?)', [venueId, id])),
    ...features.map((id) => S('INSERT OR IGNORE INTO venue_features (venue_id, feature_id) VALUES (?,?)', [venueId, id])),
  ];
}

function mediaStatements(venueId, photos, menus) {
  return [
    ...photos.map((url, i) => S("INSERT INTO venue_photos (venue_id,url,kind,sort) VALUES (?,?, 'photo', ?)", [venueId, url, i])),
    ...menus.map((url, i) => S("INSERT INTO venue_photos (venue_id,url,kind,sort) VALUES (?,?, 'menu', ?)", [venueId, url, i])),
  ];
}

/** Validates the request body and returns clean column values. */
async function parse(body) {
  let name_en = str(body.name_en, 120);
  let name_ar = str(body.name_ar, 120);
  if (!name_en && !name_ar) throw bad('name_required');
  if (!name_en) name_en = name_ar;
  if (!name_ar) name_ar = name_en;

  const lat = num(body.lat);
  const lng = num(body.lng);
  if (lat === null || lng === null || Math.abs(lat) > 90 || Math.abs(lng) > 180) throw bad('location_required');

  const categories = ids(body.category_ids);
  if (!categories.length) throw bad('category_required');

  const area_id = int(body.area_id, null);
  if (area_id && !(await one('SELECT 1 AS x FROM areas WHERE id=?', [area_id]))) throw bad('area_invalid');

  const price_level = Math.min(4, Math.max(1, int(body.price_level, 2)));
  return {
    cols: {
      name_en,
      name_ar,
      description_en: nstr(body.description_en, 2000),
      description_ar: nstr(body.description_ar, 2000),
      price_level,
      avg_price: int(body.avg_price, null) !== null ? Math.max(0, int(body.avg_price)) : null,
      area_id: area_id || null,
      address_en: nstr(body.address_en, 250),
      address_ar: nstr(body.address_ar, 250),
      lat,
      lng,
      phone: nstr(body.phone, 30),
      whatsapp: nstr(body.whatsapp, 30),
      instagram: nstr(body.instagram, 120),
      website: safeUrl(body.website),
      menu_url: safeUrl(body.menu_url),
      hours: JSON.stringify(cleanHours(body.hours)),
      takes_reservations: bool(body.takes_reservations ?? 1),
      instant_confirm: bool(body.instant_confirm),
      serves_alcohol: bool(body.serves_alcohol),
      capacity_per_slot: Math.min(1000, Math.max(1, int(body.capacity_per_slot, 30))),
      slot_minutes: [15, 20, 30, 45, 60, 90, 120].includes(int(body.slot_minutes, 30)) ? int(body.slot_minutes, 30) : 30,
      max_party: Math.min(100, Math.max(1, int(body.max_party, 12))),
      slot_overrides: JSON.stringify(cleanOverrides(body.slot_overrides)),
    },
    rel: { categories, cuisines: ids(body.cuisine_ids), features: ids(body.feature_ids) },
    photos: cleanUrls(body.photos),
    menus: cleanUrls(body.menu_images),
  };
}

/** Owner/admin creates a venue. Owners' venues start as "pending" until an admin approves them. */
export async function createVenue(body, user) {
  const { cols, rel, photos, menus } = await parse(body);
  const isAdmin = user.role === 'admin';
  const owner_id = isAdmin ? int(body.owner_id, null) : user.id;
  const status = isAdmin ? (['pending', 'approved', 'rejected'].includes(body.status) ? body.status : 'approved') : 'pending';
  const slug = await uniqueSlug(cols.name_en);
  const names = Object.keys(cols);
  const res = await run(
    `INSERT INTO venues (slug, owner_id, status, featured, verified, ${names.join(',')})
     VALUES (?,?,?,?,?, ${names.map(() => '?').join(',')})`,
    [slug, owner_id, status, isAdmin ? bool(body.featured) : 0, isAdmin ? bool(body.verified) : 0, ...names.map((n) => cols[n])],
  );
  try {
    await tx([...relationStatements(res.id, rel), ...mediaStatements(res.id, photos, menus)]);
  } catch (e) {
    await run('DELETE FROM venues WHERE id=?', [res.id]);
    throw e;
  }
  return res.id;
}

export async function updateVenue(row, body, user) {
  const { cols, rel, photos, menus } = await parse(body);
  const isAdmin = user.role === 'admin';
  const sets = Object.keys(cols).map((n) => `${n}=?`);
  const args = Object.keys(cols).map((n) => cols[n]);
  if (isAdmin) {
    if (body.owner_id !== undefined) {
      sets.push('owner_id=?');
      args.push(int(body.owner_id, null));
    }
    if (['pending', 'approved', 'rejected'].includes(body.status)) {
      sets.push('status=?');
      args.push(body.status);
    }
    if (body.featured !== undefined) {
      sets.push('featured=?');
      args.push(bool(body.featured));
    }
    if (body.verified !== undefined) {
      sets.push('verified=?');
      args.push(bool(body.verified));
    }
  } else if (row.status === 'rejected') {
    // owner fixed a rejected venue -> goes back to the review queue
    sets.push("status='pending'", 'reject_reason=NULL');
  }
  sets.push("updated_at=datetime('now')");
  await tx([
    S(`UPDATE venues SET ${sets.join(', ')} WHERE id=?`, [...args, row.id]),
    S('DELETE FROM venue_categories WHERE venue_id=?', [row.id]),
    S('DELETE FROM venue_cuisines WHERE venue_id=?', [row.id]),
    S('DELETE FROM venue_features WHERE venue_id=?', [row.id]),
    S('DELETE FROM venue_photos WHERE venue_id=?', [row.id]),
    ...relationStatements(row.id, rel),
    ...mediaStatements(row.id, photos, menus),
  ]);
}

export async function deleteVenue(id) {
  await tx([
    S('DELETE FROM reviews WHERE venue_id=?', [id]),
    S('DELETE FROM reservations WHERE venue_id=?', [id]),
    S('DELETE FROM favorites WHERE venue_id=?', [id]),
    S('DELETE FROM blocked_dates WHERE venue_id=?', [id]),
    S('DELETE FROM venue_views WHERE venue_id=?', [id]),
    S('DELETE FROM venue_photos WHERE venue_id=?', [id]),
    S('DELETE FROM venue_categories WHERE venue_id=?', [id]),
    S('DELETE FROM venue_cuisines WHERE venue_id=?', [id]),
    S('DELETE FROM venue_features WHERE venue_id=?', [id]),
    S('DELETE FROM venues WHERE id=?', [id]),
  ]);
}

export { HttpError, q };

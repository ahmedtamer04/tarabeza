import { str, nstr, int, num, bool, slugify, bad } from './util.js';

// Which admin-editable lookup tables exist, and how to check if one is still used by venues.
export const TABLES = {
  categories: {
    usage: 'SELECT COUNT(*) AS c FROM venue_categories WHERE category_id=?',
    cleanup: ['DELETE FROM venue_categories WHERE category_id=?'],
  },
  cuisines: {
    usage: 'SELECT COUNT(*) AS c FROM venue_cuisines WHERE cuisine_id=?',
    cleanup: ['DELETE FROM venue_cuisines WHERE cuisine_id=?'],
  },
  features: {
    usage: 'SELECT COUNT(*) AS c FROM venue_features WHERE feature_id=?',
    cleanup: ['DELETE FROM venue_features WHERE feature_id=?'],
  },
  areas: {
    usage: 'SELECT COUNT(*) AS c FROM venues WHERE area_id=?',
    cleanup: ['UPDATE venues SET area_id=NULL WHERE area_id=?'],
  },
};

/** Whitelists + validates the columns for one lookup row. */
export function cleanRow(table, b) {
  const name_en = str(b.name_en, 80);
  const name_ar = str(b.name_ar, 80);
  if (!name_en || !name_ar) throw bad('name_required');
  const row = {
    slug: slugify(str(b.slug, 60) || name_en),
    name_en,
    name_ar,
    icon: nstr(b.icon, 8),
    sort: int(b.sort, 0),
  };
  if (table === 'features') row.kind = ['feature', 'ambiance', 'both'].includes(b.kind) ? b.kind : 'feature';
  if (table === 'areas') {
    const lat = num(b.lat);
    const lng = num(b.lng);
    if (lat === null || lng === null) throw bad('location_required');
    Object.assign(row, {
      kind: b.kind === 'landmark' ? 'landmark' : 'district',
      lat,
      lng,
      zoom: Math.min(18, Math.max(3, int(b.zoom, 13))),
      radius_km: num(b.radius_km),
      feature_slug: nstr(b.feature_slug, 60),
      shortcut: int(b.shortcut, 0) || (bool(b.shortcut) ? 99 : 0),
    });
  }
  return row;
}

import { buildQuery } from './client.js';

export const DEFAULT_FILTERS = {
  q: '', area: '', cat: [], cuisine: [], price: [], dist: null, rating: null,
  amb: [], feat: [], open: false, res: false, instant: false, alcohol: false, bbox: null,
};

const LISTS = ['cat', 'cuisine', 'price', 'amb', 'feat'];
const BOOLS = ['open', 'res', 'instant', 'alcohol'];

export function filtersFromUrl(search) {
  const sp = new URLSearchParams(search);
  const f = { ...DEFAULT_FILTERS, cat: [], cuisine: [], price: [], amb: [], feat: [] };
  f.q = sp.get('q') || '';
  f.area = sp.get('area') || '';
  for (const k of LISTS) f[k] = (sp.get(k) || '').split(',').filter(Boolean).map((x) => (k === 'price' ? Number(x) : x));
  for (const k of BOOLS) f[k] = sp.get(k) === '1';
  f.dist = sp.get('dist') ? Number(sp.get('dist')) : null;
  f.rating = sp.get('rating') ? Number(sp.get('rating')) : null;
  const bb = (sp.get('bbox') || '').split(',').map(Number);
  f.bbox = bb.length === 4 && bb.every(Number.isFinite) ? bb : null;
  return { filters: f, view: sp.get('view') === 'map' ? 'map' : 'list', sort: sp.get('sort') || '' };
}

export function filtersToQuery(f, { origin, sort, view, forApi } = {}) {
  const base = {
    q: f.q.trim(), area: f.area, cat: f.cat, cuisine: f.cuisine, price: f.price, dist: origin ? f.dist : null, rating: f.rating,
    amb: f.amb, feat: f.feat, open: f.open, res: f.res, instant: f.instant, alcohol: f.alcohol, bbox: f.bbox, sort,
  };
  if (forApi) {
    if (origin) {
      base.lat = origin.lat;
      base.lng = origin.lng;
    }
  } else {
    base.dist = f.dist;
    base.view = view === 'map' ? 'map' : '';
  }
  return buildQuery(base);
}

export function countActive(f) {
  return (
    (f.q.trim() ? 1 : 0) + (f.area ? 1 : 0) + f.cat.length + f.cuisine.length + f.price.length + (f.dist ? 1 : 0) + (f.rating ? 1 : 0) +
    f.amb.length + f.feat.length + BOOLS.filter((k) => f[k]).length + (f.bbox ? 1 : 0)
  );
}

export const toggleIn = (arr, v) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);

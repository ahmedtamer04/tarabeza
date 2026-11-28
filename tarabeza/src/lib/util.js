export class HttpError extends Error {
  constructor(status, code, details) {
    super(code);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}
export const bad = (code, details) => new HttpError(400, code, details);

export function str(v, max = 500) {
  if (v === null || v === undefined) return '';
  return String(v).trim().slice(0, max);
}
export function nstr(v, max = 500) {
  const s = str(v, max);
  return s === '' ? null : s;
}
export function int(v, def = null) {
  if (v === null || v === undefined || v === '') return def;
  const n = Number.parseInt(v, 10);
  return Number.isFinite(n) ? n : def;
}
export function num(v, def = null) {
  if (v === null || v === undefined || v === '') return def;
  const n = Number(v);
  return Number.isFinite(n) ? n : def;
}
export function bool(v) {
  return v === true || v === 1 || v === '1' || v === 'true' || v === 'on' ? 1 : 0;
}
export function csv(v) {
  if (!v) return [];
  return String(v).split(',').map((s) => s.trim()).filter(Boolean);
}
export function csvInts(v) {
  return csv(v).map((s) => Number.parseInt(s, 10)).filter(Number.isFinite);
}
export function ids(arr, max = 200) {
  if (!Array.isArray(arr)) return [];
  return [...new Set(arr.map((x) => Number.parseInt(x, 10)).filter((n) => Number.isFinite(n) && n > 0))].slice(0, max);
}
export function slugify(s) {
  const base = String(s || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return base || 'venue';
}
export const isEmail = (s) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s || '');
export const isTime = (s) => /^([01]\d|2[0-3]):[0-5]\d$/.test(s || '');
export function isDate(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s || '')) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}
export const digits = (s) => String(s || '').replace(/\D/g, '');

export async function readJson(req) {
  try {
    return (await req.json()) || {};
  } catch {
    throw bad('invalid_json');
  }
}

export function safeUrl(u) {
  const s = str(u, 500);
  if (!s) return null;
  if (s.startsWith('/api/uploads/') || s.startsWith('/api/placeholder/')) return s;
  try {
    const url = new URL(s);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.toString() : null;
  } catch {
    return null;
  }
}

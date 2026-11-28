import { q, one } from './db.js';
import { cairoNow, parseHours, slotsForDate, addDays } from './hours.js';
import { int, HttpError } from './util.js';
import { safeJson } from './venues.js';

export const MAX_ADVANCE_DAYS = 90;
const MIN_LEAD_MIN = 30;

export function capacityFor(venue, time) {
  const o = safeJson(venue.slot_overrides);
  const v = int(o[time], null);
  return v !== null && v >= 0 ? v : venue.capacity_per_slot;
}

export async function usageByTime(venueId, date, excludeId = null) {
  const rows = await q(
    `SELECT time, SUM(guests) AS g FROM reservations
     WHERE venue_id=? AND date=? AND status IN ('pending','confirmed') AND id != ? GROUP BY time`,
    [venueId, date, excludeId ?? -1],
  );
  return new Map(rows.map((r) => [r.time, r.g]));
}

export async function isBlocked(venueId, date) {
  return !!(await one('SELECT 1 AS x FROM blocked_dates WHERE venue_id=? AND date=?', [venueId, date]));
}

export async function availability(venue, date, guests = 1, excludeId = null) {
  const now = cairoNow();
  const blocked = await isBlocked(venue.id, date);
  const hours = parseHours(venue.hours);
  let slots = blocked ? [] : slotsForDate(hours, date, venue.slot_minutes);
  if (date === now.date) slots = slots.filter((s) => s.abs >= now.min + MIN_LEAD_MIN);
  const usage = await usageByTime(venue.id, date, excludeId);
  const list = slots.map((s) => {
    const remaining = Math.max(0, capacityFor(venue, s.time) - (usage.get(s.time) || 0));
    return { time: s.time, remaining, available: remaining >= guests };
  });
  return { date, blocked, closed: !blocked && list.length === 0, slots: list, max_party: venue.max_party };
}

export function dateRangeError(date) {
  const now = cairoNow();
  if (date < now.date) return 'date_in_past';
  if (date > addDays(now.date, MAX_ADVANCE_DAYS)) return 'date_too_far';
  return null;
}

/** Throws unless (date,time) is a real, open, unblocked, non-full slot for this many guests. */
export async function assertSlotBookable(venue, date, time, guests, excludeId = null) {
  const err = dateRangeError(date);
  if (err) throw new HttpError(400, err);
  const av = await availability(venue, date, guests, excludeId);
  if (av.blocked) throw new HttpError(409, 'date_blocked');
  const slot = av.slots.find((s) => s.time === time);
  if (!slot) throw new HttpError(409, 'slot_unavailable');
  if (!slot.available) throw new HttpError(409, 'slot_full', { remaining: slot.remaining });
}

export const refCode = (id) => `TRZ-${String(id).padStart(5, '0')}`;

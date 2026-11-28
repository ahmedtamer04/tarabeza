// Opening-hours and Cairo-time helpers. Hours JSON: { "0": [["09:00","23:00"]], ... } where 0 = Sunday.
// A range whose close time is <= its open time runs past midnight (e.g. 18:00 -> 02:00).

export const TZ = 'Africa/Cairo';
const DOW = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

export function cairoNow(d = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    weekday: 'short',
    hourCycle: 'h23',
  }).formatToParts(d);
  const get = (t) => parts.find((p) => p.type === t)?.value;
  return {
    date: `${get('year')}-${get('month')}-${get('day')}`,
    min: Number(get('hour')) * 60 + Number(get('minute')),
    dow: DOW[get('weekday')] ?? 0,
  };
}

export function toMin(hhmm) {
  const [h, m] = String(hhmm).split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function fmtMin(total) {
  const t = ((total % 1440) + 1440) % 1440;
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
}

export function addDays(dateStr, n) {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function dowOf(dateStr) {
  return new Date(`${dateStr}T00:00:00Z`).getUTCDay();
}

export function parseHours(h) {
  if (!h) return {};
  if (typeof h === 'object') return h;
  try {
    return JSON.parse(h) || {};
  } catch {
    return {};
  }
}

export function isOpenNow(hours, now = cairoNow()) {
  const today = hours[now.dow] || [];
  const yest = hours[(now.dow + 6) % 7] || [];
  for (const [o, c] of today) {
    const om = toMin(o);
    const cm = toMin(c);
    if (cm > om ? now.min >= om && now.min < cm : now.min >= om) return true;
  }
  for (const [o, c] of yest) {
    const om = toMin(o);
    const cm = toMin(c);
    if (cm <= om && now.min < cm) return true;
  }
  return false;
}

/** { open, until } when open, or { open:false, opensAt:{ dayOffset, time } | null } when closed. */
export function openInfo(hours, now = cairoNow()) {
  const today = hours[now.dow] || [];
  const yest = hours[(now.dow + 6) % 7] || [];
  for (const [o, c] of today) {
    const om = toMin(o);
    const cm = toMin(c);
    if (cm > om ? now.min >= om && now.min < cm : now.min >= om) return { open: true, until: c };
  }
  for (const [o, c] of yest) {
    if (toMin(c) <= toMin(o) && now.min < toMin(c)) return { open: true, until: c };
  }
  for (let off = 0; off < 7; off++) {
    const ranges = (hours[(now.dow + off) % 7] || []).slice().sort((a, b) => toMin(a[0]) - toMin(b[0]));
    for (const [o] of ranges) {
      if (off > 0 || toMin(o) > now.min) return { open: false, opensAt: { dayOffset: off, time: o } };
    }
  }
  return { open: false, opensAt: null };
}

/**
 * Bookable start times for a date: from opening up to 60 minutes before closing.
 * Returns [{ time: "HH:MM", abs: minutesSinceMidnightOfThatDate }] - abs can exceed 1440 for slots after midnight.
 */
export function slotsForDate(hours, dateStr, slotMinutes = 30) {
  const ranges = hours[dowOf(dateStr)] || [];
  const step = Math.max(10, Number(slotMinutes) || 30);
  const out = new Map();
  for (const [o, c] of ranges) {
    const om = toMin(o);
    let cm = toMin(c);
    if (cm <= om) cm += 1440;
    for (let t = om; t <= cm - 60; t += step) {
      const time = fmtMin(t);
      if (!out.has(time)) out.set(time, t);
    }
  }
  return [...out.entries()].map(([time, abs]) => ({ time, abs })).sort((a, b) => a.abs - b.abs);
}

export function hoursEveryDay(open, close, closedDays = []) {
  const o = {};
  for (let d = 0; d < 7; d++) o[d] = closedDays.includes(d) ? [] : [[open, close]];
  return o;
}

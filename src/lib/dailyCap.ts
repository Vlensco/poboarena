// Per-day usage caps for paid Google APIs, so usage stays inside the monthly free tier.
// shortcut: in-memory, so a server restart resets today's count; persist in the DB if restarts get frequent.
const counters = new Map<string, { day: string; used: number }>();

/** Counts one use of `name`; returns false (and counts nothing) once today's `limit` is reached. */
export function takeDaily(name: string, limit: number, now = new Date()): boolean {
  const day = now.toISOString().slice(0, 10); // UTC day
  const c = counters.get(name);
  const used = c && c.day === day ? c.used : 0;
  if (used >= limit) return false;
  counters.set(name, { day, used: used + 1 });
  return true;
}

/** True while today's `limit` for `name` still has room (does not count a use). */
export function hasDaily(name: string, limit: number, now = new Date()): boolean {
  const c = counters.get(name);
  return !c || c.day !== now.toISOString().slice(0, 10) || c.used < limit;
}

// Daily caps ≈ monthly free tier / 30 (Text Search Pro 5,000/month, 2D Map Tiles 100,000/month).
export const GOOGLE_SEARCH_DAILY = 150;
export const GOOGLE_TILES_DAILY = 3000;

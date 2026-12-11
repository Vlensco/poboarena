/** Event dates are typed free-form ("Minggu, 4 Oktober 2026" / "Sunday, 18 October 2026"); read them back for sorting. */
const MONTHS: Record<string, number> = {
  jan: 0, januari: 0, january: 0, feb: 1, februari: 1, february: 1, mar: 2, maret: 2, march: 2,
  apr: 3, april: 3, mei: 4, may: 4, jun: 5, juni: 5, june: 5, jul: 6, juli: 6, july: 6,
  agu: 7, agt: 7, agustus: 7, aug: 7, august: 7, sep: 8, sept: 8, september: 8,
  okt: 9, oktober: 9, oct: 9, october: 9, nov: 10, nopember: 10, november: 10,
  des: 11, desember: 11, dec: 11, december: 11,
};

export function parseEventDate(text: string): Date | null {
  const t = (text || '').toLowerCase();
  const iso = t.match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (iso) return new Date(+iso[1], +iso[2] - 1, +iso[3]);
  const m = t.match(/(\d{1,2})\s+([a-z]+)\.?\s+(\d{4})/);
  if (!m || MONTHS[m[2]] === undefined) return null;
  return new Date(+m[3], MONTHS[m[2]], +m[1]);
}

/** Whole days from `today` to the event; negative = already past; null = unreadable date. */
export function daysUntil(text: string, today = new Date()): number | null {
  const d = parseEventDate(text);
  if (!d) return null;
  const t0 = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((d.getTime() - t0.getTime()) / 86_400_000);
}

/** Upcoming first (soonest → furthest), then past (most recent → oldest), unreadable dates last. */
export function sortByEventDate<T extends { date: string }>(list: T[], today = new Date()): T[] {
  const key = (e: T) => {
    const d = daysUntil(e.date, today);
    return d === null ? [2, 0] : d >= 0 ? [0, d] : [1, -d];
  };
  return [...list].sort((a, b) => {
    const [ga, va] = key(a), [gb, vb] = key(b);
    return ga - gb || va - vb;
  });
}

export function countdownLabel(text: string, today = new Date()): { label: string; tone: 'red' | 'amber' | 'green' | 'zinc' } | null {
  const d = daysUntil(text, today);
  if (d === null) return null;
  if (d === 0) return { label: 'Hari ini', tone: 'red' };
  if (d === 1) return { label: 'Besok', tone: 'amber' };
  if (d > 1) return { label: `H-${d}`, tone: d <= 7 ? 'amber' : 'green' };
  return { label: `Lewat ${-d} hari`, tone: 'zinc' };
}

/** Converts parsed event date into `YYYY-MM-DD` for `<input type="date" />`. */
export function toIsoDateInput(text: string): string {
  const d = parseEventDate(text);
  if (!d) return '';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const ID_DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const ID_MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const EN_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const EN_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** Formats `YYYY-MM-DD` into a human-readable date string like `Minggu, 18 Oktober 2026`. */
export function formatDisplayEventDate(isoDate: string, country: 'id' | 'sg' | 'my' = 'id'): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec((isoDate || '').trim());
  if (!m) return isoDate;
  const d = new Date(+m[1], +m[2] - 1, +m[3]);
  if (Number.isNaN(d.getTime())) return isoDate;
  if (country === 'id') {
    return `${ID_DAYS[d.getDay()]}, ${d.getDate()} ${ID_MONTHS[d.getMonth()]} ${d.getFullYear()}`;
  }
  return `${EN_DAYS[d.getDay()]}, ${d.getDate()} ${EN_MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

/** Extracts HH:MM start & end times from strings like `16:00 - 18:00 WIB` or `7-9pagi`. */
export function parseTimeRange(timeStr: string): { start: string; end: string } {
  const clean = (timeStr || '').trim();
  const full = clean.match(/(\d{1,2}):(\d{2})\s*[-–]\s*(\d{1,2}):(\d{2})/);
  if (full) {
    return {
      start: `${String(Math.min(23, +full[1])).padStart(2, '0')}:${full[2]}`,
      end: `${String(Math.min(23, +full[3])).padStart(2, '0')}:${full[4]}`,
    };
  }
  const simple = clean.match(/(\d{1,2})\s*[-–]\s*(\d{1,2})/);
  if (simple) {
    let s = Number(simple[1]);
    let e = Number(simple[2]);
    if (clean.toLowerCase().includes('malam') || clean.toLowerCase().includes('pm')) {
      if (s < 12) s += 12;
      if (e < 12) e += 12;
    }
    return {
      start: `${String(Math.min(23, s)).padStart(2, '0')}:00`,
      end: `${String(Math.min(23, e)).padStart(2, '0')}:00`,
    };
  }
  return { start: '19:00', end: '21:00' };
}

export interface VenueLocation {
  venue?: string;
  venueAddress?: string;
  venueLat?: number;
  venueLng?: number;
  venueMapUrl?: string;
}

/** Builds a direct Google Maps URL that opens cleanly on desktop web & mobile Google Maps app. */
export function buildGoogleMapsUrl(loc: VenueLocation): string {
  const custom = (loc.venueMapUrl || '').trim();
  if (/^https?:\/\//i.test(custom)) return custom;
  if (typeof loc.venueLat === 'number' && typeof loc.venueLng === 'number' && Number.isFinite(loc.venueLat) && Number.isFinite(loc.venueLng)) {
    return `https://www.google.com/maps/search/?api=1&query=${loc.venueLat.toFixed(6)},${loc.venueLng.toFixed(6)}`;
  }
  const query = [loc.venue, loc.venueAddress].filter(Boolean).join(', ').trim();
  if (!query) return '';
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

/** Builds a keyless Google Maps embed iframe URL for visual map previews. */
export function buildGoogleMapsEmbedUrl(loc: VenueLocation): string {
  if (typeof loc.venueLat === 'number' && typeof loc.venueLng === 'number' && Number.isFinite(loc.venueLat) && Number.isFinite(loc.venueLng)) {
    return `https://maps.google.com/maps?q=${loc.venueLat.toFixed(6)},${loc.venueLng.toFixed(6)}&z=16&output=embed`;
  }
  const query = [loc.venue, loc.venueAddress].filter(Boolean).join(', ').trim();
  if (!query) return '';
  return `https://maps.google.com/maps?q=${encodeURIComponent(query)}&z=15&output=embed`;
}

/** Checks if a string looks like a Google Maps URL (full or short link). */
export function isGoogleMapsUrl(input: string): boolean {
  const text = (input || '').trim();
  if (!/^https?:\/\//i.test(text)) return false;
  try {
    const u = new URL(text);
    const host = u.hostname.toLowerCase();
    return (
      host === 'maps.app.goo.gl' ||
      host === 'goo.gl' ||
      host === 'maps.google.com' ||
      host.endsWith('.google.com') ||
      host === 'google.com'
    );
  } catch {
    return false;
  }
}

/** Extracts latitude, longitude, and optional place name from Google Maps URLs or "lat, lng" text. */
export function parseGoogleMapsCoords(input: string): { lat: number; lng: number; name?: string } | null {
  const text = String(input || '').trim();
  if (!text) return null;

  let name: string | undefined;
  const placeMatch = text.match(/\/place\/([^/@?]+)/i);
  if (placeMatch?.[1]) {
    try {
      name = decodeURIComponent(placeMatch[1].replace(/\+/g, ' ')).trim();
    } catch {
      name = placeMatch[1].replace(/\+/g, ' ').trim();
    }
  }

  // !3d<lat>!4d<lng> (exact pin coordinates in Google Maps place URLs)
  const bang = text.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/);
  if (bang) {
    const lat = Number(bang[1]);
    const lng = Number(bang[2]);
    if (isValidCoord(lat, lng)) return { lat, lng, name };
  }

  // @<lat>,<lng>
  const at = text.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);
  if (at) {
    const lat = Number(at[1]);
    const lng = Number(at[2]);
    if (isValidCoord(lat, lng)) return { lat, lng, name };
  }

  // query=lat,lng | q=lat,lng | ll=lat,lng
  const qp = text.match(/[?&](?:query|q|ll)=(-?\d+(?:\.\d+)?)(?:%2C|,)\s*(-?\d+(?:\.\d+)?)/i);
  if (qp) {
    const lat = Number(qp[1]);
    const lng = Number(qp[2]);
    if (isValidCoord(lat, lng)) return { lat, lng, name };
  }

  // Raw "lat, lng"
  const raw = text.match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
  if (raw) {
    const lat = Number(raw[1]);
    const lng = Number(raw[2]);
    if (isValidCoord(lat, lng)) return { lat, lng };
  }

  return null;
}

function isValidCoord(lat: number, lng: number): boolean {
  return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
}

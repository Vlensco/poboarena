export interface VenueLocation {
  venue?: string;
  venueAddress?: string;
  venueLat?: number;
  venueLng?: number;
  venueMapUrl?: string;
}

export interface SearchPlaceCandidate {
  name: string;
  address: string;
  lat: number;
  lng: number;
  mapUrl: string;
  countryCode?: string;
  isPoi?: boolean;
  providerScore?: number;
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

/** Extracts latitude, longitude, and optional place name from Google Maps URLs, HTML meta tags, or "lat, lng" text. */
export function parseGoogleMapsCoords(input: string): { lat: number; lng: number; name?: string } | null {
  const text = String(input || '').trim();
  if (!text) return null;

  let name: string | undefined;
  const placeMatch = text.match(/\/place\/([^/@?"'&]+)/i);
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

  // query=lat,lng | q=lat,lng | ll=lat,lng | center=lat,lng (also in og:image staticmap URLs)
  const qp = text.match(/[?&](?:query|q|ll|center)=(-?\d+(?:\.\d+)?)(?:%2C|,)\s*(-?\d+(?:\.\d+)?)/i);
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

/** Extracts place name from Google Maps HTML og:title meta tag when resolving short links. */
export function parseGoogleMapsHtmlTitle(html: string): string | undefined {
  const m =
    html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i) ||
    html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:title["']/i);
  if (!m?.[1]) return undefined;
  const raw = m[1]
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s*·\s*Google Maps$/i, '')
    .replace(/\s*-\s*Google Maps$/i, '')
    .trim();
  if (!raw || /^google maps$/i.test(raw)) return undefined;
  return raw.split('·')[0]?.trim() || raw;
}

function tokenize(text: string): string[] {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length >= 2);
}

function approxDistanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const dLat = (lat1 - lat2) * 111;
  const dLng = (lng1 - lng2) * 111 * Math.cos(((lat1 + lat2) / 2) * (Math.PI / 180));
  return Math.hypot(dLat, dLng);
}

/**
 * Filters out out-of-region noise, deduplicates overlapping provider entries,
 * and ranks venue search candidates by query token relevance, POI priority, and map proximity.
 */
export function rankAndDedupePlaces(
  candidates: SearchPlaceCandidate[],
  query: string,
  opts: {
    allowedCountries?: string[];
    biasLat?: number;
    biasLng?: number;
    limit?: number;
  } = {}
): SearchPlaceCandidate[] {
  const allowed = new Set((opts.allowedCountries || ['ID']).map(c => c.toUpperCase()));
  const qTokens = tokenize(query);
  const qLower = query.trim().toLowerCase();
  const limit = opts.limit ?? 8;

  const filtered = candidates.filter(c => {
    if (!isValidCoord(c.lat, c.lng)) return false;
    if (c.countryCode && allowed.size > 0) {
      const cc = c.countryCode.toUpperCase();
      const normalized = cc === 'IDN' ? 'ID' : cc === 'SGP' ? 'SG' : cc === 'MYS' ? 'MY' : cc;
      if (!allowed.has(normalized)) return false;
    }
    return true;
  });

  const scored = filtered.map(c => {
    const nameLower = c.name.toLowerCase();
    const fullLower = `${c.name} ${c.address}`.toLowerCase();
    let score = (c.providerScore ?? 50) * 0.4;

    if (qLower && nameLower.includes(qLower)) score += 60;

    let nameHits = 0;
    let fullHits = 0;
    for (const tok of qTokens) {
      if (nameLower.includes(tok)) nameHits += 1;
      if (fullLower.includes(tok)) fullHits += 1;
    }
    if (qTokens.length > 0) {
      score += (nameHits / qTokens.length) * 55;
      score += (fullHits / qTokens.length) * 35;
    }

    if (c.isPoi) score += 20;

    if (typeof opts.biasLat === 'number' && typeof opts.biasLng === 'number') {
      const km = approxDistanceKm(c.lat, c.lng, opts.biasLat, opts.biasLng);
      if (km <= 35) score += 25;
      else if (km <= 100) score += 12;
      else if (km > 500) score -= 8;
    }

    return { item: c, score };
  });

  scored.sort((a, b) => b.score - a.score);

  const deduped: SearchPlaceCandidate[] = [];
  for (const { item } of scored) {
    const normName = item.name.toLowerCase().replace(/[^a-z0-9]/g, '');
    const duplicate = deduped.some(existing => {
      const distKm = approxDistanceKm(existing.lat, existing.lng, item.lat, item.lng);
      const exName = existing.name.toLowerCase().replace(/[^a-z0-9]/g, '');
      // Areas (cities/districts) from different providers have different centroids: same name within 50km = same place.
      if (!item.isPoi && !existing.isPoi && exName === normName && distKm < 50) return true;
      return distKm < 0.12 && (exName === normName || exName.includes(normName) || normName.includes(exName));
    });
    if (!duplicate) {
      deduped.push(item);
      if (deduped.length >= limit) break;
    }
  }

  return deduped;
}

function isValidCoord(lat: number, lng: number): boolean {
  return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
}

import { NextRequest, NextResponse } from 'next/server';
import {
  buildGoogleMapsUrl,
  isGoogleMapsUrl,
  parseGoogleMapsCoords,
  parseGoogleMapsHtmlTitle,
  rankAndDedupePlaces,
  type SearchPlaceCandidate,
} from '@/lib/maps';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const USER_AGENT = 'PoboArena/1.0 (+https://pobosportswear.com)';
const DEFAULT_BIAS_LAT = 1.130475; // Batam, Indonesia
const DEFAULT_BIAS_LNG = 104.053048;

interface PlaceResult {
  name: string;
  address: string;
  lat: number;
  lng: number;
  mapUrl: string;
}

const COUNTRY_ISO3: Record<string, string> = {
  id: 'IDN',
  sg: 'SGP',
  my: 'MYS',
};

async function searchGooglePlaces(
  q: string,
  biasLat: number,
  biasLng: number,
  country: string
): Promise<SearchPlaceCandidate[]> {
  const apiKey = (process.env.GOOGLE_MAPS_API_KEY || '').trim();
  if (!apiKey) return [];
  const url =
    `https://maps.googleapis.com/maps/api/place/textsearch/json?query=${encodeURIComponent(q)}` +
    `&language=id&region=${encodeURIComponent(country)}` +
    `&location=${biasLat},${biasLng}&radius=50000&key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) return [];
  const data = (await res.json().catch(() => null)) as {
    status?: string;
    results?: Array<{
      name?: string;
      formatted_address?: string;
      geometry?: { location?: { lat?: number; lng?: number } };
    }>;
  } | null;
  if (!data?.results?.length) return [];
  return data.results
    .slice(0, 8)
    .map((item, idx) => {
      const lat = Number(item.geometry?.location?.lat);
      const lng = Number(item.geometry?.location?.lng);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
      const name = String(item.name || '').trim() || q;
      const address = String(item.formatted_address || '').trim() || name;
      return {
        name,
        address,
        lat,
        lng,
        mapUrl: buildGoogleMapsUrl({ venueLat: lat, venueLng: lng }),
        countryCode: country.toUpperCase(),
        isPoi: true,
        providerScore: 120 - idx * 3,
      } satisfies SearchPlaceCandidate;
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);
}

async function searchArcgis(
  q: string,
  biasLat: number,
  biasLng: number,
  country: string
): Promise<SearchPlaceCandidate[]> {
  const iso3 = COUNTRY_ISO3[country] || 'IDN';
  const url =
    `https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates` +
    `?SingleLine=${encodeURIComponent(q)}` +
    `&sourceCountry=${encodeURIComponent(iso3)}` +
    `&location=${biasLng},${biasLat}` +
    `&maxLocations=8&outFields=PlaceName,Place_addr,Country,Addr_type&f=pjson`;
  const res = await fetch(url, {
    headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
    cache: 'no-store',
  });
  if (!res.ok) return [];
  const data = (await res.json().catch(() => null)) as {
    candidates?: Array<{
      address?: string;
      score?: number;
      location?: { x?: number; y?: number };
      attributes?: { PlaceName?: string; Place_addr?: string; Country?: string; Addr_type?: string };
    }>;
  } | null;

  return (data?.candidates || [])
    .map(c => {
      const lat = Number(c.location?.y);
      const lng = Number(c.location?.x);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
      const addrType = String(c.attributes?.Addr_type || '');
      const rawPlaceName = String(c.attributes?.PlaceName || '').trim();
      const rawAddress = String(c.attributes?.Place_addr || c.address || '').trim();
      const name = rawPlaceName || String(c.address || '').split(',')[0]?.trim() || q;
      const address = rawAddress || name;
      const isPoi = addrType === 'POI' || addrType === 'PointAddress' || addrType === 'StreetAddress';
      return {
        name,
        address,
        lat,
        lng,
        mapUrl: buildGoogleMapsUrl({ venueLat: lat, venueLng: lng }),
        countryCode: String(c.attributes?.Country || iso3),
        isPoi,
        providerScore: Number(c.score ?? 70),
      } satisfies SearchPlaceCandidate;
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);
}

async function searchNominatim(
  q: string,
  biasLat: number,
  biasLng: number,
  country: string
): Promise<SearchPlaceCandidate[]> {
  const delta = 0.6;
  const viewbox = `${(biasLng - delta).toFixed(4)},${(biasLat + delta).toFixed(4)},${(biasLng + delta).toFixed(4)},${(biasLat - delta).toFixed(4)}`;
  const url =
    `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=6&accept-language=id` +
    `&countrycodes=${encodeURIComponent(country)}&viewbox=${encodeURIComponent(viewbox)}` +
    `&q=${encodeURIComponent(q)}`;
  const res = await fetch(url, {
    headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
    cache: 'no-store',
  });
  if (!res.ok) return [];
  const list = (await res.json().catch(() => [])) as Array<{
    name?: string;
    display_name?: string;
    lat?: string;
    lon?: string;
    class?: string;
    address?: { country_code?: string };
  }>;
  return list
    .map((item, idx) => {
      const lat = Number(item.lat);
      const lng = Number(item.lon);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
      const address = String(item.display_name || '').trim();
      const shortName = String(item.name || '').trim() || address.split(',')[0]?.trim() || q;
      const isPoi = ['leisure', 'amenity', 'sport', 'building', 'shop', 'tourism'].includes(String(item.class || ''));
      return {
        name: shortName,
        address,
        lat,
        lng,
        mapUrl: buildGoogleMapsUrl({ venueLat: lat, venueLng: lng }),
        countryCode: String(item.address?.country_code || country).toUpperCase(),
        isPoi,
        providerScore: 88 - idx * 4,
      } satisfies SearchPlaceCandidate;
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);
}

async function searchPhoton(
  q: string,
  biasLat: number,
  biasLng: number,
  country: string
): Promise<SearchPlaceCandidate[]> {
  const url =
    `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}` +
    `&lat=${biasLat.toFixed(5)}&lon=${biasLng.toFixed(5)}&limit=8`;
  const res = await fetch(url, {
    headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
    cache: 'no-store',
  });
  if (!res.ok) return [];
  const data = (await res.json().catch(() => null)) as {
    features?: Array<{
      geometry?: { coordinates?: [number, number] };
      properties?: {
        name?: string;
        street?: string;
        district?: string;
        city?: string;
        state?: string;
        country?: string;
        countrycode?: string;
        osm_key?: string;
      };
    }>;
  } | null;
  const expectedCc = country.toUpperCase();
  return (data?.features || [])
    .map((f, idx) => {
      const coords = f.geometry?.coordinates;
      if (!coords || coords.length < 2) return null;
      const [lng, lat] = coords;
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
      const p = f.properties || {};
      const cc = String(p.countrycode || '').toUpperCase();
      if (cc && cc !== expectedCc) return null;
      const parts = [p.name, p.street, p.district, p.city, p.state, p.country].filter(Boolean);
      const name = p.name || parts[0] || q;
      const address = parts.join(', ');
      const isPoi = ['leisure', 'amenity', 'sport', 'building', 'shop', 'tourism'].includes(String(p.osm_key || ''));
      return {
        name,
        address,
        lat,
        lng,
        mapUrl: buildGoogleMapsUrl({ venueLat: lat, venueLng: lng }),
        countryCode: cc || expectedCc,
        isPoi,
        providerScore: 76 - idx * 4,
      } satisfies SearchPlaceCandidate;
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);
}

async function reverseNominatim(lat: number, lng: number): Promise<PlaceResult> {
  const fallback: PlaceResult = {
    name: `Lokasi (${lat.toFixed(5)}, ${lng.toFixed(5)})`,
    address: `${lat.toFixed(6)}, ${lng.toFixed(6)}`,
    lat,
    lng,
    mapUrl: buildGoogleMapsUrl({ venueLat: lat, venueLng: lng }),
  };
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&accept-language=id&lat=${lat}&lon=${lng}`;
    const res = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
      cache: 'no-store',
    });
    if (!res.ok) return fallback;
    const data = (await res.json().catch(() => null)) as {
      name?: string;
      display_name?: string;
      address?: Record<string, string>;
    } | null;
    if (!data) return fallback;
    const address = String(data.display_name || '').trim() || fallback.address;
    const a = data.address || {};
    const name =
      String(data.name || '').trim() ||
      a.leisure ||
      a.sport ||
      a.building ||
      a.amenity ||
      a.road ||
      address.split(',')[0]?.trim() ||
      fallback.name;
    return {
      name,
      address,
      lat,
      lng,
      mapUrl: buildGoogleMapsUrl({ venueLat: lat, venueLng: lng }),
    };
  } catch {
    return fallback;
  }
}

export async function GET(req: NextRequest) {
  const action = (req.nextUrl.searchParams.get('action') || 'search').trim();

  if (action === 'reverse') {
    const lat = Number(req.nextUrl.searchParams.get('lat'));
    const lng = Number(req.nextUrl.searchParams.get('lng'));
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
      return NextResponse.json({ ok: false, error: 'Koordinat tidak valid.' }, { status: 400 });
    }
    const place = await reverseNominatim(lat, lng);
    return NextResponse.json({ ok: true, place });
  }

  if (action === 'resolve') {
    const rawUrl = (req.nextUrl.searchParams.get('url') || '').trim();
    if (!isGoogleMapsUrl(rawUrl)) {
      return NextResponse.json({ ok: false, error: 'Masukkan link Google Maps yang valid.' }, { status: 400 });
    }
    let resolvedUrl = rawUrl;
    let parsed = parseGoogleMapsCoords(rawUrl);
    let htmlTitle: string | undefined;
    if (!parsed) {
      try {
        const res = await fetch(rawUrl, {
          method: 'GET',
          redirect: 'follow',
          headers: { 'User-Agent': USER_AGENT },
          cache: 'no-store',
        });
        if (res.url && isGoogleMapsUrl(res.url)) {
          resolvedUrl = res.url;
          parsed = parseGoogleMapsCoords(res.url);
        }
        const html = (await res.text().catch(() => '')).slice(0, 160000);
        htmlTitle = parseGoogleMapsHtmlTitle(html);
        if (!parsed) {
          parsed = parseGoogleMapsCoords(html);
        }
      } catch {
        // fallback below
      }
    }
    if (!parsed) {
      return NextResponse.json({
        ok: true,
        place: {
          name: htmlTitle || '',
          address: '',
          lat: null,
          lng: null,
          mapUrl: resolvedUrl,
        },
      });
    }
    const rev = await reverseNominatim(parsed.lat, parsed.lng);
    return NextResponse.json({
      ok: true,
      place: {
        name: parsed.name || htmlTitle || rev.name,
        address: rev.address,
        lat: parsed.lat,
        lng: parsed.lng,
        mapUrl: rawUrl.includes('goo.gl') ? rawUrl : buildGoogleMapsUrl({ venueLat: parsed.lat, venueLng: parsed.lng }),
      },
    });
  }

  // Default: search
  const q = (req.nextUrl.searchParams.get('q') || '').trim();
  if (q.length < 2) {
    return NextResponse.json({ ok: true, results: [] });
  }

  const directCoords = parseGoogleMapsCoords(q);
  if (directCoords) {
    const place = await reverseNominatim(directCoords.lat, directCoords.lng);
    return NextResponse.json({
      ok: true,
      results: [{ ...place, name: directCoords.name || place.name }],
    });
  }

  const rawCountry = (req.nextUrl.searchParams.get('country') || 'id').trim().toLowerCase();
  const country = COUNTRY_ISO3[rawCountry] ? rawCountry : 'id';
  const rawLat = Number(req.nextUrl.searchParams.get('lat'));
  const rawLng = Number(req.nextUrl.searchParams.get('lng'));
  const biasLat = Number.isFinite(rawLat) && Math.abs(rawLat) <= 90 ? rawLat : DEFAULT_BIAS_LAT;
  const biasLng = Number.isFinite(rawLng) && Math.abs(rawLng) <= 180 ? rawLng : DEFAULT_BIAS_LNG;

  // Prefer Google Places when configured; otherwise query ArcGIS + Nominatim + Photon in parallel within Indonesia/region.
  const googleResults = await searchGooglePlaces(q, biasLat, biasLng, country).catch(() => []);
  if (googleResults.length > 0) {
    const ranked = rankAndDedupePlaces(googleResults, q, {
      allowedCountries: [country.toUpperCase()],
      biasLat,
      biasLng,
      limit: 6,
    });
    return NextResponse.json({
      ok: true,
      source: 'google_places',
      results: ranked.map(({ name, address, lat, lng, mapUrl }) => ({ name, address, lat, lng, mapUrl })),
    });
  }

  const [arcgis, nominatim, photon] = await Promise.all([
    searchArcgis(q, biasLat, biasLng, country).catch(() => []),
    searchNominatim(q, biasLat, biasLng, country).catch(() => []),
    searchPhoton(q, biasLat, biasLng, country).catch(() => []),
  ]);

  const ranked = rankAndDedupePlaces([...arcgis, ...nominatim, ...photon], q, {
    allowedCountries: [country.toUpperCase()],
    biasLat,
    biasLng,
    limit: 6,
  });

  return NextResponse.json({
    ok: true,
    source: arcgis.length > 0 ? 'arcgis+osm' : 'osm',
    results: ranked.map(({ name, address, lat, lng, mapUrl }) => ({ name, address, lat, lng, mapUrl })),
  });
}

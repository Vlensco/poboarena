import { NextRequest, NextResponse } from 'next/server';
import { buildGoogleMapsUrl, isGoogleMapsUrl, parseGoogleMapsCoords } from '@/lib/maps';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const USER_AGENT = 'PoboArena/1.0 (+https://pobosportswear.com)';

interface PlaceResult {
  name: string;
  address: string;
  lat: number;
  lng: number;
  mapUrl: string;
}

async function searchNominatim(q: string): Promise<PlaceResult[]> {
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=6&accept-language=id&q=${encodeURIComponent(q)}`;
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
  }>;
  return list
    .map(item => {
      const lat = Number(item.lat);
      const lng = Number(item.lon);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
      const address = String(item.display_name || '').trim();
      const shortName = String(item.name || '').trim() || address.split(',')[0]?.trim() || q;
      return {
        name: shortName,
        address,
        lat,
        lng,
        mapUrl: buildGoogleMapsUrl({ venueLat: lat, venueLng: lng }),
      };
    })
    .filter((x): x is PlaceResult => Boolean(x));
}

async function searchPhoton(q: string): Promise<PlaceResult[]> {
  const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=6`;
  const res = await fetch(url, {
    headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
    cache: 'no-store',
  });
  if (!res.ok) return [];
  const data = (await res.json().catch(() => null)) as {
    features?: Array<{
      geometry?: { coordinates?: [number, number] };
      properties?: { name?: string; street?: string; city?: string; state?: string; country?: string };
    }>;
  } | null;
  return (data?.features || [])
    .map(f => {
      const coords = f.geometry?.coordinates;
      if (!coords || coords.length < 2) return null;
      const [lng, lat] = coords;
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
      const p = f.properties || {};
      const parts = [p.name, p.street, p.city, p.state, p.country].filter(Boolean);
      const name = p.name || parts[0] || q;
      const address = parts.join(', ');
      return {
        name,
        address,
        lat,
        lng,
        mapUrl: buildGoogleMapsUrl({ venueLat: lat, venueLng: lng }),
      };
    })
    .filter((x): x is PlaceResult => Boolean(x));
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
        if (!parsed) {
          const html = (await res.text().catch(() => '')).slice(0, 120000);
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
          name: '',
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
        name: parsed.name || rev.name,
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

  let results = await searchNominatim(q).catch(() => []);
  if (results.length === 0) {
    results = await searchPhoton(q).catch(() => []);
  }
  return NextResponse.json({ ok: true, results });
}

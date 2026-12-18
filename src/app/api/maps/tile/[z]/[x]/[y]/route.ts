import { NextRequest, NextResponse } from 'next/server';
import { readSession, unauthorized } from '@/lib/session';
import { getGoogleTileSession, googleTileUrl } from '@/lib/googleTiles';
import { GOOGLE_TILES_DAILY, takeDaily } from '@/lib/dailyCap';

export const runtime = 'nodejs';

// Proxies Google 2D map tiles so the API key never reaches the browser.
// Admin-only (the venue picker is the only user) so the public can't burn the paid quota.
export async function GET(req: NextRequest, ctx: { params: Promise<{ z: string; x: string; y: string }> }) {
  if (!readSession(req, 'admin')) return unauthorized();
  const p = await ctx.params;
  const z = Number(p.z);
  const x = Number(p.x);
  const y = Number(p.y);
  const max = 2 ** z;
  if (![z, x, y].every(Number.isInteger) || z < 4 || z > 19 || x < 0 || y < 0 || x >= max || y >= max) {
    return new NextResponse('Bad tile', { status: 400 });
  }
  // Over today's cap: serve the free OSM tile instead of a paid Google one.
  if (!takeDaily('google-tiles', GOOGLE_TILES_DAILY)) {
    return NextResponse.redirect(`https://tile.openstreetmap.org/${z}/${x}/${y}.png`);
  }
  const session = await getGoogleTileSession();
  if (!session) return new NextResponse('Tiles unavailable', { status: 503 });
  const res = await fetch(googleTileUrl(session, z, x, y), { cache: 'no-store' }).catch(() => null);
  if (!res?.ok) return new NextResponse('Tile error', { status: 502 });
  return new NextResponse(await res.arrayBuffer(), {
    headers: {
      'Content-Type': res.headers.get('content-type') || 'image/png',
      'Cache-Control': 'private, max-age=86400', // private: auth-gated, don't let the CDN share tiles
    },
  });
}

import { NextResponse } from 'next/server';
import { getGoogleTileSession, googleTileUrl } from '@/lib/googleTiles';

export const runtime = 'nodejs';

// Proxies Google 2D map tiles so the API key never reaches the browser.
export async function GET(_req: Request, ctx: { params: Promise<{ z: string; x: string; y: string }> }) {
  const p = await ctx.params;
  const z = Number(p.z);
  const x = Number(p.x);
  const y = Number(p.y);
  const max = 2 ** z;
  if (![z, x, y].every(Number.isInteger) || z < 0 || z > 22 || x < 0 || y < 0 || x >= max || y >= max) {
    return new NextResponse('Bad tile', { status: 400 });
  }
  const session = await getGoogleTileSession();
  if (!session) return new NextResponse('Tiles unavailable', { status: 503 });
  const res = await fetch(googleTileUrl(session, z, x, y), { cache: 'no-store' }).catch(() => null);
  if (!res?.ok) return new NextResponse('Tile error', { status: 502 });
  return new NextResponse(await res.arrayBuffer(), {
    headers: {
      'Content-Type': res.headers.get('content-type') || 'image/png',
      'Cache-Control': res.headers.get('cache-control') || 'public, max-age=86400',
    },
  });
}

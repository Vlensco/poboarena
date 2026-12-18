// Server-only: Google Map Tiles API (2D roadmap) session, shared by /api/maps and the tile proxy.
let cached: { session: string; expiresAt: number } | null = null;
let failedUntil = 0;

export async function getGoogleTileSession(): Promise<string | null> {
  const apiKey = (process.env.GOOGLE_MAPS_API_KEY || '').trim();
  if (!apiKey) return null;
  if (cached && cached.expiresAt > Date.now() + 60_000) return cached.session;
  if (Date.now() < failedUntil) return null; // don't hammer Google when the API isn't enabled
  try {
    const res = await fetch(`https://tile.googleapis.com/v1/createSession?key=${encodeURIComponent(apiKey)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mapType: 'roadmap', language: 'id-ID', region: 'ID' }),
      cache: 'no-store',
    });
    const data = (await res.json().catch(() => null)) as { session?: string; expiry?: string } | null;
    if (!res.ok || !data?.session) throw new Error(`createSession ${res.status}`);
    const expiry = Number(data.expiry) * 1000;
    cached = { session: data.session, expiresAt: Number.isFinite(expiry) ? expiry : Date.now() + 12 * 3600_000 };
    return cached.session;
  } catch (err) {
    console.error('[maps] Google tile session failed:', (err as Error).message);
    failedUntil = Date.now() + 5 * 60_000;
    return null;
  }
}

export function googleTileUrl(session: string, z: number, x: number, y: number): string {
  const apiKey = encodeURIComponent((process.env.GOOGLE_MAPS_API_KEY || '').trim());
  return `https://tile.googleapis.com/v1/2dtiles/${z}/${x}/${y}?session=${encodeURIComponent(session)}&key=${apiKey}`;
}

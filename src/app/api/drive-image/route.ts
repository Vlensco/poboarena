import { NextRequest, NextResponse } from 'next/server';
import { isValidDriveId } from '@/lib/googleDrive';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Same-origin image proxy for public Google Drive photos so canvas/ML face matching stays CORS-safe. */
export async function GET(req: NextRequest) {
  const id = (req.nextUrl.searchParams.get('id') || '').trim();
  const rawW = Number(req.nextUrl.searchParams.get('w') || '1200');
  const w = Math.max(200, Math.min(1600, Math.round(Number.isFinite(rawW) ? rawW : 1200)));

  if (!isValidDriveId(id)) {
    return NextResponse.json({ ok: false, error: 'ID file tidak valid.' }, { status: 400 });
  }

  const candidates = [
    `https://lh3.googleusercontent.com/d/${encodeURIComponent(id)}=w${w}`,
    `https://drive.google.com/thumbnail?id=${encodeURIComponent(id)}&sz=w${w}`,
  ];

  for (const upstream of candidates) {
    const res = await fetch(upstream, {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; PoboArena/1.0)' },
      redirect: 'follow',
      cache: 'no-store',
    }).catch(() => null);
    if (!res?.ok) continue;
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.startsWith('image/')) continue;
    const bytes = Buffer.from(await res.arrayBuffer());
    return new NextResponse(bytes, {
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=86400, stale-while-revalidate=604800',
      },
    });
  }

  return NextResponse.json({ ok: false, error: 'Foto Google Drive tidak dapat diakses (pastikan akses publik).' }, { status: 404 });
}

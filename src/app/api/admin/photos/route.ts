import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { NextRequest, NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/adminAuth';
import { unauthorized } from '@/lib/session';
import { convertBufferToWebp } from '@/lib/serverWebp';
import { resolveUpload, SAFE_SEGMENT, UPLOAD_ROOT } from '@/lib/uploads';
import { withLog } from '@/lib/activityLog';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_BYTES = 10 * 1024 * 1024;

/** Upload event photos (multipart: eventId + files). All images are auto-converted to WebP. */
async function handlePOST(req: NextRequest) {
  if (!(await getAdminSession(req))) return unauthorized();
  const form = await req.formData();
  const eventId = String(form.get('eventId') || '');
  if (!SAFE_SEGMENT.test(eventId) || eventId.includes('.')) {
    return NextResponse.json({ ok: false, error: 'Event tidak valid' }, { status: 400 });
  }
  const dir = path.join(UPLOAD_ROOT, eventId);
  await fs.mkdir(dir, { recursive: true });
  const urls: string[] = [];
  for (const f of form.getAll('files')) {
    if (!(f instanceof File)) continue;
    if (!f.type.startsWith('image/') || f.size > MAX_BYTES) {
      return NextResponse.json({ ok: false, error: `File ${f.name} harus gambar ≤ 10 MB` }, { status: 400 });
    }
    let webpBuffer: Buffer;
    try {
      webpBuffer = await convertBufferToWebp(Buffer.from(await f.arrayBuffer()), {
        maxWidth: 1600,
        quality: 84,
      });
    } catch {
      return NextResponse.json({ ok: false, error: `Gagal mengonversi ${f.name} ke WebP` }, { status: 400 });
    }
    const name = `${Date.now().toString(36)}-${crypto.randomBytes(4).toString('hex')}.webp`;
    await fs.writeFile(path.join(dir, name), webpBuffer);
    urls.push(`/api/photos/${eventId}/${name}`);
  }
  return NextResponse.json({ ok: true, urls });
}

async function handleDELETE(req: NextRequest) {
  if (!(await getAdminSession(req))) return unauthorized();
  const url = req.nextUrl.searchParams.get('url') || '';
  const file = url.startsWith('/api/photos/') ? resolveUpload(url.slice('/api/photos/'.length).split('/')) : null;
  if (file) await fs.unlink(file).catch(() => undefined);
  return NextResponse.json({ ok: true });
}

export const POST = withLog('admin', handlePOST);
export const DELETE = withLog('admin', handleDELETE);

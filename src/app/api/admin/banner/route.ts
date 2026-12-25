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

/** Upload an event banner image (multipart: file + optional eventId/previousUrl), auto-converted to WebP. */
async function handlePOST(req: NextRequest) {
  if (!(await getAdminSession(req))) return unauthorized();
  const form = await req.formData();
  const f = form.get('file');
  const rawEventId = String(form.get('eventId') || 'banner').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32) || 'banner';
  const previousUrl = String(form.get('previousUrl') || '');

  if (!(f instanceof File) || !f.type.startsWith('image/') || f.size > MAX_BYTES) {
    return NextResponse.json({ ok: false, error: 'Banner harus berupa file gambar maksimal 10 MB.' }, { status: 400 });
  }

  let webpBuffer: Buffer;
  try {
    webpBuffer = await convertBufferToWebp(Buffer.from(await f.arrayBuffer()), {
      maxWidth: 1600,
      quality: 85,
    });
  } catch {
    return NextResponse.json({ ok: false, error: 'Gagal mengonversi gambar banner ke WebP.' }, { status: 400 });
  }

  const dir = path.join(UPLOAD_ROOT, 'banners');
  await fs.mkdir(dir, { recursive: true });
  const prefix = SAFE_SEGMENT.test(rawEventId) ? rawEventId : 'banner';
  const name = `${prefix}-${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}.webp`;
  await fs.writeFile(path.join(dir, name), webpBuffer);

  if (previousUrl.startsWith('/api/photos/banners/')) {
    const oldFile = resolveUpload(previousUrl.slice('/api/photos/'.length).split('/'));
    if (oldFile) await fs.unlink(oldFile).catch(() => undefined);
  }

  return NextResponse.json({ ok: true, url: `/api/photos/banners/${name}` });
}

export const POST = withLog('admin', handlePOST);

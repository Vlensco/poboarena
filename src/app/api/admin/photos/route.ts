import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { NextRequest, NextResponse } from 'next/server';
import { readSession, unauthorized } from '@/lib/session';
import { resolveUpload, SAFE_SEGMENT, UPLOAD_ROOT } from '@/lib/uploads';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_BYTES = 8 * 1024 * 1024;
const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

/** Upload event photos (multipart: eventId + files). Returns their public URLs. */
// shortcut: photos live on this machine's disk; move to cloud storage (Cloudinary/S3) when hosting.
export async function POST(req: NextRequest) {
  if (!readSession(req, 'admin')) return unauthorized();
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
    const ext = EXT[f.type];
    if (!ext || f.size > MAX_BYTES) {
      return NextResponse.json({ ok: false, error: `File ${f.name} harus JPG/PNG/WebP ≤ 8 MB` }, { status: 400 });
    }
    const name = `${Date.now().toString(36)}-${crypto.randomBytes(4).toString('hex')}.${ext}`;
    await fs.writeFile(path.join(dir, name), Buffer.from(await f.arrayBuffer()));
    urls.push(`/api/photos/${eventId}/${name}`);
  }
  return NextResponse.json({ ok: true, urls });
}

export async function DELETE(req: NextRequest) {
  if (!readSession(req, 'admin')) return unauthorized();
  const url = req.nextUrl.searchParams.get('url') || '';
  const file = url.startsWith('/api/photos/') ? resolveUpload(url.slice('/api/photos/'.length).split('/')) : null;
  if (file) await fs.unlink(file).catch(() => undefined);
  return NextResponse.json({ ok: true });
}

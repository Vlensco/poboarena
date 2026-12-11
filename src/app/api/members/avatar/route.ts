import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { NextRequest, NextResponse } from 'next/server';
import type { RowDataPacket } from 'mysql2/promise';
import { db } from '@/lib/db';
import { getMemberState } from '@/lib/repo';
import { readSession, unauthorized } from '@/lib/session';
import { resolveUpload, UPLOAD_ROOT } from '@/lib/uploads';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_BYTES = 3 * 1024 * 1024;
const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

/** Member uploads their own profile photo (multipart field "file"); the previous one is deleted. */
// shortcut: photos live on this machine's disk; move to cloud storage (Cloudinary/S3) when hosting.
export async function POST(req: NextRequest) {
  const id = Number(readSession(req, 'member'));
  if (!id) return unauthorized('Login dulu.');
  const f = (await req.formData()).get('file');
  if (!(f instanceof File) || !EXT[f.type] || f.size > MAX_BYTES) {
    return NextResponse.json({ ok: false, error: 'Foto harus JPG/PNG/WebP maksimal 3 MB.' }, { status: 400 });
  }
  const dir = path.join(UPLOAD_ROOT, 'avatars');
  await fs.mkdir(dir, { recursive: true });
  const name = `m${id}-${crypto.randomBytes(5).toString('hex')}.${EXT[f.type]}`;
  await fs.writeFile(path.join(dir, name), Buffer.from(await f.arrayBuffer()));

  const pool = await db();
  const [rows] = await pool.query<RowDataPacket[]>('SELECT avatar_url FROM members WHERE id=?', [id]);
  await pool.query('UPDATE members SET avatar_url=? WHERE id=?', [`/api/photos/avatars/${name}`, id]);
  const old = String(rows[0]?.avatar_url || '');
  const oldFile = old.startsWith('/api/photos/') ? resolveUpload(old.slice('/api/photos/'.length).split('/')) : null;
  if (oldFile) await fs.unlink(oldFile).catch(() => undefined);
  return NextResponse.json({ ok: true, member: await getMemberState(id) });
}

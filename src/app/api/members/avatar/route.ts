import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { NextRequest, NextResponse } from 'next/server';
import type { RowDataPacket } from 'mysql2/promise';
import { db } from '@/lib/db';
import { getMemberState } from '@/lib/repo';
import { readSession, unauthorized } from '@/lib/session';
import { convertBufferToWebp } from '@/lib/serverWebp';
import { resolveUpload, UPLOAD_ROOT } from '@/lib/uploads';
import { withLog } from '@/lib/activityLog';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_BYTES = 5 * 1024 * 1024;

/** Member uploads their own profile photo (multipart field "file"); auto-converted to WebP and previous file deleted. */
async function handlePOST(req: NextRequest) {
  const id = Number(readSession(req, 'member'));
  if (!id) return unauthorized('Login dulu.');
  const f = (await req.formData()).get('file');
  if (!(f instanceof File) || !f.type.startsWith('image/') || f.size > MAX_BYTES) {
    return NextResponse.json({ ok: false, error: 'Foto harus berupa gambar maksimal 5 MB.' }, { status: 400 });
  }

  let webpBuffer: Buffer;
  try {
    webpBuffer = await convertBufferToWebp(Buffer.from(await f.arrayBuffer()), {
      maxWidth: 512,
      maxHeight: 512,
      quality: 84,
    });
  } catch {
    return NextResponse.json({ ok: false, error: 'Gagal memproses foto profil ke WebP.' }, { status: 400 });
  }

  const dir = path.join(UPLOAD_ROOT, 'avatars');
  await fs.mkdir(dir, { recursive: true });
  const name = `m${id}-${crypto.randomBytes(5).toString('hex')}.webp`;
  await fs.writeFile(path.join(dir, name), webpBuffer);

  const pool = await db();
  const [rows] = await pool.query<RowDataPacket[]>('SELECT avatar_url FROM members WHERE id=?', [id]);
  await pool.query('UPDATE members SET avatar_url=? WHERE id=?', [`/api/photos/avatars/${name}`, id]);
  const old = String(rows[0]?.avatar_url || '');
  const oldFile = old.startsWith('/api/photos/') ? resolveUpload(old.slice('/api/photos/'.length).split('/')) : null;
  if (oldFile) await fs.unlink(oldFile).catch(() => undefined);
  return NextResponse.json({ ok: true, member: await getMemberState(id) });
}

export const POST = withLog('member_auth', handlePOST);

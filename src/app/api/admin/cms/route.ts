import { NextRequest, NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/adminAuth';
import { unauthorized } from '@/lib/session';
import { getCms, saveCms } from '@/lib/repo';
import { noteLog, withLog } from '@/lib/activityLog';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_BYTES = 512 * 1024;

async function requireSuperadmin(req: NextRequest) {
  const admin = await getAdminSession(req);
  return admin?.role === 'superadmin' ? admin : null;
}

async function handleGET(req: NextRequest) {
  if (!(await requireSuperadmin(req))) return unauthorized();
  return NextResponse.json({ ok: true, cms: await getCms() });
}

/** Replaces the whole site CMS config; the server sanitizes every field before storing. */
async function handlePOST(req: NextRequest) {
  const admin = await requireSuperadmin(req);
  if (!admin) return unauthorized();
  const raw = await req.text();
  if (raw.length > MAX_BYTES) {
    return NextResponse.json({ ok: false, error: 'Data CMS terlalu besar.' }, { status: 413 });
  }
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ ok: false, error: 'Format data tidak valid.' }, { status: 400 });
  }
  const cms = await saveCms((body as { cms?: unknown })?.cms);
  noteLog(req, { actor: admin.email, message: `Tampilan situs (CMS) disimpan oleh ${admin.username}` });
  return NextResponse.json({ ok: true, cms });
}

export const GET = withLog('cms', handleGET);
export const POST = withLog('cms', handlePOST);

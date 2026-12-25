import { NextRequest, NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/adminAuth';
import { unauthorized } from '@/lib/session';
import { getCms, saveCms } from '@/lib/repo';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_BYTES = 512 * 1024;

async function requireSuperadmin(req: NextRequest) {
  const admin = await getAdminSession(req);
  return admin?.role === 'superadmin' ? admin : null;
}

export async function GET(req: NextRequest) {
  if (!(await requireSuperadmin(req))) return unauthorized();
  return NextResponse.json({ ok: true, cms: await getCms() });
}

/** Replaces the whole site CMS config; the server sanitizes every field before storing. */
export async function POST(req: NextRequest) {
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
  console.log(`[cms] updated by ${admin.username}`);
  return NextResponse.json({ ok: true, cms });
}

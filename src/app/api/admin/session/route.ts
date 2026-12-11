import { NextRequest, NextResponse } from 'next/server';
import { clearSession, readSession, safeEqual, setSession } from '@/lib/session';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  return NextResponse.json({ ok: true, admin: Boolean(readSession(req, 'admin')) });
}

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as { username?: string; password?: string };
  const user = process.env.ADMIN_USERNAME || '';
  const pass = process.env.ADMIN_PASSWORD || '';
  if (!user || !pass || !safeEqual(String(body.username || ''), user) || !safeEqual(String(body.password || ''), pass)) {
    await new Promise(r => setTimeout(r, 500)); // slow down guessing
    return NextResponse.json({ ok: false, error: 'Username atau password admin salah' }, { status: 401 });
  }
  const res = NextResponse.json({ ok: true, admin: true });
  setSession(res, req, 'admin', user, 60 * 60 * 12);
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true, admin: false });
  clearSession(res, 'admin');
  return res;
}

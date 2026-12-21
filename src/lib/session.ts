import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';

type Kind = 'admin' | 'member' | 'otp' | 'wa';
const COOKIE: Record<Kind, string> = { admin: 'pobo_admin', member: 'pobo_member', otp: 'pobo_otp', wa: 'pobo_wa' };

function secret(): string {
  const s = process.env.SESSION_SECRET || '';
  if (s.length < 16) throw new Error('SESSION_SECRET (min 16 chars) belum diisi di .env');
  return s;
}

function sign(payload: string): string {
  return crypto.createHmac('sha256', secret()).update(payload).digest('base64url');
}

/** Sets a signed, httpOnly cookie proving `sub` for `kind` until maxAge seconds from now. */
export function setSession(res: NextResponse, req: NextRequest, kind: Kind, sub: string, maxAge: number): void {
  const payload = Buffer.from(JSON.stringify({ k: kind, sub, exp: Date.now() + maxAge * 1000 })).toString('base64url');
  res.cookies.set(COOKIE[kind], `${payload}.${sign(payload)}`, {
    httpOnly: true,
    sameSite: 'lax',
    secure: req.headers.get('x-forwarded-proto') === 'https' || req.nextUrl.protocol === 'https:',
    path: '/',
    maxAge,
  });
}

export function clearSession(res: NextResponse, kind: Kind): void {
  res.cookies.set(COOKIE[kind], '', { path: '/', maxAge: 0 });
}

/** Returns the session subject, or null when missing, tampered or expired. */
export function readSession(req: NextRequest, kind: Kind): string | null {
  const raw = req.cookies.get(COOKIE[kind])?.value || '';
  const [payload, sig] = raw.split('.');
  if (!payload || !sig) return null;
  const expected = Buffer.from(sign(payload));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !crypto.timingSafeEqual(expected, given)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString()) as { k: Kind; sub: string; exp: number };
    return data.k === kind && data.exp > Date.now() ? data.sub : null;
  } catch {
    return null;
  }
}

export function unauthorized(message = 'Tidak diizinkan'): NextResponse {
  return NextResponse.json({ ok: false, error: message }, { status: 401 });
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  return `${salt}:${crypto.scryptSync(password, salt, 64).toString('hex')}`;
}

export function verifyPassword(password: string, stored: string | null): boolean {
  if (!stored) return false;
  const [salt, hash] = stored.split(':');
  if (!salt || !hash) return false;
  const a = crypto.scryptSync(password, salt, 64);
  const b = Buffer.from(hash, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/** Constant-time string compare for admin credentials. */
export function safeEqual(a: string, b: string): boolean {
  const ha = crypto.createHash('sha256').update(a).digest();
  const hb = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}

export function newTicketCode(): string {
  // 10 chars of Crockford-ish base32 ≈ 50 bits: not guessable.
  const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(10);
  return 'PB-' + Array.from(bytes, b => alphabet[b % alphabet.length]).join('');
}

export function newTeamInviteCode(): string {
  return 'TEAM-' + crypto.randomBytes(4).toString('hex').toUpperCase();
}

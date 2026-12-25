import { NextRequest, NextResponse } from 'next/server';
import type { ResultSetHeader } from 'mysql2/promise';
import { db } from '@/lib/db';
import { isAdminEmail } from '@/lib/adminAuth';
import { getMemberState, type MemberRow } from '@/lib/repo';
import { clearSession, readSession, setSession, unauthorized } from '@/lib/session';
import { normalizeEmail } from '@/lib/otpStore';
import { SHIRT_SIZES } from '@/types';
import { normalizeWa } from '@/lib/wa';
import { isWaVerificationEnabled } from '@/lib/ngirimwa';
import { withLog } from '@/lib/activityLog';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MEMBER_MAX_AGE = 60 * 60 * 24 * 30;
const POSITIONS = ['FORWARD', 'MIDFIELD', 'BACK', 'GK'];
const WA_INVALID = 'Nomor WhatsApp tidak valid. Contoh: 081234567890';

/** A new or changed WhatsApp number must have just passed /api/wa-otp (when verification is enabled). */
function waNotVerified(req: NextRequest, wa: string): NextResponse | null {
  if (!isWaVerificationEnabled() || readSession(req, 'wa') === wa) return null;
  return NextResponse.json({ ok: false, needWaVerify: true, error: 'Verifikasi nomor WhatsApp dulu.' }, { status: 400 });
}

function parseBirthInput(rawDate: unknown, rawYear: unknown): { birthDate: string | null; year: number } | null {
  const thisYear = new Date().getFullYear();
  const str = String(rawDate || '').trim();
  if (str) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str);
    if (!m) return null;
    const y = Number(m[1]);
    const mo = Number(m[2]);
    const d = Number(m[3]);
    const dt = new Date(y, mo - 1, d);
    if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return null;
    if (y < 1940 || y > thisYear - 5) return null;
    return { birthDate: str, year: y };
  }
  const y = Number(rawYear);
  if (!Number.isInteger(y) || y < 1940 || y > thisYear - 5) return null;
  return { birthDate: null, year: y };
}

/** Current member: account, tickets (QR codes) and still-pending orders. */
async function handleGET(req: NextRequest) {
  const id = Number(readSession(req, 'member'));
  if (!id) return NextResponse.json({ ok: true, member: null });
  const state = await getMemberState(id);
  return NextResponse.json({ ok: true, member: state });
}

async function handlePOST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const action = String(body.action || '');
  const pool = await db();

  if (action === 'logout') {
    const res = NextResponse.json({ ok: true });
    clearSession(res, 'member');
    return res;
  }

  if (action === 'login') {
    // Passwordless: the email must have just passed OTP verification (/api/email-otp/verify sets this cookie).
    const verifiedEmail = readSession(req, 'otp');
    const email = normalizeEmail(String(body.email || ''));
    if (!verifiedEmail || verifiedEmail !== email) return unauthorized('Verifikasi OTP email dulu.');
    if (await isAdminEmail(email)) {
      // Defense in depth (verify already refuses admin emails); generic so it reveals nothing.
      const blocked = unauthorized('Verifikasi OTP email dulu.');
      clearSession(blocked, 'otp');
      return blocked;
    }
    const [rows] = await pool.query<MemberRow[]>('SELECT * FROM members WHERE email=?', [email]);
    // New email: keep the OTP cookie so the profile form can register it.
    if (!rows[0]) return NextResponse.json({ ok: false, needProfile: true });
    const res = NextResponse.json({ ok: true, member: await getMemberState(rows[0].id) });
    setSession(res, req, 'member', String(rows[0].id), MEMBER_MAX_AGE);
    clearSession(res, 'otp');
    return res;
  }

  if (action === 'update') {
    const id = Number(readSession(req, 'member'));
    if (!id) return unauthorized('Login dulu.');
    const name = String(body.name || '').trim().slice(0, 120);
    const wa = normalizeWa(String(body.wa || ''));
    const address = String(body.address || '').trim().slice(0, 255);
    const parsedBirth = parseBirthInput(body.birthDate, body.year);
    const position = String(body.position);
    const shirtSize = String(body.shirtSize || '').trim().toUpperCase();
    if (!name || !address) return NextResponse.json({ ok: false, error: 'Nama dan domisili wajib diisi.' }, { status: 400 });
    if (!wa) return NextResponse.json({ ok: false, error: WA_INVALID }, { status: 400 });
    const [cur] = await pool.query<MemberRow[]>('SELECT wa FROM members WHERE id=?', [id]);
    const waChanged = normalizeWa(cur[0]?.wa) !== wa;
    if (waChanged) {
      const blocked = waNotVerified(req, wa);
      if (blocked) return blocked;
    }
    if (!parsedBirth) {
      return NextResponse.json({ ok: false, error: 'Tanggal / tahun lahir tidak valid.' }, { status: 400 });
    }
    if (!POSITIONS.includes(position)) return NextResponse.json({ ok: false, error: 'Posisi tidak valid.' }, { status: 400 });
    if (shirtSize && !SHIRT_SIZES.includes(shirtSize as (typeof SHIRT_SIZES)[number])) {
      return NextResponse.json({ ok: false, error: 'Ukuran baju tidak valid.' }, { status: 400 });
    }
    await pool.query(
      'UPDATE members SET name=?, wa=?, birth_year=?, birth_date=COALESCE(?, birth_date), position=?, shirt_size=IF(?="", shirt_size, ?), address=? WHERE id=?',
      [name, wa, parsedBirth.year, parsedBirth.birthDate, position, shirtSize, shirtSize, address, id]
    );
    const updated = NextResponse.json({ ok: true, member: await getMemberState(id) });
    if (waChanged) clearSession(updated, 'wa');
    return updated;
  }

  if (action === 'register') {
    // Only an email that just passed OTP verification may create/claim an account.
    const verifiedEmail = readSession(req, 'otp');
    const email = normalizeEmail(String(body.email || ''));
    if (!verifiedEmail || verifiedEmail !== email) return unauthorized('Verifikasi OTP email dulu.');
    if (await isAdminEmail(email)) {
      // Defense in depth (verify already refuses admin emails); generic so it reveals nothing.
      const blocked = unauthorized('Verifikasi OTP email dulu.');
      clearSession(blocked, 'otp');
      return blocked;
    }

    const name = String(body.name || '').trim().slice(0, 120);
    const wa = normalizeWa(String(body.wa || ''));
    const address = String(body.address || '').trim().slice(0, 255);
    const parsedBirth = parseBirthInput(body.birthDate, body.year) || { birthDate: null, year: 1996 };
    const position = POSITIONS.includes(String(body.position)) ? String(body.position) : 'FORWARD';
    const shirtSize = String(body.shirtSize || '').trim().toUpperCase();
    const provider = body.authProvider === 'google' ? 'google' : 'manual';
    if (!name) return NextResponse.json({ ok: false, error: 'Nama wajib diisi' }, { status: 400 });
    if (!wa) return NextResponse.json({ ok: false, error: WA_INVALID }, { status: 400 });
    const blocked = waNotVerified(req, wa);
    if (blocked) return blocked;
    if (shirtSize && !SHIRT_SIZES.includes(shirtSize as (typeof SHIRT_SIZES)[number])) {
      return NextResponse.json({ ok: false, error: 'Ukuran baju tidak valid.' }, { status: 400 });
    }

    await pool.query<ResultSetHeader>(
      `INSERT INTO members (name, email, wa, birth_year, birth_date, position, shirt_size, address, auth_provider)
       VALUES (?,?,?,?,?,?,?,?,?)
       ON DUPLICATE KEY UPDATE name=VALUES(name), wa=IF(VALUES(wa)='', wa, VALUES(wa)),
         birth_year=VALUES(birth_year), birth_date=COALESCE(VALUES(birth_date), birth_date),
         shirt_size=IF(VALUES(shirt_size)='', shirt_size, VALUES(shirt_size)),
         address=IF(VALUES(address)='', address, VALUES(address))`,
      [name, email, wa, parsedBirth.year, parsedBirth.birthDate, position, shirtSize, address, provider]
    );
    const [rows] = await pool.query<MemberRow[]>('SELECT id FROM members WHERE email=?', [email]);
    const res = NextResponse.json({ ok: true, member: await getMemberState(rows[0].id) });
    setSession(res, req, 'member', String(rows[0].id), MEMBER_MAX_AGE);
    clearSession(res, 'otp');
    clearSession(res, 'wa');
    return res;
  }

  return NextResponse.json({ ok: false, error: 'Aksi tidak dikenal' }, { status: 400 });
}

export const GET = withLog('member_auth', handleGET);
export const POST = withLog('member_auth', handlePOST);

import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { adminRowToProfile, getAdminSession, type AdminRow } from '@/lib/adminAuth';
import { sendOtpEmail, simulateOtpSend } from '@/lib/mailer';
import { emailOtpStore, generateOtpCode } from '@/lib/otpStore';
import { clearSession, setSession } from '@/lib/session';
import { CAPTCHA_FAILED_MESSAGE, clientIp, verifyTurnstile } from '@/lib/turnstile';
import { noteLog, withLog } from '@/lib/activityLog';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const OTP_TTL_MS = 10 * 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;

async function handleGET(req: NextRequest) {
  const profile = await getAdminSession(req);
  return NextResponse.json({ ok: true, admin: Boolean(profile), profile });
}

async function handlePOST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as {
    action?: 'login' | 'verify_otp' | 'resend_otp';
    username?: string;
    email?: string;
    identifier?: string;
    loginId?: string;
    code?: string;
    turnstileToken?: string;
  };
  const action = body.action || 'login';
  const pool = await db();

  if (action === 'verify_otp') {
    const loginId = String(body.loginId || '');
    const code = String(body.code || '').replace(/\D/g, '').trim();
    if (!/^[a-f0-9]{32}$/.test(loginId) || code.length !== 6) {
      return NextResponse.json({ ok: false, error: 'Masukkan kode OTP 6 digit.' }, { status: 400 });
    }
    const key = `admin-login:${loginId}`;
    const record = emailOtpStore.get(key);
    if (record) noteLog(req, { actor: record.email || `${record.name || '?'} (tidak terdaftar)` });
    if (!record) {
      return NextResponse.json({ ok: false, error: 'Kode OTP tidak ditemukan atau sudah kedaluwarsa. Minta kode baru.' }, { status: 400 });
    }
    if (Date.now() > record.expiresAt) {
      emailOtpStore.delete(key);
      return NextResponse.json({ ok: false, error: 'Kode OTP sudah kedaluwarsa. Kirim ulang OTP.' }, { status: 400 });
    }
    if (record.attempts >= MAX_OTP_ATTEMPTS) {
      emailOtpStore.delete(key);
      return NextResponse.json({ ok: false, error: 'Terlalu banyak percobaan salah. Kirim ulang OTP baru.' }, { status: 429 });
    }
    if (record.code !== code) {
      record.attempts += 1;
      return NextResponse.json({ ok: false, error: 'Kode OTP tidak cocok.' }, { status: 401 });
    }

    emailOtpStore.delete(key);
    // Unknown identifiers get a record with no email: answer like a wrong code so nothing is revealed.
    const [rows] = record.email
      ? await pool.query<AdminRow[]>('SELECT * FROM admins WHERE LOWER(email)=LOWER(?) AND is_active=1 LIMIT 1', [record.email])
      : [[] as AdminRow[]];
    if (!rows[0]) {
      return NextResponse.json({ ok: false, error: 'Kode OTP tidak cocok.' }, { status: 401 });
    }
    const profile = adminRowToProfile(rows[0]);
    noteLog(req, { message: `Login admin BERHASIL: ${profile.username} (${profile.role})`, actor: profile.email });
    const res = NextResponse.json({ ok: true, admin: true, profile });
    setSession(res, req, 'admin', String(profile.id), 60 * 60 * 12);
    return res;
  }

  // Passwordless Admin / Superadmin login: verify email or username exists and is active, then send 6-digit OTP to email.
  const identifier = String(body.identifier || body.email || body.username || '').trim();
  if (!identifier) {
    return NextResponse.json({ ok: false, error: 'Email atau username admin wajib diisi.' }, { status: 400 });
  }
  if (!(await verifyTurnstile(body.turnstileToken, clientIp(req)))) {
    return NextResponse.json({ ok: false, error: CAPTCHA_FAILED_MESSAGE, captcha: true }, { status: 403 });
  }

  const [rows] = await pool.query<AdminRow[]>(
    'SELECT * FROM admins WHERE (LOWER(email)=LOWER(?) OR LOWER(username)=LOWER(?)) LIMIT 1',
    [identifier, identifier]
  );
  const found = rows[0];
  // Same answer whether or not the account exists / is active, so admin emails and usernames
  // can't be discovered from this form. Only a real, active admin actually receives a code.
  const target = found && found.is_active && found.email?.includes('@') ? found : null;
  noteLog(
    req,
    target
      ? { message: `Login admin: kode OTP dikirim ke ${target.email} (${target.username})`, actor: target.email }
      : {
          level: 'warn',
          message: `Login admin DITOLAK: "${identifier}" ${found ? 'akunnya nonaktif' : 'tidak terdaftar sebagai admin'}, tidak ada email yang dikirim`,
        }
  );

  const now = Date.now();
  for (const [k, rec] of emailOtpStore) {
    if (k.startsWith('admin-login:') && rec.expiresAt < now) emailOtpStore.delete(k);
  }
  const code = generateOtpCode();
  const loginId = crypto.randomBytes(16).toString('hex');
  emailOtpStore.set(`admin-login:${loginId}`, {
    code,
    email: target?.email || '',
    name: target?.username || '',
    expiresAt: now + OTP_TTL_MS,
    attempts: 0,
    createdAt: now,
  });

  const mail = target
    ? await sendOtpEmail({
        to: target.email,
        name: `Admin ${target.username}`,
        code,
        isResend: action === 'resend_otp',
      })
    : await simulateOtpSend();

  if (!mail.sent && mail.deliveryStatus === 'smtp_failed') {
    console.error('[admin login] OTP email failed:', mail.error);
    return NextResponse.json({ ok: false, error: 'Gagal mengirim OTP. Coba lagi beberapa saat.' }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    step: 'otp',
    loginId,
    deliveryStatus: mail.deliveryStatus,
    ...(mail.deliveryStatus === 'simulation_mode' || process.env.OTP_SHOW_PREVIEW_CODE === 'true'
      ? { previewCode: code }
      : {}),
  });
}

async function handleDELETE() {
  const res = NextResponse.json({ ok: true, admin: false, profile: null });
  clearSession(res, 'admin');
  return res;
}

export const GET = withLog('admin_auth', handleGET);
export const POST = withLog('admin_auth', handlePOST);
export const DELETE = withLog('admin_auth', handleDELETE);

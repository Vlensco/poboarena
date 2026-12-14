import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { adminRowToProfile, getAdminSession, maskEmailAddress, type AdminRow } from '@/lib/adminAuth';
import { sendOtpEmail } from '@/lib/mailer';
import { emailOtpStore, generateOtpCode } from '@/lib/otpStore';
import { clearSession, setSession, verifyPassword } from '@/lib/session';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const OTP_TTL_MS = 10 * 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;

export async function GET(req: NextRequest) {
  const profile = await getAdminSession(req);
  return NextResponse.json({ ok: true, admin: Boolean(profile), profile });
}

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as {
    action?: 'login' | 'verify_otp' | 'resend_otp';
    username?: string;
    identifier?: string;
    password?: string;
    adminId?: number;
    code?: string;
  };
  const action = body.action || 'login';
  const pool = await db();

  if (action === 'verify_otp') {
    const adminId = Number(body.adminId || 0);
    const code = String(body.code || '').replace(/\D/g, '').trim();
    if (!adminId || code.length !== 6) {
      return NextResponse.json({ ok: false, error: 'Masukkan kode OTP 6 digit.' }, { status: 400 });
    }
    const key = `admin-login:${adminId}`;
    const record = emailOtpStore.get(key);
    if (!record) {
      return NextResponse.json({ ok: false, error: 'Kode OTP tidak ditemukan atau sudah kedaluwarsa. Minta kode baru.' }, { status: 400 });
    }
    if (Date.now() > record.expiresAt) {
      emailOtpStore.delete(key);
      return NextResponse.json({ ok: false, error: 'Kode OTP sudah kedaluwarsa. Kirim ulang OTP.' }, { status: 400 });
    }
    if (record.attempts >= MAX_OTP_ATTEMPTS) {
      emailOtpStore.delete(key);
      return NextResponse.json({ ok: false, error: 'Terlalu banyak percobaan salah. Login ulang untuk OTP baru.' }, { status: 429 });
    }
    if (record.code !== code) {
      record.attempts += 1;
      return NextResponse.json({ ok: false, error: 'Kode OTP tidak cocok.' }, { status: 401 });
    }

    emailOtpStore.delete(key);
    const [rows] = await pool.query<AdminRow[]>('SELECT * FROM admins WHERE id=? AND is_active=1 LIMIT 1', [adminId]);
    if (!rows[0]) {
      return NextResponse.json({ ok: false, error: 'Akun admin tidak aktif.' }, { status: 403 });
    }
    const profile = adminRowToProfile(rows[0]);
    const res = NextResponse.json({ ok: true, admin: true, profile });
    setSession(res, req, 'admin', String(profile.id), 60 * 60 * 12);
    return res;
  }

  // Step 1 ('login' or 'resend_otp'): verify username/email + password, then send 6-digit OTP to admin's email.
  const identifier = String(body.identifier || body.username || '').trim();
  const password = String(body.password || '');
  if (!identifier || !password) {
    return NextResponse.json({ ok: false, error: 'Username/email dan password wajib diisi.' }, { status: 400 });
  }

  const [rows] = await pool.query<AdminRow[]>(
    'SELECT * FROM admins WHERE (LOWER(username)=LOWER(?) OR LOWER(email)=LOWER(?)) LIMIT 1',
    [identifier, identifier]
  );
  const found = rows[0];
  if (!found || !found.is_active || !verifyPassword(password, found.password_hash)) {
    await new Promise(r => setTimeout(r, 500));
    return NextResponse.json(
      { ok: false, error: found && !found.is_active ? 'Akun admin ini sedang dinonaktifkan oleh Superadmin.' : 'Username/email atau password admin salah.' },
      { status: 401 }
    );
  }

  if (!found.email || !found.email.includes('@')) {
    return NextResponse.json({ ok: false, error: 'Email admin belum terdaftar. Hubungi Superadmin.' }, { status: 400 });
  }

  const code = generateOtpCode();
  const key = `admin-login:${found.id}`;
  emailOtpStore.set(key, {
    code,
    email: found.email,
    name: found.username,
    expiresAt: Date.now() + OTP_TTL_MS,
    attempts: 0,
    createdAt: Date.now(),
  });

  const mail = await sendOtpEmail({
    to: found.email,
    name: `Admin ${found.username}`,
    code,
    isResend: action === 'resend_otp',
  });

  if (!mail.sent && mail.deliveryStatus === 'smtp_failed') {
    return NextResponse.json(
      { ok: false, error: `Gagal mengirim OTP ke email admin: ${mail.error || 'SMTP error'}` },
      { status: 500 }
    );
  }

  return NextResponse.json({
    ok: true,
    step: 'otp',
    adminId: Number(found.id),
    maskedEmail: maskEmailAddress(found.email),
    deliveryStatus: mail.deliveryStatus,
    ...(mail.deliveryStatus === 'simulation_mode' || process.env.OTP_SHOW_PREVIEW_CODE === 'true'
      ? { previewCode: code }
      : {}),
  });
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true, admin: false, profile: null });
  clearSession(res, 'admin');
  return res;
}

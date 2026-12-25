import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import type { ResultSetHeader } from 'mysql2/promise';
import { db } from '@/lib/db';
import { adminRowToProfile, getAdminSession, isMemberEmail, maskEmailAddress, type AdminRow } from '@/lib/adminAuth';
import { sendOtpEmail } from '@/lib/mailer';
import { emailOtpStore, generateOtpCode, isValidEmail, normalizeEmail } from '@/lib/otpStore';
import { hashPassword, unauthorized } from '@/lib/session';
import { withLog } from '@/lib/activityLog';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const OTP_TTL_MS = 10 * 60 * 1000;

async function listAllAdmins() {
  const pool = await db();
  const [rows] = await pool.query<AdminRow[]>('SELECT * FROM admins ORDER BY role ASC, created_at ASC');
  return rows.map(adminRowToProfile);
}

/** Returns current admin profile + (if superadmin) all admin team accounts. */
async function handleGET(req: NextRequest) {
  const me = await getAdminSession(req);
  if (!me) return unauthorized();
  const accounts = me.role === 'superadmin' ? await listAllAdmins() : [me];
  return NextResponse.json({ ok: true, me, accounts });
}

/** Self-service profile update: change username or email (OTP verified — passwordless admin accounts). */
async function handlePATCH(req: NextRequest) {
  const me = await getAdminSession(req);
  if (!me) return unauthorized();

  const body = (await req.json().catch(() => ({}))) as {
    action?: 'request_email_otp' | 'update_self';
    username?: string;
    email?: string;
    emailOtp?: string;
  };
  const pool = await db();
  const [meRows] = await pool.query<AdminRow[]>('SELECT * FROM admins WHERE id=? LIMIT 1', [me.id]);
  const currentRow = meRows[0];
  if (!currentRow) return unauthorized();

  if (body.action === 'request_email_otp') {
    const newEmail = normalizeEmail(body.email || '');
    if (!isValidEmail(newEmail)) {
      return NextResponse.json({ ok: false, error: 'Format email tidak valid.' }, { status: 400 });
    }
    const [dups] = await pool.query<AdminRow[]>('SELECT id FROM admins WHERE LOWER(email)=LOWER(?) AND id<>? LIMIT 1', [newEmail, me.id]);
    if (dups[0]) {
      return NextResponse.json({ ok: false, error: 'Email tersebut sudah digunakan admin lain.' }, { status: 409 });
    }
    if (await isMemberEmail(newEmail)) {
      return NextResponse.json(
        { ok: false, error: 'Email ini sudah terdaftar sebagai akun Member. Satu email hanya bisa digunakan untuk satu peran.' },
        { status: 409 }
      );
    }
    const code = generateOtpCode();
    emailOtpStore.set(`admin-email:${me.id}:${newEmail}`, {
      code,
      email: newEmail,
      name: currentRow.username,
      expiresAt: Date.now() + OTP_TTL_MS,
      attempts: 0,
      createdAt: Date.now(),
    });
    const mail = await sendOtpEmail({ to: newEmail, name: `Admin ${currentRow.username}`, code });
    if (!mail.sent && mail.deliveryStatus === 'smtp_failed') {
      return NextResponse.json({ ok: false, error: `Gagal mengirim OTP: ${mail.error || 'SMTP error'}` }, { status: 500 });
    }
    return NextResponse.json({
      ok: true,
      maskedEmail: maskEmailAddress(newEmail),
      deliveryStatus: mail.deliveryStatus,
      ...(mail.deliveryStatus === 'simulation_mode' || process.env.OTP_SHOW_PREVIEW_CODE === 'true'
        ? { previewCode: code }
        : {}),
    });
  }

  const nextUsername = String(body.username ?? currentRow.username).trim();
  const nextEmail = normalizeEmail(body.email ?? currentRow.email);

  if (nextUsername.length < 3 || nextUsername.length > 60) {
    return NextResponse.json({ ok: false, error: 'Username harus 3–60 karakter.' }, { status: 400 });
  }
  if (!isValidEmail(nextEmail)) {
    return NextResponse.json({ ok: false, error: 'Email admin wajib diisi dengan format valid.' }, { status: 400 });
  }

  const emailChanged = nextEmail !== currentRow.email.toLowerCase();

  if (emailChanged) {
    if (await isMemberEmail(nextEmail)) {
      return NextResponse.json(
        { ok: false, error: 'Email ini sudah terdaftar sebagai akun Member. Satu email hanya bisa digunakan untuk satu peran.' },
        { status: 409 }
      );
    }
    const key = `admin-email:${me.id}:${nextEmail}`;
    const rec = emailOtpStore.get(key);
    const otp = String(body.emailOtp || '').replace(/\D/g, '');
    if (!rec || Date.now() > rec.expiresAt || rec.code !== otp) {
      return NextResponse.json({ ok: false, error: 'Kode OTP verifikasi email baru tidak valid atau kedaluwarsa.' }, { status: 400 });
    }
    emailOtpStore.delete(key);
  }

  const [dupUser] = await pool.query<AdminRow[]>(
    'SELECT id FROM admins WHERE (LOWER(username)=LOWER(?) OR LOWER(email)=LOWER(?)) AND id<>? LIMIT 1',
    [nextUsername, nextEmail, me.id]
  );
  if (dupUser[0]) {
    return NextResponse.json({ ok: false, error: 'Username atau email sudah digunakan admin lain.' }, { status: 409 });
  }

  await pool.query(
    'UPDATE admins SET username=?, email=? WHERE id=?',
    [nextUsername, nextEmail, me.id]
  );
  const [updated] = await pool.query<AdminRow[]>('SELECT * FROM admins WHERE id=? LIMIT 1', [me.id]);
  const updatedMe = adminRowToProfile(updated[0]);
  const accounts = updatedMe.role === 'superadmin' ? await listAllAdmins() : [updatedMe];
  return NextResponse.json({ ok: true, me: updatedMe, accounts });
}

/** SUPERADMIN ONLY: send OTP to new team admin's email and create passwordless OTP admin account. */
async function handlePOST(req: NextRequest) {
  const me = await getAdminSession(req);
  if (!me) return unauthorized();
  if (me.role !== 'superadmin') {
    return NextResponse.json({ ok: false, error: 'Hanya Superadmin yang dapat menambahkan admin baru.' }, { status: 403 });
  }

  const body = (await req.json().catch(() => ({}))) as {
    action?: 'request_add_otp' | 'create_admin';
    username?: string;
    email?: string;
    otp?: string;
  };
  const username = String(body.username || '').trim();
  const email = normalizeEmail(body.email || '');

  if (username.length < 3 || username.length > 60) {
    return NextResponse.json({ ok: false, error: 'Username admin baru harus 3–60 karakter.' }, { status: 400 });
  }
  if (!isValidEmail(email)) {
    return NextResponse.json({ ok: false, error: 'Email admin baru wajib diisi dengan format valid.' }, { status: 400 });
  }

  const pool = await db();
  const [dups] = await pool.query<AdminRow[]>(
    'SELECT id FROM admins WHERE LOWER(username)=LOWER(?) OR LOWER(email)=LOWER(?) LIMIT 1',
    [username, email]
  );
  if (dups[0]) {
    return NextResponse.json({ ok: false, error: 'Username atau email sudah terdaftar sebagai admin.' }, { status: 409 });
  }
  if (await isMemberEmail(email)) {
    return NextResponse.json(
      { ok: false, error: 'Email ini sudah terdaftar sebagai akun Member dan tidak dapat digunakan sebagai Admin.' },
      { status: 409 }
    );
  }

  const key = `admin-add:${me.id}:${email}`;

  if (body.action === 'request_add_otp') {
    const code = generateOtpCode();
    emailOtpStore.set(key, {
      code,
      email,
      name: username,
      expiresAt: Date.now() + OTP_TTL_MS,
      attempts: 0,
      createdAt: Date.now(),
    });
    const mail = await sendOtpEmail({ to: email, name: `Tim Admin (${username})`, code });
    if (!mail.sent && mail.deliveryStatus === 'smtp_failed') {
      return NextResponse.json({ ok: false, error: `Gagal mengirim OTP ke ${email}: ${mail.error || 'SMTP error'}` }, { status: 500 });
    }
    return NextResponse.json({
      ok: true,
      maskedEmail: maskEmailAddress(email),
      deliveryStatus: mail.deliveryStatus,
      ...(mail.deliveryStatus === 'simulation_mode' || process.env.OTP_SHOW_PREVIEW_CODE === 'true'
        ? { previewCode: code }
        : {}),
    });
  }

  const otp = String(body.otp || '').replace(/\D/g, '');
  const rec = emailOtpStore.get(key);
  if (!rec || Date.now() > rec.expiresAt || rec.code !== otp) {
    return NextResponse.json({ ok: false, error: 'Kode OTP verifikasi email admin baru tidak valid atau kedaluwarsa.' }, { status: 400 });
  }
  emailOtpStore.delete(key);

  // Store random placeholder hash to satisfy legacy NOT NULL column while keeping login OTP-only.
  const placeholderHash = hashPassword(crypto.randomBytes(24).toString('hex'));
  await pool.query<ResultSetHeader>(
    "INSERT INTO admins (username, email, password_hash, role, is_active, created_by) VALUES (?,?,?,'admin',1,?)",
    [username, email, placeholderHash, me.id]
  );
  return NextResponse.json({ ok: true, accounts: await listAllAdmins() });
}

/** SUPERADMIN ONLY: toggle active status of a team admin. */
async function handlePUT(req: NextRequest) {
  const me = await getAdminSession(req);
  if (!me) return unauthorized();
  if (me.role !== 'superadmin') {
    return NextResponse.json({ ok: false, error: 'Hanya Superadmin yang dapat mengubah akun admin lain.' }, { status: 403 });
  }
  const body = (await req.json().catch(() => ({}))) as {
    id?: number;
    isActive?: boolean;
  };
  const targetId = Number(body.id || 0);
  if (!targetId || targetId === me.id) {
    return NextResponse.json({ ok: false, error: 'Tidak dapat mengubah status akun Superadmin sendiri dari aksi ini.' }, { status: 400 });
  }
  const pool = await db();
  const [rows] = await pool.query<AdminRow[]>('SELECT * FROM admins WHERE id=? LIMIT 1', [targetId]);
  if (!rows[0] || rows[0].role === 'superadmin') {
    return NextResponse.json({ ok: false, error: 'Akun target tidak ditemukan atau merupakan Superadmin.' }, { status: 404 });
  }

  if (typeof body.isActive === 'boolean') {
    await pool.query('UPDATE admins SET is_active=? WHERE id=?', [body.isActive ? 1 : 0, targetId]);
  }
  return NextResponse.json({ ok: true, accounts: await listAllAdmins() });
}

/** SUPERADMIN ONLY: remove an assigned team admin. */
async function handleDELETE(req: NextRequest) {
  const me = await getAdminSession(req);
  if (!me) return unauthorized();
  if (me.role !== 'superadmin') {
    return NextResponse.json({ ok: false, error: 'Hanya Superadmin yang dapat menghapus akun admin.' }, { status: 403 });
  }
  const targetId = Number(req.nextUrl.searchParams.get('id') || 0);
  if (!targetId || targetId === me.id) {
    return NextResponse.json({ ok: false, error: 'Tidak dapat menghapus akun sendiri.' }, { status: 400 });
  }
  const pool = await db();
  const [rows] = await pool.query<AdminRow[]>('SELECT role FROM admins WHERE id=? LIMIT 1', [targetId]);
  if (!rows[0] || rows[0].role === 'superadmin') {
    return NextResponse.json({ ok: false, error: 'Akun Superadmin tidak bisa dihapus.' }, { status: 400 });
  }
  await pool.query('DELETE FROM admins WHERE id=?', [targetId]);
  return NextResponse.json({ ok: true, accounts: await listAllAdmins() });
}

export const GET = withLog('admin', handleGET);
export const PATCH = withLog('admin', handlePATCH);
export const POST = withLog('admin', handlePOST);
export const PUT = withLog('admin', handlePUT);
export const DELETE = withLog('admin', handleDELETE);

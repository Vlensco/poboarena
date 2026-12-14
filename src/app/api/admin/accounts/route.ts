import { NextRequest, NextResponse } from 'next/server';
import type { ResultSetHeader } from 'mysql2/promise';
import { db } from '@/lib/db';
import { adminRowToProfile, getAdminSession, maskEmailAddress, type AdminRow } from '@/lib/adminAuth';
import { sendOtpEmail } from '@/lib/mailer';
import { emailOtpStore, generateOtpCode, isValidEmail, normalizeEmail } from '@/lib/otpStore';
import { hashPassword, unauthorized, verifyPassword } from '@/lib/session';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const OTP_TTL_MS = 10 * 60 * 1000;

async function listAllAdmins() {
  const pool = await db();
  const [rows] = await pool.query<AdminRow[]>('SELECT * FROM admins ORDER BY role ASC, created_at ASC');
  return rows.map(adminRowToProfile);
}

/** Returns current admin profile + (if superadmin) all admin team accounts. */
export async function GET(req: NextRequest) {
  const me = await getAdminSession(req);
  if (!me) return unauthorized();
  const accounts = me.role === 'superadmin' ? await listAllAdmins() : [me];
  return NextResponse.json({ ok: true, me, accounts });
}

/** Self-service profile update: change username, email (OTP verified), or password. */
export async function PATCH(req: NextRequest) {
  const me = await getAdminSession(req);
  if (!me) return unauthorized();

  const body = (await req.json().catch(() => ({}))) as {
    action?: 'request_email_otp' | 'update_self';
    username?: string;
    email?: string;
    currentPassword?: string;
    newPassword?: string;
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
    if (!verifyPassword(String(body.currentPassword || ''), currentRow.password_hash)) {
      return NextResponse.json({ ok: false, error: 'Password saat ini salah.' }, { status: 401 });
    }
    const [dups] = await pool.query<AdminRow[]>('SELECT id FROM admins WHERE LOWER(email)=LOWER(?) AND id<>? LIMIT 1', [newEmail, me.id]);
    if (dups[0]) {
      return NextResponse.json({ ok: false, error: 'Email tersebut sudah digunakan admin lain.' }, { status: 409 });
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
  const newPassword = String(body.newPassword || '');
  const currentPassword = String(body.currentPassword || '');

  if (nextUsername.length < 3 || nextUsername.length > 60) {
    return NextResponse.json({ ok: false, error: 'Username harus 3–60 karakter.' }, { status: 400 });
  }
  if (!isValidEmail(nextEmail)) {
    return NextResponse.json({ ok: false, error: 'Email admin wajib diisi dengan format valid.' }, { status: 400 });
  }

  const emailChanged = nextEmail !== currentRow.email.toLowerCase();
  const passwordChanged = newPassword.length > 0;

  if (emailChanged || passwordChanged) {
    if (!verifyPassword(currentPassword, currentRow.password_hash)) {
      return NextResponse.json({ ok: false, error: 'Password saat ini wajib benar untuk mengubah email/password.' }, { status: 401 });
    }
  }
  if (passwordChanged && newPassword.length < 6) {
    return NextResponse.json({ ok: false, error: 'Password baru minimal 6 karakter.' }, { status: 400 });
  }
  if (emailChanged) {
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

  const nextHash = passwordChanged ? hashPassword(newPassword) : currentRow.password_hash;
  await pool.query(
    'UPDATE admins SET username=?, email=?, password_hash=? WHERE id=?',
    [nextUsername, nextEmail, nextHash, me.id]
  );
  const [updated] = await pool.query<AdminRow[]>('SELECT * FROM admins WHERE id=? LIMIT 1', [me.id]);
  const updatedMe = adminRowToProfile(updated[0]);
  const accounts = updatedMe.role === 'superadmin' ? await listAllAdmins() : [updatedMe];
  return NextResponse.json({ ok: true, me: updatedMe, accounts });
}

/** SUPERADMIN ONLY: send OTP to new team admin's email and create the admin account after OTP verification. */
export async function POST(req: NextRequest) {
  const me = await getAdminSession(req);
  if (!me) return unauthorized();
  if (me.role !== 'superadmin') {
    return NextResponse.json({ ok: false, error: 'Hanya Superadmin yang dapat menambahkan admin baru.' }, { status: 403 });
  }

  const body = (await req.json().catch(() => ({}))) as {
    action?: 'request_add_otp' | 'create_admin';
    username?: string;
    email?: string;
    password?: string;
    otp?: string;
  };
  const username = String(body.username || '').trim();
  const email = normalizeEmail(body.email || '');
  const password = String(body.password || '');

  if (username.length < 3 || username.length > 60) {
    return NextResponse.json({ ok: false, error: 'Username admin baru harus 3–60 karakter.' }, { status: 400 });
  }
  if (!isValidEmail(email)) {
    return NextResponse.json({ ok: false, error: 'Email admin baru wajib diisi dengan format valid.' }, { status: 400 });
  }
  if (password.length < 6) {
    return NextResponse.json({ ok: false, error: 'Password awal minimal 6 karakter.' }, { status: 400 });
  }

  const pool = await db();
  const [dups] = await pool.query<AdminRow[]>(
    'SELECT id FROM admins WHERE LOWER(username)=LOWER(?) OR LOWER(email)=LOWER(?) LIMIT 1',
    [username, email]
  );
  if (dups[0]) {
    return NextResponse.json({ ok: false, error: 'Username atau email sudah terdaftar sebagai admin.' }, { status: 409 });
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

  await pool.query<ResultSetHeader>(
    "INSERT INTO admins (username, email, password_hash, role, is_active, created_by) VALUES (?,?,?,'admin',1,?)",
    [username, email, hashPassword(password), me.id]
  );
  return NextResponse.json({ ok: true, accounts: await listAllAdmins() });
}

/** SUPERADMIN ONLY: toggle active status or reset another admin's password. */
export async function PUT(req: NextRequest) {
  const me = await getAdminSession(req);
  if (!me) return unauthorized();
  if (me.role !== 'superadmin') {
    return NextResponse.json({ ok: false, error: 'Hanya Superadmin yang dapat mengubah akun admin lain.' }, { status: 403 });
  }
  const body = (await req.json().catch(() => ({}))) as {
    id?: number;
    isActive?: boolean;
    newPassword?: string;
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
  if (body.newPassword && body.newPassword.length >= 6) {
    await pool.query('UPDATE admins SET password_hash=? WHERE id=?', [hashPassword(body.newPassword), targetId]);
  }
  return NextResponse.json({ ok: true, accounts: await listAllAdmins() });
}

/** SUPERADMIN ONLY: remove an assigned team admin. */
export async function DELETE(req: NextRequest) {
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

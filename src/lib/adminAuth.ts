import type { RowDataPacket } from 'mysql2/promise';
import type { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import { readSession } from '@/lib/session';
import type { AdminProfile, AdminRole } from '@/types';

export interface AdminRow extends RowDataPacket {
  id: number;
  username: string;
  email: string;
  password_hash: string;
  role: AdminRole;
  is_active: number;
  created_by: number | null;
  created_at: string;
}

export function adminRowToProfile(row: AdminRow): AdminProfile {
  return {
    id: Number(row.id),
    username: row.username,
    email: row.email,
    role: row.role === 'superadmin' ? 'superadmin' : 'admin',
    isActive: Boolean(row.is_active),
    createdAt: String(row.created_at || ''),
  };
}

export function maskEmailAddress(email: string): string {
  const [local, domain] = String(email || '').split('@');
  if (!local || !domain) return email;
  const visible = local.length <= 2 ? local[0] || '*' : `${local.slice(0, 2)}***`;
  return `${visible}@${domain}`;
}

/** Resolves the currently signed-in admin against the MySQL `admins` table (supports both numeric ID and legacy username cookies). */
export async function getAdminSession(req: NextRequest): Promise<AdminProfile | null> {
  const sub = readSession(req, 'admin');
  if (!sub) return null;
  const pool = await db();
  const isNumeric = /^\d+$/.test(sub);
  const [rows] = await pool.query<AdminRow[]>(
    isNumeric
      ? 'SELECT * FROM admins WHERE id=? AND is_active=1 LIMIT 1'
      : 'SELECT * FROM admins WHERE LOWER(username)=LOWER(?) AND is_active=1 LIMIT 1',
    [isNumeric ? Number(sub) : sub]
  );
  if (!rows[0]) return null;
  return adminRowToProfile(rows[0]);
}

/** True when `email` already belongs to any Admin / Superadmin account. */
export async function isAdminEmail(email: string): Promise<boolean> {
  const clean = String(email || '').trim().toLowerCase();
  if (!clean) return false;
  const pool = await db();
  const [rows] = await pool.query<RowDataPacket[]>(
    'SELECT 1 FROM admins WHERE LOWER(email)=LOWER(?) LIMIT 1',
    [clean]
  );
  return rows.length > 0;
}

/** True when `email` already belongs to any Member account. */
export async function isMemberEmail(email: string): Promise<boolean> {
  const clean = String(email || '').trim().toLowerCase();
  if (!clean) return false;
  const pool = await db();
  const [rows] = await pool.query<RowDataPacket[]>(
    'SELECT 1 FROM members WHERE LOWER(email)=LOWER(?) LIMIT 1',
    [clean]
  );
  return rows.length > 0;
}

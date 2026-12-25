import type { RowDataPacket } from 'mysql2/promise';
import { NextRequest, NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/adminAuth';
import { db } from '@/lib/db';
import { unauthorized } from '@/lib/session';
import { LOG_CATEGORIES } from '@/lib/logCategories';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const PAGE = 100;

/** Activity log for superadmins: filter by category, level, period and free text; paged by id. */
export async function GET(req: NextRequest) {
  const admin = await getAdminSession(req);
  if (admin?.role !== 'superadmin') return unauthorized();
  const sp = req.nextUrl.searchParams;
  const where: string[] = [];
  const args: unknown[] = [];

  const category = sp.get('category') || '';
  if (category in LOG_CATEGORIES) {
    where.push('l.category = ?');
    args.push(category);
  }
  const level = sp.get('level') || '';
  if (level === 'problems') where.push("l.level IN ('warn','error')");
  else if (['info', 'warn', 'error'].includes(level)) {
    where.push('l.level = ?');
    args.push(level);
  }
  const from = sp.get('from') || '';
  const to = sp.get('to') || '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(from)) {
    where.push('l.created_at >= ?');
    args.push(`${from} 00:00:00`);
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(to)) {
    where.push('l.created_at <= ?');
    args.push(`${to} 23:59:59.999`);
  }
  const q = (sp.get('q') || '').trim().slice(0, 100);
  if (q) {
    where.push('(l.message LIKE ? OR l.actor LIKE ? OR l.ip LIKE ? OR l.path LIKE ?)');
    const like = `%${q.replace(/[%_\\]/g, m => `\\${m}`)}%`;
    args.push(like, like, like, like);
  }
  const before = Number(sp.get('before'));
  if (before > 0) {
    where.push('l.id < ?');
    args.push(before);
  }

  // "admin #3" / "member #12" (from session cookies) are shown with the account's name.
  const [rows] = await (await db()).query<RowDataPacket[]>(
    `SELECT l.id, DATE_FORMAT(l.created_at, '%Y-%m-%d %H:%i:%s') AS at, l.category, l.level, l.message,
            COALESCE(a.username, CONCAT(m.name, ' <', m.email, '>'), l.actor) AS actor, l.ip, l.path, l.status, l.detail
       FROM activity_log l
       LEFT JOIN admins a ON l.actor REGEXP '^admin #[0-9]+$' AND a.id = CAST(SUBSTRING(l.actor, 8) AS UNSIGNED)
       LEFT JOIN members m ON l.actor REGEXP '^member #[0-9]+$' AND m.id = CAST(SUBSTRING(l.actor, 9) AS UNSIGNED)
      ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
      ORDER BY l.id DESC
      LIMIT ${PAGE + 1}`,
    args
  );
  const more = rows.length > PAGE;
  const logs = rows.slice(0, PAGE).map(r => ({ ...r, detail: typeof r.detail === 'string' ? JSON.parse(r.detail) : r.detail }));
  return NextResponse.json({ ok: true, logs, more, categories: LOG_CATEGORIES });
}

import { NextRequest, NextResponse } from 'next/server';
import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { db } from '@/lib/db';
import { getAdminSession } from '@/lib/adminAuth';
import { unauthorized } from '@/lib/session';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const admin = await getAdminSession(req);
  if (!admin) return unauthorized();
  const body = (await req.json().catch(() => ({}))) as { code?: string; eventId?: string };
  const code = String(body.code || '').trim().toUpperCase();
  const eventId = String(body.eventId || '');
  if (!code) return NextResponse.json({ ok: false, result: 'invalid', message: 'Kode kosong' }, { status: 400 });

  const pool = await db();
  // Single atomic update: only the first scan of a valid, confirmed ticket for an open/live event can succeed.
  const [upd] = await pool.query<ResultSetHeader>(
    `UPDATE registrations r
     JOIN events e ON e.id = r.event_id
     SET r.checked_in_at=NOW(), r.checked_in_by=?
     WHERE r.ticket_code=? AND r.status='confirmed' AND r.checked_in_at IS NULL
       AND e.status IN ('open', 'live') AND (?='' OR r.event_id=?)`,
    [admin.username, code, eventId, eventId]
  );

  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT r.id, r.event_id, r.status, r.position, r.checked_in_at, r.checked_in_by,
            m.name, m.email, m.wa, m.avatar_url, e.title, e.status AS event_status
     FROM registrations r JOIN members m ON m.id=r.member_id JOIN events e ON e.id=r.event_id
     WHERE r.ticket_code=?`,
    [code]
  );
  const r = rows[0];
  const member = r && {
    name: r.name,
    email: r.email,
    wa: r.wa,
    avatarUrl: r.avatar_url || undefined,
    position: r.position,
    eventTitle: r.title,
    checkedInAt: r.checked_in_at,
  };

  if (upd.affectedRows === 1) {
    return NextResponse.json({
      ok: true,
      result: 'success',
      message: 'Check-in berhasil — QR Code otomatis nonaktif (EXPIRED).',
      member,
    });
  }
  if (!r) return NextResponse.json({ ok: false, result: 'invalid', message: 'QR tidak dikenal / tiket tidak valid' });
  if (eventId && r.event_id !== eventId) {
    return NextResponse.json({ ok: false, result: 'wrong_event', message: `Tiket ini untuk event lain: ${r.title}`, member });
  }
  if (r.event_status === 'completed' || r.event_status === 'closed') {
    return NextResponse.json({
      ok: false,
      result: 'expired',
      message: `QR EXPIRED — Event "${r.title}" sudah ditutup / selesai.`,
      member,
    });
  }
  if (r.checked_in_at) {
    return NextResponse.json({
      ok: false, result: 'already', member,
      message: `QR EXPIRED / INVALID — Sudah check-in ${String(r.checked_in_at).slice(0, 16)} oleh ${r.checked_in_by}`,
    });
  }
  return NextResponse.json({
    ok: false, result: 'not_eligible', member,
    message: r.status === 'waiting' ? 'Masih di Waiting List, belum dapat slot' : 'Pendaftaran dibatalkan',
  });
}

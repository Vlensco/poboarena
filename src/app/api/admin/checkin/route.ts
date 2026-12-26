import { NextRequest, NextResponse } from 'next/server';
import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { db } from '@/lib/db';
import { getAdminSession } from '@/lib/adminAuth';
import { extractTicketCode } from '@/lib/capacity';
import { unauthorized } from '@/lib/session';
import { withLog } from '@/lib/activityLog';
import { extractMemberCode } from '@/lib/memberCode';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function handlePOST(req: NextRequest) {
  const admin = await getAdminSession(req);
  if (!admin) return unauthorized();
  const body = (await req.json().catch(() => ({}))) as { code?: string; eventId?: string };
  const eventId = String(body.eventId || '');
  const pool = await db();

  // A member ID (POBO-NF123) stands in for that member's ticket to the event being scanned.
  const memberCode = extractMemberCode(String(body.code || ''));
  let code = '';
  if (memberCode) {
    const [mem] = await pool.query<RowDataPacket[]>(
      'SELECT id, name, email, wa, avatar_url, member_code, verified_at FROM members WHERE member_code=?',
      [memberCode]
    );
    const m = mem[0];
    if (!m) {
      return NextResponse.json({ ok: false, result: 'invalid', code: memberCode, message: `ID member "${memberCode}" tidak terdaftar.` });
    }
    // Scanned in person by an admin: the member counts as verified from now on.
    await pool.query('UPDATE members SET verified_at=NOW(), verified_by=? WHERE id=? AND verified_at IS NULL', [admin.username, m.id]);
    const [reg] = await pool.query<RowDataPacket[]>('SELECT ticket_code FROM registrations WHERE member_id=? AND event_id=?', [m.id, eventId]);
    if (!reg[0]) {
      return NextResponse.json({
        ok: false,
        result: 'not_eligible',
        code: memberCode,
        message: eventId
          ? `Member terverifikasi, tapi ${m.name} belum terdaftar di event ini.`
          : 'Member terverifikasi. Pilih event dulu untuk check-in.',
        member: { name: m.name, email: m.email, wa: m.wa, avatarUrl: m.avatar_url || undefined, memberCode: m.member_code, position: '', eventTitle: '', checkedInAt: null },
      });
    }
    code = String(reg[0].ticket_code);
  } else {
    code = extractTicketCode(String(body.code || ''));
  }
  if (!code) {
    return NextResponse.json({ ok: false, result: 'invalid', message: 'Kode tiket kosong.' }, { status: 400 });
  }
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
    `SELECT r.id, r.event_id, r.member_id, r.status, r.position, r.checked_in_at, r.checked_in_by,
            m.name, m.email, m.wa, m.avatar_url, m.member_code, e.title, e.status AS event_status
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
    memberCode: r.member_code || undefined,
    position: r.position,
    eventTitle: r.title,
    checkedInAt: r.checked_in_at,
  };

  if (upd.affectedRows === 1) {
    // Checked in at the door counts as verified too, whichever QR they showed.
    await pool.query('UPDATE members SET verified_at=NOW(), verified_by=? WHERE id=? AND verified_at IS NULL', [admin.username, r.member_id]);
    return NextResponse.json({
      ok: true,
      result: 'success',
      code,
      message: 'Check-in berhasil! Peserta diizinkan masuk dan QR otomatis dinonaktifkan.',
      member,
    });
  }
  if (!r) {
    return NextResponse.json({
      ok: false,
      result: 'invalid',
      code,
      message: `QR tidak dikenal! Kode "${code}" tidak terdaftar di sistem.`,
    });
  }
  if (eventId && r.event_id !== eventId) {
    return NextResponse.json({
      ok: false,
      result: 'wrong_event',
      code,
      message: `Salah Event! Tiket ini milik event lain: "${r.title}".`,
      member,
    });
  }
  if (r.event_status === 'completed' || r.event_status === 'closed') {
    return NextResponse.json({
      ok: false,
      result: 'expired',
      code,
      message: `Event Sudah Ditutup / Selesai — QR untuk "${r.title}" tidak berlaku lagi.`,
      member,
    });
  }
  if (r.checked_in_at) {
    return NextResponse.json({
      ok: false,
      result: 'already',
      code,
      member,
      message: `QR Sudah Pernah Di-scan! Check-in tercatat ${String(r.checked_in_at).slice(0, 16)} oleh ${r.checked_in_by || 'admin'}.`,
    });
  }
  return NextResponse.json({
    ok: false,
    result: 'not_eligible',
    code,
    member,
    message: r.status === 'waiting' ? 'Tiket tidak aktif (antrean lama).' : 'Pendaftaran tiket ini telah dibatalkan.',
  });
}

export const POST = withLog('event', handlePOST);

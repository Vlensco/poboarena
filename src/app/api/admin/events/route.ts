import { NextRequest, NextResponse } from 'next/server';
import type { RowDataPacket } from 'mysql2/promise';
import { db, saveEvent } from '@/lib/db';
import { registrationIdFromPlayerId } from '@/lib/repo';
import { readSession, unauthorized } from '@/lib/session';
import type { MatchdayEvent, Player } from '@/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Create or update an event. Player stats/status edits inside confirmed/waiting are written back to registrations. */
export async function POST(req: NextRequest) {
  if (!readSession(req, 'admin')) return unauthorized();
  const { event } = (await req.json().catch(() => ({}))) as { event?: MatchdayEvent };
  if (!event?.id || !event.title) {
    return NextResponse.json({ ok: false, error: 'Data event tidak lengkap' }, { status: 400 });
  }
  await saveEvent(event);
  const pool = await db();
  const lists: [Player[] | undefined, 'confirmed' | 'waiting'][] = [[event.confirmed, 'confirmed'], [event.waiting, 'waiting']];
  for (const [players, status] of lists) {
    for (const p of players || []) {
      const regId = registrationIdFromPlayerId(p.id);
      if (!regId) continue; // demo players that only exist in the browser
      await pool.query(
        "UPDATE registrations SET status=?, position=?, player_data=? WHERE id=? AND event_id=? AND status<>'cancelled'",
        [status, p.position, JSON.stringify({ jerseyNumber: p.jerseyNumber, goals: p.goals ?? 0, assists: p.assists ?? 0 }), regId, event.id]
      );
    }
  }
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  if (!readSession(req, 'admin')) return unauthorized();
  const id = req.nextUrl.searchParams.get('id') || '';
  const pool = await db();
  const [rows] = await pool.query<RowDataPacket[]>(
    "SELECT COUNT(*) AS n FROM registrations WHERE event_id=? AND status<>'cancelled'",
    [id]
  );
  if (Number(rows[0].n) > 0) {
    return NextResponse.json(
      { ok: false, error: `Event masih punya ${rows[0].n} pendaftar aktif. Ubah status event ke Closed/Completed saja.` },
      { status: 409 }
    );
  }
  await pool.query('DELETE FROM events WHERE id=?', [id]);
  return NextResponse.json({ ok: true });
}

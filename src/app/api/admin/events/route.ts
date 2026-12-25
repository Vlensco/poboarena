import { NextRequest, NextResponse } from 'next/server';
import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { db, saveEvent } from '@/lib/db';
import { getAdminSession } from '@/lib/adminAuth';
import { registrationIdFromPlayerId } from '@/lib/repo';
import { unauthorized } from '@/lib/session';
import type { MatchdayEvent, Player } from '@/types';
import { withLog } from '@/lib/activityLog';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Create or update an event. Player stats/status edits inside confirmed/waiting are written back to registrations. */
async function handlePOST(req: NextRequest) {
  if (!(await getAdminSession(req))) return unauthorized();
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

async function handleDELETE(req: NextRequest) {
  if (!(await getAdminSession(req))) return unauthorized();
  const id = (req.nextUrl.searchParams.get('id') || '').trim();
  const force = req.nextUrl.searchParams.get('force') === 'true';
  if (!id) {
    return NextResponse.json({ ok: false, error: 'ID event tidak valid.' }, { status: 400 });
  }

  const pool = await db();
  const [rows] = await pool.query<RowDataPacket[]>(
    "SELECT COUNT(*) AS n FROM registrations WHERE event_id=? AND status<>'cancelled'",
    [id]
  );
  const activeCount = Number(rows[0]?.n || 0);
  if (activeCount > 0 && !force) {
    return NextResponse.json(
      {
        ok: false,
        hasActiveRegistrations: true,
        activeCount,
        error: `Event masih memiliki ${activeCount} pendaftar aktif.`,
      },
      { status: 409 }
    );
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query('DELETE FROM registrations WHERE event_id=?', [id]);
    await conn.query('DELETE FROM event_teams WHERE event_id=?', [id]);
    await conn.query('DELETE FROM payments WHERE event_id=?', [id]);
    const [res] = await conn.query<ResultSetHeader>('DELETE FROM events WHERE id=?', [id]);
    await conn.commit();
    if (res.affectedRows === 0) {
      return NextResponse.json({ ok: false, error: 'Event tidak ditemukan di database.' }, { status: 404 });
    }
    return NextResponse.json({ ok: true, deletedId: id });
  } catch (err) {
    await conn.rollback();
    console.error('[DELETE /api/admin/events]', err);
    return NextResponse.json({ ok: false, error: 'Gagal menghapus event dari database.' }, { status: 500 });
  } finally {
    conn.release();
  }
}

export const POST = withLog('event', handlePOST);
export const DELETE = withLog('event', handleDELETE);

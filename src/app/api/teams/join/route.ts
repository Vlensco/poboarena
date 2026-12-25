import { NextRequest, NextResponse } from 'next/server';
import type { RowDataPacket } from 'mysql2/promise';
import { db } from '@/lib/db';
import { isTeamTournament } from '@/lib/capacity';
import { getMemberState } from '@/lib/repo';
import { newTicketCode, readSession, unauthorized } from '@/lib/session';
import type { MatchdayEvent, Position } from '@/types';
import { withLog } from '@/lib/activityLog';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const POSITIONS: Position[] = ['FORWARD', 'MIDFIELD', 'BACK', 'GK'];

/** Looks up team invite code details so invitees see team name, captain, and remaining slots before joining. */
async function handleGET(req: NextRequest) {
  const code = (req.nextUrl.searchParams.get('code') || '').trim().toUpperCase();
  if (!code) {
    return NextResponse.json({ ok: false, error: 'Kode invite wajib diisi.' }, { status: 400 });
  }

  const pool = await db();
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT et.id, et.event_id, et.team_key, et.name, et.captain_member_id, et.status,
            m.name AS captain_name, e.title AS event_title, e.country AS event_country, e.data AS event_data
     FROM event_teams et
     JOIN members m ON m.id = et.captain_member_id
     JOIN events e ON e.id = et.event_id
     WHERE et.invite_code = ?`,
    [code]
  );

  const row = rows[0];
  if (!row || row.status !== 'paid') {
    return NextResponse.json({ ok: false, error: 'Link / kode invite tim tidak ditemukan atau belum aktif.' }, { status: 404 });
  }

  const evt = (typeof row.event_data === 'string' ? JSON.parse(row.event_data) : row.event_data) as MatchdayEvent;
  const maxOutfield = evt.maxPlayersPerTeam ?? 7;
  const maxGk = evt.maxGkPerTeam ?? 1;

  const [countRows] = await pool.query<RowDataPacket[]>(
    "SELECT position, COUNT(*) AS n FROM registrations WHERE team_id = ? AND status = 'confirmed' GROUP BY position",
    [row.id]
  );
  let gkCount = 0;
  let outfieldCount = 0;
  for (const c of countRows) {
    if (c.position === 'GK') gkCount += Number(c.n);
    else outfieldCount += Number(c.n);
  }
  const playerCount = gkCount + outfieldCount;
  const maxTotal = maxOutfield + maxGk;

  return NextResponse.json({
    ok: true,
    team: {
      id: Number(row.id),
      eventId: row.event_id,
      eventTitle: row.event_title,
      eventCountry: row.event_country || 'id',
      teamKey: row.team_key,
      name: row.name,
      captainMemberId: Number(row.captain_member_id),
      captainName: row.captain_name,
      playerCount,
      gkCount,
      outfieldCount,
      maxPlayers: maxOutfield,
      maxGk,
      isFull: playerCount >= maxTotal,
    },
  });
}

/** Joins a logged-in member to a paid team using the captain's invite code (no additional payment needed). */
async function handlePOST(req: NextRequest) {
  const memberId = Number(readSession(req, 'member'));
  if (!memberId) return unauthorized('Semua pemain wajib login akun POBO untuk bergabung ke tim.');

  const body = (await req.json().catch(() => ({}))) as { inviteCode?: string; position?: string };
  const code = String(body.inviteCode || '').trim().toUpperCase();
  if (!code) {
    return NextResponse.json({ ok: false, error: 'Kode invite tim wajib diisi.' }, { status: 400 });
  }
  const position: Position = POSITIONS.includes(body.position as Position) ? (body.position as Position) : 'FORWARD';

  const conn = await (await db()).getConnection();
  let teamName = '';
  let eventId = '';
  try {
    await conn.beginTransaction();

    const [tRows] = await conn.query<RowDataPacket[]>(
      `SELECT et.id, et.event_id, et.name, et.status, e.status AS event_status, e.data AS event_data
       FROM event_teams et
       JOIN events e ON e.id = et.event_id
       WHERE et.invite_code = ? FOR UPDATE`,
      [code]
    );
    const team = tRows[0];
    if (!team || team.status !== 'paid') {
      await conn.rollback();
      return NextResponse.json({ ok: false, error: 'Kode invite tim tidak valid atau belum aktif.' }, { status: 404 });
    }
    teamName = String(team.name);
    eventId = String(team.event_id);

    const evt = (typeof team.event_data === 'string' ? JSON.parse(team.event_data) : team.event_data) as MatchdayEvent;
    if (team.event_status !== 'open') {
      await conn.rollback();
      return NextResponse.json({ ok: false, error: 'Pendaftaran event ini sudah ditutup.' }, { status: 409 });
    }
    if (!isTeamTournament(evt)) {
      await conn.rollback();
      return NextResponse.json({ ok: false, error: 'Event ini bukan turnamen pendaftaran tim.' }, { status: 400 });
    }

    const [existing] = await conn.query<RowDataPacket[]>(
      'SELECT id, status, team_id FROM registrations WHERE event_id = ? AND member_id = ?',
      [eventId, memberId]
    );
    if (existing[0] && existing[0].status !== 'cancelled') {
      await conn.rollback();
      return NextResponse.json({ ok: false, error: 'Akun kamu sudah terdaftar pada event ini.' }, { status: 409 });
    }

    const maxOutfield = evt.maxPlayersPerTeam ?? 7;
    const maxGk = evt.maxGkPerTeam ?? 1;
    const [countRows] = await conn.query<RowDataPacket[]>(
      "SELECT position, COUNT(*) AS n FROM registrations WHERE team_id = ? AND status = 'confirmed' GROUP BY position",
      [team.id]
    );
    let gkCount = 0;
    let outfieldCount = 0;
    for (const c of countRows) {
      if (c.position === 'GK') gkCount += Number(c.n);
      else outfieldCount += Number(c.n);
    }

    if (gkCount + outfieldCount >= maxOutfield + maxGk) {
      await conn.rollback();
      return NextResponse.json({ ok: false, error: `Skuad "${teamName}" sudah penuh.` }, { status: 409 });
    }
    if (position === 'GK') {
      if (maxGk <= 0) {
        await conn.rollback();
        return NextResponse.json({ ok: false, error: 'Tim ini tidak membuka slot GK.' }, { status: 409 });
      }
      if (gkCount >= maxGk) {
        await conn.rollback();
        return NextResponse.json({ ok: false, error: `Slot GK di "${teamName}" sudah penuh (${gkCount}/${maxGk}). Pilih posisi outfield.` }, { status: 409 });
      }
    } else if (outfieldCount >= maxOutfield) {
      await conn.rollback();
      return NextResponse.json({ ok: false, error: `Slot pemain outfield di "${teamName}" sudah penuh (${outfieldCount}/${maxOutfield}).` }, { status: 409 });
    }

    if (existing[0]) {
      await conn.query(
        "UPDATE registrations SET team_id=?, position=?, status='confirmed', order_id=NULL, checked_in_at=NULL, checked_in_by=NULL, created_at=NOW() WHERE id=?",
        [team.id, position, existing[0].id]
      );
    } else {
      await conn.query(
        "INSERT INTO registrations (event_id, member_id, team_id, order_id, position, status, ticket_code) VALUES (?,?,?,NULL,?,'confirmed',?)",
        [eventId, memberId, team.id, position, newTicketCode()]
      );
    }

    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }

  return NextResponse.json({
    ok: true,
    eventId,
    teamName,
    member: await getMemberState(memberId),
  });
}

export const GET = withLog('event', handleGET);
export const POST = withLog('event', handlePOST);

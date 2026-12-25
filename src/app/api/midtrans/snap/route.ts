import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import type { RowDataPacket } from 'mysql2/promise';
import { db, getEventRow } from '@/lib/db';
import { isEventCompletelyFull, isSeminarEvent, isTeamTournament, POSITION_LABEL, serverCapacity } from '@/lib/capacity';
import type { Position } from '@/types';
import { createSnapTransaction, getMidtransConfigSummary, type MidtransPaymentPreference } from '@/lib/midtrans';
import { getMemberState, settlePayment, type MemberRow } from '@/lib/repo';
import { readSession, unauthorized } from '@/lib/session';
import { withLog } from '@/lib/activityLog';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const POSITIONS = ['FORWARD', 'MIDFIELD', 'BACK', 'GK'];
const METHODS: MidtransPaymentPreference[] = ['qris', 'va', 'ewallet', 'cc'];

/** Starts checkout for the logged-in member. Price and title come from the DB, never from the client. */
async function handlePOST(req: NextRequest) {
  const memberId = Number(readSession(req, 'member'));
  if (!memberId) return unauthorized('Silakan login dulu.');

  const body = (await req.json().catch(() => ({}))) as {
    eventId?: string;
    position?: string;
    teamName?: string;
    paymentMethod?: string;
  };
  const paymentMethod = METHODS.includes(body.paymentMethod as MidtransPaymentPreference)
    ? (body.paymentMethod as MidtransPaymentPreference)
    : undefined;
  const event = await getEventRow(String(body.eventId || ''));
  if (!event) return NextResponse.json({ ok: false, error: 'Event tidak ditemukan' }, { status: 404 });
  if (event.status !== 'open') {
    return NextResponse.json({ ok: false, error: 'Pendaftaran event ini sudah ditutup.' }, { status: 409 });
  }
  const position = (POSITIONS.includes(String(body.position)) ? String(body.position) : 'FORWARD') as Position;

  const pool = await db();
  const [already] = await pool.query<RowDataPacket[]>(
    "SELECT id FROM registrations WHERE event_id=? AND member_id=? AND status<>'cancelled'",
    [event.id, memberId]
  );
  if (already[0]) return NextResponse.json({ ok: false, error: 'Kamu sudah terdaftar di event ini.' }, { status: 409 });

  const teamTournament = isTeamTournament(event);
  if (!teamTournament) {
    const [posRows] = await pool.query<RowDataPacket[]>(
      "SELECT position, COUNT(*) AS n FROM registrations WHERE event_id=? AND status='confirmed' GROUP BY position",
      [event.id]
    );
    const counts: Record<Position, number> = { GK: 0, BACK: 0, MIDFIELD: 0, FORWARD: 0 };
    for (const r of posRows) counts[r.position as Position] = Number(r.n);
    if (serverCapacity(event, counts, position)) {
      const errMsg =
        isSeminarEvent(event) || isEventCompletelyFull(event, counts)
          ? 'Kuota event ini sudah penuh. Tidak dapat mendaftar.'
          : `Kuota posisi ${POSITION_LABEL[position]} sudah habis. Silakan pilih posisi lain yang masih tersedia.`;
      return NextResponse.json({ ok: false, error: errMsg }, { status: 409 });
    }
  }
  const cleanTeamName = String(body.teamName || '').trim();
  if (teamTournament) {
    if (cleanTeamName.length < 2 || cleanTeamName.length > 60) {
      return NextResponse.json(
        { ok: false, error: 'Nama tim wajib diisi (2–60 karakter) untuk mendaftarkan tim.' },
        { status: 400 }
      );
    }
    const [paidTeams] = await pool.query<RowDataPacket[]>(
      "SELECT name FROM event_teams WHERE event_id=? AND status='paid'",
      [event.id]
    );
    const maxTeams = Math.min(8, Math.max(2, event.maxTeams ?? 4));
    if (paidTeams.length >= maxTeams) {
      return NextResponse.json({ ok: false, error: 'Kuota tim untuk turnamen ini sudah penuh.' }, { status: 409 });
    }
    if (paidTeams.some(t => String(t.name).trim().toLowerCase() === cleanTeamName.toLowerCase())) {
      return NextResponse.json({ ok: false, error: 'Nama tim sudah digunakan. Gunakan nama lain.' }, { status: 409 });
    }
  }

  const [mRows] = await pool.query<MemberRow[]>('SELECT * FROM members WHERE id=?', [memberId]);
  const member = mRows[0];
  if (!member) return unauthorized('Akun tidak ditemukan, login ulang.');

  const currency = event.currency || 'IDR';
  const amount = Math.round(event.price || 0);
  const orderId = `PB-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  const midtrans = getMidtransConfigSummary();
  // Midtrans only charges IDR; SG/MY events (and free events) are recorded as simulated test payments.
  const simulate = currency !== 'IDR' || amount < 1000 || !midtrans.configured;
  if (simulate && process.env.ALLOW_SIMULATED_PAYMENT !== 'true') {
    return NextResponse.json({ ok: false, error: 'Metode pembayaran untuk event ini belum tersedia.' }, { status: 503 });
  }

  await pool.query(
    'INSERT INTO payments (order_id, event_id, member_id, position, team_name, amount, currency, method) VALUES (?,?,?,?,?,?,?,?)',
    [orderId, event.id, memberId, position, teamTournament ? cleanTeamName : null, amount, currency, simulate ? 'SIMULATED' : null]
  );

  if (simulate) {
    try {
      await settlePayment(orderId, true);
      return NextResponse.json({ ok: true, simulated: true, orderId, member: await getMemberState(memberId) });
    } catch (err) {
      await pool.query("UPDATE payments SET status='FAILED' WHERE order_id=?", [orderId]);
      const message = err instanceof Error ? err.message : 'Kuota event sudah penuh.';
      return NextResponse.json({ ok: false, error: message }, { status: 409 });
    }
  }

  try {
    const result = await createSnapTransaction({
      orderId,
      grossAmount: amount,
      eventTitle: teamTournament ? `${event.title} (${cleanTeamName})` : event.title,
      customerName: member.name,
      customerEmail: member.email,
      customerPhone: member.wa || '08123456789',
      paymentMethod,
    });
    return NextResponse.json({ ok: true, orderId, token: result.token, redirectUrl: result.redirectUrl });
  } catch (err) {
    await pool.query("UPDATE payments SET status='FAILED' WHERE order_id=?", [orderId]);
    const message = err instanceof Error ? err.message : 'Gagal membuat transaksi Midtrans Snap.';
    return NextResponse.json({ ok: false, error: message }, { status: 502 });
  }
}

export const POST = withLog('payment', handlePOST);

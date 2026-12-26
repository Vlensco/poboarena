import type { PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { assignMemberCode, db } from '@/lib/db';
import { newTeamInviteCode, newTicketCode } from '@/lib/session';
import { getMidtransConfigSummary } from '@/lib/midtrans';
import { isEventCompletelyFull, isSeminarEvent, isTeamTournament, POSITION_LABEL, serverCapacity } from '@/lib/capacity';
import { computePlayerStats, DEFAULT_POINTS } from '@/lib/points';
import { sanitizeCms, type CmsConfig } from '@/lib/cms';
import { createEmptyTeams } from '@/data/initialData';
import { ALL_TEAM_KEYS, type EventTeamInfo, type LeaderboardRow, type MatchdayEvent, type MemberState, type Player, type PointsConfig, type Position, type TeamKey, type TicketInfo, type UserAccount } from '@/types';

export interface MemberRow extends RowDataPacket {
  id: number;
  name: string;
  email: string;
  wa: string;
  birth_year: number;
  birth_date: string | null;
  position: Position;
  shirt_size: string;
  address: string;
  password_hash: string | null;
  auth_provider: 'manual' | 'google';
  avatar_url: string | null;
  member_code: string | null;
  verified_at: string | null;
  created_at: string;
}

export function memberToAccount(m: MemberRow, joinedEventIds: string[] = []): UserAccount {
  return {
    id: `mem-${m.id}`,
    name: m.name,
    email: m.email,
    authProvider: m.auth_provider,
    wa: m.wa,
    year: m.birth_year,
    birthDate: m.birth_date || undefined,
    position: m.position,
    shirtSize: m.shirt_size || undefined,
    address: m.address,
    avatarUrl: m.avatar_url || undefined,
    memberCode: m.member_code || undefined,
    verifiedAt: m.verified_at || undefined,
    registeredAt: m.created_at,
    joinedEventIds,
  };
}

function maskWa(wa: string): string {
  return wa.length > 6 ? `${wa.slice(0, 4)}****${wa.slice(-2)}` : '****';
}

/** All events with players and registered teams filled from MySQL. Public callers get masked contact data. */
export async function listEvents(full: boolean): Promise<MatchdayEvent[]> {
  const pool = await db();
  const [evRows] = await pool.query<RowDataPacket[]>(
    full ? 'SELECT data FROM events ORDER BY created_at' : "SELECT data FROM events WHERE status<>'draft' ORDER BY created_at"
  );
  const [teamRows] = await pool.query<RowDataPacket[]>(
    `SELECT et.id, et.event_id, et.team_key, et.name, et.captain_member_id, et.invite_code, et.status, m.name AS captain_name
     FROM event_teams et JOIN members m ON m.id = et.captain_member_id
     WHERE et.status = 'paid' ORDER BY et.created_at, et.id`
  );
  const [regRows] = await pool.query<RowDataPacket[]>(
    `SELECT r.id, r.event_id, r.team_id, r.position, r.status, r.order_id, r.player_data, r.created_at,
            m.name, m.email, m.wa, m.birth_year, m.address, m.avatar_url, m.shirt_size, p.amount
     FROM registrations r JOIN members m ON m.id = r.member_id
     LEFT JOIN payments p ON p.order_id = r.order_id
     WHERE r.status IN ('confirmed','waiting') ORDER BY r.created_at, r.id`
  );
  const byEvent = new Map<string, { confirmed: Player[]; waiting: Player[] }>();
  const playersByTeamId = new Map<number, Player[]>();
  for (const r of regRows) {
    const extra = (typeof r.player_data === 'string' ? JSON.parse(r.player_data) : r.player_data) || {};
    const player: Player = {
      ...extra,
      id: `reg-${r.id}`,
      name: r.name,
      email: full ? r.email : undefined,
      year: r.birth_year,
      position: r.position,
      wa: full ? r.wa : maskWa(r.wa),
      address: r.address,
      avatarUrl: r.avatar_url || undefined,
      shirtSize: full ? (r.shirt_size || undefined) : undefined,
      registeredAt: String(r.created_at).slice(11, 16),
      paidAmount: full ? Number(r.amount || 0) : 0,
      orderId: full ? r.order_id || '' : '',
    };
    const bucket = byEvent.get(r.event_id) || { confirmed: [], waiting: [] };
    bucket[r.status === 'waiting' ? 'waiting' : 'confirmed'].push(player);
    byEvent.set(r.event_id, bucket);
    if (r.status === 'confirmed' && r.team_id) {
      const tid = Number(r.team_id);
      const list = playersByTeamId.get(tid) || [];
      list.push(player);
      playersByTeamId.set(tid, list);
    }
  }
  const teamsByEvent = new Map<string, RowDataPacket[]>();
  for (const et of teamRows) {
    const list = teamsByEvent.get(et.event_id) || [];
    list.push(et);
    teamsByEvent.set(et.event_id, list);
  }
  return evRows.map(row => {
    const evt = (typeof row.data === 'string' ? JSON.parse(row.data) : row.data) as MatchdayEvent;
    const players = byEvent.get(evt.id) || { confirmed: [], waiting: [] };
    const evTeams = teamsByEvent.get(evt.id) || [];
    const maxPlayersPerTeam = evt.maxPlayersPerTeam ?? 7;
    const maxGkPerTeam = evt.maxGkPerTeam ?? 1;
    const registeredTeams: EventTeamInfo[] = evTeams.map(et => {
      const members = playersByTeamId.get(Number(et.id)) || [];
      const gkCount = members.filter(m => m.position === 'GK').length;
      return {
        id: Number(et.id),
        eventId: et.event_id,
        teamKey: et.team_key as TeamKey,
        name: et.name,
        captainMemberId: Number(et.captain_member_id),
        captainName: et.captain_name,
        inviteCode: full ? et.invite_code : undefined,
        playerCount: members.length,
        gkCount,
        outfieldCount: members.length - gkCount,
        maxPlayers: maxPlayersPerTeam,
        maxGk: maxGkPerTeam,
        status: et.status,
      };
    });
    if (isTeamTournament(evt)) {
      const builtTeams = createEmptyTeams();
      for (const et of evTeams) {
        const key = et.team_key as TeamKey;
        if (!builtTeams[key]) continue;
        const members = playersByTeamId.get(Number(et.id)) || [];
        const gk = members.find(m => m.position === 'GK') || null;
        const outfield = gk ? members.filter(m => m.id !== gk.id) : members;
        builtTeams[key] = {
          ...builtTeams[key],
          name: et.name,
          captain: et.captain_name,
          secondCaptain: outfield[0]?.name || 'Not Assigned',
          gk,
          outfield,
        };
      }
      return { ...evt, ...players, registeredTeams, teams: builtTeams };
    }
    return { ...evt, ...players, registeredTeams };
  });
}

export function registrationIdFromPlayerId(playerId: string): number | null {
  const m = /^reg-(\d+)$/.exec(playerId);
  return m ? Number(m[1]) : null;
}

/** Decides confirmed vs waiting (or creates a team for team_tournament) under a row lock, then creates/revives registration. */
async function ensureRegistration(
  conn: PoolConnection,
  pay: { order_id: string; event_id: string; member_id: number; position: Position; team_name?: string | null }
): Promise<void> {
  const [evRows] = await conn.query<RowDataPacket[]>('SELECT data FROM events WHERE id=? FOR UPDATE', [pay.event_id]);
  if (!evRows[0]) throw new Error('Event tidak ditemukan');
  const evt = (typeof evRows[0].data === 'string' ? JSON.parse(evRows[0].data) : evRows[0].data) as MatchdayEvent;

  const [existing] = await conn.query<RowDataPacket[]>(
    'SELECT id, status FROM registrations WHERE event_id=? AND member_id=?',
    [pay.event_id, pay.member_id]
  );
  if (existing[0] && existing[0].status !== 'cancelled') return; // already in; payment kept for refund review

  let teamId: number | null = null;
  let status: 'confirmed' | 'waiting' = 'confirmed';

  if (isTeamTournament(evt)) {
    const [paidTeams] = await conn.query<RowDataPacket[]>(
      "SELECT team_key FROM event_teams WHERE event_id=? AND status='paid' FOR UPDATE",
      [pay.event_id]
    );
    const usedKeys = new Set(paidTeams.map(t => String(t.team_key)));
    const maxTeams = Math.min(8, Math.max(2, evt.maxTeams ?? 4));
    const nextKey = ALL_TEAM_KEYS.slice(0, maxTeams).find(k => !usedKeys.has(k));
    if (!nextKey) throw new Error('Kuota tim turnamen sudah penuh');

    const cleanTeamName = String(pay.team_name || '').trim() || `Tim ${usedKeys.size + 1}`;
    const [insTeam] = await conn.query<ResultSetHeader>(
      "INSERT INTO event_teams (event_id, team_key, name, captain_member_id, invite_code, order_id, status) VALUES (?,?,?,?,?,?,'paid')",
      [pay.event_id, nextKey, cleanTeamName, pay.member_id, newTeamInviteCode(), pay.order_id]
    );
    teamId = insTeam.insertId;
    status = 'confirmed';
  } else {
    const [rows] = await conn.query<RowDataPacket[]>(
      "SELECT position, COUNT(*) AS n FROM registrations WHERE event_id=? AND status='confirmed' GROUP BY position",
      [pay.event_id]
    );
    const counts: Record<Position, number> = { GK: 0, BACK: 0, MIDFIELD: 0, FORWARD: 0 };
    for (const r of rows) counts[r.position as Position] = Number(r.n);
    const full = serverCapacity(evt, counts, pay.position);
    if (full) {
      if (isSeminarEvent(evt) || isEventCompletelyFull(evt, counts)) {
        throw new Error('Kuota event ini sudah penuh. Pendaftaran tidak dapat dilanjutkan.');
      }
      throw new Error(`Kuota posisi ${POSITION_LABEL[pay.position]} sudah penuh. Silakan pilih posisi lain yang masih tersedia.`);
    }
    status = 'confirmed';
  }

  if (existing[0]) {
    await conn.query(
      'UPDATE registrations SET status=?, order_id=?, position=?, team_id=?, checked_in_at=NULL, checked_in_by=NULL, created_at=NOW() WHERE id=?',
      [status, pay.order_id, pay.position, teamId, existing[0].id]
    );
  } else {
    await conn.query(
      'INSERT INTO registrations (event_id, member_id, team_id, order_id, position, status, ticket_code) VALUES (?,?,?,?,?,?,?)',
      [pay.event_id, pay.member_id, teamId, pay.order_id, pay.position, status, newTicketCode()]
    );
  }
}

type PayStatus = 'PENDING' | 'PAID' | 'FAILED';

async function fetchMidtransStatus(orderId: string): Promise<Record<string, string> | null> {
  const serverKey = (process.env.MIDTRANS_SERVER_KEY || '').trim();
  const base = getMidtransConfigSummary().isProduction ? 'https://api.midtrans.com' : 'https://api.sandbox.midtrans.com';
  const res = await fetch(`${base}/v2/${encodeURIComponent(orderId)}/status`, {
    headers: { Accept: 'application/json', Authorization: `Basic ${Buffer.from(`${serverKey}:`).toString('base64')}` },
    cache: 'no-store',
  });
  const data = (await res.json().catch(() => null)) as Record<string, string> | null;
  if (!data || data.status_code === '404') return null;
  return data;
}

function mapMidtransStatus(d: Record<string, string>): PayStatus {
  const s = d.transaction_status;
  if (s === 'settlement' || (s === 'capture' && d.fraud_status !== 'deny' && d.fraud_status !== 'challenge')) return 'PAID';
  if (s === 'pending' || s === 'authorize' || s === 'capture') return 'PENDING';
  return 'FAILED';
}

/**
 * Applies a payment result. Live orders are always re-checked with Midtrans (never trusts the client);
 * `simulated` is only passed by the server itself for non-IDR test events.
 */
export async function settlePayment(orderId: string, simulated = false): Promise<PayStatus> {
  let status: PayStatus = 'PAID';
  let midtrans: Record<string, string> | null = null;
  if (!simulated) {
    midtrans = await fetchMidtransStatus(orderId);
    if (!midtrans) return 'PENDING';
    status = mapMidtransStatus(midtrans);
  }

  const conn = await (await db()).getConnection();
  try {
    await conn.beginTransaction();
    const [rows] = await conn.query<RowDataPacket[]>('SELECT * FROM payments WHERE order_id=? FOR UPDATE', [orderId]);
    const pay = rows[0];
    if (!pay) throw new Error('Order tidak dikenal');
    if (pay.status === 'PAID') {
      await conn.commit();
      return 'PAID';
    }
    if (status === 'PAID' && midtrans && Math.round(Number(midtrans.gross_amount)) !== Number(pay.amount)) {
      status = 'FAILED'; // amount tampered
    }
    await conn.query(
      `UPDATE payments SET status=?, midtrans_status=?, method=COALESCE(?, method), raw_response=?, paid_at=IF(?='PAID', NOW(), paid_at)
       WHERE order_id=?`,
      [status, midtrans?.transaction_status || (simulated ? 'simulated' : null), midtrans?.payment_type || null,
        midtrans ? JSON.stringify(midtrans) : null, status, orderId]
    );
    if (status === 'PAID') await ensureRegistration(conn, pay as never);
    await conn.commit();
    return status;
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
}


export async function getMemberState(memberId: number): Promise<MemberState | null> {
  const pool = await db();
  const [mRows] = await pool.query<MemberRow[]>('SELECT * FROM members WHERE id=?', [memberId]);
  if (!mRows[0]) return null;
  if (!mRows[0].member_code) mRows[0].member_code = await assignMemberCode(memberId, mRows[0].name);

  // Pick up pending payments that finished after the Snap popup closed (QRIS / VA).
  const [pending] = await pool.query<RowDataPacket[]>(
    "SELECT order_id FROM payments WHERE member_id=? AND status='PENDING' AND created_at > NOW() - INTERVAL 2 DAY",
    [memberId]
  );
  for (const p of pending) await settlePayment(p.order_id).catch(() => undefined);

  const [tRows] = await pool.query<RowDataPacket[]>(
    `SELECT r.id, r.event_id, r.team_id, r.position, r.status, r.ticket_code, r.order_id, r.checked_in_at,
            e.title, e.event_date, e.event_time, e.venue, e.data AS event_data,
            et.name AS team_name, et.invite_code AS team_invite_code, et.captain_member_id, et.status AS team_status
     FROM registrations r JOIN events e ON e.id = r.event_id
     LEFT JOIN event_teams et ON et.id = r.team_id
     WHERE r.member_id=? ORDER BY r.created_at DESC`,
    [memberId]
  );
  const [stillPending] = await pool.query<RowDataPacket[]>(
    "SELECT order_id FROM payments WHERE member_id=? AND status='PENDING'",
    [memberId]
  );
  const tickets: TicketInfo[] = tRows.map(t => {
    let venueMapUrl: string | undefined;
    try {
      const ed = (typeof t.event_data === 'string' ? JSON.parse(t.event_data) : t.event_data) as MatchdayEvent | null;
      venueMapUrl = ed?.venueMapUrl;
    } catch {
      venueMapUrl = undefined;
    }
    return {
      registrationId: t.id,
      eventId: t.event_id,
      eventTitle: t.title,
      eventDate: t.event_date,
      eventTime: t.event_time,
      venue: t.venue,
      venueMapUrl,
      position: t.position,
      status: t.status,
      ticketCode: t.ticket_code,
      orderId: t.order_id,
      checkedInAt: t.checked_in_at,
      teamId: t.team_id ?? null,
      teamName: t.team_name ?? null,
      teamInviteCode: t.team_status === 'paid' ? t.team_invite_code : null,
      isTeamCaptain: t.captain_member_id ? Number(t.captain_member_id) === memberId : false,
    };
  });
  const joined = tickets.filter(t => t.status !== 'cancelled').map(t => t.eventId);
  const stats = (await getLeaderboard()).find(r => r.memberId === memberId) ?? null;
  return { account: memberToAccount(mRows[0], joined), tickets, pendingOrders: stillPending.map(p => p.order_id), stats };
}

export async function getPointsConfig(): Promise<PointsConfig> {
  const [rows] = await (await db()).query<RowDataPacket[]>("SELECT v FROM settings WHERE k='points'");
  const v = rows[0]?.v;
  return { ...DEFAULT_POINTS, ...((typeof v === 'string' ? JSON.parse(v) : v) || {}) };
}

export async function savePointsConfig(cfg: PointsConfig): Promise<void> {
  const clean = Object.fromEntries(
    Object.keys(DEFAULT_POINTS).map(k => [k, Math.max(-100, Math.min(100, Math.round(Number(cfg[k as keyof PointsConfig]) || 0)))])
  );
  await (await db()).query(
    "INSERT INTO settings (k, v) VALUES ('points', ?) ON DUPLICATE KEY UPDATE v=VALUES(v)",
    [JSON.stringify(clean)]
  );
}

/** Cross-event player ranking. Only confirmed registrations count; no contact data in the result. */
export async function getLeaderboard(): Promise<LeaderboardRow[]> {
  const [events, cfg] = await Promise.all([listEvents(true), getPointsConfig()]);
  const [rows] = await (await db()).query<RowDataPacket[]>(
    `SELECT r.id, r.member_id, r.event_id, r.checked_in_at, m.name, m.position, m.avatar_url
     FROM registrations r JOIN members m ON m.id = r.member_id WHERE r.status = 'confirmed'`
  );
  const stats = computePlayerStats(
    events,
    rows.map(r => ({ regId: r.id, memberId: r.member_id, eventId: r.event_id, checkedIn: Boolean(r.checked_in_at) })),
    cfg
  );
  const info = new Map(rows.map(r => [Number(r.member_id), { name: r.name as string, position: r.position as Position, avatarUrl: (r.avatar_url as string) || undefined }]));
  return [...stats.values()]
    .sort((a, b) => b.points - a.points || b.goals - a.goals || b.attended - a.attended)
    .map((s, i) => ({ ...s, rank: i + 1, ...info.get(s.memberId)! }));
}

// ---------- Site CMS ----------
const cmsCache = globalThis as unknown as { __poboCms?: CmsConfig };

/** Admin-edited site content, cached in-process (single PM2 instance); saveCms refreshes the cache. */
export async function getCms(): Promise<CmsConfig> {
  if (cmsCache.__poboCms) return cmsCache.__poboCms;
  const [rows] = await (await db()).query<RowDataPacket[]>("SELECT v FROM settings WHERE k='cms'");
  const v = rows[0]?.v;
  const cms = sanitizeCms(typeof v === 'string' ? JSON.parse(v) : v);
  cmsCache.__poboCms = cms;
  return cms;
}

export async function saveCms(input: unknown): Promise<CmsConfig> {
  const cms = sanitizeCms(input);
  await (await db()).query(
    "INSERT INTO settings (k, v) VALUES ('cms', ?) ON DUPLICATE KEY UPDATE v=VALUES(v)",
    [JSON.stringify(cms)]
  );
  cmsCache.__poboCms = cms;
  return cms;
}

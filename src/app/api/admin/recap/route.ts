import { NextRequest, NextResponse } from 'next/server';
import type { RowDataPacket } from 'mysql2/promise';
import { db } from '@/lib/db';
import { getAdminSession } from '@/lib/adminAuth';
import { memberToAccount, type MemberRow } from '@/lib/repo';
import { unauthorized } from '@/lib/session';
import { withLog } from '@/lib/activityLog';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function handleGET(req: NextRequest) {
  if (!(await getAdminSession(req))) return unauthorized();
  const pool = await db();
  const [summary] = await pool.query<RowDataPacket[]>(
    `SELECT e.id, e.title, e.event_date AS date, e.currency, e.price, e.status, e.created_at AS createdAt, e.max_outfield + e.max_gk AS capacity,
       (SELECT COUNT(*) FROM registrations r WHERE r.event_id=e.id AND r.status='confirmed') AS confirmed,
       (SELECT COUNT(*) FROM registrations r WHERE r.event_id=e.id AND r.status='waiting') AS waiting,
       (SELECT COUNT(*) FROM registrations r WHERE r.event_id=e.id AND r.status='confirmed' AND r.checked_in_at IS NOT NULL) AS checkedIn,
       (SELECT COUNT(*) FROM event_teams et WHERE et.event_id=e.id AND et.status='paid') AS teamsRegistered,
       (SELECT COALESCE(SUM(p.amount),0) FROM payments p WHERE p.event_id=e.id AND p.status='PAID') AS revenue,
       (SELECT COUNT(*) FROM payments p WHERE p.event_id=e.id AND p.status='PAID') AS paidPayments,
       (SELECT COUNT(*) FROM payments p WHERE p.event_id=e.id AND p.status='PENDING') AS pendingPayments,
       (SELECT COUNT(*) FROM payments p WHERE p.event_id=e.id AND p.status='FAILED') AS failedPayments
     FROM events e ORDER BY e.created_at`
  );
  const [registrations] = await pool.query<RowDataPacket[]>(
    `SELECT r.id, r.member_id AS memberId, r.event_id AS eventId, e.title AS eventTitle, m.name, m.email, m.wa, m.birth_year AS year,
       m.birth_date AS birthDate, m.shirt_size AS shirtSize, m.avatar_url AS avatarUrl, m.address,
       r.position, r.status, r.ticket_code AS ticketCode, r.order_id AS orderId, r.checked_in_at AS checkedInAt,
       r.checked_in_by AS checkedInBy, r.created_at AS registeredAt, p.amount, p.currency, p.method, p.status AS paymentStatus,
       et.name AS teamName
     FROM registrations r JOIN members m ON m.id=r.member_id JOIN events e ON e.id=r.event_id
     LEFT JOIN payments p ON p.order_id=r.order_id
     LEFT JOIN event_teams et ON et.id=r.team_id ORDER BY r.created_at DESC`
  );
  const [payments] = await pool.query<RowDataPacket[]>(
    `SELECT p.order_id AS orderId, p.member_id AS memberId, p.event_id AS eventId, e.title AS eventTitle, m.name, m.email, m.wa, p.amount, p.currency,
       p.status, p.method, p.midtrans_status AS midtransStatus, p.created_at AS createdAt, p.paid_at AS paidAt
     FROM payments p JOIN members m ON m.id=p.member_id LEFT JOIN events e ON e.id=p.event_id ORDER BY p.created_at DESC`
  );
  const [members] = await pool.query<MemberRow[]>('SELECT * FROM members ORDER BY created_at DESC');
  return NextResponse.json({
    ok: true,
    summary,
    registrations,
    payments,
    members: members.map(m => memberToAccount(m)),
  });
}

export const GET = withLog('admin', handleGET);

import { NextRequest, NextResponse } from 'next/server';
import type { RowDataPacket } from 'mysql2/promise';
import { db } from '@/lib/db';
import { getMemberState, settlePayment } from '@/lib/repo';
import { readSession, unauthorized } from '@/lib/session';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Called after the Snap popup closes. Re-checks the order with Midtrans, then returns the member's tickets. */
export async function POST(req: NextRequest) {
  const memberId = Number(readSession(req, 'member'));
  if (!memberId) return unauthorized('Silakan login dulu.');
  const { orderId } = (await req.json().catch(() => ({}))) as { orderId?: string };
  const [rows] = await (await db()).query<RowDataPacket[]>(
    'SELECT member_id FROM payments WHERE order_id=?',
    [String(orderId || '')]
  );
  if (!rows[0] || Number(rows[0].member_id) !== memberId) {
    return NextResponse.json({ ok: false, error: 'Order tidak ditemukan' }, { status: 404 });
  }
  const status = await settlePayment(String(orderId));
  return NextResponse.json({ ok: true, status, member: await getMemberState(memberId) });
}

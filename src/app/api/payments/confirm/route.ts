import { NextRequest, NextResponse } from 'next/server';
import type { RowDataPacket } from 'mysql2/promise';
import { db } from '@/lib/db';
import { getMemberState, settlePayment } from '@/lib/repo';
import { readSession, unauthorized } from '@/lib/session';
import { withLog } from '@/lib/activityLog';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Called after the Snap popup closes or when member clicks "Cek Status Bayar" / "Batalkan". */
async function handlePOST(req: NextRequest) {
  const memberId = Number(readSession(req, 'member'));
  if (!memberId) return unauthorized('Silakan login dulu.');
  const body = (await req.json().catch(() => ({}))) as {
    orderId?: string;
    orderIds?: string[];
    action?: 'check' | 'cancel';
  };
  const pool = await db();

  if (body.action === 'cancel' && body.orderId) {
    const cleanOrderId = String(body.orderId).trim();
    const [rows] = await pool.query<RowDataPacket[]>(
      'SELECT member_id, status FROM payments WHERE order_id=?',
      [cleanOrderId]
    );
    if (!rows[0] || Number(rows[0].member_id) !== memberId) {
      return NextResponse.json({ ok: false, error: 'Order tidak ditemukan.' }, { status: 404 });
    }
    if (rows[0].status === 'PAID') {
      return NextResponse.json({ ok: false, error: 'Order sudah lunas dan tidak bisa dibatalkan.' }, { status: 409 });
    }
    await pool.query(
      "UPDATE payments SET status='FAILED', midtrans_status=COALESCE(midtrans_status, 'cancelled_by_user') WHERE order_id=? AND status='PENDING'",
      [cleanOrderId]
    );
    return NextResponse.json({ ok: true, status: 'FAILED', member: await getMemberState(memberId) });
  }

  const rawList = Array.isArray(body.orderIds) && body.orderIds.length > 0
    ? body.orderIds.map(v => String(v || '').trim()).filter(Boolean)
    : body.orderId
      ? [String(body.orderId).trim()]
      : [];

  if (rawList.length === 0) {
    return NextResponse.json({ ok: false, error: 'Order tidak ditemukan' }, { status: 400 });
  }

  const results: { orderId: string; status: 'PAID' | 'PENDING' | 'FAILED' }[] = [];
  for (const oid of rawList) {
    const [rows] = await pool.query<RowDataPacket[]>(
      'SELECT member_id FROM payments WHERE order_id=?',
      [oid]
    );
    if (!rows[0] || Number(rows[0].member_id) !== memberId) {
      if (rawList.length === 1) {
        return NextResponse.json({ ok: false, error: 'Order tidak ditemukan' }, { status: 404 });
      }
      continue;
    }
    try {
      const status = await settlePayment(oid);
      results.push({ orderId: oid, status });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal memproses pendaftaran.';
      if (rawList.length === 1) {
        return NextResponse.json({ ok: false, error: msg }, { status: 409 });
      }
    }
  }

  const primaryStatus = results[0]?.status ?? 'PENDING';
  return NextResponse.json({
    ok: true,
    status: primaryStatus,
    results,
    member: await getMemberState(memberId),
  });
}

export const POST = withLog('payment', handlePOST);

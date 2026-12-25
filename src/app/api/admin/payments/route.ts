import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getAdminSession } from '@/lib/adminAuth';
import { settlePayment } from '@/lib/repo';
import { unauthorized } from '@/lib/session';
import { withLog } from '@/lib/activityLog';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Admin actions on a payment order: sync live status with Midtrans, manually confirm paid, or cancel/mark failed. */
async function handlePOST(req: NextRequest) {
  const admin = await getAdminSession(req);
  if (!admin) return unauthorized();

  const body = (await req.json().catch(() => ({}))) as {
    orderId?: string;
    action?: 'sync' | 'mark_paid' | 'mark_failed';
  };
  const orderId = String(body.orderId || '').trim();
  const action = body.action || 'sync';
  if (!orderId) {
    return NextResponse.json({ ok: false, error: 'Order ID wajib diisi.' }, { status: 400 });
  }

  if (action === 'sync') {
    try {
      const status = await settlePayment(orderId, false);
      return NextResponse.json({ ok: true, status });
    } catch (err) {
      return NextResponse.json({ ok: false, error: err instanceof Error ? err.message : 'Gagal sinkronisasi pembayaran.' }, { status: 409 });
    }
  }

  if (action === 'mark_paid') {
    try {
      const status = await settlePayment(orderId, true);
      return NextResponse.json({ ok: true, status });
    } catch (err) {
      return NextResponse.json({ ok: false, error: err instanceof Error ? err.message : 'Gagal mengonfirmasi pembayaran.' }, { status: 409 });
    }
  }

  if (action === 'mark_failed') {
    const pool = await db();
    await pool.query(
      "UPDATE payments SET status='FAILED', midtrans_status=COALESCE(midtrans_status, 'cancelled_by_admin') WHERE order_id=? AND status='PENDING'",
      [orderId]
    );
    return NextResponse.json({ ok: true, status: 'FAILED' });
  }

  return NextResponse.json({ ok: false, error: 'Aksi tidak dikenal.' }, { status: 400 });
}

export const POST = withLog('payment', handlePOST);

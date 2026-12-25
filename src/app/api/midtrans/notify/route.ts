import { NextRequest, NextResponse } from 'next/server';
import { settlePayment } from '@/lib/repo';
import { withLog } from '@/lib/activityLog';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Midtrans HTTP notification (set "Payment Notification URL" in the Midtrans dashboard to
 * https://<public-host>/api/midtrans/notify). The body is not trusted: the order is re-checked with Midtrans.
 */
async function handlePOST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as { order_id?: string };
  if (!body.order_id) return NextResponse.json({ ok: false }, { status: 400 });
  try {
    const status = await settlePayment(body.order_id);
    return NextResponse.json({ ok: true, status });
  } catch (err) {
    console.error('[midtrans notify]', err);
    return NextResponse.json({ ok: false }, { status: 200 }); // unknown order: don't make Midtrans retry forever
  }
}

export const POST = withLog('payment', handlePOST);

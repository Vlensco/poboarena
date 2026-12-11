import { NextRequest, NextResponse } from 'next/server';
import { listEvents } from '@/lib/repo';
import { readSession } from '@/lib/session';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const events = await listEvents(Boolean(readSession(req, 'admin')));
    return NextResponse.json({ ok: true, events });
  } catch (err) {
    console.error('[GET /api/events]', err);
    return NextResponse.json({ ok: false, error: 'Database tidak tersedia' }, { status: 503 });
  }
}

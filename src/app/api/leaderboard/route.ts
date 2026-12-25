import { NextResponse } from 'next/server';
import { getLeaderboard } from '@/lib/repo';
import { withLog } from '@/lib/activityLog';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function handleGET() {
  try {
    return NextResponse.json({ ok: true, rows: await getLeaderboard() });
  } catch (err) {
    console.error('[GET /api/leaderboard]', err);
    return NextResponse.json({ ok: false, error: 'Leaderboard tidak tersedia' }, { status: 503 });
  }
}

export const GET = withLog('system', handleGET);

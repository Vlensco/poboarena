import { NextResponse } from 'next/server';
import { getLeaderboard } from '@/lib/repo';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    return NextResponse.json({ ok: true, rows: await getLeaderboard() });
  } catch (err) {
    console.error('[GET /api/leaderboard]', err);
    return NextResponse.json({ ok: false, error: 'Leaderboard tidak tersedia' }, { status: 503 });
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { getPointsConfig, savePointsConfig } from '@/lib/repo';
import { readSession, unauthorized } from '@/lib/session';
import type { PointsConfig } from '@/types';
import { withLog } from '@/lib/activityLog';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function handleGET() {
  return NextResponse.json({ ok: true, points: await getPointsConfig() });
}

async function handlePOST(req: NextRequest) {
  if (!readSession(req, 'admin')) return unauthorized();
  const body = (await req.json().catch(() => ({}))) as { points?: PointsConfig };
  if (!body.points) return NextResponse.json({ ok: false, error: 'Data poin kosong' }, { status: 400 });
  await savePointsConfig(body.points);
  return NextResponse.json({ ok: true, points: await getPointsConfig() });
}

export const GET = withLog('admin', handleGET);
export const POST = withLog('admin', handlePOST);

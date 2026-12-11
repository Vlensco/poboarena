import { NextRequest, NextResponse } from 'next/server';
import { getPointsConfig, savePointsConfig } from '@/lib/repo';
import { readSession, unauthorized } from '@/lib/session';
import type { PointsConfig } from '@/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  return NextResponse.json({ ok: true, points: await getPointsConfig() });
}

export async function POST(req: NextRequest) {
  if (!readSession(req, 'admin')) return unauthorized();
  const body = (await req.json().catch(() => ({}))) as { points?: PointsConfig };
  if (!body.points) return NextResponse.json({ ok: false, error: 'Data poin kosong' }, { status: 400 });
  await savePointsConfig(body.points);
  return NextResponse.json({ ok: true, points: await getPointsConfig() });
}

import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { registrationIdFromPlayerId } from '@/lib/repo';
import { getAdminSession } from '@/lib/adminAuth';
import { unauthorized } from '@/lib/session';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Cancels one registration (playerId) or every registration of an event (eventId). Payments stay for the recap. */
export async function POST(req: NextRequest) {
  if (!(await getAdminSession(req))) return unauthorized();
  const body = (await req.json().catch(() => ({}))) as { playerId?: string; eventId?: string };
  const pool = await db();
  const regId = body.playerId ? registrationIdFromPlayerId(body.playerId) : null;
  if (regId) {
    await pool.query("UPDATE registrations SET status='cancelled' WHERE id=?", [regId]);
  } else if (body.eventId) {
    await pool.query("UPDATE registrations SET status='cancelled' WHERE event_id=?", [body.eventId]);
  }
  return NextResponse.json({ ok: true });
}

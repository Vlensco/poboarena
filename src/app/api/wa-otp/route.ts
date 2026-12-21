import { NextRequest, NextResponse } from 'next/server';
import { generateOtpCode, otpWaitBody } from '@/lib/otpStore';
import { hasDaily, takeDaily } from '@/lib/dailyCap';
import { isWaVerificationEnabled, sendWhatsApp, whatsAppExists } from '@/lib/ngirimwa';
import { readSession, setSession, unauthorized } from '@/lib/session';
import { normalizeWa } from '@/lib/wa';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const CODE_TTL_MS = 10 * 60 * 1000;
const RESEND_MS = 30_000;
const MAX_ATTEMPTS = 5; // wrong guesses per code
const SENDS_PER_NUMBER_DAY = 5;
const SENDS_PER_SENDER_DAY = 10;
const FAILS_PER_NUMBER_DAY = 10; // survives resends, so codes can't be brute-forced by re-requesting

// Own stores (never shared with email OTP) so a code can only ever prove the number it was sent to.
// shortcut: in-memory like the email OTP store; a restart drops pending codes and today's caps.
const g = globalThis as typeof globalThis & {
  __poboWaCodes?: Map<string, { code: string; sender: string; expiresAt: number; attempts: number }>;
  __poboWaLastSend?: Map<string, number>;
};
const waCodes = (g.__poboWaCodes ??= new Map());
const lastSend = (g.__poboWaLastSend ??= new Map());

function waitSeconds(k: string, now: number): number {
  return Math.max(0, Math.ceil(((lastSend.get(k) ?? 0) + RESEND_MS - now) / 1000));
}

/** Whether members must verify their WhatsApp number (on once NGIRIMWA_API_KEY is set). */
export async function GET() {
  return NextResponse.json({ ok: true, enabled: isWaVerificationEnabled() });
}

/** { action: 'send', wa } texts a 6-digit code; { action: 'verify', wa, code } proves the number for 30 minutes. */
export async function POST(req: NextRequest) {
  // Only a signed-in member or an email that just passed OTP may trigger messages (each one costs quota).
  const sender = readSession(req, 'member') || readSession(req, 'otp');
  if (!sender) return unauthorized('Masuk dengan email dulu.');

  const body = (await req.json().catch(() => ({}))) as { action?: string; wa?: string; code?: string };
  const wa = normalizeWa(body.wa);
  if (!wa) {
    return NextResponse.json({ ok: false, error: 'Nomor WhatsApp tidak valid. Contoh: 081234567890' }, { status: 400 });
  }
  if (body.action === 'send') {
    if (!isWaVerificationEnabled()) {
      return NextResponse.json({ ok: false, error: 'Verifikasi WhatsApp belum diaktifkan.' }, { status: 503 });
    }
    const numKey = `wa:${wa}`;
    const fromKey = `from:${sender}`;
    const now = Date.now();
    const waitSec = Math.max(waitSeconds(numKey, now), waitSeconds(fromKey, now));
    if (waitSec > 0) return NextResponse.json({ ok: false, ...otpWaitBody(waitSec) }, { status: 429 });
    if (!hasDaily(`wa-send:${wa}`, SENDS_PER_NUMBER_DAY) || !hasDaily(`wa-send-from:${sender}`, SENDS_PER_SENDER_DAY)) {
      return NextResponse.json({ ok: false, error: 'Batas kirim kode hari ini tercapai. Coba lagi besok.' }, { status: 429 });
    }
    // Reserve cooldown and daily quota before any await, so parallel requests can't slip through.
    lastSend.set(numKey, now);
    lastSend.set(fromKey, now);
    takeDaily(`wa-send:${wa}`, SENDS_PER_NUMBER_DAY);
    takeDaily(`wa-send-from:${sender}`, SENDS_PER_SENDER_DAY);

    // Free check (no message quota): stop early when the number has no WhatsApp at all.
    if ((await whatsAppExists(wa)) === false) {
      return NextResponse.json({ ok: false, error: 'Nomor ini tidak terdaftar di WhatsApp. Cek lagi nomornya.' }, { status: 400 });
    }
    const code = generateOtpCode();
    waCodes.set(wa, { code, sender, expiresAt: now + CODE_TTL_MS, attempts: 0 });

    const result = await sendWhatsApp(
      wa,
      `Kode verifikasi POBO Arena kamu: *${code}*\n\nBerlaku 10 menit. Jangan bagikan kode ini ke siapa pun.`
    );
    if (!result.sent) {
      console.error('[wa-otp] send failed:', result.error);
      if (process.env.NODE_ENV !== 'production') {
        return NextResponse.json({ ok: true, expiresInSeconds: 600, code, preview: true }); // local testing only
      }
      waCodes.delete(wa); // cooldown stays in force
      return NextResponse.json({ ok: false, error: 'Gagal mengirim kode WhatsApp. Coba lagi sebentar.' }, { status: 502 });
    }
    return NextResponse.json({ ok: true, expiresInSeconds: 600 });
  }

  if (body.action === 'verify') {
    if (!hasDaily(`wa-fail:${wa}`, FAILS_PER_NUMBER_DAY)) {
      return NextResponse.json({ ok: false, error: 'Terlalu banyak kode salah. Coba lagi besok.' }, { status: 429 });
    }
    const rec = waCodes.get(wa);
    const code = String(body.code || '').trim();
    if (!rec || rec.expiresAt < Date.now()) {
      waCodes.delete(wa);
      return NextResponse.json({ ok: false, error: 'Kode kedaluwarsa. Minta kode baru.' }, { status: 400 });
    }
    if (rec.sender !== sender) return NextResponse.json({ ok: false, error: 'Minta kode baru.' }, { status: 400 });
    if (rec.code !== code) {
      takeDaily(`wa-fail:${wa}`, FAILS_PER_NUMBER_DAY);
      rec.attempts += 1;
      if (rec.attempts >= MAX_ATTEMPTS) waCodes.delete(wa);
      return NextResponse.json({ ok: false, error: 'Kode salah.' }, { status: 400 });
    }
    waCodes.delete(wa);
    const res = NextResponse.json({ ok: true, wa });
    setSession(res, req, 'wa', wa, 30 * 60);
    return res;
  }

  return NextResponse.json({ ok: false, error: 'Aksi tidak dikenal' }, { status: 400 });
}

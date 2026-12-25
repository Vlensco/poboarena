import { NextRequest, NextResponse } from 'next/server';
import { generateOtpCode, otpWaitBody } from '@/lib/otpStore';
import { hasDaily, takeDaily } from '@/lib/dailyCap';
import { isWaVerificationEnabled, sendWhatsApp, whatsAppExists } from '@/lib/ngirimwa';
import { readSession, setSession, unauthorized } from '@/lib/session';
import { normalizeWa } from '@/lib/wa';
import { withLog } from '@/lib/activityLog';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const CODE_TTL_MS = 10 * 60 * 1000;
const RESEND_MS = 30_000;
const MAX_ATTEMPTS = 5; // wrong guesses per code
// Caps per (sender, number) pair so one account can't use up another person's verification for the day;
// looser per-number ceilings still stop spam and distributed guessing across many accounts.
const SENDS_PER_PAIR_DAY = 2;
const SENDS_PER_SENDER_DAY = 10;
const SENDS_PER_NUMBER_DAY = 8;
const FAILS_PER_PAIR_DAY = 10; // survives resends, so codes can't be brute-forced by re-requesting
const FAILS_PER_SENDER_DAY = 20;
const FAILS_PER_NUMBER_DAY = 30;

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
async function handleGET() {
  return NextResponse.json({ ok: true, enabled: isWaVerificationEnabled() });
}

/** { action: 'send', wa } texts a 6-digit code; { action: 'verify', wa, code } proves the number for 30 minutes. */
async function handlePOST(req: NextRequest) {
  // Only a signed-in member or an email that just passed OTP may trigger messages (each one costs quota).
  const sender = readSession(req, 'member') || readSession(req, 'otp');
  if (!sender) return unauthorized('Masuk dengan email dulu.');

  const body = (await req.json().catch(() => ({}))) as { action?: string; wa?: string; code?: string };
  const wa = normalizeWa(body.wa);
  if (!wa) {
    return NextResponse.json({ ok: false, error: 'Nomor WhatsApp tidak valid. Contoh: 081234567890' }, { status: 400 });
  }
  const pairKey = `${sender}\n${wa}`; // a code only works for the account that requested it

  if (body.action === 'send') {
    if (!isWaVerificationEnabled()) {
      return NextResponse.json({ ok: false, error: 'Verifikasi WhatsApp belum diaktifkan.' }, { status: 503 });
    }
    const numKey = `wa:${wa}`;
    const fromKey = `from:${sender}`;
    const now = Date.now();
    const waitSec = Math.max(waitSeconds(numKey, now), waitSeconds(fromKey, now));
    if (waitSec > 0) return NextResponse.json({ ok: false, ...otpWaitBody(waitSec) }, { status: 429 });
    const sendCaps: [string, number][] = [
      [`wa-send-pair:${sender}:${wa}`, SENDS_PER_PAIR_DAY],
      [`wa-send-from:${sender}`, SENDS_PER_SENDER_DAY],
      [`wa-send:${wa}`, SENDS_PER_NUMBER_DAY],
    ];
    if (!sendCaps.every(([k, n]) => hasDaily(k, n))) {
      return NextResponse.json({ ok: false, error: 'Batas kirim kode hari ini tercapai. Coba lagi besok.' }, { status: 429 });
    }
    // Reserve cooldown and daily quota before any await, so parallel requests can't slip through.
    lastSend.set(numKey, now);
    lastSend.set(fromKey, now);
    for (const [k, n] of sendCaps) takeDaily(k, n);

    // Free check (no message quota): stop early when the number has no WhatsApp at all.
    if ((await whatsAppExists(wa)) === false) {
      return NextResponse.json({ ok: false, error: 'Nomor ini tidak terdaftar di WhatsApp. Cek lagi nomornya.' }, { status: 400 });
    }
    const code = generateOtpCode();
    waCodes.set(pairKey, { code, sender, expiresAt: now + CODE_TTL_MS, attempts: 0 });

    const result = await sendWhatsApp(
      wa,
      `Kode verifikasi POBO Arena kamu: *${code}*\n\nBerlaku 10 menit. Jangan bagikan kode ini ke siapa pun.`
    );
    if (!result.sent) {
      console.error('[wa-otp] send failed:', result.error);
      if (process.env.NODE_ENV !== 'production') {
        return NextResponse.json({ ok: true, expiresInSeconds: 600, code, preview: true }); // local testing only
      }
      waCodes.delete(pairKey); // cooldown stays in force
      return NextResponse.json({ ok: false, error: 'Gagal mengirim kode WhatsApp. Coba lagi sebentar.' }, { status: 502 });
    }
    return NextResponse.json({ ok: true, expiresInSeconds: 600 });
  }

  if (body.action === 'verify') {
    const failCaps: [string, number][] = [
      [`wa-fail-pair:${sender}:${wa}`, FAILS_PER_PAIR_DAY],
      [`wa-fail-from:${sender}`, FAILS_PER_SENDER_DAY],
      [`wa-fail:${wa}`, FAILS_PER_NUMBER_DAY],
    ];
    if (!failCaps.every(([k, n]) => hasDaily(k, n))) {
      return NextResponse.json({ ok: false, error: 'Terlalu banyak kode salah. Coba lagi besok.' }, { status: 429 });
    }
    const rec = waCodes.get(pairKey);
    const code = String(body.code || '').trim();
    if (!rec || rec.expiresAt < Date.now()) {
      waCodes.delete(pairKey);
      return NextResponse.json({ ok: false, error: 'Kode kedaluwarsa. Minta kode baru.' }, { status: 400 });
    }
    if (rec.code !== code) {
      for (const [k, n] of failCaps) takeDaily(k, n);
      rec.attempts += 1;
      if (rec.attempts >= MAX_ATTEMPTS) waCodes.delete(pairKey);
      return NextResponse.json({ ok: false, error: 'Kode salah.' }, { status: 400 });
    }
    waCodes.delete(pairKey);
    const res = NextResponse.json({ ok: true, wa });
    setSession(res, req, 'wa', wa, 30 * 60);
    return res;
  }

  return NextResponse.json({ ok: false, error: 'Aksi tidak dikenal' }, { status: 400 });
}

export const GET = withLog('otp', handleGET);
export const POST = withLog('otp', handlePOST);

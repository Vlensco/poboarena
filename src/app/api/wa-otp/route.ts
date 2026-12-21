import { NextRequest, NextResponse } from 'next/server';
import { emailOtpStore, generateOtpCode, otpWaitBody, otpWaitSeconds } from '@/lib/otpStore';
import { isWaVerificationEnabled, sendWhatsApp, whatsAppExists } from '@/lib/ngirimwa';
import { readSession, setSession, unauthorized } from '@/lib/session';
import { normalizeWa } from '@/lib/wa';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const CODE_TTL_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 5;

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
  const key = `wa:${wa}`;

  if (body.action === 'send') {
    if (!isWaVerificationEnabled()) {
      return NextResponse.json({ ok: false, error: 'Verifikasi WhatsApp belum diaktifkan.' }, { status: 503 });
    }
    const senderKey = `wa-from:${sender}`;
    const now = Date.now();
    const waitSec = Math.max(otpWaitSeconds(key, now), otpWaitSeconds(senderKey, now));
    if (waitSec > 0) return NextResponse.json({ ok: false, ...otpWaitBody(waitSec) }, { status: 429 });

    const code = generateOtpCode();
    const rec = { code, email: wa, name: sender, expiresAt: now + CODE_TTL_MS, attempts: 0, createdAt: now };
    emailOtpStore.set(senderKey, { ...rec, code: '' });

    // Free check (no message quota): stop early when the number has no WhatsApp at all.
    if ((await whatsAppExists(wa)) === false) {
      return NextResponse.json({ ok: false, error: 'Nomor ini tidak terdaftar di WhatsApp. Cek lagi nomornya.' }, { status: 400 });
    }
    emailOtpStore.set(key, rec);

    const result = await sendWhatsApp(
      wa,
      `Kode verifikasi POBO Arena kamu: *${code}*\n\nBerlaku 10 menit. Jangan bagikan kode ini ke siapa pun.`
    );
    if (!result.sent) {
      console.error('[wa-otp] send failed:', result.error);
      if (process.env.NODE_ENV !== 'production') {
        return NextResponse.json({ ok: true, expiresInSeconds: 600, code, preview: true }); // local testing only
      }
      emailOtpStore.delete(key);
      return NextResponse.json({ ok: false, error: 'Gagal mengirim kode WhatsApp. Coba lagi sebentar.' }, { status: 502 });
    }
    return NextResponse.json({ ok: true, expiresInSeconds: 600 });
  }

  if (body.action === 'verify') {
    const rec = emailOtpStore.get(key);
    const code = String(body.code || '').trim();
    if (!rec || rec.expiresAt < Date.now()) {
      emailOtpStore.delete(key);
      return NextResponse.json({ ok: false, error: 'Kode kedaluwarsa. Minta kode baru.' }, { status: 400 });
    }
    if (rec.name !== sender) return NextResponse.json({ ok: false, error: 'Minta kode baru.' }, { status: 400 });
    if (rec.code !== code) {
      rec.attempts += 1;
      if (rec.attempts >= MAX_ATTEMPTS) emailOtpStore.delete(key);
      return NextResponse.json({ ok: false, error: 'Kode salah.' }, { status: 400 });
    }
    emailOtpStore.delete(key);
    const res = NextResponse.json({ ok: true, wa });
    setSession(res, req, 'wa', wa, 30 * 60);
    return res;
  }

  return NextResponse.json({ ok: false, error: 'Aksi tidak dikenal' }, { status: 400 });
}

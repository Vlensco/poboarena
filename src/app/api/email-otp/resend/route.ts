import { NextRequest, NextResponse } from 'next/server';
import {
  emailOtpStore,
  generateOtpCode,
  isValidEmail,
  normalizeEmail,
  otpWaitBody,
  otpWaitSeconds,
} from '@/lib/otpStore';
import { sendOtpEmail, simulateOtpSend } from '@/lib/mailer';
import { isAdminEmail } from '@/lib/adminAuth';
import { CAPTCHA_FAILED_MESSAGE, clientIp, verifyTurnstile } from '@/lib/turnstile';
import { noteLog, withLog } from '@/lib/activityLog';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function handlePOST(req: NextRequest) {
  try {
    const body = await req.json();
    const cleanEmail = normalizeEmail(body?.email);
    const playerName = String(body?.name || 'Player').trim() || 'Player';

    if (!cleanEmail) {
      return NextResponse.json(
        { success: false, error: 'Email address is required' },
        { status: 400 }
      );
    }

    if (!isValidEmail(cleanEmail)) {
      return NextResponse.json(
        { success: false, error: 'Invalid email address format' },
        { status: 400 }
      );
    }

    if (!(await verifyTurnstile(body?.turnstileToken, clientIp(req)))) {
      return NextResponse.json({ success: false, error: CAPTCHA_FAILED_MESSAGE, captcha: true }, { status: 403 });
    }

    // Admin emails can't be members, but answer exactly like a normal send (no email goes out)
    // so this endpoint can't be used to find out which emails are admins.
    const isAdmin = await isAdminEmail(cleanEmail);
    if (isAdmin) {
      noteLog(req, {
        level: 'warn',
        message: `Kirim ulang OTP member untuk email ADMIN ${cleanEmail}: tidak dikirim (akun admin harus login lewat /admin)`,
      });
    }

    // Without this, resend could be used to flood someone's inbox.
    const waitSec = otpWaitSeconds(cleanEmail);
    if (waitSec > 0) return NextResponse.json(otpWaitBody(waitSec), { status: 429 });

    emailOtpStore.delete(cleanEmail);

    const now = Date.now();
    const code = generateOtpCode();
    const expiresAt = now + 10 * 60 * 1000;

    emailOtpStore.set(cleanEmail, {
      code,
      email: cleanEmail,
      name: playerName,
      expiresAt,
      attempts: 0,
      createdAt: now,
    });

    const mailResult = isAdmin
      ? await simulateOtpSend()
      : await sendOtpEmail({
          to: cleanEmail,
          name: playerName,
          code,
          isResend: true,
        });

    const showPreview =
      mailResult.deliveryStatus === 'simulation_mode' ||
      (mailResult.deliveryStatus === 'smtp_failed' && process.env.NODE_ENV !== 'production') ||
      process.env.OTP_SHOW_PREVIEW_CODE === 'true';

    return NextResponse.json({
      success: true,
      message: mailResult.sent
        ? 'New verification code sent to your email'
        : 'New verification code generated (local preview mode)',
      email: cleanEmail,
      ...(showPreview ? { code } : {}),
      expiresInSeconds: 600,
      deliveryStatus: mailResult.deliveryStatus,
      provider: mailResult.provider,
      ...(mailResult.error ? { smtpError: mailResult.error } : {}),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Internal server error';
    console.error('Error resending Email OTP:', error);
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

export const POST = withLog('otp', handlePOST);

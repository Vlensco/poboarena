import { NextRequest, NextResponse } from 'next/server';
import {
  emailOtpStore,
  generateOtpCode,
  isValidEmail,
  normalizeEmail,
} from '@/lib/otpStore';
import { sendOtpEmail } from '@/lib/mailer';
import { isAdminEmail } from '@/lib/adminAuth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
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

    if (await isAdminEmail(cleanEmail)) {
      return NextResponse.json(
        {
          success: false,
          error:
            'Email ini sudah terdaftar sebagai akun Admin/Superadmin dan tidak dapat digunakan untuk login atau mendaftar sebagai Member.',
        },
        { status: 403 }
      );
    }

    const existing = emailOtpStore.get(cleanEmail);
    const now = Date.now();
    if (existing && now - existing.createdAt < 15000) {
      const waitSec = Math.ceil((15000 - (now - existing.createdAt)) / 1000);
      return NextResponse.json(
        {
          success: false,
          error: `Please wait ${waitSec}s before requesting a new email code`,
        },
        { status: 429 }
      );
    }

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

    const mailResult = await sendOtpEmail({
      to: cleanEmail,
      name: playerName,
      code,
    });

    const showPreview =
      mailResult.deliveryStatus === 'simulation_mode' ||
      (mailResult.deliveryStatus === 'smtp_failed' && process.env.NODE_ENV !== 'production') ||
      process.env.OTP_SHOW_PREVIEW_CODE === 'true';

    return NextResponse.json({
      success: true,
      message: mailResult.sent
        ? 'Verification code sent to your email'
        : 'Verification code generated (local preview mode)',
      email: cleanEmail,
      ...(showPreview ? { code } : {}),
      expiresInSeconds: 600,
      deliveryStatus: mailResult.deliveryStatus,
      provider: mailResult.provider,
      ...(mailResult.error ? { smtpError: mailResult.error } : {}),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Internal server error';
    console.error('Error sending Email OTP:', error);
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

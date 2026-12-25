import { NextRequest, NextResponse } from 'next/server';
import { emailOtpStore, normalizeEmail } from '@/lib/otpStore';
import { setSession } from '@/lib/session';
import { isAdminEmail } from '@/lib/adminAuth';
import { withLog } from '@/lib/activityLog';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function handlePOST(req: NextRequest) {
  try {
    const body = await req.json();
    const cleanEmail = normalizeEmail(body?.email);
    const inputCode = String(body?.code || '').trim();

    if (!cleanEmail || !inputCode) {
      return NextResponse.json(
        { success: false, error: 'Email and verification code are required' },
        { status: 400 }
      );
    }

    const record = emailOtpStore.get(cleanEmail);
    if (!record) {
      return NextResponse.json(
        {
          success: false,
          error: 'No active verification code found for this email. Please request a new code.',
        },
        { status: 400 }
      );
    }

    if (Date.now() > record.expiresAt) {
      emailOtpStore.delete(cleanEmail);
      return NextResponse.json(
        {
          success: false,
          error: 'Verification code has expired. Please request a new code.',
        },
        { status: 400 }
      );
    }

    if (record.attempts >= 5) {
      emailOtpStore.delete(cleanEmail);
      return NextResponse.json(
        {
          success: false,
          error: 'Terlalu banyak percobaan salah. Minta kode baru.',
        },
        { status: 400 }
      );
    }

    // Admin emails can never verify as members; answer like a wrong code so admins can't be discovered.
    if (record.code !== inputCode || (await isAdminEmail(cleanEmail))) {
      record.attempts += 1;
      const remaining = 5 - record.attempts;
      return NextResponse.json(
        {
          success: false,
          error: remaining > 0 ? `Kode salah. Sisa ${remaining} kali percobaan.` : 'Kode salah. Minta kode baru.',
          attemptsLeft: remaining,
        },
        { status: 400 }
      );
    }

    emailOtpStore.delete(cleanEmail);

    const res = NextResponse.json({
      success: true,
      message: 'Email address verified successfully',
      email: cleanEmail,
    });
    // Proof of email ownership for /api/members register, valid 30 minutes.
    setSession(res, req, 'otp', cleanEmail, 60 * 30);
    return res;
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Internal server error';
    console.error('Error verifying Email OTP:', error);
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

export const POST = withLog('otp', handlePOST);

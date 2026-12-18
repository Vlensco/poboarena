import { NextRequest, NextResponse } from 'next/server';
import { emailOtpStore, normalizeEmail } from '@/lib/otpStore';
import { setSession } from '@/lib/session';
import { isAdminEmail } from '@/lib/adminAuth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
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

    if (await isAdminEmail(cleanEmail)) {
      return NextResponse.json(
        {
          success: false,
          error:
            'Email ini sudah terdaftar sebagai akun Admin/Superadmin dan tidak dapat digunakan sebagai Member.',
        },
        { status: 403 }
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
          error: 'Too many incorrect attempts. Please request a new code.',
        },
        { status: 400 }
      );
    }

    if (record.code !== inputCode) {
      record.attempts += 1;
      const remaining = 5 - record.attempts;
      return NextResponse.json(
        {
          success: false,
          error: `Incorrect code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`,
        },
        { status: 400 }
      );
    }

    emailOtpStore.delete(cleanEmail);
    console.log(`[EMAIL OTP VERIFIED] Email: ${cleanEmail} verified successfully`);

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

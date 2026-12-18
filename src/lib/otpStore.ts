import crypto from 'crypto';

export interface EmailOtpRecord {
  code: string;
  email: string;
  name: string;
  expiresAt: number;
  attempts: number;
  createdAt: number;
}

const globalForOtp = globalThis as typeof globalThis & {
  __poboEmailOtpStore?: Map<string, EmailOtpRecord>;
};

export const emailOtpStore: Map<string, EmailOtpRecord> =
  globalForOtp.__poboEmailOtpStore ?? new Map<string, EmailOtpRecord>();

if (!globalForOtp.__poboEmailOtpStore) {
  globalForOtp.__poboEmailOtpStore = emailOtpStore;
}

export function generateOtpCode(): string {
  return crypto.randomInt(100000, 1000000).toString();
}

export function normalizeEmail(email: string): string {
  return String(email || '').trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export const OTP_RESEND_COOLDOWN_MS = 30_000;

/** Seconds left before `email` may request another code (0 = allowed now). */
export function otpWaitSeconds(email: string, now = Date.now()): number {
  const rec = emailOtpStore.get(email);
  return rec ? Math.max(0, Math.ceil((rec.createdAt + OTP_RESEND_COOLDOWN_MS - now) / 1000)) : 0;
}

export function otpWaitBody(waitSec: number) {
  return { success: false, error: `Tunggu ${waitSec} detik sebelum minta kode baru.`, retryAfter: waitSec };
}

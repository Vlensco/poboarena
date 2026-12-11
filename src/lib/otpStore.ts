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

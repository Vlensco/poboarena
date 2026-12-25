/** Activity log categories (client-safe: shared by the logger and the admin Log panel). */
export const LOG_CATEGORIES = {
  admin_auth: 'Login admin',
  member_auth: 'Login & akun member',
  otp: 'Kode OTP',
  payment: 'Pembayaran',
  event: 'Event & peserta',
  admin: 'Aksi admin',
  cms: 'Tampilan (CMS)',
  system: 'Sistem & error',
} as const;
export type LogCategory = keyof typeof LOG_CATEGORIES;

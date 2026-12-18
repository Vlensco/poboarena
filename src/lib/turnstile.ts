// Server-side Cloudflare Turnstile check for endpoints that send OTP emails.
// Disabled (always passes) until TURNSTILE_SECRET_KEY is set, so the site keeps working without keys.

export function clientIp(req: Request): string | undefined {
  return (
    req.headers.get('cf-connecting-ip') ||
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    undefined
  );
}

export async function verifyTurnstile(token: unknown, ip?: string): Promise<boolean> {
  const secret = (process.env.TURNSTILE_SECRET_KEY || '').trim();
  if (!secret) return true;
  if (typeof token !== 'string' || !token || token.length > 2048) return false;
  try {
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ secret, response: token, ...(ip ? { remoteip: ip } : {}) }),
      cache: 'no-store',
    });
    const data = (await res.json().catch(() => null)) as { success?: boolean } | null;
    return data?.success === true;
  } catch (err) {
    console.error('[turnstile] siteverify failed:', (err as Error).message);
    return false;
  }
}

export const CAPTCHA_FAILED_MESSAGE = 'Verifikasi keamanan gagal. Coba lagi.';

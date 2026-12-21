/** WhatsApp through NgirimWA (https://ngirimwa.com). Verification is on only when NGIRIMWA_API_KEY is set. */
export function isWaVerificationEnabled(): boolean {
  return Boolean(process.env.NGIRIMWA_API_KEY?.trim());
}

type NgirimWaBody = { success?: boolean; message?: string; error?: string; data?: unknown };

async function call(path: string, payload: unknown): Promise<{ ok: boolean; status: number; data: NgirimWaBody | null; error?: string }> {
  const key = process.env.NGIRIMWA_API_KEY?.trim();
  if (!key) return { ok: false, status: 0, data: null, error: 'NGIRIMWA_API_KEY belum diisi' };
  const base = (process.env.NGIRIMWA_API_BASE?.trim() || 'https://dash.ngirimwa.com/api/v1').replace(/\/$/, '');
  try {
    const res = await fetch(`${base}${path}`, {
      method: 'POST',
      headers: { 'x-api-key': key, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(20_000),
    });
    const data = (await res.json().catch(() => null)) as NgirimWaBody | null;
    const ok = res.ok && data?.success !== false;
    return { ok, status: res.status, data, error: ok ? undefined : `NgirimWA ${res.status}: ${data?.error || data?.message || 'gagal'}` };
  } catch (err) {
    return { ok: false, status: 0, data: null, error: err instanceof Error ? err.message : 'NgirimWA tidak bisa dihubungi' };
  }
}

export async function sendWhatsApp(to: string, message: string): Promise<{ sent: boolean; error?: string }> {
  const r = await call('/messages/send', { to, message });
  return { sent: r.ok, error: r.error };
}

/** true/false when WhatsApp answered; null when it couldn't be checked (device offline, timeout) — never treat null as "not registered". */
export async function whatsAppExists(phone: string): Promise<boolean | null> {
  const r = await call('/contacts/verify', { phones: [phone] });
  if (!r.ok || !Array.isArray(r.data?.data)) return null;
  const hit = (r.data.data as { phone?: string; exists?: boolean }[]).find(x => x.phone === phone);
  return typeof hit?.exists === 'boolean' ? hit.exists : null;
}

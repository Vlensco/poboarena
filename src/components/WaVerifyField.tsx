'use client';

import React, { useEffect, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { normalizeWa } from '@/lib/wa';

let enabledCache: Promise<boolean> | null = null;
/** Whether the server requires WhatsApp verification (fetched once per page load). */
export function useWaVerifyEnabled(): boolean {
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    enabledCache ??= fetch('/api/wa-otp', { cache: 'no-store' })
      .then(r => r.json())
      .then(d => Boolean(d?.enabled))
      .catch(() => false);
    let alive = true;
    void enabledCache.then(v => alive && setEnabled(v));
    return () => {
      alive = false;
    };
  }, []);
  return enabled;
}

interface Props {
  id: string;
  value: string;
  onChange: (v: string) => void;
  /** Normalized number that passed verification ('' when none). */
  verifiedFor: string;
  onVerified: (wa: string) => void;
  /** Verification is skipped (e.g. number unchanged or feature off). */
  skip?: boolean;
  label: React.ReactNode;
  inputCls: string;
  labelCls: string;
  en?: boolean;
}

/** WhatsApp input that texts a 6-digit code via /api/wa-otp and confirms it in place. */
export const WaVerifyField: React.FC<Props> = ({ id, value, onChange, verifiedFor, onVerified, skip, label, inputCls, labelCls, en }) => {
  const [sentTo, setSentTo] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'error' | 'info'; text: string } | null>(null);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown(c => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const wa = normalizeWa(value);
  const verified = Boolean(wa && wa === verifiedFor);
  const awaitingCode = Boolean(wa && sentTo === wa && !verified);

  const call = async (payload: Record<string, string>) => {
    setBusy(true);
    setMsg(null);
    const res = await fetch('/api/wa-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }).catch(() => null);
    const data = res ? await res.json().catch(() => null) : null;
    setBusy(false);
    return data as { ok?: boolean; error?: string; retryAfter?: number; code?: string } | null;
  };

  const send = async () => {
    if (!wa) return setMsg({ tone: 'error', text: en ? 'Enter a valid Indonesian mobile number, e.g. 081234567890.' : 'Masukkan nomor HP Indonesia yang valid, contoh 081234567890.' });
    const data = await call({ action: 'send', wa });
    if (data?.retryAfter) setCooldown(data.retryAfter);
    if (!data?.ok) return setMsg({ tone: 'error', text: data?.error || (en ? 'Failed to send code.' : 'Gagal mengirim kode.') });
    setSentTo(wa);
    setCode('');
    setCooldown(30);
    setMsg({
      tone: 'info',
      text: data.code
        ? `Mode uji lokal — kode: ${data.code}`
        : en ? 'Code sent to your WhatsApp.' : 'Kode dikirim ke WhatsApp kamu.',
    });
  };

  const verify = async () => {
    if (!wa) return;
    const data = await call({ action: 'verify', wa, code: code.trim() });
    if (!data?.ok) return setMsg({ tone: 'error', text: data?.error || (en ? 'Wrong code.' : 'Kode salah.') });
    setMsg(null);
    onVerified(wa);
  };

  const btn = 'shrink-0 px-3 text-xs font-bold uppercase tracking-wider bg-[var(--pobo-accent-cta)] hover:bg-[var(--pobo-accent-cta-hover)] text-white disabled:opacity-50 cursor-pointer';

  return (
    <div>
      <label htmlFor={id} className={labelCls}>{label}</label>
      <div className="flex gap-2">
        <input
          id={id}
          type="tel"
          inputMode="tel"
          value={value}
          onChange={e => onChange(e.target.value)}
          autoComplete="tel"
          placeholder="08xxxxxxxxxx"
          className={inputCls}
          required
          aria-describedby={`${id}-status`}
        />
        {!skip && !verified && (
          <button type="button" onClick={() => void send()} disabled={busy || cooldown > 0} className={btn}>
            {cooldown > 0 ? `${cooldown}s` : awaitingCode ? (en ? 'Resend' : 'Kirim ulang') : (en ? 'Send code' : 'Kirim kode')}
          </button>
        )}
      </div>
      {!skip && awaitingCode && (
        <div className="flex gap-2 mt-2">
          <label htmlFor={`${id}-code`} className="sr-only">{en ? 'WhatsApp code' : 'Kode WhatsApp'}</label>
          <input
            id={`${id}-code`}
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={code}
            onChange={e => setCode(e.target.value.replace(/\D/g, ''))}
            placeholder={en ? '6-digit code' : 'Kode 6 digit'}
            className={inputCls}
          />
          <button type="button" onClick={() => void verify()} disabled={busy || code.length !== 6} className={btn}>
            {en ? 'Verify' : 'Verifikasi'}
          </button>
        </div>
      )}
      <p id={`${id}-status`} role="status" className="text-xs mt-1 min-h-[1rem]">
        {!skip && verified ? (
          <span className="inline-flex items-center gap-1 text-emerald-600 font-semibold">
            <CheckCircle2 className="w-3.5 h-3.5" /> {en ? 'WhatsApp verified' : 'WhatsApp terverifikasi'}
          </span>
        ) : msg ? (
          <span className={msg.tone === 'error' ? 'text-red-600' : 'text-zinc-500'}>{msg.text}</span>
        ) : null}
      </p>
    </div>
  );
};

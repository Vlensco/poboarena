'use client';

import React, { useState } from 'react';
import { ArrowLeft, Eye, EyeOff, KeyRound, Lock, Mail, ShieldAlert } from 'lucide-react';
import { AdminPage } from '@/views/AdminPage';
import { usePoboApp } from '@/context/PoboContext';
import { PoboLogo } from '@/components/PoboLogo';
import { AdminShellSkeleton } from '@/components/PoboSkeleton';
import type { AdminProfile } from '@/types';

export default function AdminRoutePage() {
  const {
    isSessionReady,
    isAdminLoggedIn,
    completeAdminSession,
    navigateToPage,
    showToast,
  } = usePoboApp();

  const [step, setStep] = useState<'credentials' | 'otp'>('credentials');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [adminId, setAdminId] = useState<number | null>(null);
  const [maskedEmail, setMaskedEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [previewCode, setPreviewCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isSessionReady && !isAdminLoggedIn) {
    return <AdminShellSkeleton />;
  }

  if (!isAdminLoggedIn) {
    const requestOtp = async (action: 'login' | 'resend_otp') => {
      setBusy(true);
      setErrorMsg(null);
      try {
        const res = await fetch('/api/admin/session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action,
            identifier: identifier.trim(),
            password,
          }),
        });
        const data = (await res.json().catch(() => null)) as {
          ok?: boolean;
          step?: string;
          admin?: boolean;
          profile?: AdminProfile;
          adminId?: number;
          maskedEmail?: string;
          previewCode?: string;
          error?: string;
        } | null;

        if (!res.ok || !data?.ok) {
          setErrorMsg(data?.error || 'Kredensial admin tidak valid.');
          return;
        }
        if (data.admin && data.profile) {
          await completeAdminSession(data.profile);
          return;
        }
        if (data.step === 'otp' && data.adminId) {
          setAdminId(data.adminId);
          setMaskedEmail(data.maskedEmail || '');
          setPreviewCode(data.previewCode || null);
          setStep('otp');
          showToast(
            'info',
            `Kode OTP 6 digit telah dikirim ke ${data.maskedEmail || 'email admin'}.`,
            action === 'resend_otp' ? 'OTP Dikirim Ulang' : 'Verifikasi OTP Admin'
          );
        }
      } catch {
        setErrorMsg('Gagal menghubungi server.');
      } finally {
        setBusy(false);
      }
    };

    const onSubmitCredentials = async (e: React.FormEvent) => {
      e.preventDefault();
      await requestOtp('login');
    };

    const onVerifyOtp = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!adminId) return;
      setBusy(true);
      setErrorMsg(null);
      try {
        const res = await fetch('/api/admin/session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'verify_otp',
            adminId,
            code: otpCode.trim(),
          }),
        });
        const data = (await res.json().catch(() => null)) as {
          ok?: boolean;
          profile?: AdminProfile;
          error?: string;
        } | null;
        if (!res.ok || !data?.ok || !data.profile) {
          setErrorMsg(data?.error || 'Kode OTP tidak valid.');
          return;
        }
        await completeAdminSession(data.profile);
      } catch {
        setErrorMsg('Gagal memverifikasi kode OTP.');
      } finally {
        setBusy(false);
      }
    };

    return (
      <div className="min-h-screen relative overflow-hidden bg-[#0d0d0f] text-white flex flex-col items-center justify-center p-4">
        <svg
          aria-hidden="true"
          viewBox="0 0 600 600"
          fill="none"
          className="pointer-events-none select-none absolute -right-24 -bottom-24 w-[420px] h-[420px] opacity-[0.08]"
        >
          <path d="M120 120L560 220L320 265L120 120Z" fill="#ED3237" />
          <path d="M40 520L240 245L365 280L40 520Z" fill="#ED3237" />
        </svg>

        <div className="relative z-10 w-full max-w-md pobo-card shadow-2xl overflow-hidden">
          <div className="bg-[#0d0d0f] text-white border-b border-[#262830] px-6 py-4 flex items-center justify-between">
            <PoboLogo size="sm" variant="light" onClick={() => navigateToPage('home')} />
            <span className="pobo-mono text-[10px] font-semibold uppercase tracking-[0.2em] px-2.5 py-1 bg-[#16171b] text-[#b4b4bc] border border-[#30333d]">
              Admin Panel
            </span>
          </div>

          <div className="p-6 sm:p-7 space-y-5">
            <div className="space-y-1.5">
              <h1 className="pobo-display text-2xl font-bold uppercase text-[var(--pobo-ink)] flex items-center gap-2">
                {step === 'credentials' ? (
                  <Lock className="w-4 h-4 text-[var(--pobo-ink-muted)]" strokeWidth={1.75} />
                ) : (
                  <KeyRound className="w-4 h-4 text-[var(--pobo-ink-muted)]" strokeWidth={1.75} />
                )}
                <span>{step === 'credentials' ? 'Masuk Panel Admin' : 'Verifikasi OTP Admin'}</span>
              </h1>
              <p className="text-xs text-[var(--pobo-ink-muted)]">
                {step === 'credentials'
                  ? 'Masuk menggunakan username atau email admin + password. Kode OTP keamanan akan dikirim ke email admin.'
                  : `Masukkan kode OTP 6 digit yang telah dikirim ke ${maskedEmail || 'email admin kamu'}.`}
              </p>
            </div>

            {step === 'credentials' ? (
              <form onSubmit={onSubmitCredentials} className="space-y-4">
                <div>
                  <label htmlFor="admin-user" className="block pobo-mono text-[11px] uppercase tracking-wider font-semibold text-[var(--pobo-ink)] mb-1">
                    Username atau Email
                  </label>
                  <input
                    id="admin-user"
                    type="text"
                    autoComplete="username"
                    value={identifier}
                    onChange={e => {
                      setIdentifier(e.target.value);
                      setErrorMsg(null);
                    }}
                    required
                    placeholder="Masukkan username atau email admin"
                    className="w-full pobo-input p-3 text-xs"
                  />
                </div>

                <div>
                  <label htmlFor="admin-pass" className="block pobo-mono text-[11px] uppercase tracking-wider font-semibold text-[var(--pobo-ink)] mb-1">
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="admin-pass"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={password}
                      onChange={e => {
                        setPassword(e.target.value);
                        setErrorMsg(null);
                      }}
                      required
                      placeholder="Masukkan password"
                      className="w-full pobo-input p-3 pr-10 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                      className="absolute right-3 top-3 text-[var(--pobo-ink-muted)] hover:text-[var(--pobo-ink)] cursor-pointer"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" strokeWidth={1.75} />
                      ) : (
                        <Eye className="w-4 h-4" strokeWidth={1.75} />
                      )}
                    </button>
                  </div>
                </div>

                {errorMsg && (
                  <p className="text-xs text-[var(--pobo-danger)] font-semibold flex items-center gap-1.5">
                    <ShieldAlert className="w-3.5 h-3.5 text-[var(--pobo-ink-muted)] shrink-0" strokeWidth={1.75} /> {errorMsg}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full min-h-[44px] bg-[#d12328] hover:bg-[#b51c20] disabled:opacity-60 text-white font-bold text-xs uppercase tracking-wider transition flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Mail className="w-3.5 h-3.5" strokeWidth={1.75} />
                  {busy ? 'Memeriksa & Mengirim OTP…' : 'Lanjut & Kirim OTP Email'}
                </button>
              </form>
            ) : (
              <form onSubmit={onVerifyOtp} className="space-y-4">
                {previewCode && (
                  <div className="text-xs bg-zinc-100 border border-zinc-300 text-zinc-900 p-3 font-mono">
                    Mode Simulasi SMTP — Kode OTP: <b>{previewCode}</b>
                  </div>
                )}

                <div>
                  <label htmlFor="admin-otp" className="block pobo-mono text-[11px] uppercase tracking-wider font-semibold text-[var(--pobo-ink)] mb-1">
                    Kode OTP 6 Digit
                  </label>
                  <input
                    id="admin-otp"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    autoComplete="one-time-code"
                    value={otpCode}
                    onChange={e => {
                      setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6));
                      setErrorMsg(null);
                    }}
                    required
                    placeholder="000000"
                    className="w-full pobo-input p-3 text-center text-lg font-mono tracking-[0.4em] font-bold"
                  />
                </div>

                {errorMsg && (
                  <p className="text-xs text-[var(--pobo-danger)] font-semibold flex items-center gap-1.5">
                    <ShieldAlert className="w-3.5 h-3.5 text-[var(--pobo-ink-muted)] shrink-0" strokeWidth={1.75} /> {errorMsg}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={busy || otpCode.length !== 6}
                  className="w-full min-h-[44px] bg-[#d12328] hover:bg-[#b51c20] disabled:opacity-60 text-white font-bold text-xs uppercase tracking-wider transition flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5" strokeWidth={1.75} />
                  {busy ? 'Memverifikasi OTP…' : 'Verifikasi & Masuk Admin'}
                </button>

                <div className="flex items-center justify-between text-xs pt-1">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setStep('credentials');
                      setOtpCode('');
                      setErrorMsg(null);
                    }}
                    className="text-[var(--pobo-ink-muted)] hover:text-[var(--pobo-ink)] cursor-pointer font-medium"
                  >
                    ← Ganti akun
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void requestOtp('resend_otp')}
                    className="text-[var(--pobo-accent-ink)] hover:underline cursor-pointer font-semibold"
                  >
                    Kirim ulang OTP
                  </button>
                </div>
              </form>
            )}

            <div className="pobo-tear-line pt-3 text-center">
              <button
                type="button"
                onClick={() => navigateToPage('home')}
                className="text-xs text-[var(--pobo-ink-muted)] hover:text-[var(--pobo-ink)] inline-flex items-center gap-1.5 cursor-pointer font-semibold"
              >
                <ArrowLeft className="w-3.5 h-3.5 text-[var(--pobo-ink-muted)]" strokeWidth={1.75} /> Kembali ke Beranda
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return <AdminPage />;
}

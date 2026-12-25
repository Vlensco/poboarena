'use client';

import React, { useState, useEffect } from 'react';
import {
  User,
  X,
  Lock,
  Mail,
  AlertCircle,
  ArrowRight,
} from 'lucide-react';
import { AdminProfile, CountryCode, LocaleLang, MatchdayEvent, Position, UserAccount } from '../types';
import { formatEventPrice } from '../lib/i18n';
import { usePoboApp } from '../context/PoboContext';
import { MemberOtpAuth, type OtpLoginResult } from './MemberOtpAuth';
import { TURNSTILE_SITE_KEY, TurnstileWidget } from './TurnstileWidget';

export interface RegistrationOrGooglePayload {
  name: string;
  email: string;
  wa: string;
  password?: string;
  year: number;
  birthDate?: string;
  position: Position;
  shirtSize?: string;
  address: string;
  authProvider: 'manual' | 'google';
  avatarFile?: File | null;
}

interface LoginModalProps {
  isOpen: boolean;
  initialMode?: 'login' | 'signup';
  targetEvent?: MatchdayEvent | null;
  country?: CountryCode;
  lang?: LocaleLang;
  userAccounts?: UserAccount[];
  onClose: () => void;
  onAdminLogin: (username: string, pass: string) => Promise<boolean>;
  onEmailLogin: (email: string) => Promise<OtpLoginResult>;
  onCompleteRegistrationOrGoogleAuth: (payload: RegistrationOrGooglePayload) => void;
  onNotify: (type: 'success' | 'error' | 'info' | 'warning', message: string, title?: string) => void;
}

export const LoginModal: React.FC<LoginModalProps> = ({
  isOpen,
  initialMode = 'login',
  targetEvent = null,
  country = 'id',
  lang = 'id',
  onClose,
  onEmailLogin,
  onCompleteRegistrationOrGoogleAuth,
  onNotify,
}) => {
  const { completeAdminSession } = usePoboApp();
  const [authView, setAuthView] = useState<'login' | 'signup' | 'google' | 'admin'>(initialMode);

  // Admin OTP-only states
  const [adminStep, setAdminStep] = useState<'email' | 'otp'>('email');
  const [adminIdentifier, setAdminIdentifier] = useState('');
  const [adminLoginId, setAdminLoginId] = useState<string | null>(null);
  const [adminOtp, setAdminOtp] = useState('');
  const [adminPreviewCode, setAdminPreviewCode] = useState<string | null>(null);
  const [adminBusy, setAdminBusy] = useState(false);
  const [adminError, setAdminError] = useState<string | null>(null);
  const [adminCaptcha, setAdminCaptcha] = useState<string | null>(null);
  const [adminWidgetKey, setAdminWidgetKey] = useState(0);
  const adminCaptchaPending = Boolean(TURNSTILE_SITE_KEY) && !adminCaptcha;

  useEffect(() => {
    if (isOpen) {
      setAuthView(initialMode);
      setAdminStep('email');
      setAdminError(null);
      setAdminOtp('');
      setAdminPreviewCode(null);
    }
  }, [isOpen, initialMode]);

  if (!isOpen) return null;

  const handleCloseAll = () => {
    setAdminError(null);
    setAdminStep('email');
    setAdminOtp('');
    onClose();
  };

  const requestAdminOtp = async (action: 'login' | 'resend_otp') => {
    setAdminBusy(true);
    setAdminError(null);
    try {
      const res = await fetch('/api/admin/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, identifier: adminIdentifier.trim(), turnstileToken: adminCaptcha }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        step?: string;
        admin?: boolean;
        profile?: AdminProfile;
        loginId?: string;
        previewCode?: string;
        error?: string;
      } | null;
      if (!res.ok || !data?.ok) {
        setAdminError(data?.error || 'Akun admin tidak ditemukan.');
        return;
      }
      if (data.admin && data.profile) {
        await completeAdminSession(data.profile);
        handleCloseAll();
        return;
      }
      if (data.step === 'otp' && data.loginId) {
        setAdminLoginId(data.loginId);
        setAdminPreviewCode(data.previewCode || null);
        setAdminStep('otp');
        onNotify('info', 'Jika akun admin terdaftar, kode OTP 6 digit sudah dikirim ke email admin.', 'OTP Admin');
      }
    } catch {
      setAdminError('Gagal menghubungi server.');
    } finally {
      setAdminBusy(false);
      if (TURNSTILE_SITE_KEY) {
        setAdminCaptcha(null);
        setAdminWidgetKey(k => k + 1); // token is single-use
      }
    }
  };

  const verifyAdminOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminLoginId) return;
    setAdminBusy(true);
    setAdminError(null);
    try {
      const res = await fetch('/api/admin/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'verify_otp', loginId: adminLoginId, code: adminOtp.trim() }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        profile?: AdminProfile;
        error?: string;
      } | null;
      if (!res.ok || !data?.ok || !data.profile) {
        setAdminError(data?.error || 'Kode OTP tidak valid.');
        return;
      }
      await completeAdminSession(data.profile);
      setAdminIdentifier('');
      setAdminOtp('');
      handleCloseAll();
    } catch {
      setAdminError('Gagal memverifikasi OTP.');
    } finally {
      setAdminBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#09090b]/85 backdrop-blur-sm">
      <div className="w-full max-w-md pobo-card shadow-2xl max-h-[92vh] overflow-y-auto">
        {/* Header */}
        <div className="bg-[#0d0d0f] text-white border-b border-[#262830] px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setAuthView(authView === 'admin' ? 'login' : 'admin');
                setAdminStep('email');
                setAdminError(null);
              }}
              className="w-9 h-9 bg-[#16171b] border border-[#30333d] hover:border-white text-white flex items-center justify-center transition cursor-pointer"
              title="Portal POBO ARENA"
            >
              {authView === 'admin' ? (
                <Lock className="w-4 h-4 text-[#b4b4bc]" strokeWidth={1.75} />
              ) : (
                <User className="w-4 h-4 text-[#b4b4bc]" strokeWidth={1.75} />
              )}
            </button>
            <div>
              <h3 className="pobo-display uppercase font-bold text-white text-base tracking-wide">
                {authView === 'admin' ? 'Login Admin (OTP)' : 'Masuk / Daftar Member'}
              </h3>
              <p className="pobo-mono text-[10px] text-[#8e909c] uppercase tracking-wider">
                {authView === 'admin'
                  ? 'Tanpa password · OTP email admin'
                  : 'Tanpa password, cukup kode OTP email'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleCloseAll}
            className="text-[#b4b4bc] hover:text-white p-1.5 border border-[#2c2e38] bg-[#16171b] transition cursor-pointer"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {/* Context Banner when triggered from an Event */}
          {targetEvent && authView !== 'admin' && (
            <div className="pobo-subsurface border-l-[3px] border-l-[color:var(--pobo-accent)] p-3.5 space-y-1">
              <span className="pobo-mono text-[10px] font-bold uppercase tracking-wider text-[var(--pobo-accent-ink)] block">
                Pendaftaran Event
              </span>
              <p className="text-xs font-bold text-[var(--pobo-ink)] truncate">
                {targetEvent.title}
              </p>
              <p className="text-[11px] text-[var(--pobo-ink-muted)]">
                {lang === 'en'
                  ? `Sign in with an email OTP code, then continue to ticket payment (${formatEventPrice(targetEvent.price, targetEvent.country || country)}).`
                  : `Masuk dengan kode OTP email, lalu lanjut ke pembayaran tiket (${formatEventPrice(targetEvent.price, targetEvent.country || country)}).`}
              </p>
            </div>
          )}

          {authView !== 'admin' && (
            <MemberOtpAuth
              lang={lang}
              country={country}
              submitLabel={targetEvent ? 'Buat akun & lanjut daftar event' : 'Buat akun'}
              onLogin={async email => {
                const r = await onEmailLogin(email);
                if (r === 'ok') handleCloseAll();
                return r;
              }}
              onRegister={payload => {
                handleCloseAll();
                onCompleteRegistrationOrGoogleAuth(payload);
              }}
              onNotify={onNotify}
              onAdminShortcut={() => setAuthView('admin')}
            />
          )}

          {/* ADMIN VIEW (OTP-ONLY, NO PASSWORD) */}
          {authView === 'admin' && (
            adminStep === 'email' ? (
              <form
                onSubmit={e => {
                  e.preventDefault();
                  void requestAdminOtp('login');
                }}
                className="space-y-4 pt-1"
              >
                <p className="text-xs text-[var(--pobo-ink-muted)]">
                  Masukkan email atau username Admin / Superadmin. Kode OTP 6 digit akan dikirim ke email terdaftar.
                </p>
                <div>
                  <label className="block pobo-mono text-[11px] uppercase tracking-wider font-semibold text-[var(--pobo-ink)] mb-1">
                    Email atau Username Admin
                  </label>
                  <input
                    type="text"
                    value={adminIdentifier}
                    onChange={e => {
                      setAdminIdentifier(e.target.value);
                      setAdminError(null);
                    }}
                    required
                    placeholder="admin@email.com atau username"
                    className="w-full pobo-input p-3 text-xs"
                  />
                </div>

                {adminError && (
                  <p className="text-xs text-[var(--pobo-danger)] font-medium flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 text-[var(--pobo-danger)] shrink-0" strokeWidth={1.75} />
                    <span>{adminError}</span>
                  </p>
                )}

                <button
                  type="submit"
                  disabled={adminBusy || adminCaptchaPending}
                  className="w-full min-h-[44px] bg-[var(--pobo-accent-cta)] hover:bg-[var(--pobo-accent-cta-hover)] disabled:opacity-60 text-white font-bold text-xs uppercase tracking-wider transition flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Mail className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>{adminBusy ? 'Mengirim OTP…' : 'Kirim Kode OTP'}</span>
                </button>

                <div className="pt-1 text-center">
                  <button
                    type="button"
                    onClick={() => setAuthView('login')}
                    className="text-xs text-[var(--pobo-ink-muted)] hover:text-[var(--pobo-ink)] transition cursor-pointer font-semibold"
                  >
                    Kembali ke Login Member
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={verifyAdminOtp} className="space-y-4 pt-1">
                <p className="text-xs text-[var(--pobo-ink-muted)]">
                  Jika akun admin terdaftar, kode OTP 6 digit sudah dikirim ke email admin. Masukkan kodenya di bawah.
                </p>

                {adminPreviewCode && (
                  <div className="text-xs bg-zinc-100 border border-zinc-300 text-zinc-900 p-3 font-mono">
                    Mode Simulasi SMTP — Kode OTP: <b>{adminPreviewCode}</b>
                  </div>
                )}

                <div>
                  <label className="block pobo-mono text-[11px] uppercase tracking-wider font-semibold text-[var(--pobo-ink)] mb-1">
                    Kode OTP 6 Digit
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={adminOtp}
                    onChange={e => {
                      setAdminOtp(e.target.value.replace(/\D/g, '').slice(0, 6));
                      setAdminError(null);
                    }}
                    required
                    placeholder="000000"
                    className="w-full pobo-input p-3 text-center font-mono text-lg tracking-[0.4em] font-bold"
                  />
                </div>

                {adminError && (
                  <p className="text-xs text-[var(--pobo-danger)] font-medium flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 text-[var(--pobo-danger)] shrink-0" strokeWidth={1.75} />
                    <span>{adminError}</span>
                  </p>
                )}

                <button
                  type="submit"
                  disabled={adminBusy || adminOtp.length !== 6}
                  className="w-full min-h-[44px] bg-[var(--pobo-accent-cta)] hover:bg-[var(--pobo-accent-cta-hover)] disabled:opacity-60 text-white font-bold text-xs uppercase tracking-wider transition flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <span>{adminBusy ? 'Memverifikasi…' : 'Verifikasi & Masuk Admin'}</span>
                  <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
                </button>

                <div className="flex items-center justify-between text-xs pt-1">
                  <button
                    type="button"
                    disabled={adminBusy}
                    onClick={() => {
                      setAdminStep('email');
                      setAdminOtp('');
                      setAdminError(null);
                    }}
                    className="text-[var(--pobo-ink-muted)] hover:text-[var(--pobo-ink)] cursor-pointer font-semibold"
                  >
                    ← Ganti akun
                  </button>
                  <button
                    type="button"
                    disabled={adminBusy || adminCaptchaPending}
                    onClick={() => void requestAdminOtp('resend_otp')}
                    className="text-[var(--pobo-accent-ink)] hover:underline cursor-pointer font-semibold"
                  >
                    Kirim ulang OTP
                  </button>
                </div>
              </form>
            )
          )}
          {authView === 'admin' && <TurnstileWidget key={adminWidgetKey} onToken={setAdminCaptcha} />}
        </div>
      </div>
    </div>
  );
};

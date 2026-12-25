'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Mail,
  X,
  RefreshCw,
  AlertCircle,
  Loader2,
  ArrowRight,
} from 'lucide-react';
import { TURNSTILE_SITE_KEY, TurnstileWidget } from './TurnstileWidget';

interface EmailOtpModalProps {
  isOpen: boolean;
  email: string;
  userName: string;
  submitLabel?: string;
  onVerified: () => void;
  onClose: () => void;
}

type DeliveryStatus = 'sent_via_smtp' | 'simulation_mode' | 'smtp_failed' | null;

export const EmailOtpModal: React.FC<EmailOtpModalProps> = ({
  isOpen,
  email,
  userName,
  submitLabel = 'Verifikasi Kode OTP',
  onVerified,
  onClose,
}) => {
  const [inputOtp, setInputOtp] = useState('');
  const [previewCode, setPreviewCode] = useState('');
  const [deliveryStatus, setDeliveryStatus] = useState<DeliveryStatus>(null);
  const [smtpWarning, setSmtpWarning] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  // A code was already sent moments ago (e.g. modal reopened): keep the form, show a live countdown.
  const [recentlySent, setRecentlySent] = useState(false);
  // Sends wait for a Turnstile token (when the captcha is configured); each token is single-use.
  const [pendingSend, setPendingSend] = useState<'send' | 'resend' | null>(null);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [widgetKey, setWidgetKey] = useState(0);

  const sendOtpRequest = useCallback(
    async (mode: 'send' | 'resend', turnstileToken: string | null) => {
      if (!email) return;
      setIsSending(true);
      setErrorMessage(null);
      setSmtpWarning(null);

      try {
        const endpoint = mode === 'resend' ? '/api/email-otp/resend' : '/api/email-otp/send';
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, name: userName, turnstileToken }),
        });
        const data = await response.json();

        if (response.status === 429 && Number(data.retryAfter) > 0) {
          setResendCooldown(Number(data.retryAfter));
          if (mode === 'send') setRecentlySent(true);
          return;
        }
        if (!response.ok || !data.success) {
          setErrorMessage(data.error || 'Gagal mengirim kode OTP ke email.');
          return;
        }
        setRecentlySent(false);

        setDeliveryStatus(data.deliveryStatus || 'simulation_mode');
        setPreviewCode(data.code || '');
        if (data.deliveryStatus === 'smtp_failed' && data.smtpError) {
          setSmtpWarning(data.smtpError);
        }
        if (data.code && data.deliveryStatus !== 'sent_via_smtp') {
          setInputOtp(data.code);
        }
        setResendCooldown(30);
      } catch {
        setErrorMessage('Tidak dapat menghubungi server OTP. Pastikan server berjalan.');
      } finally {
        setIsSending(false);
      }
    },
    [email, userName]
  );

  useEffect(() => {
    if (isOpen && email) {
      setInputOtp('');
      setPreviewCode('');
      setDeliveryStatus(null);
      setSmtpWarning(null);
      setErrorMessage(null);
      setIsVerifying(false);
      setRecentlySent(false);
      setPendingSend('send');
    }
  }, [isOpen, email]);

  useEffect(() => {
    if (!pendingSend || (TURNSTILE_SITE_KEY && !captchaToken)) return;
    const mode = pendingSend;
    setPendingSend(null);
    void sendOtpRequest(mode, captchaToken).finally(() => {
      if (!TURNSTILE_SITE_KEY) return;
      setCaptchaToken(null);
      setWidgetKey(k => k + 1); // token consumed: get a fresh one for the next resend
    });
  }, [pendingSend, captchaToken, sendOtpRequest]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown(prev => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (inputOtp.trim().length !== 6 || isVerifying || isSending) return;

    setIsVerifying(true);
    setErrorMessage(null);

    try {
      const response = await fetch('/api/email-otp/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, code: inputOtp.trim() }),
      });
      const data = await response.json();

      if (response.ok && data.success) {
        onVerified();
      } else {
        setErrorMessage(data.error || 'Kode OTP tidak valid atau sudah kedaluwarsa.');
      }
    } catch {
      setErrorMessage('Gagal memverifikasi kode OTP dengan server. Silakan coba lagi.');
    } finally {
      setIsVerifying(false);
    }
  };

  const handleResend = async () => {
    if (resendCooldown > 0 || isSending) return;
    setInputOtp('');
    setPendingSend('resend');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#09090b]/85 backdrop-blur-sm p-4">
      <div className="pobo-card max-w-md w-full shadow-2xl overflow-hidden">
        <div className="bg-[#0d0d0f] text-white border-b border-[#262830] px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-[#16171b] border border-[#30333d] text-white flex items-center justify-center shrink-0">
              <Mail className="w-4 h-4 text-[#b4b4bc]" strokeWidth={1.75} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="pobo-display text-base font-bold uppercase tracking-wide text-white">
                  Verifikasi Email
                </h3>
                <span className="pobo-mono text-[10px] font-bold uppercase px-2 py-0.5 bg-[#16171b] border border-[#30333d] text-[#b4b4bc]">
                  OTP Gmail
                </span>
              </div>
              <p className="pobo-mono text-[11px] text-[#8e909c] truncate max-w-[240px]">
                {email || 'email'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-[#b4b4bc] hover:text-white p-1.5 border border-[#2c2e38] bg-[#16171b] cursor-pointer"
            aria-label="Tutup modal OTP"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {/* Status Card */}
          {pendingSend && !isSending ? (
            <div className="pobo-subsurface p-3.5 text-xs flex items-center gap-2.5 text-[var(--pobo-ink)]">
              <Loader2 className="w-4 h-4 animate-spin text-[var(--pobo-ink-muted)] shrink-0" strokeWidth={1.75} />
              <span>Menunggu verifikasi keamanan…</span>
            </div>
          ) : isSending ? (
            <div className="pobo-subsurface p-3.5 text-xs flex items-center gap-2.5 text-[var(--pobo-ink)]">
              <Loader2 className="w-4 h-4 animate-spin text-[var(--pobo-ink-muted)] shrink-0" strokeWidth={1.75} />
              <span>Mengirim kode OTP 6 digit ke {email}...</span>
            </div>
          ) : deliveryStatus === 'sent_via_smtp' ? (
            <div className="pobo-subsurface p-3.5 text-xs space-y-1.5">
              <div className="flex items-center justify-between text-[var(--pobo-ink)] font-bold">
                <span>Kode OTP terkirim ke Gmail</span>
                <span className="pobo-mono text-[10px] text-[var(--pobo-ink-muted)]">Berlaku 10 menit</span>
              </div>
              <p className="text-[11px] text-[var(--pobo-ink-muted)] leading-relaxed">
                Halo <strong className="text-[var(--pobo-ink)]">{userName}</strong>, cek Inbox atau folder Spam di{' '}
                <span className="pobo-mono text-[var(--pobo-ink)]">{email}</span> lalu masukkan kode 6 digit di bawah.
              </p>
            </div>
          ) : deliveryStatus === 'smtp_failed' ? (
            <div className="bg-[var(--pobo-danger-soft)] border border-[var(--pobo-danger-border)] p-3.5 text-xs space-y-2">
              <div className="text-[var(--pobo-danger)] font-bold">Pengiriman SMTP Gagal</div>
              <p className="text-[11px] text-[var(--pobo-danger)] leading-relaxed">
                {smtpWarning || 'Periksa konfigurasi GMAIL_USER dan GMAIL_APP_PASSWORD di .env.'}
              </p>
              {previewCode && (
                <div className="flex items-center justify-between pt-1.5 border-t border-[var(--pobo-danger-border)]">
                  <span className="text-[11px] text-[var(--pobo-ink)]">
                    Kode fallback dev:{' '}
                    <strong className="pobo-mono tracking-widest text-[var(--pobo-ink)]">{previewCode}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setInputOtp(previewCode);
                      setErrorMessage(null);
                    }}
                    className="text-[11px] text-[var(--pobo-accent-ink)] underline cursor-pointer font-semibold"
                  >
                    Isi kode otomatis
                  </button>
                </div>
              )}
            </div>
          ) : deliveryStatus === 'simulation_mode' ? (
            <div className="pobo-subsurface p-3.5 text-xs space-y-1.5">
              <div className="flex items-center justify-between text-[var(--pobo-ink)] font-bold">
                <span>Mode Simulasi Lokal</span>
                {previewCode && (
                  <span className="pobo-mono text-sm font-extrabold text-[var(--pobo-ink)] tracking-widest bg-[var(--pobo-bg)] px-2.5 py-0.5 border border-[var(--pobo-border)]">
                    {previewCode}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-[var(--pobo-ink-muted)] leading-relaxed">
                SMTP Gmail belum dikonfigurasi di <code className="text-[var(--pobo-ink)]">.env</code>.
              </p>
              {previewCode && (
                <button
                  type="button"
                  onClick={() => {
                    setInputOtp(previewCode);
                    setErrorMessage(null);
                  }}
                  className="text-[11px] text-[var(--pobo-accent-ink)] underline font-semibold cursor-pointer"
                >
                  Isi kode otomatis
                </button>
              )}
            </div>
          ) : recentlySent ? (
            <div className="pobo-subsurface p-3.5 text-xs space-y-1.5" aria-live="polite">
              <div className="text-[var(--pobo-ink)] font-bold">Kode OTP sudah dikirim barusan</div>
              <p className="text-[11px] text-[var(--pobo-ink-muted)] leading-relaxed">
                Cek Inbox atau folder Spam di <span className="pobo-mono text-[var(--pobo-ink)]">{email}</span>.{' '}
                {resendCooldown > 0
                  ? <>Bisa minta kode baru dalam <strong className="pobo-mono text-[var(--pobo-ink)]">{resendCooldown} detik</strong>.</>
                  : 'Belum dapat? Klik Kirim Ulang di bawah.'}
              </p>
            </div>
          ) : null}

          {!isSending && deliveryStatus === null && !recentlySent && errorMessage ? (
            <div className="bg-[var(--pobo-danger-soft)] border border-[var(--pobo-danger-border)] p-4 text-xs space-y-3">
              <div className="flex items-start gap-2 text-[var(--pobo-danger)] font-bold">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.75} />
                <span>{errorMessage}</span>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-full min-h-[40px] border border-[var(--pobo-border-strong)] bg-[var(--pobo-bg)] text-[var(--pobo-ink)] font-bold text-xs uppercase tracking-wider cursor-pointer"
              >
                Gunakan Email Lain
              </button>
            </div>
          ) : (
          <>
          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label className="block pobo-mono text-[11px] uppercase tracking-wider font-semibold text-[var(--pobo-ink)] mb-1.5">
                Kode OTP Email (6 Digit)
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={inputOtp}
                onChange={e => {
                  setInputOtp(e.target.value.replace(/\D/g, ''));
                  setErrorMessage(null);
                }}
                placeholder="000000"
                autoFocus
                className="w-full pobo-input p-3 text-center pobo-mono text-lg font-extrabold tracking-widest"
                required
              />
            </div>

            {errorMessage && (
              <p className="text-xs text-[var(--pobo-danger)] font-medium flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 text-[var(--pobo-ink-muted)] shrink-0" strokeWidth={1.75} />
                <span>{errorMessage}</span>
              </p>
            )}

            <button
              type="submit"
              disabled={inputOtp.length !== 6 || isVerifying || isSending}
              className="w-full min-h-[44px] bg-[var(--pobo-accent-cta)] hover:bg-[var(--pobo-accent-cta-hover)] disabled:opacity-45 text-white font-bold text-xs uppercase tracking-wider transition flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {isVerifying ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" strokeWidth={1.75} />
                  <span>Memverifikasi Kode...</span>
                </>
              ) : (
                <>
                  <span>{submitLabel}</span>
                  <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
                </>
              )}
            </button>
          </form>

          <TurnstileWidget key={widgetKey} onToken={setCaptchaToken} />

          <div className="pobo-tear-line flex items-center justify-center pt-3 text-xs">
            <button
              type="button"
              disabled={resendCooldown > 0 || isSending || pendingSend !== null}
              onClick={handleResend}
              className="text-[var(--pobo-ink-muted)] hover:text-[var(--pobo-ink)] disabled:opacity-45 inline-flex items-center gap-1.5 cursor-pointer font-semibold"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSending ? 'animate-spin' : ''}`} strokeWidth={1.75} />
              <span>
                {resendCooldown > 0 ? `Kirim ulang dalam ${resendCooldown} detik` : 'Kirim Ulang Kode OTP'}
              </span>
            </button>
          </div>
          </>
          )}
        </div>
      </div>
    </div>
  );
};

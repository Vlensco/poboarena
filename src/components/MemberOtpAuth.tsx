'use client';

import React, { useRef, useState } from 'react';
import { ArrowRight, ArrowLeft, AlertCircle, Camera, ExternalLink, Mail } from 'lucide-react';
import { SHIRT_SIZES, type CountryCode, type LocaleLang, type Position } from '../types';
import { COUNTRY_CONFIGS } from '../lib/i18n';
import { EmailOtpModal } from './EmailOtpModal';
import type { RegistrationOrGooglePayload } from './LoginModal';
import { WaVerifyField, useWaVerifyEnabled } from './WaVerifyField';
import { normalizeWa } from '@/lib/wa';

export type OtpLoginResult = 'ok' | 'new' | 'error';

interface Props {
  lang?: LocaleLang;
  country?: CountryCode;
  initialPosition?: Position;
  showPosition?: boolean;
  submitLabel?: string;
  /** Called after the OTP is verified: 'ok' = existing member signed in, 'new' = ask for profile. */
  onLogin: (email: string) => Promise<OtpLoginResult>;
  onRegister: (payload: RegistrationOrGooglePayload) => void;
  onNotify: (type: 'success' | 'error' | 'info' | 'warning', message: string, title?: string) => void;
  /** Typing "admin" as the email opens the admin form. */
  onAdminShortcut?: () => void;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const labelCls = 'block pobo-mono text-[11px] uppercase tracking-wider font-semibold text-[var(--pobo-ink)] mb-1';
const btnCls =
  'w-full min-h-[46px] bg-[var(--pobo-accent-cta)] hover:bg-[var(--pobo-accent-cta-hover)] disabled:opacity-60 text-white font-bold text-xs uppercase tracking-wider transition inline-flex items-center justify-center gap-1.5 cursor-pointer';

/** Passwordless member sign-in / sign-up: email -> Gmail OTP -> (new members only) profile + mandatory face photo & shirt size. */
export const MemberOtpAuth: React.FC<Props> = ({
  lang = 'id',
  country = 'id',
  initialPosition = 'FORWARD',
  showPosition = true,
  submitLabel,
  onLogin,
  onRegister,
  onNotify,
  onAdminShortcut,
}) => {
  const en = lang === 'en';
  const [step, setStep] = useState<'email' | 'profile'>('email');
  const [email, setEmail] = useState('');
  const [otpOpen, setOtpOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [name, setName] = useState('');
  const [wa, setWa] = useState('');
  const [waVerifiedFor, setWaVerifiedFor] = useState('');
  const waVerify = useWaVerifyEnabled();
  const [birthDate, setBirthDate] = useState('1996-01-01');
  const [position, setPosition] = useState<Position>(initialPosition);
  const [shirtSize, setShirtSize] = useState('');
  const [address, setAddress] = useState('');
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const avatarInputRef = useRef<HTMLInputElement>(null);

  const clean = email.trim().toLowerCase();

  const handleAvatarPick = (file: File | undefined) => {
    if (!file) return;
    setAvatarFile(file);
    const reader = new FileReader();
    reader.onload = () => setAvatarPreview(String(reader.result || ''));
    reader.readAsDataURL(file);
  };

  const submitEmail = (e: React.FormEvent) => {
    e.preventDefault();
    if (clean === 'admin' && onAdminShortcut) return onAdminShortcut();
    if (!EMAIL_RE.test(clean)) return setError(en ? 'Enter a valid email address.' : 'Masukkan alamat email yang valid.');
    setError('');
    setOtpOpen(true);
  };

  const afterOtp = async () => {
    setOtpOpen(false);
    setBusy(true);
    const result = await onLogin(clean);
    setBusy(false);
    if (result === 'new') setStep('profile');
    else if (result === 'error') setError(en ? 'Sign-in failed, please try again.' : 'Gagal masuk, coba lagi.');
  };

  const submitProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !wa.trim() || !address.trim()) {
      return onNotify('warning', en ? 'Complete name, WhatsApp and city.' : 'Lengkapi nama, nomor WhatsApp, dan domisili.', en ? 'Incomplete' : 'Data Belum Lengkap');
    }
    if (!normalizeWa(wa)) {
      return onNotify('warning', en ? 'Enter a valid Indonesian mobile number, e.g. 081234567890.' : 'Nomor WhatsApp tidak valid. Contoh: 081234567890', en ? 'Invalid Phone' : 'Nomor Tidak Valid');
    }
    if (waVerify && normalizeWa(wa) !== waVerifiedFor) {
      return onNotify('warning', en ? 'Verify your WhatsApp number with the code we send.' : 'Verifikasi nomor WhatsApp dengan kode yang kami kirim.', en ? 'Verify WhatsApp' : 'Verifikasi WhatsApp');
    }
    if (!birthDate) {
      return onNotify('warning', en ? 'Select your birth date.' : 'Pilih tanggal lahir kamu.', en ? 'Birth Date Required' : 'Tanggal Lahir Wajib');
    }
    if (!shirtSize) {
      return onNotify('warning', en ? 'Select your jersey shirt size.' : 'Pilih ukuran baju kamu terlebih dahulu.', en ? 'Shirt Size Required' : 'Ukuran Baju Wajib');
    }
    if (!avatarFile) {
      return onNotify(
        'warning',
        en
          ? 'Please upload a clear photo of your real face before continuing.'
          : 'Wajib upload foto wajah asli kamu sebelum membuat akun.',
        en ? 'Face Photo Required' : 'Foto Wajah Wajib Diupload'
      );
    }
    const derivedYear = Number(birthDate.slice(0, 4)) || 1996;
    onRegister({
      name: name.trim(),
      email: clean,
      wa: wa.trim(),
      year: derivedYear,
      birthDate,
      position: showPosition ? position : 'FORWARD',
      shirtSize,
      address: address.trim(),
      authProvider: 'manual',
      avatarFile,
    });
  };

  return (
    <>
      {step === 'email' ? (
        <form onSubmit={submitEmail} className="space-y-3">
          <div>
            <label htmlFor="otp-email" className={labelCls}>Email</label>
            <input
              id="otp-email"
              type="text"
              inputMode="email"
              autoComplete="email"
              value={email}
              onChange={e => { setEmail(e.target.value); setError(''); }}
              placeholder="nama@gmail.com"
              className="w-full pobo-input p-3 text-sm"
              required
            />
            <p className="text-[11px] text-[var(--pobo-ink-muted)] mt-1.5">
              {en
                ? 'We email you a 6-digit code. No password needed — new here? You will fill in your profile after the code.'
                : 'Kami kirim kode 6 digit ke email kamu. Tanpa password. Belum punya akun? Isi profil setelah kode diverifikasi.'}
            </p>
          </div>
          {error && <p role="alert" className="text-xs font-semibold text-[var(--pobo-accent-cta)]">{error}</p>}
          <button type="submit" disabled={busy} className={btnCls}>
            <Mail className="w-4 h-4" strokeWidth={1.75} />
            <span>{busy ? (en ? 'Signing in…' : 'Memproses…') : en ? 'Send OTP code' : 'Kirim kode OTP'}</span>
          </button>
        </form>
      ) : (
        <form onSubmit={submitProfile} className="space-y-3">
          <div className="pobo-subsurface p-3 text-[11px] text-[var(--pobo-ink-muted)]">
            {en ? 'Email verified: ' : 'Email terverifikasi: '}
            <b className="text-[var(--pobo-ink)] break-all">{clean}</b>.{' '}
            {en ? 'Complete your profile & upload your face photo to continue.' : 'Lengkapi profil & upload foto wajah asli untuk membuat akun.'}
          </div>

          <div className="bg-[var(--pobo-danger-soft)] border border-[var(--pobo-danger-border)] p-3 space-y-2">
            <div className="flex items-start gap-2 text-[11px] text-[var(--pobo-ink)]">
              <AlertCircle className="w-4 h-4 text-[var(--pobo-danger)] shrink-0 mt-0.5" strokeWidth={1.75} />
              <span>
                <b>Wajib upload foto wajah asli &amp; jelas</b> (foto profil ini dipakai untuk verifikasi identitas di gate event dan profil resmi peserta).
              </span>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => avatarInputRef.current?.click()}
                className="w-16 h-16 border-2 border-dashed border-[var(--pobo-border-strong)] bg-[var(--pobo-bg)] flex items-center justify-center overflow-hidden shrink-0 cursor-pointer hover:border-[color:var(--pobo-accent)]"
              >
                {avatarPreview ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={avatarPreview} alt="Preview foto wajah" className="w-full h-full object-cover" />
                ) : (
                  <Camera className="w-5 h-5 text-[var(--pobo-ink-muted)]" strokeWidth={1.75} />
                )}
              </button>
              <div className="space-y-1">
                <button
                  type="button"
                  onClick={() => avatarInputRef.current?.click()}
                  className="px-3 py-1.5 border border-[var(--pobo-border-strong)] bg-[var(--pobo-bg)] text-xs font-bold text-[var(--pobo-ink)] cursor-pointer"
                >
                  {avatarFile ? 'Ganti Foto Wajah' : 'Upload Foto Wajah *'}
                </button>
                <p className="text-[10px] text-[var(--pobo-ink-muted)]">
                  {avatarFile ? avatarFile.name : 'Format JPG/PNG/WebP · Wajib diisi'}
                </p>
              </div>
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={e => handleAvatarPick(e.target.files?.[0])}
              />
            </div>
          </div>

          <div>
            <label htmlFor="otp-name" className={labelCls}>{en ? 'Full name' : 'Nama lengkap'}</label>
            <input id="otp-name" value={name} onChange={e => setName(e.target.value)} autoComplete="name" className="w-full pobo-input p-3 text-sm" required />
          </div>
          <WaVerifyField
            id="otp-wa"
            value={wa}
            onChange={setWa}
            verifiedFor={waVerifiedFor}
            onVerified={setWaVerifiedFor}
            skip={!waVerify}
            label="WhatsApp"
            inputCls="flex-1 min-w-0 pobo-input p-3 text-sm"
            labelCls={labelCls}
            en={en}
          />
          <div className={`grid gap-3 ${showPosition ? 'grid-cols-2' : 'grid-cols-1'}`}>
            <div>
              <label htmlFor="otp-birth" className={labelCls}>{en ? 'Birth date' : 'Tanggal lahir'}</label>
              <input
                id="otp-birth"
                type="date"
                min="1940-01-01"
                max={`${new Date().getFullYear() - 5}-12-31`}
                value={birthDate}
                onChange={e => setBirthDate(e.target.value)}
                className="w-full pobo-input p-3 text-sm"
                required
              />
            </div>
            {showPosition && (
              <div>
                <label htmlFor="otp-pos" className={labelCls}>{en ? 'Position' : 'Posisi'}</label>
                <select id="otp-pos" value={position} onChange={e => setPosition(e.target.value as Position)} className="w-full pobo-input p-3 text-sm">
                  <option value="FORWARD">Forward</option>
                  <option value="MIDFIELD">Midfielder</option>
                  <option value="BACK">Defender</option>
                  <option value="GK">GK</option>
                </select>
              </div>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <label htmlFor="otp-shirt" className="pobo-mono text-[11px] uppercase tracking-wider font-semibold text-[var(--pobo-ink)]">
                {en ? 'Shirt / Jersey Size' : 'Ukuran Baju (Jersey)'}
              </label>
              <a
                href="http://pobosportswear.com/sizing"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[11px] font-semibold text-[var(--pobo-accent-ink)] inline-flex items-center gap-1 hover:underline"
              >
                {en ? 'Size Chart' : 'Lihat Size Chart'} <ExternalLink className="w-3 h-3" strokeWidth={1.75} />
              </a>
            </div>
            <select
              id="otp-shirt"
              value={shirtSize}
              onChange={e => setShirtSize(e.target.value)}
              className="w-full pobo-input p-3 text-sm"
              required
            >
              <option value="">{en ? '— Select Shirt Size —' : '— Pilih Ukuran Baju —'}</option>
              {SHIRT_SIZES.map(sz => (
                <option key={sz} value={sz}>
                  {sz}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="otp-city" className={labelCls}>{en ? 'City' : 'Domisili'}</label>
            <input id="otp-city" value={address} onChange={e => setAddress(e.target.value)} placeholder={(COUNTRY_CONFIGS[country] || COUNTRY_CONFIGS.id).cityPlaceholder} className="w-full pobo-input p-3 text-sm" required />
          </div>
          <button type="submit" className={btnCls}>
            <span>{submitLabel || (en ? 'Create account' : 'Buat akun')}</span>
            <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
          </button>
          <button type="button" onClick={() => setStep('email')} className="w-full text-xs text-[var(--pobo-ink-muted)] inline-flex items-center justify-center gap-1 py-2 cursor-pointer">
            <ArrowLeft className="w-3.5 h-3.5" /> {en ? 'Use another email' : 'Ganti email'}
          </button>
        </form>
      )}

      <EmailOtpModal
        isOpen={otpOpen}
        email={clean}
        userName={name || clean.split('@')[0]}
        submitLabel={en ? 'Verify & continue' : 'Verifikasi & lanjut'}
        onVerified={() => void afterOtp()}
        onClose={() => setOtpOpen(false)}
      />
    </>
  );
};

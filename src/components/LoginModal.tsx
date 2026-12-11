'use client';

import React, { useState, useEffect } from 'react';
import {
  User,
  X,
  Lock,
  Eye,
  EyeOff,
  AlertCircle,
  ArrowRight
} from 'lucide-react';
import { CountryCode, LocaleLang, MatchdayEvent, Position, UserAccount } from '../types';
import { formatEventPrice } from '../lib/i18n';
import { MemberOtpAuth, type OtpLoginResult } from './MemberOtpAuth';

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
  onAdminLogin,
  onEmailLogin,
  onCompleteRegistrationOrGoogleAuth,
  onNotify
}) => {
  const [authView, setAuthView] = useState<'login' | 'signup' | 'google' | 'admin'>(initialMode);

  // Admin form states
  const [adminUsername, setAdminUsername] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [showAdminPassword, setShowAdminPassword] = useState(false);
  const [adminError, setAdminError] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setAuthView(initialMode);
      setAdminError(false);
    }
  }, [isOpen, initialMode]);

  if (!isOpen) return null;

  const handleCloseAll = () => {
    setAdminError(false);
    onClose();
  };

  const handleAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const success = await onAdminLogin(adminUsername.trim(), adminPassword.trim());
    if (success) {
      setAdminError(false);
      setAdminUsername('');
      setAdminPassword('');
      handleCloseAll();
    } else {
      setAdminError(true);
    }
  };

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#09090b]/85 backdrop-blur-sm">
        <div className="w-full max-w-md pobo-card shadow-2xl max-h-[92vh] overflow-y-auto">
          {/* Header */}
          <div className="bg-[#0d0d0f] text-white border-b border-[#262830] px-5 py-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setAuthView(authView === 'admin' ? 'login' : 'admin')}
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
                  {authView === 'admin' ? 'Login Admin' : 'Masuk / Daftar Member'}
                </h3>
                <p className="pobo-mono text-[10px] text-[#8e909c] uppercase tracking-wider">
                  {authView === 'admin'
                    ? 'Akses pengelola event'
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
              <div className="pobo-subsurface border-l-[3px] border-l-[#ed3237] p-3.5 space-y-1">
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

            {/* ADMIN VIEW */}
            {authView === 'admin' && (
              <form onSubmit={handleAdminSubmit} className="space-y-4 pt-1">
                <div>
                  <label className="block pobo-mono text-[11px] uppercase tracking-wider font-semibold text-[var(--pobo-ink)] mb-1">
                    Username
                  </label>
                  <input
                    type="text"
                    value={adminUsername}
                    onChange={e => {
                      setAdminUsername(e.target.value);
                      setAdminError(false);
                    }}
                    required
                    placeholder="Masukkan username"
                    className="w-full pobo-input p-3 text-xs"
                  />
                </div>

                <div>
                  <label className="block pobo-mono text-[11px] uppercase tracking-wider font-semibold text-[var(--pobo-ink)] mb-1">
                    Password
                  </label>
                  <div className="relative">
                    <input
                      type={showAdminPassword ? 'text' : 'password'}
                      value={adminPassword}
                      onChange={e => {
                        setAdminPassword(e.target.value);
                        setAdminError(false);
                      }}
                      required
                      placeholder="Masukkan password"
                      className="w-full pobo-input p-3 pr-10 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => setShowAdminPassword(!showAdminPassword)}
                      className="absolute right-3 top-3 text-[var(--pobo-ink-muted)] hover:text-[var(--pobo-ink)] cursor-pointer"
                    >
                      {showAdminPassword ? (
                        <EyeOff className="w-4 h-4" strokeWidth={1.75} />
                      ) : (
                        <Eye className="w-4 h-4" strokeWidth={1.75} />
                      )}
                    </button>
                  </div>
                </div>

                {adminError && (
                  <p className="text-xs text-[var(--pobo-danger)] font-medium flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 text-[var(--pobo-ink-muted)]" strokeWidth={1.75} />
                    <span>Kredensial admin tidak valid.</span>
                  </p>
                )}

                <button
                  type="submit"
                  className="w-full min-h-[44px] bg-[#d12328] hover:bg-[#b51c20] text-white font-bold text-xs uppercase tracking-wider transition flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <span>Masuk Panel Admin</span>
                  <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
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
            )}

          </div>
        </div>
      </div>

    </>
  );
};

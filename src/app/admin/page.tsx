'use client';

import React, { useState } from 'react';
import { Lock, ArrowLeft, ShieldAlert, Eye, EyeOff } from 'lucide-react';
import { AdminPage } from '@/views/AdminPage';
import { usePoboApp } from '@/context/PoboContext';
import { PoboLogo } from '@/components/PoboLogo';
import { AdminShellSkeleton } from '@/components/PoboSkeleton';

export default function AdminRoutePage() {
  const {
    state,
    isSessionReady,
    isAdminLoggedIn,
    currentUserAccount,
    setIsLoginModalOpen,
    handleUpdateEvent,
    handlePostNewEvent,
    handleDeleteEvent,
    handleResetEvent,
    handleGenerateTeams,
    handleAutoChooseCaptains,
    handleSetTeamCaptains,
    handleUpdateScore,
    handleSetConfirmed,
    handleResetAll,
    handleResetMatchesOnly,
    handleResetTeamsOnly,
    handleAdminLogin,
    handleAdminLogout,
    navigateToPage,
    requestConfirm,
    showToast,
    handleUpdatePlayerStats,
  } = usePoboApp();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState(false);

  if (!isSessionReady && !isAdminLoggedIn) {
    return <AdminShellSkeleton />;
  }

  if (!isAdminLoggedIn) {
    const onSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      const ok = await handleAdminLogin(username.trim(), password.trim());
      if (!ok) {
        setError(true);
      } else {
        setError(false);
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
              Organizer Studio
            </span>
          </div>

          <div className="p-6 sm:p-7 space-y-5">
            <div className="space-y-1.5">
              <h1 className="pobo-display text-2xl font-bold uppercase text-[var(--pobo-ink)] flex items-center gap-2">
                <Lock className="w-4 h-4 text-[var(--pobo-ink-muted)]" strokeWidth={1.75} />
                <span>Masuk Panel Admin</span>
              </h1>
              <p className="text-xs text-[var(--pobo-ink-muted)]">
                Masukkan kredensial admin untuk mengelola event lintas negara, kuota, tim, dan skor pertandingan.
              </p>
            </div>

            <form onSubmit={onSubmit} className="space-y-4">
              <div>
                <label className="block pobo-mono text-[11px] uppercase tracking-wider font-semibold text-[var(--pobo-ink)] mb-1">
                  Username
                </label>
                <input
                  type="text"
                  value={username}
                  onChange={e => {
                    setUsername(e.target.value);
                    setError(false);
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
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={e => {
                      setPassword(e.target.value);
                      setError(false);
                    }}
                    required
                    placeholder="Masukkan password"
                    className="w-full pobo-input p-3 pr-10 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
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

              {error && (
                <p className="text-xs text-[var(--pobo-danger)] font-semibold flex items-center gap-1.5">
                  <ShieldAlert className="w-3.5 h-3.5 text-[var(--pobo-ink-muted)]" strokeWidth={1.75} /> Kredensial admin tidak valid.
                </p>
              )}

              <button
                type="submit"
                className="w-full min-h-[44px] bg-[#d12328] hover:bg-[#b51c20] text-white font-bold text-xs uppercase tracking-wider transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" strokeWidth={1.75} /> Masuk Panel Admin
              </button>
            </form>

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

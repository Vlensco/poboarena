'use client';

import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { usePoboApp } from '@/context/PoboContext';
import { SiteHeader } from '@/components/SiteHeader';
import { ArchivePageSkeleton } from '@/components/PoboSkeleton';

/** Archive now lives inside "Akun Saya" (Member Dashboard -> tab Arsip / Foto). */
export default function CountryArchiveRoutePage() {
  const router = useRouter();
  const {
    isSessionReady,
    isAdminLoggedIn,
    currentUserAccount,
    openAuthModal,
    handleUserLogout,
    navigateToPage,
  } = usePoboApp();

  useEffect(() => {
    if (!isSessionReady) return;
    if (currentUserAccount) {
      router.replace('/id/user?tab=photos');
    }
  }, [isSessionReady, currentUserAccount, router]);

  return (
    <div className="min-h-screen bg-[var(--pobo-bg)] text-[var(--pobo-ink)] flex flex-col">
      <SiteHeader
        activePage="archive"
        isAdmin={isAdminLoggedIn}
        currentUser={currentUserAccount}
        onNavigatePage={navigateToPage}
        onOpenLogin={() => openAuthModal({ mode: 'login' })}
        onOpenSignup={() => openAuthModal({ mode: 'signup' })}
        onLogoutUser={handleUserLogout}
      />
      <main className="flex-1 flex items-center justify-center px-4 py-16">
        {!isSessionReady || currentUserAccount ? (
          <div className="max-w-3xl w-full">
            <ArchivePageSkeleton />
          </div>
        ) : (
          <div className="max-w-md w-full pobo-card p-8 text-center space-y-4">
            <h1 className="pobo-display text-2xl font-bold uppercase text-[var(--pobo-ink)]">
              Arsip Khusus Member
            </h1>
            <p className="text-xs sm:text-sm text-[var(--pobo-ink-muted)]">
              Arsip foto dan dokumentasi event hanya tersedia di dalam menu <b>Akun Saya</b>. Silakan masuk terlebih dahulu sebagai member.
            </p>
            <div className="flex flex-wrap justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => openAuthModal({ mode: 'login' })}
                className="min-h-[42px] px-5 bg-[var(--pobo-accent-cta)] hover:bg-[var(--pobo-accent-cta-hover)] text-white text-xs font-bold uppercase tracking-wider cursor-pointer"
              >
                Masuk / Daftar
              </button>
              <button
                type="button"
                onClick={() => navigateToPage('home')}
                className="min-h-[42px] px-5 border border-[var(--pobo-border)] text-xs font-bold uppercase tracking-wider text-[var(--pobo-ink)] cursor-pointer"
              >
                Beranda
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

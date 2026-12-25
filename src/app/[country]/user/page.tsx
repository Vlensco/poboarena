'use client';

import React from 'react';
import { useParams } from 'next/navigation';
import { UserPage } from '@/views/UserPage';
import { SiteHeader } from '@/components/SiteHeader';
import { MemberDashboardSkeleton } from '@/components/PoboSkeleton';
import { usePoboApp } from '@/context/PoboContext';
import { CountryCode } from '@/types';
import { isValidCountry } from '@/lib/i18n';

export default function CountryUserDashboardRoutePage() {
  const params = useParams<{ country: string }>();
  const routeCountry: CountryCode = isValidCountry(params?.country) ? params.country : 'id';

  const {
    state,
    isSessionReady,
    activeUserAccount,
    currentUserAccount,
    isAdminLoggedIn,
    openAuthModal,
    openEventDetail,
    setCurrentUserAccount,
    handleSelectEvent,
    handleUserJoinEvent,
    navigateToPage,
    handleUserLogout,
    showToast,
  } = usePoboApp();

  const countryEvents = state.eventsList.filter(e => (e.country || 'id') === routeCountry);
  const activeCountryEvent =
    countryEvents.find(e => e.status !== 'completed') || countryEvents[0] || state.currentEvent;

  if (!isSessionReady && !currentUserAccount) {
    return (
      <div className="min-h-screen bg-[var(--pobo-bg)] text-[var(--pobo-ink)] flex flex-col">
        <SiteHeader
          activePage="user"
          isAdmin={isAdminLoggedIn}
          currentUser={null}
          onNavigatePage={navigateToPage}
          onOpenLogin={() => openAuthModal({ mode: 'login' })}
          onOpenSignup={() => openAuthModal({ mode: 'signup' })}
          onLogoutUser={handleUserLogout}
        />
        <MemberDashboardSkeleton />
      </div>
    );
  }

  if (!currentUserAccount) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center gap-4 p-6 text-center bg-[var(--pobo-bg)] text-[var(--pobo-ink)]">
        <h1 className="pobo-display text-2xl font-bold uppercase">Dashboard Member</h1>
        <p className="text-sm text-[var(--pobo-ink-muted)] max-w-sm">
          Masuk dulu untuk melihat tiket QR dan event yang kamu ikuti.
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => openAuthModal({ mode: 'login' })}
            className="min-h-[44px] px-5 bg-[var(--pobo-accent-cta)] hover:bg-[var(--pobo-accent-cta-hover)] text-white font-bold text-xs uppercase tracking-wider cursor-pointer"
          >
            Masuk / Daftar
          </button>
          <button
            type="button"
            onClick={() => navigateToPage('home')}
            className="min-h-[44px] px-5 border border-[var(--pobo-border)] font-bold text-xs uppercase tracking-wider cursor-pointer"
          >
            Beranda
          </button>
        </div>
      </div>
    );
  }

  return (
    <UserPage
      account={activeUserAccount}
      userAccounts={state.userAccounts}
      onSelectUserAccount={account => setCurrentUserAccount(account)}
      event={activeCountryEvent}
      eventsList={state.eventsList}
      onSelectEvent={handleSelectEvent}
      onOpenEventDetail={id => openEventDetail(id, routeCountry)}
      confirmed={activeCountryEvent.confirmed || []}
      waiting={activeCountryEvent.waiting || []}
      teams={state.teams}
      matches={state.matches}
      transactions={state.transactions}
      isAdmin={isAdminLoggedIn}
      onOpenLogin={() => openAuthModal({ mode: 'login' })}
      onJoinEvent={handleUserJoinEvent}
      onNavigatePage={navigateToPage}
      onLogout={handleUserLogout}
      onNotify={showToast}
    />
  );
}

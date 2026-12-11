'use client';

import React from 'react';
import { useParams } from 'next/navigation';
import { usePoboApp } from '@/context/PoboContext';
import { SiteHeader } from '@/components/SiteHeader';
import { EventDetailView } from '@/components/EventDetailView';
import { CountryCode } from '@/types';
import { isValidCountry } from '@/lib/i18n';

export default function CountryLiveRoutePage() {
  const params = useParams<{ country: string }>();
  const routeCountry: CountryCode = isValidCountry(params?.country) ? params.country : 'id';

  const {
    state,
    lang,
    isAdminLoggedIn,
    currentUserAccount,
    openAuthModal,
    openEventPopup,
    handleUserLogout,
    navigateToPage,
    showToast,
  } = usePoboApp();

  const countryLiveEvent =
    state.eventsList.find(e => (e.country || 'id') === routeCountry && e.status !== 'completed') ||
    state.currentEvent;

  return (
    <div className="min-h-screen bg-[var(--pobo-bg)] text-[var(--pobo-ink)] flex flex-col">
      <SiteHeader
        activePage="event-detail"
        isAdmin={isAdminLoggedIn}
        currentUser={currentUserAccount}
        onNavigatePage={navigateToPage}
        onOpenLogin={() => openAuthModal({ mode: 'login' })}
        onOpenSignup={() => openAuthModal({ mode: 'signup' })}
        onLogoutUser={handleUserLogout}
      />

      <main className="w-full flex-1">
        <EventDetailView
          event={countryLiveEvent}
          lang={lang}
          currentUser={currentUserAccount}
          onBack={() => navigateToPage('home')}
          onJoinEvent={openEventPopup}
          onNotify={showToast}
        />
      </main>
    </div>
  );
}

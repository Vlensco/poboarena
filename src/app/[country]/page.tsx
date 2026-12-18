'use client';

import React, { useEffect } from 'react';
import { useParams } from 'next/navigation';
import { HomePage } from '@/views/HomePage';
import { HomePageSkeleton } from '@/components/PoboSkeleton';
import { usePoboApp } from '@/context/PoboContext';
import { CountryCode } from '@/types';
import { isValidCountry } from '@/lib/i18n';

export default function CountryHomePage() {
  const params = useParams<{ country: string }>();
  const routeCountry: CountryCode = isValidCountry(params?.country) ? params.country : 'id';

  const {
    state,
    isEventsLoaded,
    lang,
    isAdminLoggedIn,
    currentUserAccount,
    quickModalEvent,
    isLoginModalOpen,
    openAuthModal,
    openEventPopup,
    openEventDetail,
    handleSelectEvent,
    handleUserLogout,
    navigateToPage,
  } = usePoboApp();

  // Support legacy query-string links (?page=admin, ?page=user)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const sp = new URLSearchParams(window.location.search);
    if (sp.get('page') === 'admin') {
      navigateToPage('admin');
    } else if (sp.get('page') === 'user') {
      navigateToPage('user');
    }
  }, [navigateToPage]);

  const allEvents = state.eventsList;
  if (!isEventsLoaded && allEvents.length === 0) {
    return <HomePageSkeleton withHeader />;
  }
  const activeCountryEvent =
    allEvents.find(e => e.id === state.currentEvent.id && e.status !== 'completed') ||
    allEvents.find(e => e.status !== 'completed') ||
    allEvents[0] ||
    state.currentEvent;

  return (
    <HomePage
      country={routeCountry}
      lang={lang}
      event={activeCountryEvent}
      eventsList={allEvents}
      onSelectEvent={handleSelectEvent}
      onJoinEvent={openEventPopup}
      onOpenEventPopup={openEventPopup}
      onOpenEventDetail={openEventDetail}
      confirmed={activeCountryEvent.confirmed || []}
      waiting={activeCountryEvent.waiting || []}
      isAdmin={isAdminLoggedIn}
      currentUser={currentUserAccount}
      isAnyModalOpen={Boolean(quickModalEvent) || isLoginModalOpen}
      onOpenLogin={() => openAuthModal({ mode: 'login' })}
      onOpenSignup={() => openAuthModal({ mode: 'signup' })}
      onLogoutUser={handleUserLogout}
      onNavigatePage={navigateToPage}
    />
  );
}

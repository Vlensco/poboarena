'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { usePoboApp } from '@/context/PoboContext';
import { SiteHeader } from '@/components/SiteHeader';
import { EventDetailView } from '@/components/EventDetailView';
import { EventDetailSkeleton } from '@/components/PoboSkeleton';
import { CountryCode } from '@/types';
import { isValidCountry } from '@/lib/i18n';

export default function CountryEventDetailRoutePage() {
  const params = useParams<{ country: string; id: string }>();
  const routeCountry: CountryCode = isValidCountry(params?.country) ? params.country : 'id';
  const [inviteCode, setInviteCode] = useState<string | null>(null);

  const {
    state,
    isEventsLoaded,
    lang,
    isAdminLoggedIn,
    currentUserAccount,
    memberTickets,
    openAuthModal,
    openEventPopup,
    handleUserLogout,
    navigateToPage,
    showToast,
  } = usePoboApp();

  const eventId = params?.id;
  const exactEvent = state.eventsList.find(e => e.id === eventId);
  const targetEvent =
    exactEvent ||
    state.eventsList.find(e => (e.country || 'id') === routeCountry) ||
    state.currentEvent;

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const sp = new URLSearchParams(window.location.search);
    const code = sp.get('invite')?.trim().toUpperCase() || null;
    setInviteCode(code);
  }, []);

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
        {!exactEvent && !isEventsLoaded ? (
          <EventDetailSkeleton />
        ) : (
          <EventDetailView
            event={targetEvent}
            lang={lang}
            currentUser={currentUserAccount}
            isAdmin={isAdminLoggedIn}
            memberTickets={memberTickets}
            inviteCode={inviteCode}
            onBack={() =>
              navigateToPage(targetEvent.status === 'completed' && currentUserAccount ? 'archive' : 'home')
            }
            onJoinEvent={evt => openEventPopup(evt, inviteCode)}
            onNotify={showToast}
          />
        )}
      </main>
    </div>
  );
}

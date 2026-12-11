'use client';

import React from 'react';
import { CountryCode, LocaleLang, MatchdayEvent, Player, UserAccount } from '../types';
import { RegistrationTab } from '../components/RegistrationTab';
import { SiteHeader } from '../components/SiteHeader';

interface HomePageProps {
  country?: CountryCode;
  lang?: LocaleLang;
  event: MatchdayEvent;
  eventsList: MatchdayEvent[];
  onSelectEvent: (event: MatchdayEvent) => void;
  onJoinEvent: (event: MatchdayEvent) => void;
  onOpenEventPopup?: (event: MatchdayEvent) => void;
  onOpenEventDetail: (eventId: string, eventCountry?: CountryCode) => void;
  confirmed: Player[];
  waiting: Player[];
  isAdmin: boolean;
  currentUser: UserAccount | null;
  isAnyModalOpen?: boolean;
  onOpenLogin: () => void;
  onOpenSignup: () => void;
  onLogoutUser?: () => void;
  onNavigatePage: (page: 'home' | 'archive' | 'user' | 'admin' | 'live-preview') => void;
}

export const HomePage: React.FC<HomePageProps> = ({
  country = 'id',
  lang = 'id',
  event,
  eventsList,
  onSelectEvent,
  onJoinEvent,
  onOpenEventPopup,
  onOpenEventDetail,
  confirmed,
  waiting,
  isAdmin,
  currentUser,
  isAnyModalOpen = false,
  onOpenLogin,
  onOpenSignup,
  onLogoutUser,
  onNavigatePage,
}) => {
  return (
    <div className="min-h-screen bg-[var(--pobo-bg)] text-[var(--pobo-ink)] flex flex-col">
      <SiteHeader
        activePage="home"
        isAdmin={isAdmin}
        currentUser={currentUser}
        onNavigatePage={onNavigatePage}
        onOpenLogin={onOpenLogin}
        onOpenSignup={onOpenSignup}
        onLogoutUser={onLogoutUser}
      />

      <main className="w-full flex-1 pb-12">
        <RegistrationTab
          country={country}
          lang={lang}
          event={event}
          eventsList={eventsList}
          onSelectEvent={onSelectEvent}
          onJoinEvent={onJoinEvent}
          onOpenEventPopup={onOpenEventPopup || onJoinEvent}
          onOpenEventDetail={onOpenEventDetail}
          onOpenArchive={() => onNavigatePage('archive')}
          confirmed={confirmed}
          waiting={waiting}
          currentUser={currentUser}
          isAnyModalOpen={isAnyModalOpen}
          onOpenLogin={onOpenLogin}
          onOpenUserDashboard={() => onNavigatePage('user')}
        />
      </main>
    </div>
  );
};

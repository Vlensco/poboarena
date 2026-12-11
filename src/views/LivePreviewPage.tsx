'use client';

import React from 'react';
import { Match, MatchdayEvent, Player, Team, TeamKey, UserAccount } from '../types';
import { EventDetailView } from '../components/EventDetailView';
import { SiteHeader } from '../components/SiteHeader';

interface LivePreviewPageProps {
  event: MatchdayEvent;
  eventsList?: MatchdayEvent[];
  onSelectEvent?: (event: MatchdayEvent) => void;
  confirmed: Player[];
  waiting: Player[];
  teams: Record<TeamKey, Team>;
  matches: Match[];
  isAdmin?: boolean;
  currentUser?: UserAccount | null;
  onOpenLogin?: () => void;
  onLogoutUser?: () => void;
  onJoinEvent?: (event: MatchdayEvent) => void;
  onNavigatePage: (page: 'home' | 'archive' | 'user' | 'admin' | 'live-preview') => void;
  onNotify: (type: 'success' | 'error' | 'info' | 'warning', message: string, title?: string) => void;
}

export const LivePreviewPage: React.FC<LivePreviewPageProps> = ({
  event,
  isAdmin = false,
  currentUser = null,
  onOpenLogin = () => {},
  onLogoutUser,
  onJoinEvent = () => {},
  onNavigatePage,
  onNotify
}) => {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <SiteHeader
        activePage="event-detail"
        isAdmin={isAdmin}
        currentUser={currentUser}
        onNavigatePage={onNavigatePage}
        onOpenLogin={onOpenLogin}
        onLogoutUser={onLogoutUser}
      />

      <main className="max-w-7xl mx-auto px-4 py-6 w-full flex-1">
        <EventDetailView
          event={event}
          currentUser={currentUser}
          onBack={() => onNavigatePage('home')}
          onJoinEvent={onJoinEvent}
          onNotify={onNotify}
        />
      </main>
    </div>
  );
};

'use client';

import React from 'react';
import { Match, MatchdayEvent, Player, Position, Team, TeamKey, TransactionRecord, UserAccount } from '../types';
import { MemberHome } from '../components/member/MemberHome';
import { SiteHeader } from '../components/SiteHeader';

interface UserPageProps {
  account: UserAccount;
  userAccounts: UserAccount[];
  onSelectUserAccount: (account: UserAccount) => void;
  event: MatchdayEvent;
  eventsList: MatchdayEvent[];
  onSelectEvent?: (event: MatchdayEvent) => void;
  onOpenEventDetail?: (eventId: string) => void;
  confirmed: Player[];
  waiting: Player[];
  teams: Record<TeamKey, Team>;
  matches: Match[];
  transactions: TransactionRecord[];
  isAdmin?: boolean;
  onOpenLogin?: () => void;
  onJoinEvent: (
    event: MatchdayEvent,
    paymentDetails?: { orderId: string; paidAmount: number; method: string; position?: Position; isWaitlist?: boolean }
  ) => void;
  onNavigatePage: (page: 'home' | 'archive' | 'user' | 'admin' | 'live-preview') => void;
  onLogout: () => void;
  onNotify: (type: 'success' | 'error' | 'info' | 'warning', message: string, title?: string) => void;
}

export const UserPage: React.FC<UserPageProps> = ({
  account,
  userAccounts,
  onSelectUserAccount,
  event,
  eventsList,
  onSelectEvent,
  onOpenEventDetail,
  confirmed,
  waiting,
  teams,
  matches,
  transactions,
  isAdmin = false,
  onOpenLogin = () => {},
  onJoinEvent,
  onNavigatePage,
  onLogout,
  onNotify
}) => {
  return (
    <div className="min-h-screen bg-[var(--pobo-bg)] text-[var(--pobo-ink)] flex flex-col">
      <SiteHeader
        activePage="user"
        isAdmin={isAdmin}
        currentUser={account}
        onNavigatePage={onNavigatePage}
        onOpenLogin={onOpenLogin}
        onLogoutUser={onLogout}
      />

      <main className="w-full flex-1">
        <MemberHome />
      </main>
    </div>
  );
};

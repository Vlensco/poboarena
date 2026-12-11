'use client';

import React, { useState } from 'react';
import {
  Shield,
  User,
  Columns
} from 'lucide-react';
import { Match, MatchdayEvent, Player, Team, TeamKey, TransactionRecord, UserAccount, UserActivityLog } from '../types';
import { AdminShell } from './admin/AdminShell';
import { UserDashboard } from './UserDashboard';

interface LiveDualDisplayProps {
  // Admin Props
  currentEvent: MatchdayEvent;
  eventsList: MatchdayEvent[];
  confirmed: Player[];
  waiting: Player[];
  matches: Match[];
  teams: Record<TeamKey, Team>;
  userAccounts: UserAccount[];
  transactions: TransactionRecord[];
  activityLogs: UserActivityLog[];
  onUpdateEvent: (event: MatchdayEvent) => void;
  onPostNewEvent: (event: MatchdayEvent) => void;
  onResetEvent: () => void;
  onGenerateTeams: () => void;
  onUpdateScore: (matchId: number, scoreA: number | null, scoreB: number | null, status: 'upcoming' | 'live' | 'finished') => void;
  onSetConfirmed: (players: Player[]) => void;
  onResetAll: () => void;
  onResetMatchesOnly: () => void;
  onResetTeamsOnly: () => void;
  onLogoutAdmin: () => void;
  onRequestConfirm: (config: {
    title: string;
    message: string;
    confirmLabel: string;
    isDestructive?: boolean;
    onConfirm: () => void;
  }) => void;
  onNotify: (type: 'success' | 'error' | 'info' | 'warning', message: string, title?: string) => void;

  // User Props
  currentUserAccount: UserAccount;
  onSelectUserAccount: (account: UserAccount) => void;
  onJoinEvent?: (event: MatchdayEvent) => void;
  onLogoutUser: () => void;
  onOpenPublicSharePreview?: () => void;
  onUpdatePlayerStats?: (playerId: string, goals: number, assists: number) => void;
}

export const LiveDualDisplay: React.FC<LiveDualDisplayProps> = ({
  currentEvent,
  eventsList,
  confirmed,
  waiting,
  matches,
  teams,
  userAccounts,
  transactions,
  activityLogs,
  onUpdateEvent,
  onPostNewEvent,
  onResetEvent,
  onGenerateTeams,
  onUpdateScore,
  onSetConfirmed,
  onResetAll,
  onResetMatchesOnly,
  onResetTeamsOnly,
  onLogoutAdmin,
  onRequestConfirm,
  onNotify,
  currentUserAccount,
  onSelectUserAccount,
  onJoinEvent,
  onLogoutUser,
  onOpenPublicSharePreview,
  onUpdatePlayerStats
}) => {
  const [viewMode, setViewMode] = useState<'split' | 'admin-only' | 'user-only'>('split');

  return (
    <div className="space-y-4 w-full">
      {/* Live Preview Mode Toolbar */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-3 shadow-xl backdrop-blur-md flex flex-col md:flex-row items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 flex items-center justify-center">
            <Columns className="w-4 h-4 text-slate-300" strokeWidth={1.75} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-white">Dual Preview Mode</h2>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                Real-Time Sync
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              Perubahan di Admin Panel langsung tersinkron ke tampilan User.
            </p>
          </div>
        </div>

        {/* View Switchers */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex bg-slate-950 p-1 rounded-xl border border-slate-800 text-xs font-bold gap-1">
            <button
              type="button"
              onClick={() => setViewMode('split')}
              className={`px-3 py-1.5 rounded-lg transition flex items-center gap-1.5 cursor-pointer ${
                viewMode === 'split'
                  ? 'bg-slate-800 text-white font-bold'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Columns className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>Split (Both Displays)</span>
            </button>

            <button
              type="button"
              onClick={() => setViewMode('admin-only')}
              className={`px-3 py-1.5 rounded-lg transition flex items-center gap-1.5 cursor-pointer ${
                viewMode === 'admin-only'
                  ? 'bg-red-600 text-white font-bold'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Shield className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>Admin Backend Only</span>
            </button>

            <button
              type="button"
              onClick={() => setViewMode('user-only')}
              className={`px-3 py-1.5 rounded-lg transition flex items-center gap-1.5 cursor-pointer ${
                viewMode === 'user-only'
                  ? 'bg-slate-800 text-white font-bold'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <User className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>User Backend Only</span>
            </button>
          </div>

          {userAccounts.length > 0 && (
            <div className="flex items-center gap-1.5 bg-slate-950 border border-slate-800 px-2.5 py-1 rounded-xl text-xs">
              <span className="text-[10px] text-slate-400 font-semibold">User:</span>
              <select
                value={currentUserAccount.wa}
                onChange={e => {
                  const target = userAccounts.find(a => a.wa === e.target.value);
                  if (target) onSelectUserAccount(target);
                }}
                className="bg-transparent text-white font-bold focus:outline-none cursor-pointer text-xs"
              >
                {userAccounts.map(acc => (
                  <option key={acc.id} value={acc.wa} className="bg-slate-900 text-white">
                    {acc.name} ({acc.position})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>

      {/* DISPLAY 1: ADMIN BACKEND ONLY */}
      {viewMode === 'admin-only' && (
        <div className="space-y-3">
          <div className="bg-slate-900 border border-slate-800 rounded-xl px-4 py-2 flex items-center justify-between text-xs">
            <span className="font-bold text-white flex items-center gap-1.5">
              <Shield className="w-4 h-4 text-slate-400" strokeWidth={1.75} /> DISPLAY 1: ADMIN BACKEND
            </span>
            <span className="text-[11px] text-slate-400 font-mono">Session Master</span>
          </div>
          <AdminShell />
        </div>
      )}

      {/* DISPLAY 2: USER BACKEND ONLY */}
      {viewMode === 'user-only' && (
        <div className="space-y-3">
          <div className="bg-slate-900 border border-slate-800 rounded-xl px-4 py-2 flex items-center justify-between text-xs">
            <span className="font-bold text-white flex items-center gap-1.5">
              <User className="w-4 h-4 text-slate-400" strokeWidth={1.75} /> DISPLAY 2: USER BACKEND
            </span>
            <span className="text-[11px] text-slate-400 font-mono">
              {currentUserAccount.name} ({currentUserAccount.wa})
            </span>
          </div>
          <UserDashboard
            account={currentUserAccount}
            event={currentEvent}
            eventsList={eventsList}
            confirmed={confirmed}
            waiting={waiting}
            teams={teams}
            matches={matches}
            transactions={transactions}
            onJoinEvent={onJoinEvent}
            onLogout={onLogoutUser}
            onNotify={onNotify}
          />
        </div>
      )}

      {/* BOTH DISPLAYS: DUAL SPLIT PREVIEW */}
      {viewMode === 'split' && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
          {/* LEFT: DISPLAY 1 - ADMIN BACKEND */}
          <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/40 p-4">
            <div className="bg-slate-900 border border-slate-800 rounded-xl px-4 py-2.5 flex items-center justify-between text-xs">
              <span className="font-bold text-white text-sm flex items-center gap-1.5">
                <Shield className="w-4 h-4 text-slate-400" strokeWidth={1.75} /> DISPLAY 1: ADMIN BACKEND
              </span>
              <span className="text-[10px] uppercase font-bold tracking-wider px-2.5 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                Session Master
              </span>
            </div>

            <AdminShell />
          </div>

          {/* RIGHT: DISPLAY 2 - USER BACKEND */}
          <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/40 p-4">
            <div className="bg-slate-900 border border-slate-800 rounded-xl px-4 py-2.5 flex items-center justify-between text-xs">
              <span className="font-bold text-white text-sm flex items-center gap-1.5">
                <User className="w-4 h-4 text-slate-400" strokeWidth={1.75} /> DISPLAY 2: USER BACKEND
              </span>
              <span className="text-[10px] uppercase font-bold tracking-wider px-2.5 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                Member Pass &amp; Stats
              </span>
            </div>

            <UserDashboard
              account={currentUserAccount}
              event={currentEvent}
              eventsList={eventsList}
              confirmed={confirmed}
              waiting={waiting}
              teams={teams}
              matches={matches}
              transactions={transactions}
              onJoinEvent={onJoinEvent}
              onLogout={onLogoutUser}
              onNotify={onNotify}
            />
          </div>
        </div>
      )}
    </div>
  );
};

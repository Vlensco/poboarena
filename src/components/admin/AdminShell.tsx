'use client';

import React, { useEffect, useLayoutEffect, useState } from 'react';
import {
  LayoutDashboard,
  CalendarDays,
  Users,
  Trophy,
  ScanLine,
  BarChart3,
  Settings,
  LogOut,
  ExternalLink,
  RefreshCw,
} from 'lucide-react';
import { usePoboApp } from '@/context/PoboContext';
import { FEATURES } from '@/lib/features';
import { AdminDashboard } from './AdminDashboard';
import { EventWorkspace } from './EventWorkspace';
import { MembersPanel } from './MembersPanel';
import { LeaderboardPanel } from './LeaderboardPanel';
import { PointsSettings } from './PointsSettings';
import { CheckinScanner } from '../CheckinScanner';
import { AdminRecap } from '../AdminRecap';

export type AdminSection = 'dashboard' | 'events' | 'members' | 'leaderboard' | 'scan' | 'recap' | 'settings';

const NAV: { key: AdminSection; label: string; icon: React.ElementType }[] = [
  { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { key: 'events', label: 'Event', icon: CalendarDays },
  { key: 'members', label: 'Member', icon: Users },
  { key: 'leaderboard', label: 'Leaderboard', icon: Trophy },
  { key: 'scan', label: 'Scan QR', icon: ScanLine },
  { key: 'recap', label: 'Rekap', icon: BarChart3 },
  { key: 'settings', label: 'Pengaturan', icon: Settings },
];

const VISIBLE_NAV = NAV.filter(item => FEATURES.pointsSystem || (item.key !== 'leaderboard' && item.key !== 'settings'));
const ADMIN_SECTION_KEY = 'pobo_admin_section_v1';
const VALID_SECTIONS = new Set<AdminSection>(VISIBLE_NAV.map(n => n.key));
const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

/** Organizer console, layout C: dark left nav on desktop, bottom bar on mobile. */
export const AdminShell: React.FC = () => {
  const { handleAdminLogout, navigateToPage, handleSelectEvent, isCustomReloading, triggerCustomReload } = usePoboApp();
  const [section, setSection] = useState<AdminSection>('dashboard');

  useIsomorphicLayoutEffect(() => {
    try {
      const sp = new URLSearchParams(window.location.search);
      const fromUrl = sp.get('section') as AdminSection | null;
      const fromStorage = sessionStorage.getItem(ADMIN_SECTION_KEY) as AdminSection | null;
      const restored =
        (fromUrl && VALID_SECTIONS.has(fromUrl) ? fromUrl : null) ||
        (fromStorage && VALID_SECTIONS.has(fromStorage) ? fromStorage : null);
      if (restored) {
        setSection(restored);
      }
    } catch {
      // ignore
    }
  }, []);

  const changeSection = (next: AdminSection, opts?: { scroll?: boolean; eventId?: string }) => {
    setSection(next);
    try {
      sessionStorage.setItem(ADMIN_SECTION_KEY, next);
      const url = new URL(window.location.href);
      url.searchParams.set('section', next);
      if (next !== 'events') {
        url.searchParams.delete('event');
        url.searchParams.delete('tab');
      } else if (opts?.eventId) {
        url.searchParams.set('event', opts.eventId);
      }
      window.history.replaceState(null, '', url.toString());
    } catch {
      // ignore
    }
    if (opts?.scroll !== false && typeof window !== 'undefined') {
      window.scrollTo({ top: 0 });
    }
  };

  const openEvent = (evt: Parameters<typeof handleSelectEvent>[0]) => {
    handleSelectEvent(evt);
    changeSection('events', { eventId: evt.id });
  };

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 lg:flex">
      <aside className="hidden lg:flex lg:flex-col w-60 shrink-0 bg-zinc-950 text-zinc-400 sticky top-0 h-screen p-4">
        <div className="text-white text-xl font-extrabold tracking-tight px-2 mb-1">
          POBO<span className="text-[#ed3237]">.</span>
        </div>
        <div className="text-xs text-zinc-500 px-2 mb-6">Organizer Console</div>
        <nav className="flex-1 space-y-1" aria-label="Menu admin">
          {VISIBLE_NAV.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              type="button"
              onClick={() => changeSection(key)}
              aria-current={section === key ? 'page' : undefined}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition cursor-pointer ${section === key ? 'bg-zinc-800 text-white' : 'hover:bg-zinc-900 hover:text-zinc-200'
                }`}
            >
              <Icon className="w-4 h-4" strokeWidth={1.75} />
              {label}
            </button>
          ))}
        </nav>
        <div className="space-y-1 border-t border-zinc-800 pt-3">
          <button
            type="button"
            onClick={() => void triggerCustomReload()}
            disabled={isCustomReloading}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm hover:bg-zinc-900 hover:text-zinc-200 disabled:opacity-70 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${isCustomReloading ? 'animate-spin' : ''}`} strokeWidth={1.75} />
            {isCustomReloading ? 'Menyegarkan...' : 'Segarkan data'}
          </button>
          <button
            type="button"
            onClick={() => navigateToPage('home')}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm hover:bg-zinc-900 hover:text-zinc-200 cursor-pointer"
          >
            <ExternalLink className="w-4 h-4" strokeWidth={1.75} /> Lihat situs
          </button>
          <button
            type="button"
            onClick={handleAdminLogout}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm hover:bg-zinc-900 hover:text-zinc-200 cursor-pointer"
          >
            <LogOut className="w-4 h-4" strokeWidth={1.75} /> Keluar
          </button>
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="lg:hidden sticky top-0 z-30 bg-zinc-950 text-white flex items-center justify-between px-4 h-14">
        <span className="text-lg font-extrabold">
          POBO<span className="text-[#ed3237]">.</span> <span className="text-xs font-medium text-zinc-400">Organizer</span>
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => void triggerCustomReload()}
            disabled={isCustomReloading}
            aria-label="Segarkan data"
            className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg text-xs text-zinc-300 hover:bg-zinc-900 cursor-pointer disabled:opacity-70"
          >
            <RefreshCw className={`w-4 h-4 ${isCustomReloading ? 'animate-spin' : ''}`} strokeWidth={1.75} />
          </button>
          <button type="button" onClick={handleAdminLogout} className="min-h-[36px] px-2 rounded-lg hover:bg-zinc-900 text-xs text-zinc-300 flex items-center gap-1.5 cursor-pointer">
            <LogOut className="w-4 h-4" /> Keluar
          </button>
        </div>
      </header>

      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 pb-24 lg:pb-8">
        {section === 'dashboard' && <AdminDashboard onOpenEvent={openEvent} onNavigate={s => changeSection(s)} />}
        {section === 'events' && <EventWorkspace />}
        {section === 'members' && <MembersPanel />}
        {FEATURES.pointsSystem && section === 'leaderboard' && <LeaderboardPanel />}
        {section === 'scan' && <CheckinScanner />}
        {section === 'recap' && <AdminRecap />}
        {FEATURES.pointsSystem && section === 'settings' && <PointsSettings />}
      </main>

      {/* Mobile bottom bar */}
      <nav
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-zinc-200 flex overflow-x-auto pb-[env(safe-area-inset-bottom)]"
        aria-label="Menu admin"
      >
        {VISIBLE_NAV.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => changeSection(key)}
            aria-current={section === key ? 'page' : undefined}
            className={`flex-1 min-w-[64px] flex flex-col items-center gap-0.5 py-2 text-[10px] font-medium cursor-pointer ${section === key ? 'text-[#ed3237]' : 'text-zinc-500'
              }`}
          >
            <Icon className="w-5 h-5" strokeWidth={1.75} />
            {label}
          </button>
        ))}
      </nav>
    </div>
  );
};

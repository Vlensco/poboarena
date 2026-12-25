'use client';

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Plus, ExternalLink } from 'lucide-react';
import { usePoboApp } from '@/context/PoboContext';
import { getEventFormat, isFootballEvent } from '@/lib/capacity';
import { STATUS_PILL } from './AdminDashboard';
import { Button, Pill, inputCls, money } from './ui';
import { EventOverview } from './EventOverview';
import { EventParticipants } from './EventParticipants';
import { EventTeams } from './EventTeams';
import { EventScores } from './EventScores';
import { EventStandings } from './EventStandings';
import { EventPhotos } from './EventPhotos';
import { EventSettings } from './EventSettings';
import { CheckinScanner } from '../CheckinScanner';
import { getAutoEventBannerUrl } from '@/data/initialData';
import { countdownLabel, sortByEventDate } from '@/lib/eventDate';

type Tab = 'overview' | 'participants' | 'teams' | 'scores' | 'standings' | 'checkin' | 'photos' | 'settings';

const TABS: { key: Tab; label: string; footballOnly?: boolean }[] = [
  { key: 'overview', label: 'Ringkasan' },
  { key: 'participants', label: 'Peserta' },
  { key: 'teams', label: 'Tim & Jadwal', footballOnly: true },
  { key: 'scores', label: 'Skor', footballOnly: true },
  { key: 'standings', label: 'Klasemen', footballOnly: true },
  { key: 'checkin', label: 'Check-in' },
  { key: 'photos', label: 'Foto' },
  { key: 'settings', label: 'Pengaturan' },
];

const ADMIN_EVENT_TAB_KEY = 'pobo_admin_event_tab_v1';
const VALID_EVENT_TABS = new Set<Tab>(TABS.map(t => t.key));
const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

function syncEventUrl(eventId: string, nextTab: Tab) {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    url.searchParams.set('section', 'events');
    url.searchParams.set('event', eventId);
    url.searchParams.set('tab', nextTab);
    window.history.replaceState(null, '', url.toString());
  } catch {
    // ignore
  }
}

/** One event at a time: switcher in the title, sub-menu on the left (top on mobile). */
export const EventWorkspace: React.FC = () => {
  const { state, handleSelectEvent, openEventDetail, loadAdminRecap } = usePoboApp();
  const [tab, setTab] = useState<Tab>('overview');
  const [creating, setCreating] = useState(false);
  const appliedUrlEventRef = useRef(false);
  const evt = state.currentEvent;
  const football = isFootballEvent(evt);
  const fmt = getEventFormat(evt);
  const fmtLabel = fmt === 'seminar' ? 'Seminar / QR' : 'Acak Tim';
  const tabs = TABS.filter(t => football || !t.footballOnly);
  const effectiveTab: Tab = !football && TABS.find(t => t.key === tab)?.footballOnly ? 'overview' : tab;
  const cd = countdownLabel(evt.date);

  useIsomorphicLayoutEffect(() => {
    try {
      const sp = new URLSearchParams(window.location.search);
      const fromUrl = sp.get('tab') as Tab | null;
      const fromStorage = sessionStorage.getItem(ADMIN_EVENT_TAB_KEY) as Tab | null;
      const restored =
        (fromUrl && VALID_EVENT_TABS.has(fromUrl) ? fromUrl : null) ||
        (fromStorage && VALID_EVENT_TABS.has(fromStorage) ? fromStorage : null);
      if (restored) {
        setTab(restored);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (appliedUrlEventRef.current || typeof window === 'undefined') return;
    const urlEventId = new URLSearchParams(window.location.search).get('event');
    if (!urlEventId) {
      appliedUrlEventRef.current = true;
      return;
    }
    const matched = state.eventsList.find(e => e.id === urlEventId);
    if (matched) {
      appliedUrlEventRef.current = true;
      if (matched.id !== evt.id) {
        handleSelectEvent(matched);
      }
    }
  }, [state.eventsList, evt.id, handleSelectEvent]);

  useEffect(() => {
    void loadAdminRecap();
  }, [evt.id, loadAdminRecap]);

  const changeTab = (next: Tab) => {
    setTab(next);
    try {
      sessionStorage.setItem(ADMIN_EVENT_TAB_KEY, next);
    } catch {
      // ignore
    }
    syncEventUrl(evt.id, next);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0 });
    }
  };

  if (creating) {
    return (
      <div className="max-w-4xl">
        <EventSettings isNew onDone={() => { setCreating(false); changeTab('overview'); }} />
      </div>
    );
  }

  // After the last event is deleted currentEvent is only a placeholder: never show or edit it.
  if (!state.eventsList.length) {
    return (
      <div className="max-w-xl mx-auto text-center bg-white border border-zinc-200 rounded-2xl p-10 space-y-3">
        <h2 className="text-lg font-bold text-zinc-900">Belum ada event</h2>
        <p className="text-sm text-zinc-500">Buat event pertama. Simpan sebagai draft dulu kalau belum siap tampil ke publik.</p>
        <Button variant="primary" onClick={() => setCreating(true)}>
          <Plus className="w-4 h-4" /> Buat event baru
        </Button>
      </div>
    );
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="text-sm text-zinc-500">Event /</span>
          <label htmlFor="event-switcher" className="sr-only">Pilih event</label>
          <select
            id="event-switcher"
            value={evt.id}
            onChange={e => {
              const next = state.eventsList.find(x => x.id === e.target.value);
              if (next) {
                handleSelectEvent(next);
                const nextTab: Tab = !isFootballEvent(next) && TABS.find(t => t.key === effectiveTab)?.footballOnly ? 'overview' : effectiveTab;
                if (nextTab !== tab) {
                  setTab(nextTab);
                  try {
                    sessionStorage.setItem(ADMIN_EVENT_TAB_KEY, nextTab);
                  } catch {
                    // ignore
                  }
                }
                syncEventUrl(next.id, nextTab);
              }
            }}
            className={`${inputCls} !w-auto max-w-[70vw] font-semibold`}
          >
            {sortByEventDate(state.eventsList).map(e => (
              <option key={e.id} value={e.id}>
                {e.title} — {e.date}
              </option>
            ))}
          </select>
          <Pill tone={STATUS_PILL[evt.status].tone}>{STATUS_PILL[evt.status].label}</Pill>
          <Pill>{fmtLabel}</Pill>
          <button
            type="button"
            onClick={() => changeTab('settings')}
            title="Klik untuk ubah harga event"
            className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-0.5 rounded-full bg-zinc-900 text-white hover:bg-[var(--pobo-accent)] transition cursor-pointer"
          >
            {money(evt.price, evt.currency)} / {fmt === 'team_tournament' ? 'tim' : 'peserta'}
          </button>
        </div>
        <div className="flex gap-2">
          <Button variant="ghost" onClick={() => openEventDetail(evt.id, evt.country)}>
            <ExternalLink className="w-4 h-4" /> Halaman publik
          </Button>
          <Button variant="primary" onClick={() => setCreating(true)}>
            <Plus className="w-4 h-4" /> Event baru
          </Button>
        </div>
      </div>

      <div className="relative h-28 sm:h-36 rounded-xl overflow-hidden mb-5 bg-zinc-200">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={evt.imageUrl || getAutoEventBannerUrl(evt)} alt="" className="w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 to-transparent" />
        <div className="absolute bottom-3 left-4 right-4 text-white">
          <div className="flex items-center gap-2 mb-1">
            {cd && <Pill tone={cd.tone}>{cd.label}</Pill>}
            <span className="text-xs text-white/80">{evt.date} · {evt.time}</span>
          </div>
          <div className="font-bold text-lg leading-tight truncate">{evt.title}</div>
          <div className="text-xs text-white/80 truncate">{evt.venue}</div>
        </div>
      </div>

      <div className="lg:flex gap-6">
        <nav
          className="flex lg:flex-col gap-1 overflow-x-auto lg:w-44 shrink-0 mb-5 lg:mb-0 bg-zinc-100 lg:bg-transparent p-1 lg:p-0 rounded-lg"
          aria-label="Menu event"
        >
          {tabs.map(t => (
            <button
              key={t.key}
              type="button"
              onClick={() => changeTab(t.key)}
              aria-current={effectiveTab === t.key ? 'page' : undefined}
              className={`text-left whitespace-nowrap px-3 py-2 rounded-md text-sm transition cursor-pointer ${
                effectiveTab === t.key ? 'bg-white text-zinc-900 font-semibold shadow-sm ring-1 ring-zinc-200' : 'text-zinc-600 hover:bg-zinc-200/60'
              }`}
            >
              {t.label}
            </button>
          ))}
        </nav>

        <div className="flex-1 min-w-0">
          {effectiveTab === 'overview' && <EventOverview onGo={t => changeTab(t as Tab)} />}
          {effectiveTab === 'participants' && <EventParticipants />}
          {effectiveTab === 'teams' && <EventTeams />}
          {effectiveTab === 'scores' && <EventScores />}
          {effectiveTab === 'standings' && <EventStandings />}
          {effectiveTab === 'checkin' && <CheckinScanner eventId={evt.id} />}
          {effectiveTab === 'photos' && <EventPhotos />}
          {effectiveTab === 'settings' && <EventSettings key={evt.id} onDone={() => changeTab('overview')} />}
        </div>
      </div>
    </div>
  );
};

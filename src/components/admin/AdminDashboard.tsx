'use client';

import React, { useEffect } from 'react';
import { CalendarDays, MapPin } from 'lucide-react';
import { usePoboApp } from '@/context/PoboContext';
import type { MatchdayEvent } from '@/types';
import type { AdminSection } from './AdminShell';
import { getAutoEventBannerUrl } from '@/data/initialData';
import { getEventFormat } from '@/lib/capacity';
import { countdownLabel, sortByEventDate } from '@/lib/eventDate';
import { AdminTableSkeleton } from '../PoboSkeleton';
import { Pill, Progress, SectionHeader, Stat, money } from './ui';

export const STATUS_PILL: Record<MatchdayEvent['status'], { tone: 'green' | 'amber' | 'zinc' | 'dark'; label: string }> = {
  open: { tone: 'green', label: 'Open' },
  live: { tone: 'amber', label: 'Live' },
  closed: { tone: 'zinc', label: 'Ditutup' },
  completed: { tone: 'dark', label: 'Selesai' },
};

export const AdminDashboard: React.FC<{
  onOpenEvent: (evt: MatchdayEvent) => void;
  onNavigate: (s: AdminSection) => void;
}> = ({ onOpenEvent, onNavigate }) => {
  const { state, adminRecap, loadAdminRecap } = usePoboApp();
  useEffect(() => {
    void loadAdminRecap();
  }, [loadAdminRecap]);

  const summary = adminRecap?.summary || [];
  const sum = (k: 'confirmed' | 'waiting' | 'checkedIn' | 'pendingPayments') => summary.reduce((s, e) => s + Number(e[k]), 0);
  const revenueIdr = summary.filter(s => s.currency === 'IDR').reduce((s, e) => s + Number(e.revenue), 0);
  const byId = new Map(summary.map(s => [s.id, s]));
  const sorted = sortByEventDate(state.eventsList);
  const active = sorted.filter(e => e.status !== 'completed');
  const done = sorted.filter(e => e.status === 'completed');

  const EventCard = ({ evt }: { evt: MatchdayEvent }) => {
    const s = byId.get(evt.id);
    const fmt = getEventFormat(evt);
    const fmtLabel = fmt === 'team_tournament' ? 'Per Tim' : fmt === 'seminar' ? 'Seminar QR' : 'Acak Tim';
    const capacity = Number(s?.capacity ?? (evt.maxOutfield || 0) + (evt.maxGk || 0));
    const filled = Number(s?.confirmed ?? (evt.confirmed || []).length);
    const teamsRegistered = (evt.registeredTeams || []).length;
    const maxTeams = evt.maxTeams ?? 4;
    const cd = countdownLabel(evt.date);
    return (
      <button
        type="button"
        onClick={() => onOpenEvent(evt)}
        className="text-left bg-white border border-zinc-200 rounded-xl overflow-hidden hover:border-zinc-400 hover:shadow-sm transition cursor-pointer flex flex-col"
      >
        <div className="relative h-32 bg-zinc-200">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={evt.imageUrl || getAutoEventBannerUrl(evt)} alt="" className="w-full h-full object-cover" loading="lazy" />
          {cd && (
            <span className="absolute top-2 left-2">
              <Pill tone={cd.tone}>{cd.label}</Pill>
            </span>
          )}
          <span className="absolute top-2 right-2 text-[10px] font-bold bg-black/60 text-white px-1.5 py-0.5 rounded">{fmtLabel} · {evt.country}</span>
        </div>
        <div className="p-4 flex flex-col gap-3">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-semibold text-zinc-900 leading-snug">{evt.title}</h3>
          <Pill tone={STATUS_PILL[evt.status].tone}>{STATUS_PILL[evt.status].label}</Pill>
        </div>
        <div className="text-xs text-zinc-500 space-y-1">
          <div className="flex items-center gap-1.5"><CalendarDays className="w-3.5 h-3.5" /> {evt.date} · {evt.time}</div>
          <div className="flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5" /> {evt.venue}</div>
        </div>
        <div>
          <div className="flex justify-between text-xs mb-1">
            <span className="text-zinc-500">{fmt === 'team_tournament' ? 'Tim terdaftar' : 'Slot terisi'}</span>
            <span className="font-semibold text-zinc-900">
              {fmt === 'team_tournament' ? `${teamsRegistered}/${maxTeams} tim (${filled}/${capacity})` : `${filled}/${capacity}`}
            </span>
          </div>
          <Progress value={fmt === 'team_tournament' ? teamsRegistered : filled} max={fmt === 'team_tournament' ? maxTeams : capacity} />
        </div>
        <div className="flex items-center justify-between text-xs pt-1 border-t border-zinc-100">
          <span className="text-zinc-500">Harga tiket</span>
          <span className="font-bold text-zinc-900">
            {money(evt.price, evt.currency)} / {fmt === 'team_tournament' ? 'tim' : 'peserta'}
          </span>
        </div>
        <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-zinc-500">
          <span>Hadir <b className="text-zinc-900">{s?.checkedIn ?? 0}</b></span>
          <span>Waiting <b className="text-zinc-900">{s?.waiting ?? 0}</b></span>
          <span>Masuk <b className="text-zinc-900">{money(Number(s?.revenue ?? 0), evt.currency)}</b></span>
        </div>
        </div>
      </button>
    );
  };

  return (
    <div className="space-y-8 max-w-6xl">
      <SectionHeader title="Dashboard" subtitle="Ringkasan semua event dan member" />
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <Stat label="Member" value={adminRecap?.members.length ?? '—'} />
        <Stat label="Peserta terkonfirmasi" value={sum('confirmed')} />
        <Stat label="Sudah check-in" value={sum('checkedIn')} />
        <Stat label="Menunggu bayar" value={sum('pendingPayments')} />
        <Stat label="Pendapatan (IDR)" value={money(revenueIdr)} className="col-span-2 lg:col-span-1" />
      </div>

      <section>
        <SectionHeader
          title={`Event aktif (${active.length})`}
          action={
            <button type="button" onClick={() => onNavigate('events')} className="text-sm font-semibold text-[#ed3237] cursor-pointer">
              Kelola event →
            </button>
          }
        />
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
          {active.map(evt => <EventCard key={evt.id} evt={evt} />)}
        </div>
      </section>

      {done.length > 0 && (
        <section>
          <SectionHeader title={`Event selesai (${done.length})`} />
          <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
            {done.map(evt => <EventCard key={evt.id} evt={evt} />)}
          </div>
        </section>
      )}

      {!adminRecap && (
        <AdminTableSkeleton rows={4} cols={4} />
      )}
    </div>
  );
};

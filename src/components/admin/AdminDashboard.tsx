'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { CalendarDays, Download, FileSpreadsheet, FileText, MapPin } from 'lucide-react';
import { usePoboApp } from '@/context/PoboContext';
import type { MatchdayEvent } from '@/types';
import type { AdminSection } from './AdminShell';
import { getAutoEventBannerUrl } from '@/data/initialData';
import { getEventFormat, getTotalCapacity } from '@/lib/capacity';
import { countdownLabel, sortByEventDate } from '@/lib/eventDate';
import {
  computeStatementStats,
  exportStatementCsv,
  exportStatementExcel,
  exportStatementPdf,
} from '@/lib/adminExport';
import { AdminTableSkeleton } from '../PoboSkeleton';
import { AdminDetailModal, type AdminModalTarget } from './AdminDetailModal';
import { AdminFilterDropdown, type ActiveFilterChip } from './AdminFilterDropdown';
import { Button, Card, Pill, Progress, SectionHeader, inputCls, money } from './ui';

export const STATUS_PILL: Record<MatchdayEvent['status'], { tone: 'green' | 'amber' | 'zinc' | 'dark'; label: string }> = {
  draft: { tone: 'zinc', label: 'Draft' },
  open: { tone: 'green', label: 'Open' },
  live: { tone: 'amber', label: 'Live' },
  closed: { tone: 'zinc', label: 'Ditutup' },
  completed: { tone: 'dark', label: 'Selesai' },
};

function toDayKey(raw?: string | null): string {
  if (!raw) return '';
  const m = /^(\d{4}-\d{2}-\d{2})/.exec(String(raw).trim());
  return m ? m[1] : '';
}

function daysAgoIso(days: number): string {
  const d = new Date(Date.now() - days * 86400000);
  return d.toISOString().slice(0, 10);
}

export const AdminDashboard: React.FC<{
  onOpenEvent: (evt: MatchdayEvent) => void;
  onNavigate: (s: AdminSection) => void;
}> = ({ onOpenEvent, onNavigate }) => {
  const { state, adminRecap, loadAdminRecap, showToast } = usePoboApp();
  const [eventFilter, setEventFilter] = useState('all');
  const [eventStatusFilter, setEventStatusFilter] = useState<'all' | MatchdayEvent['status']>('all');
  const [payStatusFilter, setPayStatusFilter] = useState<'all' | 'PAID' | 'PENDING' | 'FAILED'>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [filterOpen, setFilterOpen] = useState(false);
  const [draftEvent, setDraftEvent] = useState('all');
  const [draftEventStatus, setDraftEventStatus] = useState<'all' | MatchdayEvent['status']>('all');
  const [draftPayStatus, setDraftPayStatus] = useState<'all' | 'PAID' | 'PENDING' | 'FAILED'>('all');
  const [draftFrom, setDraftFrom] = useState('');
  const [draftTo, setDraftTo] = useState('');
  const [exportingPdf, setExportingPdf] = useState(false);
  const [detailTarget, setDetailTarget] = useState<AdminModalTarget | null>(null);

  const handleToggleFilter = (open: boolean) => {
    if (open) {
      setDraftEvent(eventFilter);
      setDraftEventStatus(eventStatusFilter);
      setDraftPayStatus(payStatusFilter);
      setDraftFrom(dateFrom);
      setDraftTo(dateTo);
    }
    setFilterOpen(open);
  };

  const applyDraftFilters = () => {
    setEventFilter(draftEvent);
    setEventStatusFilter(draftEventStatus);
    setPayStatusFilter(draftPayStatus);
    setDateFrom(draftFrom);
    setDateTo(draftTo);
    setFilterOpen(false);
  };

  useEffect(() => {
    void loadAdminRecap();
  }, [loadAdminRecap]);

  const inDateRange = (raw?: string | null) => {
    if (!dateFrom && !dateTo) return true;
    const day = toDayKey(raw);
    if (!day) return true;
    if (dateFrom && day < dateFrom) return false;
    if (dateTo && day > dateTo) return false;
    return true;
  };

  const allSummary = useMemo(() => adminRecap?.summary || [], [adminRecap]);
  const allRegs = useMemo(() => adminRecap?.registrations || [], [adminRecap]);
  const allPayments = useMemo(() => adminRecap?.payments || [], [adminRecap]);
  const allMembers = useMemo(() => adminRecap?.members || [], [adminRecap]);

  const matchingEventIds = useMemo(() => {
    return new Set(
      state.eventsList
        .filter(e => (eventFilter === 'all' || e.id === eventFilter) && (eventStatusFilter === 'all' || e.status === eventStatusFilter))
        .map(e => e.id)
    );
  }, [state.eventsList, eventFilter, eventStatusFilter]);

  const filteredSummary = useMemo(
    () => allSummary.filter(s => matchingEventIds.has(s.id)),
    [allSummary, matchingEventIds]
  );

  const filteredRegs = useMemo(
    () =>
      allRegs.filter(
        r =>
          matchingEventIds.has(r.eventId) &&
          inDateRange(r.registeredAt) &&
          (payStatusFilter === 'all' || (r.paymentStatus || '') === payStatusFilter)
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [allRegs, matchingEventIds, dateFrom, dateTo, payStatusFilter]
  );

  const filteredPayments = useMemo(
    () =>
      allPayments.filter(
        p =>
          matchingEventIds.has(p.eventId) &&
          inDateRange(p.createdAt) &&
          (payStatusFilter === 'all' || p.status === payStatusFilter)
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [allPayments, matchingEventIds, dateFrom, dateTo, payStatusFilter]
  );

  const filteredMembers = useMemo(() => {
    if (eventFilter === 'all' && eventStatusFilter === 'all' && !dateFrom && !dateTo) return allMembers;
    const activeEmails = new Set([
      ...filteredRegs.map(r => r.email.toLowerCase()),
      ...filteredPayments.map(p => p.email.toLowerCase()),
    ]);
    return allMembers.filter(m => activeEmails.has((m.email || '').toLowerCase()) || (!eventFilter || eventFilter === 'all' ? inDateRange(m.registeredAt) : false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allMembers, filteredRegs, filteredPayments, eventFilter, eventStatusFilter, dateFrom, dateTo]);

  const stats = useMemo(
    () => computeStatementStats(filteredSummary, filteredRegs, filteredPayments, filteredMembers.length),
    [filteredSummary, filteredRegs, filteredPayments, filteredMembers.length]
  );

  const byId = new Map(allSummary.map(s => [s.id, s]));
  const filteredEvents = sortByEventDate(state.eventsList).filter(e => matchingEventIds.has(e.id));
  const active = filteredEvents.filter(e => e.status !== 'completed');
  const done = filteredEvents.filter(e => e.status === 'completed');

  const buildPayload = () => ({
    meta: {
      periodLabel: dateFrom || dateTo ? `${dateFrom || 'Awal'} s/d ${dateTo || 'Sekarang'}` : 'Semua Periode',
      eventLabel: eventFilter === 'all' ? 'Semua Event' : state.eventsList.find(e => e.id === eventFilter)?.title || eventFilter,
      eventStatusLabel: eventStatusFilter === 'all' ? 'Semua Status' : STATUS_PILL[eventStatusFilter].label,
      paymentStatusLabel:
        payStatusFilter === 'all'
          ? 'Semua (Sukses, Idle, Gagal)'
          : payStatusFilter === 'PAID'
            ? 'Sukses (PAID)'
            : payStatusFilter === 'PENDING'
              ? 'Idle / Menunggu (PENDING)'
              : 'Gagal / Batal (FAILED)',
    },
    stats,
    summary: filteredSummary,
    registrations: filteredRegs,
    payments: filteredPayments,
  });

  const handleExportPdf = async () => {
    setExportingPdf(true);
    try {
      await exportStatementPdf(buildPayload());
      showToast('success', 'Statement PDF berhasil diunduh.', 'Export PDF');
    } catch {
      showToast('error', 'Gagal membuat file PDF.', 'Export PDF');
    } finally {
      setExportingPdf(false);
    }
  };

  const resetFilters = () => {
    setEventFilter('all');
    setEventStatusFilter('all');
    setPayStatusFilter('all');
    setDateFrom('');
    setDateTo('');
    setDraftEvent('all');
    setDraftEventStatus('all');
    setDraftPayStatus('all');
    setDraftFrom('');
    setDraftTo('');
    setFilterOpen(false);
  };

  const activeFilterChips: ActiveFilterChip[] = [
    ...(eventFilter !== 'all'
      ? [{
          label: `Event: ${state.eventsList.find(e => e.id === eventFilter)?.title || eventFilter}`,
          onRemove: () => setEventFilter('all'),
        }]
      : []),
    ...(eventStatusFilter !== 'all'
      ? [{ label: `Status: ${STATUS_PILL[eventStatusFilter].label}`, onRemove: () => setEventStatusFilter('all') }]
      : []),
    ...(payStatusFilter !== 'all'
      ? [{ label: `Bayar: ${payStatusFilter}`, onRemove: () => setPayStatusFilter('all') }]
      : []),
    ...(dateFrom || dateTo
      ? [{ label: `Periode: ${dateFrom || 'Awal'} – ${dateTo || 'Sekarang'}`, onRemove: () => { setDateFrom(''); setDateTo(''); } }]
      : []),
  ];

  const EventCard = ({ evt }: { evt: MatchdayEvent }) => {
    const s = byId.get(evt.id);
    const fmt = getEventFormat(evt);
    const fmtLabel = fmt === 'seminar' ? 'Seminar QR' : 'Acak Tim';
    const capacity = Number(s?.capacity ?? getTotalCapacity(evt));
    const filled = Number(s?.confirmed ?? (evt.confirmed || []).length);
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
          <span className="absolute top-2 right-2 text-[10px] font-bold bg-black/60 text-white px-1.5 py-0.5 rounded">{fmtLabel}</span>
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
              <span className="text-zinc-500">Slot terisi</span>
              <span className="font-semibold text-zinc-900">{filled}/{capacity}</span>
            </div>
            <Progress value={filled} max={capacity} />
          </div>
          <div className="flex items-center justify-between text-xs pt-1 border-t border-zinc-100">
            <span className="text-zinc-500">Harga tiket</span>
            <span className="font-bold text-zinc-900">{money(evt.price, evt.currency)} / peserta</span>
          </div>
          <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-zinc-500">
            <span>Hadir <b className="text-zinc-900">{s?.checkedIn ?? 0}</b></span>
            <span>Idle <b className="text-zinc-900">{s?.pendingPayments ?? 0}</b></span>
            <span>Masuk <b className="text-zinc-900">{money(Number(s?.revenue ?? 0), evt.currency)}</b></span>
          </div>
        </div>
      </button>
    );
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Dashboard Admin"
        subtitle="Klik kartu metrik, peserta, atau transaksi mana saja untuk membuka detail lengkap."
        action={
          <div className="flex flex-wrap gap-1.5">
            <Button variant="primary" disabled={!adminRecap || exportingPdf} onClick={() => void handleExportPdf()}>
              <FileText className="w-4 h-4" /> {exportingPdf ? 'Membuat PDF…' : 'Export PDF'}
            </Button>
            <Button variant="secondary" disabled={!adminRecap} onClick={() => { exportStatementExcel(buildPayload()); showToast('success', 'Statement Excel (.xls) berhasil diunduh.', 'Export XLS'); }}>
              <FileSpreadsheet className="w-4 h-4" /> Export XLS
            </Button>
            <Button variant="secondary" disabled={!adminRecap} onClick={() => { exportStatementCsv(buildPayload()); showToast('success', 'Statement CSV berhasil diunduh.', 'Export CSV'); }}>
              <Download className="w-4 h-4" /> Export CSV
            </Button>
          </div>
        }
      />

      {/* Collapsible Dropdown Filter with Save Button */}
      <AdminFilterDropdown
        open={filterOpen}
        onOpenChange={handleToggleFilter}
        activeCount={activeFilterChips.length}
        title="Filter Statement & Dashboard"
        chips={activeFilterChips}
        onSave={applyDraftFilters}
        onReset={resetFilters}
      >
        <div className="space-y-1.5">
          <span className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-500">Periode Cepat</span>
          <div className="flex flex-wrap gap-1.5">
            {[
              { label: 'Semua', fn: () => { setDraftFrom(''); setDraftTo(''); } },
              { label: 'Hari Ini', fn: () => { const t = daysAgoIso(0); setDraftFrom(t); setDraftTo(t); } },
              { label: '7 Hari', fn: () => { setDraftFrom(daysAgoIso(7)); setDraftTo(daysAgoIso(0)); } },
              { label: '30 Hari', fn: () => { setDraftFrom(daysAgoIso(30)); setDraftTo(daysAgoIso(0)); } },
            ].map(p => (
              <button
                key={p.label}
                type="button"
                onClick={p.fn}
                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-zinc-100 hover:bg-zinc-200 text-zinc-700 cursor-pointer"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label htmlFor="dash-evt" className="block text-[11px] font-medium text-zinc-500 mb-1">Event</label>
          <select id="dash-evt" value={draftEvent} onChange={e => setDraftEvent(e.target.value)} className={inputCls}>
            <option value="all">Semua event ({state.eventsList.length})</option>
            {state.eventsList.map(e => <option key={e.id} value={e.id}>{e.title}</option>)}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label htmlFor="dash-evt-st" className="block text-[11px] font-medium text-zinc-500 mb-1">Status Event</label>
            <select id="dash-evt-st" value={draftEventStatus} onChange={e => setDraftEventStatus(e.target.value as typeof eventStatusFilter)} className={inputCls}>
              <option value="all">Semua status</option>
              <option value="draft">Draft</option>
              <option value="open">Open</option>
              <option value="live">Live</option>
              <option value="closed">Ditutup</option>
              <option value="completed">Selesai</option>
            </select>
          </div>
          <div>
            <label htmlFor="dash-pay-st" className="block text-[11px] font-medium text-zinc-500 mb-1">Status Bayar</label>
            <select id="dash-pay-st" value={draftPayStatus} onChange={e => setDraftPayStatus(e.target.value as typeof payStatusFilter)} className={inputCls}>
              <option value="all">Semua transaksi</option>
              <option value="PAID">Sukses (PAID)</option>
              <option value="PENDING">Idle / Menunggu</option>
              <option value="FAILED">Gagal / Batal</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label htmlFor="dash-from" className="block text-[11px] font-medium text-zinc-500 mb-1">Dari Tanggal</label>
            <input id="dash-from" type="date" value={draftFrom} onChange={e => setDraftFrom(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label htmlFor="dash-to" className="block text-[11px] font-medium text-zinc-500 mb-1">Sampai Tanggal</label>
            <input id="dash-to" type="date" value={draftTo} onChange={e => setDraftTo(e.target.value)} className={inputCls} />
          </div>
        </div>
      </AdminFilterDropdown>

      {/* Clickable KPI Statement Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() =>
            setDetailTarget({
              kind: 'kpi',
              title: `Daftar Member (${filteredMembers.length})`,
              subtitle: 'Klik nama member untuk melihat profil lengkap & riwayat transaksi.',
              mode: 'members',
              members: filteredMembers,
            })
          }
          className="text-left bg-white border border-zinc-200 hover:border-zinc-400 rounded-xl p-4 transition cursor-pointer"
        >
          <div className="text-xs font-medium text-zinc-500 flex justify-between">
            <span>Member</span><span className="text-[var(--pobo-accent)]">Detail →</span>
          </div>
          <div className="text-2xl font-bold text-zinc-900 mt-1">{adminRecap ? stats.totalMembers : '—'}</div>
          <div className="text-[11px] text-zinc-400 mt-0.5">Akun terdaftar</div>
        </button>

        <button
          type="button"
          onClick={() =>
            setDetailTarget({
              kind: 'kpi',
              title: `Peserta Terkonfirmasi (${stats.confirmedCount})`,
              subtitle: 'Klik peserta untuk melihat profil lengkap.',
              mode: 'registrations',
              registrations: filteredRegs.filter(r => r.status === 'confirmed'),
            })
          }
          className="text-left bg-white border border-zinc-200 hover:border-zinc-400 rounded-xl p-4 transition cursor-pointer"
        >
          <div className="text-xs font-medium text-zinc-500 flex justify-between">
            <span>Terkonfirmasi</span><span className="text-[var(--pobo-accent)]">Detail →</span>
          </div>
          <div className="text-2xl font-bold text-zinc-900 mt-1">{stats.confirmedCount}</div>
          <div className="text-[11px] text-zinc-400 mt-0.5">Peserta aktif</div>
        </button>

        <button
          type="button"
          onClick={() =>
            setDetailTarget({
              kind: 'kpi',
              title: `Sudah Check-in (${stats.checkedInCount})`,
              subtitle: 'Peserta yang QR-nya sudah discan hadir di venue.',
              mode: 'registrations',
              registrations: filteredRegs.filter(r => r.status === 'confirmed' && Boolean(r.checkedInAt)),
            })
          }
          className="text-left bg-white border border-zinc-200 hover:border-zinc-400 rounded-xl p-4 transition cursor-pointer"
        >
          <div className="text-xs font-medium text-zinc-500 flex justify-between">
            <span>Sudah Check-in</span><span className="text-[var(--pobo-accent)]">Detail →</span>
          </div>
          <div className="text-2xl font-bold text-zinc-900 mt-1">{stats.checkedInCount}</div>
          <div className="text-[11px] text-zinc-400 mt-0.5">Dari {stats.confirmedCount} peserta</div>
        </button>

        <button
          type="button"
          onClick={() =>
            setDetailTarget({
              kind: 'kpi',
              title: `Pembayaran Sukses (${stats.paidCount})`,
              subtitle: `Total masuk ${money(stats.paidTotalIdr)} · Rasio sukses ${stats.successRatePct}%.`,
              mode: 'payments',
              payments: filteredPayments.filter(p => p.status === 'PAID'),
            })
          }
          className="text-left bg-white border border-zinc-200 hover:border-zinc-400 rounded-xl p-4 transition cursor-pointer"
        >
          <div className="text-xs font-medium text-zinc-500 flex justify-between">
            <span>Pendapatan (Sukses)</span><span className="text-[var(--pobo-accent)]">Detail →</span>
          </div>
          <div className="text-xl sm:text-2xl font-bold text-zinc-900 mt-1 break-words">{money(stats.paidTotalIdr)}</div>
          <div className="text-[11px] text-emerald-700 font-semibold mt-0.5">{stats.paidCount} transaksi lunas ({stats.successRatePct}%)</div>
        </button>

        <button
          type="button"
          onClick={() =>
            setDetailTarget({
              kind: 'kpi',
              title: `Pembayaran Idle / Menunggu (${stats.idleCount})`,
              subtitle: `Potensi nilai ${money(stats.idleTotalIdr)} — klik order untuk sinkron ke Midtrans atau konfirmasi.`,
              mode: 'payments',
              payments: filteredPayments.filter(p => p.status === 'PENDING'),
            })
          }
          className="text-left bg-white border border-zinc-200 hover:border-zinc-400 rounded-xl p-4 transition cursor-pointer"
        >
          <div className="text-xs font-medium text-zinc-500 flex justify-between">
            <span>Bayar Idle / Menunggu</span><span className="text-[var(--pobo-accent)]">Detail →</span>
          </div>
          <div className="text-2xl font-bold text-zinc-900 mt-1">{stats.idleCount}</div>
          <div className="text-[11px] text-amber-700 font-semibold mt-0.5">{money(stats.idleTotalIdr)}</div>
        </button>

        <button
          type="button"
          onClick={() =>
            setDetailTarget({
              kind: 'kpi',
              title: `Pembayaran Gagal / Batal (${stats.failedCount})`,
              subtitle: `Nilai gagal/expired/batal ${money(stats.failedTotalIdr)}.`,
              mode: 'payments',
              payments: filteredPayments.filter(p => p.status === 'FAILED'),
            })
          }
          className="text-left bg-white border border-zinc-200 hover:border-zinc-400 rounded-xl p-4 transition cursor-pointer"
        >
          <div className="text-xs font-medium text-zinc-500 flex justify-between">
            <span>Bayar Gagal / Batal</span><span className="text-[var(--pobo-accent)]">Detail →</span>
          </div>
          <div className="text-2xl font-bold text-zinc-900 mt-1">{stats.failedCount}</div>
          <div className="text-[11px] text-red-700 font-semibold mt-0.5">{money(stats.failedTotalIdr)}</div>
        </button>

        <button
          type="button"
          onClick={() =>
            setDetailTarget({
              kind: 'kpi',
              title: `Semua Transaksi (${stats.totalTransactions})`,
              subtitle: `Sukses: ${stats.paidCount} · Idle: ${stats.idleCount} · Gagal: ${stats.failedCount}`,
              mode: 'payments',
              payments: filteredPayments,
            })
          }
          className="col-span-2 text-left bg-zinc-950 text-white border border-zinc-800 hover:border-zinc-600 rounded-xl p-4 transition cursor-pointer"
        >
          <div className="text-xs font-medium text-zinc-400 flex justify-between">
            <span>Ringkasan Transaksi Pembayaran</span><span className="text-[var(--pobo-accent)]">Lihat Semua →</span>
          </div>
          <div className="mt-2 flex flex-wrap items-baseline gap-x-5 gap-y-1 text-sm">
            <span>Total <b className="text-lg">{stats.totalTransactions}</b></span>
            <span className="text-emerald-400">Sukses <b>{stats.paidCount}</b></span>
            <span className="text-amber-300">Idle <b>{stats.idleCount}</b></span>
            <span className="text-red-400">Gagal <b>{stats.failedCount}</b></span>
            <span className="text-zinc-400 text-xs">Rasio lunas: <b className="text-white">{stats.successRatePct}%</b></span>
          </div>
        </button>
      </div>

      {/* Recent Clickable Transactions */}
      {adminRecap && filteredPayments.length > 0 && (
        <Card className="p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-bold text-sm text-zinc-900">Transaksi Terbaru (Klik baris untuk detail & aksi)</h3>
            <button type="button" onClick={() => onNavigate('recap')} className="text-xs font-semibold text-[var(--pobo-accent)] cursor-pointer">
              Buka Rekap Lengkap →
            </button>
          </div>
          <ul className="divide-y divide-zinc-100">
            {filteredPayments.slice(0, 6).map(p => (
              <li key={p.orderId}>
                <button
                  type="button"
                  onClick={() => setDetailTarget({ kind: 'payment', orderId: p.orderId })}
                  className="w-full text-left py-2.5 px-2 -mx-2 rounded-lg hover:bg-zinc-50 flex flex-wrap items-center justify-between gap-2 text-xs cursor-pointer transition"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-zinc-900">{p.name} <span className="font-normal text-zinc-500">· {p.eventTitle || p.eventId}</span></div>
                    <div className="font-mono text-[11px] text-zinc-500">{p.orderId} · {p.createdAt.slice(0, 16)}</div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-bold text-zinc-900">{money(p.amount, p.currency)}</span>
                    <Pill tone={p.status === 'PAID' ? 'green' : p.status === 'PENDING' ? 'amber' : 'red'}>
                      {p.status === 'PAID' ? 'Sukses' : p.status === 'PENDING' ? 'Idle' : 'Gagal'}
                    </Pill>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <section>
        <SectionHeader
          title={`Event aktif (${active.length})`}
          action={
            <button type="button" onClick={() => onNavigate('events')} className="text-sm font-semibold text-[var(--pobo-accent)] cursor-pointer">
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

      {!adminRecap && <AdminTableSkeleton rows={4} cols={4} />}

      <AdminDetailModal target={detailTarget} onChangeTarget={setDetailTarget} />
    </div>
  );
};

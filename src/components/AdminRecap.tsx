'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Download, FileSpreadsheet, FileText } from 'lucide-react';
import { usePoboApp } from '../context/PoboContext';
import {
  computeStatementStats,
  exportStatementCsv,
  exportStatementExcel,
  exportStatementPdf,
} from '../lib/adminExport';
import { AdminTableSkeleton } from './PoboSkeleton';
import { AdminDetailModal, type AdminModalTarget } from './admin/AdminDetailModal';
import { AdminFilterDropdown, type ActiveFilterChip } from './admin/AdminFilterDropdown';
import { inputCls } from './admin/ui';

const money = (n: number, cur = 'IDR') =>
  `${cur === 'IDR' ? 'Rp' : cur} ${Number(n || 0).toLocaleString('id-ID')}`;

const th = 'px-3 py-2 text-left pobo-mono text-[10px] uppercase tracking-wider text-[var(--pobo-ink-muted)] whitespace-nowrap';
const td = 'px-3 py-2 whitespace-nowrap';

function toDayKey(raw?: string | null): string {
  if (!raw) return '';
  const m = /^(\d{4}-\d{2}-\d{2})/.exec(String(raw).trim());
  return m ? m[1] : '';
}

export const AdminRecap: React.FC = () => {
  const { adminRecap, loadAdminRecap, showToast } = usePoboApp();
  const [eventFilter, setEventFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [payStatusFilter, setPayStatusFilter] = useState<'all' | 'PAID' | 'PENDING' | 'FAILED'>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [filterOpen, setFilterOpen] = useState(false);
  const [draftEvent, setDraftEvent] = useState('all');
  const [draftStatus, setDraftStatus] = useState('all');
  const [draftPayStatus, setDraftPayStatus] = useState<'all' | 'PAID' | 'PENDING' | 'FAILED'>('all');
  const [draftFrom, setDraftFrom] = useState('');
  const [draftTo, setDraftTo] = useState('');
  const [query, setQuery] = useState('');
  const [view, setView] = useState<'registrations' | 'payments'>('registrations');
  const [exportingPdf, setExportingPdf] = useState(false);
  const [detailTarget, setDetailTarget] = useState<AdminModalTarget | null>(null);

  const handleToggleFilter = (open: boolean) => {
    if (open) {
      setDraftEvent(eventFilter);
      setDraftStatus(statusFilter);
      setDraftPayStatus(payStatusFilter);
      setDraftFrom(dateFrom);
      setDraftTo(dateTo);
    }
    setFilterOpen(open);
  };

  const applyDraftFilters = () => {
    setEventFilter(draftEvent);
    setStatusFilter(draftStatus);
    setPayStatusFilter(draftPayStatus);
    setDateFrom(draftFrom);
    setDateTo(draftTo);
    setFilterOpen(false);
  };

  const resetFilters = () => {
    setEventFilter('all');
    setStatusFilter('all');
    setPayStatusFilter('all');
    setDateFrom('');
    setDateTo('');
    setDraftEvent('all');
    setDraftStatus('all');
    setDraftPayStatus('all');
    setDraftFrom('');
    setDraftTo('');
    setFilterOpen(false);
  };

  useEffect(() => {
    void loadAdminRecap();
  }, [loadAdminRecap]);

  const inRange = (raw?: string | null) => {
    if (!dateFrom && !dateTo) return true;
    const day = toDayKey(raw);
    if (!day) return true;
    if (dateFrom && day < dateFrom) return false;
    if (dateTo && day > dateTo) return false;
    return true;
  };

  const q = query.trim().toLowerCase();
  const filteredSummary = useMemo(
    () => (adminRecap?.summary || []).filter(s => eventFilter === 'all' || s.id === eventFilter),
    [adminRecap, eventFilter]
  );

  const registrations = useMemo(
    () =>
      (adminRecap?.registrations || []).filter(
        r =>
          (eventFilter === 'all' || r.eventId === eventFilter) &&
          inRange(r.registeredAt) &&
          (statusFilter === 'all' ||
            (statusFilter === 'checked_in'
              ? Boolean(r.checkedInAt)
              : statusFilter === 'not_checked_in'
                ? r.status === 'confirmed' && !r.checkedInAt
                : r.status === statusFilter)) &&
          (!q || [r.name, r.email, r.wa, r.ticketCode, r.orderId].some(v => String(v || '').toLowerCase().includes(q)))
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [adminRecap, eventFilter, statusFilter, dateFrom, dateTo, q]
  );

  const payments = useMemo(
    () =>
      (adminRecap?.payments || []).filter(
        p =>
          (eventFilter === 'all' || p.eventId === eventFilter) &&
          inRange(p.createdAt) &&
          (payStatusFilter === 'all' || p.status === payStatusFilter) &&
          (!q || [p.name, p.email, p.wa, p.orderId].some(v => String(v || '').toLowerCase().includes(q)))
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [adminRecap, eventFilter, payStatusFilter, dateFrom, dateTo, q]
  );

  if (!adminRecap) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Memuat rekap pendaftaran">
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          {[0, 1, 2, 3, 4].map(i => (
            <div key={i} className={`pobo-card p-4 space-y-2 ${i === 4 ? 'col-span-2 lg:col-span-1' : ''}`}>
              <div className="h-3 w-20 pobo-skeleton" />
              <div className="h-7 w-24 pobo-skeleton" />
            </div>
          ))}
        </div>
        <AdminTableSkeleton rows={6} cols={6} />
      </div>
    );
  }

  const stats = computeStatementStats(filteredSummary, registrations, payments, adminRecap.members.length);

  const buildPayload = () => ({
    meta: {
      periodLabel: dateFrom || dateTo ? `${dateFrom || 'Awal'} s/d ${dateTo || 'Sekarang'}` : 'Semua Periode',
      eventLabel: eventFilter === 'all' ? 'Semua Event' : adminRecap.summary.find(s => s.id === eventFilter)?.title || eventFilter,
      eventStatusLabel: statusFilter === 'all' ? 'Semua Status' : statusFilter,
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
    registrations,
    payments,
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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="pobo-display text-xl font-bold uppercase text-[var(--pobo-ink)]">Rekap Pendaftaran &amp; Statement Pembayaran</h3>
          <p className="text-xs text-[var(--pobo-ink-muted)]">Klik kartu metrik atau baris tabel mana saja untuk membuka detail profil &amp; transaksi.</p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            disabled={exportingPdf}
            onClick={() => void handleExportPdf()}
            className="min-h-[38px] px-3.5 bg-[var(--pobo-accent-cta)] hover:bg-[var(--pobo-accent-cta-hover)] disabled:opacity-60 text-white text-xs font-bold uppercase inline-flex items-center gap-1.5 cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" /> {exportingPdf ? 'Membuat PDF…' : 'PDF'}
          </button>
          <button
            type="button"
            onClick={() => {
              exportStatementExcel(buildPayload());
              showToast('success', 'Statement Excel (.xls) diunduh.', 'Export XLS');
            }}
            className="min-h-[38px] px-3.5 border border-[var(--pobo-border)] bg-[var(--pobo-bg)] hover:border-[var(--pobo-border-strong)] text-[var(--pobo-ink)] text-xs font-bold uppercase inline-flex items-center gap-1.5 cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" /> XLS
          </button>
          <button
            type="button"
            onClick={() => {
              exportStatementCsv(buildPayload());
              showToast('success', 'Statement CSV diunduh.', 'Export CSV');
            }}
            className="min-h-[38px] px-3.5 border border-[var(--pobo-border)] bg-[var(--pobo-bg)] hover:border-[var(--pobo-border-strong)] text-[var(--pobo-ink)] text-xs font-bold uppercase inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
        </div>
      </div>

      {/* Clickable Statement KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
        <button
          type="button"
          onClick={() =>
            setDetailTarget({
              kind: 'kpi',
              title: `Member (${adminRecap.members.length})`,
              subtitle: 'Klik member untuk melihat profil lengkap.',
              mode: 'members',
              members: adminRecap.members,
            })
          }
          className="text-left pobo-card p-3.5 hover:border-[var(--pobo-border-strong)] cursor-pointer transition"
        >
          <div className="pobo-mono text-[10px] uppercase tracking-wider text-[var(--pobo-ink-muted)]">Member</div>
          <div className="text-xl font-extrabold text-[var(--pobo-ink)]">{adminRecap.members.length}</div>
        </button>

        <button
          type="button"
          onClick={() =>
            setDetailTarget({
              kind: 'kpi',
              title: `Terkonfirmasi (${stats.confirmedCount})`,
              subtitle: `Waiting: ${stats.waitingCount} · Check-in: ${stats.checkedInCount}`,
              mode: 'registrations',
              registrations: registrations.filter(r => r.status === 'confirmed'),
            })
          }
          className="text-left pobo-card p-3.5 hover:border-[var(--pobo-border-strong)] cursor-pointer transition"
        >
          <div className="pobo-mono text-[10px] uppercase tracking-wider text-[var(--pobo-ink-muted)]">Terkonfirmasi</div>
          <div className="text-xl font-extrabold text-[var(--pobo-ink)]">{stats.confirmedCount}</div>
          <div className="text-[11px] text-[var(--pobo-ink-muted)]">Hadir {stats.checkedInCount}</div>
        </button>

        <button
          type="button"
          onClick={() =>
            setDetailTarget({
              kind: 'kpi',
              title: `Pembayaran Sukses (${stats.paidCount})`,
              subtitle: `Total ${money(stats.paidTotalIdr)}`,
              mode: 'payments',
              payments: payments.filter(p => p.status === 'PAID'),
            })
          }
          className="text-left pobo-card p-3.5 hover:border-[var(--pobo-border-strong)] cursor-pointer transition"
        >
          <div className="pobo-mono text-[10px] uppercase tracking-wider text-[var(--pobo-ink-muted)]">Bayar Sukses</div>
          <div className="text-xl font-extrabold text-[#0f7a3d]">{stats.paidCount}</div>
          <div className="text-[11px] text-[var(--pobo-ink-muted)]">{money(stats.paidTotalIdr)}</div>
        </button>

        <button
          type="button"
          onClick={() =>
            setDetailTarget({
              kind: 'kpi',
              title: `Pembayaran Idle / Menunggu (${stats.idleCount})`,
              subtitle: `Potensi ${money(stats.idleTotalIdr)}`,
              mode: 'payments',
              payments: payments.filter(p => p.status === 'PENDING'),
            })
          }
          className="text-left pobo-card p-3.5 hover:border-[var(--pobo-border-strong)] cursor-pointer transition"
        >
          <div className="pobo-mono text-[10px] uppercase tracking-wider text-[var(--pobo-ink-muted)]">Idle / Menunggu</div>
          <div className="text-xl font-extrabold text-[#b45309]">{stats.idleCount}</div>
          <div className="text-[11px] text-[var(--pobo-ink-muted)]">{money(stats.idleTotalIdr)}</div>
        </button>

        <button
          type="button"
          onClick={() =>
            setDetailTarget({
              kind: 'kpi',
              title: `Pembayaran Gagal / Batal (${stats.failedCount})`,
              subtitle: `Nilai ${money(stats.failedTotalIdr)}`,
              mode: 'payments',
              payments: payments.filter(p => p.status === 'FAILED'),
            })
          }
          className="text-left pobo-card p-3.5 hover:border-[var(--pobo-border-strong)] cursor-pointer transition"
        >
          <div className="pobo-mono text-[10px] uppercase tracking-wider text-[var(--pobo-ink-muted)]">Gagal / Batal</div>
          <div className="text-xl font-extrabold text-[#b91c1c]">{stats.failedCount}</div>
          <div className="text-[11px] text-[var(--pobo-ink-muted)]">{money(stats.failedTotalIdr)}</div>
        </button>

        <button
          type="button"
          onClick={() =>
            setDetailTarget({
              kind: 'kpi',
              title: `Pendapatan Bersih (${stats.paidCount} lunas)`,
              subtitle: `Rasio sukses ${stats.successRatePct}% dari ${stats.totalTransactions} transaksi.`,
              mode: 'payments',
              payments: payments.filter(p => p.status === 'PAID'),
            })
          }
          className="text-left pobo-card p-3.5 hover:border-[var(--pobo-border-strong)] cursor-pointer transition"
        >
          <div className="pobo-mono text-[10px] uppercase tracking-wider text-[var(--pobo-ink-muted)]">Pendapatan</div>
          <div className="text-lg sm:text-xl font-extrabold text-[var(--pobo-ink)] break-words">{money(stats.paidTotalIdr)}</div>
          <div className="text-[11px] text-[var(--pobo-ink-muted)]">Sukses {stats.successRatePct}%</div>
        </button>
      </div>

      {/* Event Summary Table */}
      <div className="pobo-card overflow-x-auto">
        <table className="w-full text-xs text-[var(--pobo-ink)]">
          <thead className="bg-[var(--pobo-surface)]">
            <tr>
              <th className={th}>Event</th>
              <th className={th}>Tanggal</th>
              <th className={th}>Status</th>
              <th className={th}>Harga</th>
              <th className={th}>Terisi</th>
              <th className={th}>Check-in</th>
              <th className={th}>Sukses</th>
              <th className={th}>Idle</th>
              <th className={th}>Gagal</th>
              <th className={th}>Pendapatan</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--pobo-border)]">
            {adminRecap.summary.map(s => (
              <tr
                key={s.id}
                className={`hover:bg-[var(--pobo-surface)] cursor-pointer ${eventFilter === s.id ? 'bg-zinc-100' : ''}`}
                onClick={() => setEventFilter(eventFilter === s.id ? 'all' : s.id)}
              >
                <td className={`${td} font-semibold`}>{s.title}</td>
                <td className={td}>{s.date}</td>
                <td className={td}>{s.status}</td>
                <td className={`${td} font-semibold`}>{money(s.price, s.currency)}</td>
                <td className={td}>{s.confirmed} / {s.capacity}</td>
                <td className={td}>{s.checkedIn} / {s.confirmed}</td>
                <td className={`${td} text-[#0f7a3d] font-bold`}>{s.paidPayments ?? 0}</td>
                <td className={`${td} text-[#b45309] font-bold`}>{s.pendingPayments}</td>
                <td className={`${td} text-[#b91c1c] font-bold`}>{s.failedPayments ?? 0}</td>
                <td className={`${td} font-semibold`}>{money(s.revenue, s.currency)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Filters: Compact Tabs + Dropdown Filter (with Save) + Search */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="flex border border-[var(--pobo-border)]" role="tablist">
          {(['registrations', 'payments'] as const).map(v => (
            <button
              key={v}
              type="button"
              role="tab"
              aria-selected={view === v}
              onClick={() => setView(v)}
              className={`min-h-[40px] px-4 text-xs font-bold uppercase cursor-pointer ${view === v ? 'bg-[var(--pobo-ink)] text-[var(--pobo-bg)]' : ''}`}
            >
              {v === 'registrations' ? `Pendaftar (${registrations.length})` : `Pembayaran (${payments.length})`}
            </button>
          ))}
        </div>

        <AdminFilterDropdown
          open={filterOpen}
          onOpenChange={handleToggleFilter}
          title="Filter Rekap"
          activeCount={
            (eventFilter !== 'all' ? 1 : 0) +
            (view === 'registrations' ? (statusFilter !== 'all' ? 1 : 0) : payStatusFilter !== 'all' ? 1 : 0) +
            (dateFrom || dateTo ? 1 : 0)
          }
          chips={[
            ...(eventFilter !== 'all'
              ? [{
                  label: `Event: ${adminRecap.summary.find(s => s.id === eventFilter)?.title || eventFilter}`,
                  onRemove: () => setEventFilter('all'),
                }]
              : []),
            ...(view === 'registrations' && statusFilter !== 'all'
              ? [{ label: `Status: ${statusFilter}`, onRemove: () => setStatusFilter('all') }]
              : []),
            ...(view === 'payments' && payStatusFilter !== 'all'
              ? [{ label: `Bayar: ${payStatusFilter}`, onRemove: () => setPayStatusFilter('all') }]
              : []),
            ...(dateFrom || dateTo
              ? [{ label: `Tgl: ${dateFrom || 'Awal'} – ${dateTo || 'Sekarang'}`, onRemove: () => { setDateFrom(''); setDateTo(''); } }]
              : []),
          ] as ActiveFilterChip[]}
          onSave={applyDraftFilters}
          onReset={resetFilters}
        >
          <div>
            <label htmlFor="recap-evt" className="block text-[11px] font-medium text-zinc-500 mb-1">Event</label>
            <select
              id="recap-evt"
              value={draftEvent}
              onChange={e => setDraftEvent(e.target.value)}
              className={inputCls}
            >
              <option value="all">Semua event</option>
              {adminRecap.summary.map(s => (
                <option key={s.id} value={s.id}>{s.title}</option>
              ))}
            </select>
          </div>

          {view === 'registrations' ? (
            <div>
              <label htmlFor="recap-st" className="block text-[11px] font-medium text-zinc-500 mb-1">Status Peserta</label>
              <select
                id="recap-st"
                value={draftStatus}
                onChange={e => setDraftStatus(e.target.value)}
                className={inputCls}
              >
                <option value="all">Semua status</option>
                <option value="confirmed">Terkonfirmasi</option>
                <option value="cancelled">Dibatalkan</option>
                <option value="checked_in">Sudah check-in</option>
                <option value="not_checked_in">Belum check-in</option>
              </select>
            </div>
          ) : (
            <div>
              <label htmlFor="recap-pay" className="block text-[11px] font-medium text-zinc-500 mb-1">Status Pembayaran</label>
              <select
                id="recap-pay"
                value={draftPayStatus}
                onChange={e => setDraftPayStatus(e.target.value as typeof payStatusFilter)}
                className={inputCls}
              >
                <option value="all">Semua bayar</option>
                <option value="PAID">Sukses (PAID)</option>
                <option value="PENDING">Idle / Menunggu</option>
                <option value="FAILED">Gagal / Batal</option>
              </select>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label htmlFor="recap-from" className="block text-[11px] font-medium text-zinc-500 mb-1">Dari Tanggal</label>
              <input id="recap-from" type="date" value={draftFrom} onChange={e => setDraftFrom(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label htmlFor="recap-to" className="block text-[11px] font-medium text-zinc-500 mb-1">Sampai Tanggal</label>
              <input id="recap-to" type="date" value={draftTo} onChange={e => setDraftTo(e.target.value)} className={inputCls} />
            </div>
          </div>
        </AdminFilterDropdown>

        <input
          aria-label="Cari rekap"
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder="Cari nama, email, WA, kode tiket, order…"
          className="flex-1 min-w-[200px] min-h-[40px] px-3 border border-[var(--pobo-border)] bg-[var(--pobo-surface)] text-[var(--pobo-ink)] text-xs rounded-lg"
        />
      </div>

      {/* Clickable Detail Tables */}
      <div className="pobo-card overflow-x-auto">
        {view === 'registrations' ? (
          <table className="w-full text-xs text-[var(--pobo-ink)]">
            <thead className="bg-[var(--pobo-surface)]">
              <tr>
                {['Nama (Klik profil)', 'Email', 'WA', 'Event', 'Posisi', 'Status', 'Kode Tiket', 'Bayar', 'Check-in', 'Daftar'].map(h => (
                  <th key={h} className={th}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--pobo-border)]">
              {registrations.map(r => (
                <tr
                  key={r.id}
                  onClick={() => setDetailTarget({ kind: 'member', email: r.email, name: r.name })}
                  className="hover:bg-[var(--pobo-surface)] cursor-pointer transition"
                >
                  <td className={`${td} font-semibold`}>{r.name}</td>
                  <td className={td}>{r.email}</td>
                  <td className={td}>{r.wa}</td>
                  <td className={td}>{r.eventTitle}</td>
                  <td className={td}>{r.position}</td>
                  <td className={td}>{r.status}</td>
                  <td className={`${td} pobo-mono`}>{r.ticketCode}</td>
                  <td
                    className={td}
                    onClick={e => {
                      if (r.orderId) {
                        e.stopPropagation();
                        setDetailTarget({ kind: 'payment', orderId: r.orderId });
                      }
                    }}
                  >
                    {r.amount != null ? (
                      <span className={r.orderId ? 'underline decoration-dotted text-[var(--pobo-accent)] font-semibold' : ''}>
                        {money(r.amount, r.currency || 'IDR')} · {r.paymentStatus}
                      </span>
                    ) : '—'}
                  </td>
                  <td className={td}>
                    {r.checkedInAt ? <span className="text-[#0f7a3d] font-bold">Hadir {r.checkedInAt.slice(5, 16)}</span> : '—'}
                  </td>
                  <td className={td}>{r.registeredAt.slice(0, 16)}</td>
                </tr>
              ))}
              {!registrations.length && (
                <tr><td colSpan={10} className="px-3 py-6 text-center text-[var(--pobo-ink-muted)]">Belum ada data.</td></tr>
              )}
            </tbody>
          </table>
        ) : (
          <table className="w-full text-xs text-[var(--pobo-ink)]">
            <thead className="bg-[var(--pobo-surface)]">
              <tr>
                {['Order ID (Klik detail)', 'Nama', 'Email', 'Event', 'Jumlah', 'Status', 'Midtrans', 'Metode', 'Dibuat', 'Lunas'].map(h => (
                  <th key={h} className={th}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--pobo-border)]">
              {payments.map(p => (
                <tr
                  key={p.orderId}
                  onClick={() => setDetailTarget({ kind: 'payment', orderId: p.orderId })}
                  className="hover:bg-[var(--pobo-surface)] cursor-pointer transition"
                >
                  <td className={`${td} pobo-mono font-semibold text-[var(--pobo-accent)]`}>{p.orderId}</td>
                  <td
                    className={`${td} font-semibold hover:underline`}
                    onClick={e => {
                      e.stopPropagation();
                      setDetailTarget({ kind: 'member', email: p.email, name: p.name });
                    }}
                  >
                    {p.name}
                  </td>
                  <td className={td}>{p.email}</td>
                  <td className={td}>{p.eventTitle}</td>
                  <td className={td}>{money(p.amount, p.currency)}</td>
                  <td className={`${td} font-bold ${p.status === 'PAID' ? 'text-[#0f7a3d]' : p.status === 'PENDING' ? 'text-[#b45309]' : 'text-[#b91c1c]'}`}>
                    {p.status === 'PAID' ? 'Sukses' : p.status === 'PENDING' ? 'Idle' : 'Gagal'}
                  </td>
                  <td className={td}>{p.midtransStatus || '—'}</td>
                  <td className={td}>{p.method || '—'}</td>
                  <td className={td}>{p.createdAt.slice(0, 16)}</td>
                  <td className={td}>{p.paidAt ? p.paidAt.slice(0, 16) : '—'}</td>
                </tr>
              ))}
              {!payments.length && (
                <tr><td colSpan={10} className="px-3 py-6 text-center text-[var(--pobo-ink-muted)]">Belum ada data.</td></tr>
              )}
            </tbody>
          </table>
        )}
      </div>

      <AdminDetailModal target={detailTarget} onChangeTarget={setDetailTarget} />
    </div>
  );
};

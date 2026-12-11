'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Download, RefreshCw } from 'lucide-react';
import { usePoboApp } from '../context/PoboContext';
import { FEATURES } from '../lib/features';
import { AdminTableSkeleton } from './PoboSkeleton';

function toCsv(rows: Record<string, unknown>[]): string {
  if (!rows.length) return '';
  const headers = Object.keys(rows[0]);
  const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  return [headers.join(','), ...rows.map(r => headers.map(h => esc(r[h])).join(','))].join('\n');
}

function download(name: string, rows: Record<string, unknown>[]) {
  // BOM so Excel opens UTF-8 names correctly
  const blob = new Blob(['﻿' + toCsv(rows)], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}

const money = (n: number, cur = 'IDR') =>
  `${cur === 'IDR' ? 'Rp' : cur} ${Number(n || 0).toLocaleString('id-ID')}`;

const th = 'px-3 py-2 text-left pobo-mono text-[10px] uppercase tracking-wider text-[var(--pobo-ink-muted)] whitespace-nowrap';
const td = 'px-3 py-2 whitespace-nowrap';

export const AdminRecap: React.FC = () => {
  const { adminRecap, loadAdminRecap } = usePoboApp();
  const [eventFilter, setEventFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [view, setView] = useState<'registrations' | 'payments'>('registrations');
  const [isLoading, setIsLoading] = useState(false);

  const refresh = async () => {
    setIsLoading(true);
    await loadAdminRecap();
    setIsLoading(false);
  };

  useEffect(() => {
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const q = query.trim().toLowerCase();
  const registrations = useMemo(
    () =>
      (adminRecap?.registrations || []).filter(
        r =>
          (eventFilter === 'all' || r.eventId === eventFilter) &&
          (statusFilter === 'all' ||
            (statusFilter === 'checked_in' ? Boolean(r.checkedInAt) : statusFilter === 'not_checked_in' ? r.status === 'confirmed' && !r.checkedInAt : r.status === statusFilter)) &&
          (!q || [r.name, r.email, r.wa, r.ticketCode, r.orderId].some(v => String(v || '').toLowerCase().includes(q)))
      ),
    [adminRecap, eventFilter, statusFilter, q]
  );
  const payments = useMemo(
    () =>
      (adminRecap?.payments || []).filter(
        p =>
          (eventFilter === 'all' || p.eventId === eventFilter) &&
          (!q || [p.name, p.email, p.wa, p.orderId].some(v => String(v || '').toLowerCase().includes(q)))
      ),
    [adminRecap, eventFilter, q]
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

  const totals = adminRecap.summary.reduce(
    (acc, s) => ({
      confirmed: acc.confirmed + Number(s.confirmed),
      waiting: acc.waiting + Number(s.waiting),
      checkedIn: acc.checkedIn + Number(s.checkedIn),
      revenue: acc.revenue + (s.currency === 'IDR' ? Number(s.revenue) : 0),
    }),
    { confirmed: 0, waiting: 0, checkedIn: 0, revenue: 0 }
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="pobo-display text-xl font-bold uppercase text-[var(--pobo-ink)]">Rekap Pendaftaran & Pembayaran</h3>
        <button
          type="button"
          onClick={refresh}
          className="min-h-[40px] px-4 border border-[var(--pobo-border)] text-xs font-bold uppercase flex items-center gap-2 cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {[
          ['Member', adminRecap.members.length],
          ['Terkonfirmasi', totals.confirmed],
          ['Waiting List', totals.waiting],
          ['Sudah Check-in', totals.checkedIn],
          ['Pendapatan (IDR)', money(totals.revenue)],
        ].map(([label, value], idx) => (
          <div key={String(label)} className={`pobo-card p-4 ${idx === 4 ? 'col-span-2 lg:col-span-1' : ''}`}>
            <div className="pobo-mono text-[10px] uppercase tracking-wider text-[var(--pobo-ink-muted)]">{label}</div>
            <div className="text-xl sm:text-2xl font-extrabold text-[var(--pobo-ink)] break-words">{value}</div>
          </div>
        ))}
      </div>

      <div className="pobo-card overflow-x-auto">
        <table className="w-full text-xs text-[var(--pobo-ink)]">
          <thead className="bg-[var(--pobo-surface)]">
            <tr>
              <th className={th}>Event</th>
              <th className={th}>Tanggal</th>
              <th className={th}>Status</th>
              <th className={th}>Harga</th>
              <th className={th}>Terisi</th>
              <th className={th}>Waiting</th>
              <th className={th}>Check-in</th>
              <th className={th}>Pending Bayar</th>
              <th className={th}>Pendapatan</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--pobo-border)]">
            {adminRecap.summary.map(s => (
              <tr key={s.id} className="hover:bg-[var(--pobo-surface)] cursor-pointer" onClick={() => setEventFilter(s.id)}>
                <td className={`${td} font-semibold`}>{s.title}</td>
                <td className={td}>{s.date}</td>
                <td className={td}>{s.status}</td>
                <td className={`${td} font-semibold`}>{money(s.price, s.currency)}</td>
                <td className={td}>{s.confirmed} / {s.capacity}</td>
                <td className={td}>{s.waiting}</td>
                <td className={td}>{s.checkedIn} / {s.confirmed}</td>
                <td className={td}>{s.pendingPayments}</td>
                <td className={td}>{money(s.revenue, s.currency)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-end gap-3">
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
        <label className="sr-only" htmlFor="recap-event">Filter event</label>
        <select
          id="recap-event"
          value={eventFilter}
          onChange={e => setEventFilter(e.target.value)}
          className="min-h-[40px] px-3 border border-[var(--pobo-border)] bg-[var(--pobo-surface)] text-[var(--pobo-ink)] text-xs"
        >
          <option value="all">Semua event</option>
          {adminRecap.summary.map(s => (
            <option key={s.id} value={s.id}>{s.title}</option>
          ))}
        </select>
        {view === 'registrations' && (
          <>
            <label className="sr-only" htmlFor="recap-status">Filter status</label>
            <select
              id="recap-status"
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
              className="min-h-[40px] px-3 border border-[var(--pobo-border)] bg-[var(--pobo-surface)] text-[var(--pobo-ink)] text-xs"
            >
              <option value="all">Semua status</option>
              <option value="confirmed">Terkonfirmasi</option>
              <option value="waiting">Waiting list</option>
              <option value="cancelled">Dibatalkan</option>
              <option value="checked_in">Sudah check-in</option>
              <option value="not_checked_in">Belum check-in</option>
            </select>
          </>
        )}
        <label className="sr-only" htmlFor="recap-search">Cari</label>
        <input
          id="recap-search"
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder="Cari nama, email, WA, kode tiket, order…"
          className="flex-1 min-w-[200px] min-h-[40px] px-3 border border-[var(--pobo-border)] bg-[var(--pobo-surface)] text-[var(--pobo-ink)] text-xs"
        />
        {FEATURES.csvExport && (
          <button
            type="button"
            onClick={() =>
              view === 'registrations'
                ? download('pobo-pendaftar.csv', registrations.map(r => ({
                    Event: r.eventTitle, Nama: r.name, Email: r.email, WA: r.wa, 'Tahun Lahir': r.year, Domisili: r.address,
                    Posisi: r.position, Status: r.status, 'Kode Tiket': r.ticketCode, 'Order ID': r.orderId,
                    Bayar: r.amount, 'Status Bayar': r.paymentStatus, Metode: r.method, 'Daftar': r.registeredAt,
                    'Check-in': r.checkedInAt || '', 'Di-scan oleh': r.checkedInBy || '',
                  })))
                : download('pobo-pembayaran.csv', payments.map(p => ({
                    'Order ID': p.orderId, Event: p.eventTitle, Nama: p.name, Email: p.email, WA: p.wa, Jumlah: p.amount,
                    Mata_uang: p.currency, Status: p.status, Metode: p.method, 'Status Midtrans': p.midtransStatus,
                    Dibuat: p.createdAt, Lunas: p.paidAt || '',
                  })))
            }
            className="min-h-[40px] px-4 bg-[#d12328] hover:bg-[#b51c20] text-white text-xs font-bold uppercase flex items-center gap-2 cursor-pointer"
          >
            <Download className="w-4 h-4" /> Export CSV
          </button>
        )}
      </div>

      <div className="pobo-card overflow-x-auto">
        {view === 'registrations' ? (
          <table className="w-full text-xs text-[var(--pobo-ink)]">
            <thead className="bg-[var(--pobo-surface)]">
              <tr>
                {['Nama', 'Email', 'WA', 'Event', 'Posisi', 'Status', 'Kode Tiket', 'Bayar', 'Check-in', 'Daftar'].map(h => (
                  <th key={h} className={th}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--pobo-border)]">
              {registrations.map(r => (
                <tr key={r.id}>
                  <td className={`${td} font-semibold`}>{r.name}</td>
                  <td className={td}>{r.email}</td>
                  <td className={td}>{r.wa}</td>
                  <td className={td}>{r.eventTitle}</td>
                  <td className={td}>{r.position}</td>
                  <td className={td}>{r.status}</td>
                  <td className={`${td} pobo-mono`}>{r.ticketCode}</td>
                  <td className={td}>{r.amount != null ? `${money(r.amount, r.currency || 'IDR')} · ${r.paymentStatus}` : '—'}</td>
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
                {['Order ID', 'Nama', 'Email', 'Event', 'Jumlah', 'Status', 'Metode', 'Dibuat', 'Lunas'].map(h => (
                  <th key={h} className={th}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--pobo-border)]">
              {payments.map(p => (
                <tr key={p.orderId}>
                  <td className={`${td} pobo-mono`}>{p.orderId}</td>
                  <td className={`${td} font-semibold`}>{p.name}</td>
                  <td className={td}>{p.email}</td>
                  <td className={td}>{p.eventTitle}</td>
                  <td className={td}>{money(p.amount, p.currency)}</td>
                  <td className={`${td} font-bold ${p.status === 'PAID' ? 'text-[#0f7a3d]' : p.status === 'PENDING' ? 'text-[#b45309]' : 'text-[#b91c1c]'}`}>
                    {p.status}
                  </td>
                  <td className={td}>{p.method || '—'}</td>
                  <td className={td}>{p.createdAt.slice(0, 16)}</td>
                  <td className={td}>{p.paidAt ? p.paidAt.slice(0, 16) : '—'}</td>
                </tr>
              ))}
              {!payments.length && (
                <tr><td colSpan={9} className="px-3 py-6 text-center text-[var(--pobo-ink-muted)]">Belum ada data.</td></tr>
              )}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

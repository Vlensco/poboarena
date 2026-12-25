'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ChevronDown, ChevronRight, Download, RefreshCw } from 'lucide-react';
import { usePoboApp } from '@/context/PoboContext';
import { LOG_CATEGORIES, type LogCategory } from '@/lib/logCategories';
import { Button, Card, EmptyState, Pill, SectionHeader, inputCls } from './ui';

interface LogRow {
  id: number;
  at: string;
  category: LogCategory;
  level: 'info' | 'warn' | 'error';
  message: string;
  actor: string | null;
  ip: string | null;
  path: string | null;
  status: number | null;
  detail: Record<string, unknown> | null;
}

const LEVEL: Record<LogRow['level'], { label: string; tone: 'zinc' | 'amber' | 'red' }> = {
  info: { label: 'Info', tone: 'zinc' },
  warn: { label: 'Peringatan', tone: 'amber' },
  error: { label: 'Error', tone: 'red' },
};

const today = () => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);

function toCsv(rows: LogRow[]): string {
  // Log fields hold visitor input (e.g. a typed email); neutralize spreadsheet formulas.
  const esc = (v: unknown) => {
    let s = String(v ?? '');
    if (/^\s*[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return `"${s.replace(/"/g, '""')}"`;
  };
  const head = ['Waktu (WIB)', 'Kategori', 'Level', 'Pesan', 'Oleh', 'IP', 'Request', 'Status', 'Detail'];
  return [head.map(esc).join(','), ...rows.map(r => [r.at, LOG_CATEGORIES[r.category] || r.category, LEVEL[r.level]?.label, r.message, r.actor, r.ip, r.path, r.status, r.detail ? JSON.stringify(r.detail) : ''].map(esc).join(','))].join('\n');
}

/** Superadmin-only activity log: logins, OTP, payments, admin actions, CMS and errors, newest first. */
export const LogsPanel: React.FC = () => {
  const { adminProfile } = usePoboApp();
  const [category, setCategory] = useState<LogCategory | ''>('');
  const [level, setLevel] = useState('');
  const [from, setFrom] = useState(today());
  const [to, setTo] = useState(today());
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [rows, setRows] = useState<LogRow[]>([]);
  const [more, setMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState<number | null>(null);
  const [auto, setAuto] = useState(false);
  const isSuper = adminProfile?.role === 'superadmin';

  const load = useCallback(
    async (before?: number) => {
      setLoading(true);
      const sp = new URLSearchParams();
      if (category) sp.set('category', category);
      if (level) sp.set('level', level);
      if (from) sp.set('from', from);
      if (to) sp.set('to', to);
      if (query) sp.set('q', query);
      if (before) sp.set('before', String(before));
      const data = await fetch(`/api/admin/logs?${sp}`, { cache: 'no-store' })
        .then(r => r.json())
        .catch(() => null);
      setLoading(false);
      if (!data?.ok) return;
      setRows(prev => (before ? [...prev, ...data.logs] : data.logs));
      setMore(data.more);
    },
    [category, level, from, to, query]
  );

  useEffect(() => {
    if (isSuper) load();
  }, [isSuper, load]);

  useEffect(() => {
    if (!auto || !isSuper) return;
    const t = setInterval(() => load(), 15000);
    return () => clearInterval(t);
  }, [auto, isSuper, load]);

  if (!isSuper) {
    return (
      <Card className="p-6 max-w-xl">
        <p className="text-sm text-zinc-600">Log aktivitas hanya bisa dibuka oleh akun superadmin.</p>
      </Card>
    );
  }

  const download = () => {
    const blob = new Blob([`\ufeff${toCsv(rows)}`], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `pobo-log-${from || 'awal'}_${to || 'sekarang'}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const problems = rows.filter(r => r.level !== 'info').length;

  return (
    <div className="max-w-6xl">
      <SectionHeader
        title="Log aktivitas"
        subtitle="Semua kejadian penting di situs, waktu dalam WIB. Disimpan 180 hari."
        action={
          <div className="flex flex-wrap gap-2">
            <label className="flex items-center gap-2 text-sm text-zinc-600 mr-1">
              <input type="checkbox" checked={auto} onChange={e => setAuto(e.target.checked)} /> Perbarui otomatis
            </label>
            <Button onClick={() => load()} disabled={loading}>
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /> Muat ulang
            </Button>
            <Button onClick={download} disabled={!rows.length}>
              <Download className="w-4 h-4" /> Unduh CSV
            </Button>
          </div>
        }
      />

      <div className="flex gap-1.5 overflow-x-auto pb-2 mb-3" role="tablist" aria-label="Kategori log">
        {([['', 'Semua'], ...Object.entries(LOG_CATEGORIES)] as [LogCategory | '', string][]).map(([key, label]) => (
          <button
            key={key || 'all'}
            type="button"
            role="tab"
            aria-selected={category === key}
            onClick={() => setCategory(key)}
            className={`px-3 py-1.5 rounded-full text-sm font-medium whitespace-nowrap cursor-pointer ring-1 ring-inset ${
              category === key ? 'bg-zinc-900 text-white ring-zinc-900' : 'bg-white text-zinc-600 ring-zinc-200 hover:bg-zinc-50'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <Card className="p-4 mb-4">
        <form
          className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_auto_auto_auto]"
          onSubmit={e => {
            e.preventDefault();
            setQuery(q.trim());
          }}
        >
          <input className={inputCls} placeholder="Cari email, nama, IP, atau isi pesan… (Enter)" value={q} onChange={e => setQ(e.target.value)} aria-label="Cari log" />
          <select className={inputCls} value={level} onChange={e => setLevel(e.target.value)} aria-label="Level">
            <option value="">Semua level</option>
            <option value="problems">Hanya masalah (peringatan + error)</option>
            <option value="info">Info</option>
            <option value="warn">Peringatan</option>
            <option value="error">Error</option>
          </select>
          <input type="date" className={inputCls} value={from} onChange={e => setFrom(e.target.value)} aria-label="Dari tanggal" />
          <input type="date" className={inputCls} value={to} onChange={e => setTo(e.target.value)} aria-label="Sampai tanggal" />
        </form>
        <p className="text-xs text-zinc-500 mt-2">
          {rows.length} kejadian ditampilkan{problems ? ` · ${problems} peringatan/error` : ''}. Klik baris untuk melihat detail.
        </p>
      </Card>

      {!rows.length ? (
        <EmptyState>{loading ? 'Memuat…' : 'Belum ada kejadian untuk filter ini.'}</EmptyState>
      ) : (
        <Card className="overflow-hidden">
          <ul className="divide-y divide-zinc-100">
            {rows.map(r => {
              const isOpen = open === r.id;
              return (
                <li key={r.id} className={r.level === 'error' ? 'bg-red-50/40' : r.level === 'warn' ? 'bg-amber-50/40' : ''}>
                  <button
                    type="button"
                    onClick={() => setOpen(isOpen ? null : r.id)}
                    aria-expanded={isOpen}
                    className="w-full text-left px-4 py-3 grid gap-1 sm:grid-cols-[150px_1fr] sm:gap-4 cursor-pointer hover:bg-zinc-50"
                  >
                    <span className="flex items-center gap-1.5 text-xs font-mono text-zinc-500 whitespace-nowrap">
                      {isOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                      {r.at}
                    </span>
                    <span className="min-w-0">
                      <span className="flex flex-wrap items-center gap-1.5 mb-1">
                        <Pill tone={LEVEL[r.level]?.tone || 'zinc'}>{LEVEL[r.level]?.label || r.level}</Pill>
                        <Pill tone="dark">{LOG_CATEGORIES[r.category] || r.category}</Pill>
                        {r.actor && <span className="text-xs text-zinc-500 truncate">oleh {r.actor}</span>}
                      </span>
                      <span className="block text-sm text-zinc-900 break-words">{r.message}</span>
                    </span>
                  </button>
                  {isOpen && (
                    <dl className="px-4 pb-4 sm:pl-[182px] grid grid-cols-[90px_1fr] gap-x-3 gap-y-1 text-xs">
                      <dt className="text-zinc-500">IP</dt>
                      <dd className="font-mono text-zinc-800">{r.ip || '-'}</dd>
                      <dt className="text-zinc-500">Request</dt>
                      <dd className="font-mono text-zinc-800">
                        {r.path || '-'}
                        {r.status ? ` → ${r.status}` : ''}
                      </dd>
                      {r.detail && Object.keys(r.detail).length > 0 && (
                        <>
                          <dt className="text-zinc-500">Detail</dt>
                          <dd className="font-mono text-zinc-800 break-all">
                            {Object.entries(r.detail).map(([k, v]) => (
                              <div key={k}>
                                {k}: {String(v)}
                              </div>
                            ))}
                          </dd>
                        </>
                      )}
                    </dl>
                  )}
                </li>
              );
            })}
          </ul>
          {more && (
            <div className="p-3 border-t border-zinc-100 text-center">
              <Button onClick={() => load(rows[rows.length - 1]?.id)} disabled={loading}>
                Muat lebih banyak
              </Button>
            </div>
          )}
        </Card>
      )}
    </div>
  );
};

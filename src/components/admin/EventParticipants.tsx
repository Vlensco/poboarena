'use client';

import React, { useState } from 'react';
import { Search } from 'lucide-react';
import { usePoboApp } from '@/context/PoboContext';
import { isSeminarEvent, POSITION_LABEL, POSITIONS } from '@/lib/capacity';
import type { Position } from '@/types';
import { AdminDetailModal, type AdminModalTarget } from './AdminDetailModal';
import { AdminFilterDropdown } from './AdminFilterDropdown';
import { Avatar, Button, Card, EmptyState, Pill, inputCls, money, tdCls, thCls } from './ui';

export const EventParticipants: React.FC = () => {
  const {
    state, adminRecap, loadAdminRecap, requestConfirm, showToast,
    handleRemoveConfirmed, handleRemoveWaiting, handlePromoteWaiting,
  } = usePoboApp();
  const evt = state.currentEvent;
  const seminar = isSeminarEvent(evt);
  const [pos, setPos] = useState<'all' | Position>('all');
  const [checkinFilter, setCheckinFilter] = useState<'all' | 'checked_in' | 'not_checked_in'>('all');
  const [filterOpen, setFilterOpen] = useState(false);
  const [draftPos, setDraftPos] = useState<'all' | Position>('all');
  const [draftCheckin, setDraftCheckin] = useState<'all' | 'checked_in' | 'not_checked_in'>('all');
  const [q, setQ] = useState('');
  const [detailTarget, setDetailTarget] = useState<AdminModalTarget | null>(null);

  const regs = (adminRecap?.registrations || []).filter(r => r.eventId === evt.id && r.status !== 'cancelled');
  const pending = (adminRecap?.payments || []).filter(p => p.eventId === evt.id && p.status === 'PENDING');
  const failed = (adminRecap?.payments || []).filter(p => p.eventId === evt.id && p.status === 'FAILED');
  const needle = q.trim().toLowerCase();
  const rows = regs.filter(
    r =>
      (seminar || pos === 'all' || r.position === pos) &&
      (checkinFilter === 'all' || (checkinFilter === 'checked_in' ? Boolean(r.checkedInAt) : !r.checkedInAt)) &&
      (!needle || [r.name, r.email, r.wa, r.ticketCode, r.teamName].some(v => v?.toLowerCase().includes(needle)))
  );
  const refreshSoon = () => setTimeout(() => void loadAdminRecap(), 700);

  const cancel = (r: (typeof regs)[number]) =>
    requestConfirm({
      title: 'Batalkan pendaftaran?',
      message: `${r.name} dikeluarkan dari "${evt.title}". Data pembayarannya tetap tersimpan di Rekap.`,
      confirmLabel: 'Batalkan',
      isDestructive: true,
      onConfirm: () => {
        if (r.status === 'waiting') handleRemoveWaiting(`reg-${r.id}`);
        else handleRemoveConfirmed(`reg-${r.id}`);
        refreshSoon();
      },
    });

  const promote = (r: (typeof regs)[number]) => {
    if (handlePromoteWaiting(`reg-${r.id}`)) {
      showToast('success', `${r.name} masuk skuad.`, 'Dipromosikan');
      refreshSoon();
    } else {
      showToast('warning', 'Slot untuk posisi ini sudah penuh.', 'Tidak bisa dipromosikan');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 items-center">
        <AdminFilterDropdown
          open={filterOpen}
          onOpenChange={open => {
            if (open) {
              setDraftPos(pos);
              setDraftCheckin(checkinFilter);
            }
            setFilterOpen(open);
          }}
          title="Filter Peserta"
          activeCount={(!seminar && pos !== 'all' ? 1 : 0) + (checkinFilter !== 'all' ? 1 : 0)}
          chips={[
            ...(!seminar && pos !== 'all'
              ? [{ label: `Posisi: ${POSITION_LABEL[pos]}`, onRemove: () => setPos('all') }]
              : []),
            ...(checkinFilter !== 'all'
              ? [{
                  label: checkinFilter === 'checked_in' ? 'Sudah Check-in' : 'Belum Check-in',
                  onRemove: () => setCheckinFilter('all'),
                }]
              : []),
          ]}
          onSave={() => {
            setPos(draftPos);
            setCheckinFilter(draftCheckin);
            setFilterOpen(false);
          }}
          onReset={() => {
            setPos('all');
            setCheckinFilter('all');
            setDraftPos('all');
            setDraftCheckin('all');
            setFilterOpen(false);
          }}
        >
          {!seminar && (
            <div>
              <label htmlFor="part-pos" className="block text-[11px] font-medium text-zinc-500 mb-1">Posisi</label>
              <select
                id="part-pos"
                value={draftPos}
                onChange={e => setDraftPos(e.target.value as 'all' | Position)}
                className={inputCls}
              >
                <option value="all">Semua posisi ({regs.length})</option>
                {POSITIONS.map(p => (
                  <option key={p} value={p}>
                    {POSITION_LABEL[p]} ({regs.filter(r => r.position === p).length})
                  </option>
                ))}
              </select>
            </div>
          )}
          <div>
            <label htmlFor="part-checkin" className="block text-[11px] font-medium text-zinc-500 mb-1">Status Check-in</label>
            <select
              id="part-checkin"
              value={draftCheckin}
              onChange={e => setDraftCheckin(e.target.value as typeof checkinFilter)}
              className={inputCls}
            >
              <option value="all">Semua peserta</option>
              <option value="checked_in">Sudah Check-in</option>
              <option value="not_checked_in">Belum Check-in</option>
            </select>
          </div>
        </AdminFilterDropdown>
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <label htmlFor="p-search" className="sr-only">Cari peserta</label>
          <input id="p-search" value={q} onChange={e => setQ(e.target.value)} placeholder="Cari nama, email, WA, kode tiket" className={`${inputCls} pl-9`} />
        </div>
      </div>

      <Card className="overflow-x-auto">
        {rows.length === 0 ? (
          <div className="p-4"><EmptyState>Tidak ada peserta yang cocok.</EmptyState></div>
        ) : (
          <table className="w-full">
            <thead className="bg-zinc-50 border-b border-zinc-200">
              <tr>
                <th className={thCls}>Peserta (Klik untuk profil)</th>
                <th className={thCls}>{seminar ? 'Tipe' : 'Posisi / Tim'}</th>
                <th className={thCls}>Status</th>
                <th className={thCls}>Bayar</th>
                <th className={thCls}>Tiket</th>
                <th className={thCls}>Check-in</th>
                <th className={thCls}><span className="sr-only">Aksi</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {rows.map(r => (
                <tr
                  key={r.id}
                  onClick={() => setDetailTarget({ kind: 'member', email: r.email, name: r.name })}
                  className="hover:bg-zinc-50 cursor-pointer transition"
                >
                  <td className={tdCls}>
                    <div className="flex items-center gap-3">
                      <div onClick={e => e.stopPropagation()}>
                        <Avatar name={r.name} src={r.avatarUrl} />
                      </div>
                      <div>
                        <div className="font-medium text-zinc-900 hover:text-[var(--pobo-accent)] transition-colors">
                          {r.name} {r.shirtSize && <span className="ml-1 text-[11px] font-semibold text-zinc-500">({r.shirtSize})</span>}
                        </div>
                        <div className="text-xs text-zinc-500">{r.email} · {r.wa}</div>
                      </div>
                    </div>
                  </td>
                  <td className={tdCls}>
                    {seminar ? 'Peserta' : POSITION_LABEL[r.position as Position] || r.position}
                    {r.teamName && <div className="text-xs font-semibold text-zinc-600">{r.teamName}</div>}
                  </td>
                  <td className={tdCls}>{r.status === 'waiting' ? <Pill tone="amber">Waiting</Pill> : <Pill tone="green">Terkonfirmasi</Pill>}</td>
                  <td className={tdCls}>
                    {r.orderId ? (
                      <button
                        type="button"
                        onClick={e => {
                          e.stopPropagation();
                          setDetailTarget({ kind: 'payment', orderId: r.orderId! });
                        }}
                        className="text-left hover:underline cursor-pointer"
                      >
                        <div className="font-semibold text-zinc-900">{r.amount != null ? money(r.amount, r.currency || 'IDR') : '—'}</div>
                        <div className="text-xs text-[var(--pobo-accent)]">{r.method || 'Lihat transaksi →'}</div>
                      </button>
                    ) : (
                      <>
                        {r.amount != null ? money(r.amount, r.currency || 'IDR') : '—'}
                        <div className="text-xs text-zinc-400">{r.method || ''}</div>
                      </>
                    )}
                  </td>
                  <td className={`${tdCls} font-mono text-xs`}>{r.ticketCode}</td>
                  <td className={tdCls}>{r.checkedInAt ? <Pill tone="green">Hadir {r.checkedInAt.slice(11, 16)}</Pill> : <span className="text-zinc-400">—</span>}</td>
                  <td className={`${tdCls} text-right`} onClick={e => e.stopPropagation()}>
                    <div className="flex justify-end gap-1">
                      {r.status === 'waiting' && <Button variant="secondary" onClick={() => promote(r)}>Masukkan</Button>}
                      <Button variant="ghost" onClick={() => cancel(r)} aria-label={`Batalkan ${r.name}`}>Batalkan</Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      {pending.length > 0 && (
        <Card className="p-4">
          <div className="flex items-center justify-between gap-2 mb-2">
            <h3 className="font-semibold text-zinc-900">Menunggu pembayaran / Idle ({pending.length})</h3>
            <span className="text-[11px] text-zinc-400">Klik baris untuk cek detail & aksi</span>
          </div>
          <ul className="divide-y divide-zinc-100 text-sm">
            {pending.map(p => (
              <li key={p.orderId}>
                <button
                  type="button"
                  onClick={() => setDetailTarget({ kind: 'payment', orderId: p.orderId })}
                  className="w-full text-left flex flex-wrap justify-between items-center gap-3 py-2.5 px-2 -mx-2 rounded-lg hover:bg-zinc-50 cursor-pointer transition"
                >
                  <div className="min-w-0">
                    <span className="font-semibold text-zinc-900">{p.name}</span>
                    <span className="text-zinc-500 text-xs block sm:inline sm:ml-1.5 break-all">{p.email}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono text-xs text-zinc-600">{p.orderId}</span>
                    <Pill tone="amber">{money(p.amount, p.currency)}</Pill>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {failed.length > 0 && (
        <Card className="p-4">
          <div className="flex items-center justify-between gap-2 mb-2">
            <h3 className="font-semibold text-zinc-900">Pembayaran gagal / batal ({failed.length})</h3>
            <span className="text-[11px] text-zinc-400">Klik baris untuk detail</span>
          </div>
          <ul className="divide-y divide-zinc-100 text-sm">
            {failed.map(p => (
              <li key={p.orderId}>
                <button
                  type="button"
                  onClick={() => setDetailTarget({ kind: 'payment', orderId: p.orderId })}
                  className="w-full text-left flex flex-wrap justify-between items-center gap-3 py-2.5 px-2 -mx-2 rounded-lg hover:bg-zinc-50 cursor-pointer transition"
                >
                  <div className="min-w-0">
                    <span className="font-semibold text-zinc-900">{p.name}</span>
                    <span className="text-zinc-500 text-xs block sm:inline sm:ml-1.5 break-all">{p.email}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono text-xs text-zinc-500">{p.orderId}</span>
                    <Pill tone="red">{p.midtransStatus || 'Gagal'}</Pill>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <AdminDetailModal target={detailTarget} onChangeTarget={setDetailTarget} />
    </div>
  );
};

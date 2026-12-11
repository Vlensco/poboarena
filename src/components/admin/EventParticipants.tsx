'use client';

import React, { useState } from 'react';
import { Search } from 'lucide-react';
import { usePoboApp } from '@/context/PoboContext';
import { isSeminarEvent, POSITION_LABEL, POSITIONS } from '@/lib/capacity';
import type { Position } from '@/types';
import { Avatar, Button, Card, EmptyState, Pill, inputCls, money, tdCls, thCls } from './ui';

export const EventParticipants: React.FC = () => {
  const {
    state, adminRecap, loadAdminRecap, requestConfirm, showToast,
    handleRemoveConfirmed, handleRemoveWaiting, handlePromoteWaiting,
  } = usePoboApp();
  const evt = state.currentEvent;
  const seminar = isSeminarEvent(evt);
  const [pos, setPos] = useState<'all' | Position>('all');
  const [q, setQ] = useState('');

  const regs = (adminRecap?.registrations || []).filter(r => r.eventId === evt.id && r.status !== 'cancelled');
  const pending = (adminRecap?.payments || []).filter(p => p.eventId === evt.id && p.status === 'PENDING');
  const needle = q.trim().toLowerCase();
  const rows = regs.filter(
    r => (seminar || pos === 'all' || r.position === pos) && (!needle || [r.name, r.email, r.wa, r.ticketCode, r.teamName].some(v => v?.toLowerCase().includes(needle)))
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
        {!seminar && (
          <div className="flex gap-1 bg-zinc-100 p-1 rounded-lg overflow-x-auto">
            {(['all', ...POSITIONS] as const).map(p => {
              const n = p === 'all' ? regs.length : regs.filter(r => r.position === p).length;
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPos(p)}
                  className={`px-3 py-1.5 rounded-md text-sm whitespace-nowrap cursor-pointer ${pos === p ? 'bg-white shadow-sm font-semibold' : 'text-zinc-600'}`}
                >
                  {p === 'all' ? 'Semua' : POSITION_LABEL[p]} <span className="text-zinc-400">{n}</span>
                </button>
              );
            })}
          </div>
        )}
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
                <th className={thCls}>Peserta</th>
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
                <tr key={r.id} className="hover:bg-zinc-50">
                  <td className={tdCls}>
                    <div className="flex items-center gap-3">
                      <Avatar name={r.name} src={r.avatarUrl} />
                      <div>
                        <div className="font-medium text-zinc-900">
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
                    {r.amount != null ? money(r.amount, r.currency || 'IDR') : '—'}
                    <div className="text-xs text-zinc-400">{r.method || ''}</div>
                  </td>
                  <td className={`${tdCls} font-mono text-xs`}>{r.ticketCode}</td>
                  <td className={tdCls}>{r.checkedInAt ? <Pill tone="green">Hadir {r.checkedInAt.slice(11, 16)}</Pill> : <span className="text-zinc-400">—</span>}</td>
                  <td className={`${tdCls} text-right`}>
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
          <h3 className="font-semibold text-zinc-900 mb-2">Menunggu pembayaran ({pending.length})</h3>
          <ul className="divide-y divide-zinc-100 text-sm">
            {pending.map(p => (
              <li key={p.orderId} className="flex justify-between gap-3 py-2">
                <span>{p.name} <span className="text-zinc-400">· {p.email}</span></span>
                <span className="font-mono text-xs text-zinc-500">{p.orderId}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
};

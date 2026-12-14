'use client';

import React, { useState } from 'react';
import { usePoboApp } from '@/context/PoboContext';
import { isFootballEvent, POSITION_LABEL, POSITIONS } from '@/lib/capacity';
import type { Position } from '@/types';
import { AdminDetailModal, type AdminModalTarget } from './AdminDetailModal';
import { Avatar, Card, EmptyState, Pill, Progress, money } from './ui';

export const EventOverview: React.FC<{ onGo: (tab: string) => void }> = ({ onGo }) => {
  const { state, adminRecap } = usePoboApp();
  const [detailTarget, setDetailTarget] = useState<AdminModalTarget | null>(null);
  const evt = state.currentEvent;
  const s = adminRecap?.summary.find(x => x.id === evt.id);
  const confirmed = evt.confirmed || [];
  const capacity = (evt.maxOutfield || 0) + (evt.maxGk || 0);
  const count = (pos: Position) => confirmed.filter(p => p.position === pos).length;
  const regs = (adminRecap?.registrations || []).filter(r => r.eventId === evt.id && r.status !== 'cancelled');
  const evtPayments = (adminRecap?.payments || []).filter(p => p.eventId === evt.id);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <button
          type="button"
          onClick={() =>
            setDetailTarget({
              kind: 'kpi',
              title: `Peserta Terkonfirmasi (${regs.filter(r => r.status === 'confirmed').length})`,
              subtitle: evt.title,
              mode: 'registrations',
              registrations: regs.filter(r => r.status === 'confirmed'),
            })
          }
          className="text-left bg-white border border-zinc-200 hover:border-zinc-400 rounded-xl p-4 transition cursor-pointer"
        >
          <div className="text-xs font-medium text-zinc-500">Terisi</div>
          <div className="text-2xl font-bold text-zinc-900 tracking-tight mt-1">
            {confirmed.length}
            <span className="text-base text-zinc-400">/{capacity}</span>
          </div>
          <div className="text-[11px] text-[#ed3237] font-semibold mt-0.5">Lihat detail →</div>
        </button>

        <button
          type="button"
          onClick={() =>
            setDetailTarget({
              kind: 'kpi',
              title: `Sudah Check-in (${s?.checkedIn ?? 0})`,
              subtitle: evt.title,
              mode: 'registrations',
              registrations: regs.filter(r => r.status === 'confirmed' && Boolean(r.checkedInAt)),
            })
          }
          className="text-left bg-white border border-zinc-200 hover:border-zinc-400 rounded-xl p-4 transition cursor-pointer"
        >
          <div className="text-xs font-medium text-zinc-500">Sudah check-in</div>
          <div className="text-2xl font-bold text-zinc-900 tracking-tight mt-1">{s?.checkedIn ?? 0}</div>
          <div className="text-[11px] text-[#ed3237] font-semibold mt-0.5">Lihat detail →</div>
        </button>

        <button
          type="button"
          onClick={() =>
            setDetailTarget({
              kind: 'kpi',
              title: `Waiting List (${regs.filter(r => r.status === 'waiting').length})`,
              subtitle: evt.title,
              mode: 'registrations',
              registrations: regs.filter(r => r.status === 'waiting'),
            })
          }
          className="text-left bg-white border border-zinc-200 hover:border-zinc-400 rounded-xl p-4 transition cursor-pointer"
        >
          <div className="text-xs font-medium text-zinc-500">Waiting list</div>
          <div className="text-2xl font-bold text-zinc-900 tracking-tight mt-1">{(evt.waiting || []).length}</div>
          <div className="text-[11px] text-[#ed3237] font-semibold mt-0.5">Lihat detail →</div>
        </button>

        <button
          type="button"
          onClick={() => onGo('settings')}
          className="text-left bg-white border border-zinc-200 rounded-xl p-4 hover:border-zinc-400 transition cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-zinc-500">Harga tiket</span>
            <span className="text-[11px] font-semibold text-[#ed3237]">Ubah</span>
          </div>
          <div className="text-xl sm:text-2xl font-bold text-zinc-900 tracking-tight mt-1 break-words">{money(evt.price, evt.currency)}</div>
          <div className="text-xs text-zinc-400 mt-0.5">per peserta</div>
        </button>

        <button
          type="button"
          onClick={() =>
            setDetailTarget({
              kind: 'kpi',
              title: `Transaksi Event (${evtPayments.length})`,
              subtitle: `${evt.title} · Sukses ${s?.paidPayments ?? 0} · Idle ${s?.pendingPayments ?? 0} · Gagal ${s?.failedPayments ?? 0}`,
              mode: 'payments',
              payments: evtPayments,
            })
          }
          className="col-span-2 lg:col-span-1 text-left bg-white border border-zinc-200 hover:border-zinc-400 rounded-xl p-4 transition cursor-pointer"
        >
          <div className="text-xs font-medium text-zinc-500">Pendapatan</div>
          <div className="text-xl sm:text-2xl font-bold text-zinc-900 tracking-tight mt-1 break-words">{money(Number(s?.revenue ?? 0), evt.currency)}</div>
          <div className="text-[11px] text-zinc-500 mt-0.5">
            {s?.pendingPayments ? `${s.pendingPayments} idle` : 'Klik cek transaksi →'}
          </div>
        </button>
      </div>

      {isFootballEvent(evt) && (
        <Card className="p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-zinc-900">Slot per posisi (Acak Tim)</h3>
            <button type="button" onClick={() => onGo('settings')} className="text-sm text-[#ed3237] font-semibold cursor-pointer">
              Ubah kuota
            </button>
          </div>
          {evt.roleQuota ? (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {POSITIONS.map(pos => {
                const n = count(pos);
                const max = evt.roleQuota![pos] ?? 0;
                return (
                  <div key={pos}>
                    <div className="flex justify-between text-sm mb-1.5">
                      <span className="text-zinc-600">{POSITION_LABEL[pos]}</span>
                      <span className="font-semibold">{n}/{max} {n >= max && max > 0 && <Pill tone="red">Penuh</Pill>}</span>
                    </div>
                    <Progress value={n} max={max} />
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4">
              <div>
                <div className="flex justify-between text-sm mb-1.5"><span className="text-zinc-600">Pemain lapangan</span><b>{confirmed.length - count('GK')}/{evt.maxOutfield}</b></div>
                <Progress value={confirmed.length - count('GK')} max={evt.maxOutfield} />
              </div>
              <div>
                <div className="flex justify-between text-sm mb-1.5"><span className="text-zinc-600">GK</span><b>{count('GK')}/{evt.maxGk}</b></div>
                <Progress value={count('GK')} max={evt.maxGk} />
              </div>
              <p className="col-span-2 text-xs text-zinc-500">Kuota per posisi belum diatur. Atur di Pengaturan supaya Belakang/Tengah/Depan punya slot sendiri.</p>
            </div>
          )}
        </Card>
      )}

      <Card className="p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-semibold text-zinc-900">Pendaftar terbaru (Klik untuk profil)</h3>
          <button type="button" onClick={() => onGo('participants')} className="text-sm text-[#ed3237] font-semibold cursor-pointer">
            Lihat semua ({regs.length})
          </button>
        </div>
        {regs.length === 0 ? (
          <EmptyState>Belum ada pendaftar.</EmptyState>
        ) : (
          <ul className="divide-y divide-zinc-100">
            {regs.slice(0, 6).map(r => (
              <li key={r.id}>
                <button
                  type="button"
                  onClick={() => setDetailTarget({ kind: 'member', email: r.email, name: r.name })}
                  className="w-full text-left flex items-center gap-3 py-2.5 px-2 -mx-2 rounded-lg hover:bg-zinc-50 cursor-pointer transition"
                >
                  <Avatar name={r.name} src={r.avatarUrl} />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium text-zinc-900 truncate">
                      {r.name} {r.shirtSize && <span className="text-xs text-zinc-500">({r.shirtSize})</span>}
                    </div>
                    <div className="text-xs text-zinc-500">{POSITION_LABEL[r.position as Position] || r.position} · {r.registeredAt.slice(0, 16)}</div>
                  </div>
                  {r.checkedInAt ? <Pill tone="green">Hadir {r.checkedInAt.slice(11, 16)}</Pill> : r.status === 'waiting' ? <Pill tone="amber">Waiting</Pill> : <Pill>Belum datang</Pill>}
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <AdminDetailModal target={detailTarget} onChangeTarget={setDetailTarget} />
    </div>
  );
};

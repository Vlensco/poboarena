'use client';

import React, { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { usePoboApp } from '@/context/PoboContext';
import { FEATURES } from '@/lib/features';
import { useLeaderboard } from '@/lib/useLeaderboard';
import { POSITION_LABEL } from '@/lib/capacity';
import { AdminTableSkeleton } from '../PoboSkeleton';
import { AdminDetailModal, type AdminModalTarget } from './AdminDetailModal';
import { Avatar, Card, EmptyState, Pill, SectionHeader, inputCls, tdCls, thCls } from './ui';

/** Every member with their full sign-up data; click any row to inspect full profile & payment history modal. */
export const MembersPanel: React.FC = () => {
  const { adminRecap, loadAdminRecap } = usePoboApp();
  const { rows: board } = useLeaderboard(FEATURES.pointsSystem);
  const [q, setQ] = useState('');
  const [detailTarget, setDetailTarget] = useState<AdminModalTarget | null>(null);
  useEffect(() => {
    void loadAdminRecap();
  }, [loadAdminRecap]);

  const members = adminRecap?.members || [];
  const regs = adminRecap?.registrations || [];
  const needle = q.trim().toLowerCase();
  const list = members.filter(m => !needle || [m.name, m.email, m.wa, m.address].some(v => v?.toLowerCase().includes(needle)));
  const statsOf = (id: string) => board?.find(r => `mem-${r.memberId}` === id);

  return (
    <div className="max-w-6xl">
      <SectionHeader title={`Member (${members.length})`} subtitle="Data lengkap pendaftar. Klik baris mana saja untuk membuka detail profil, tiket, dan riwayat pembayaran." />
      <div className="relative mb-4 max-w-md">
        <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <label htmlFor="m-search" className="sr-only">Cari member</label>
        <input id="m-search" value={q} onChange={e => setQ(e.target.value)} placeholder="Cari nama, email, WA, domisili" className={`${inputCls} pl-9`} />
      </div>
      {!adminRecap ? (
        <AdminTableSkeleton rows={6} cols={6} />
      ) : (
        <Card className="overflow-x-auto">
          {list.length === 0 ? (
            <div className="p-4"><EmptyState>Belum ada member.</EmptyState></div>
          ) : (
            <table className="w-full">
              <thead className="bg-zinc-50 border-b border-zinc-200">
                <tr>
                  {[
                    'Member',
                    'WhatsApp',
                    'Tgl Lahir',
                    'Posisi',
                    'Baju',
                    'Domisili',
                    'Event',
                    ...(FEATURES.pointsSystem ? ['Poin'] : []),
                    'Bergabung',
                    '',
                  ].map(h => (
                    <th key={h} className={thCls}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {list.map(m => {
                  const mine = regs.filter(r => r.email === m.email);
                  const s = statsOf(m.id);
                  return (
                    <tr
                      key={m.id}
                      className="hover:bg-zinc-50 cursor-pointer transition"
                      onClick={() => setDetailTarget({ kind: 'member', email: m.email || '', name: m.name })}
                    >
                      <td className={tdCls}>
                        <div className="flex items-center gap-3">
                          <div onClick={e => e.stopPropagation()}>
                            <Avatar name={m.name} src={m.avatarUrl} />
                          </div>
                          <div>
                            <div className="font-medium text-zinc-900">{m.name}</div>
                            <div className="text-xs text-zinc-500">{m.email}</div>
                          </div>
                        </div>
                      </td>
                      <td className={tdCls}>{m.wa}</td>
                      <td className={tdCls}>{m.birthDate || m.year}</td>
                      <td className={tdCls}>{POSITION_LABEL[m.position]}</td>
                      <td className={tdCls}>{m.shirtSize ? <Pill tone="zinc">{m.shirtSize}</Pill> : '—'}</td>
                      <td className={tdCls}>{m.address || '—'}</td>
                      <td className={tdCls}>{mine.filter(r => r.status !== 'cancelled').length}</td>
                      {FEATURES.pointsSystem && (
                        <td className={`${tdCls} font-bold text-[#ed3237]`}>{s ? `${s.points} · #${s.rank}` : '0'}</td>
                      )}
                      <td className={tdCls}>{m.registeredAt.slice(0, 10)}</td>
                      <td className={`${tdCls} text-xs font-semibold text-[#ed3237]`}>Detail →</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </Card>
      )}

      <AdminDetailModal target={detailTarget} onChangeTarget={setDetailTarget} />
    </div>
  );
};

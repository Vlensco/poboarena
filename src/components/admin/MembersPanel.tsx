'use client';

import React, { useEffect, useState } from 'react';
import { Search, ChevronDown } from 'lucide-react';
import { usePoboApp } from '@/context/PoboContext';
import { FEATURES } from '@/lib/features';
import { useLeaderboard } from '@/lib/useLeaderboard';
import { POSITION_LABEL } from '@/lib/capacity';
import { AdminTableSkeleton } from '../PoboSkeleton';
import { Avatar, Card, EmptyState, Pill, SectionHeader, inputCls, tdCls, thCls } from './ui';

/** Every member with their full sign-up data, points, and the events they joined. */
export const MembersPanel: React.FC = () => {
  const { adminRecap, loadAdminRecap } = usePoboApp();
  const { rows: board } = useLeaderboard(FEATURES.pointsSystem);
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<string | null>(null);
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
      <SectionHeader title={`Member (${members.length})`} subtitle="Data lengkap pendaftar. Klik baris untuk melihat riwayat event." />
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
                const isOpen = open === m.id;
                return (
                  <React.Fragment key={m.id}>
                    <tr className="hover:bg-zinc-50 cursor-pointer" onClick={() => setOpen(isOpen ? null : m.id)} aria-expanded={isOpen}>
                      <td className={tdCls}>
                        <div className="flex items-center gap-3">
                          <Avatar name={m.name} src={m.avatarUrl} />
                          <div><div className="font-medium">{m.name}</div><div className="text-xs text-zinc-500">{m.email}</div></div>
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
                      <td className={tdCls}><ChevronDown className={`w-4 h-4 transition ${isOpen ? 'rotate-180' : ''}`} /></td>
                    </tr>
                    {isOpen && (
                      <tr className="bg-zinc-50">
                        <td colSpan={FEATURES.pointsSystem ? 10 : 9} className="px-4 py-3">
                          {mine.length === 0 ? (
                            <p className="text-sm text-zinc-500">Belum ikut event.</p>
                          ) : (
                            <ul className="space-y-1.5 text-sm">
                              {mine.map(r => (
                                <li key={r.id} className="flex flex-wrap items-center gap-2">
                                  <span className="font-medium">{r.eventTitle}</span>
                                  <Pill tone={r.status === 'confirmed' ? 'green' : r.status === 'waiting' ? 'amber' : 'zinc'}>{r.status}</Pill>
                                  {r.checkedInAt && <Pill tone="dark">Hadir</Pill>}
                                  <span className="font-mono text-xs text-zinc-500">{r.ticketCode}</span>
                                </li>
                              ))}
                            </ul>
                          )}
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        )}
      </Card>
      )}
    </div>
  );
};

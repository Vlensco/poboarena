'use client';

import React, { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { usePoboApp } from '@/context/PoboContext';
import { FEATURES } from '@/lib/features';
import { useLeaderboard } from '@/lib/useLeaderboard';
import { POSITION_LABEL, POSITIONS } from '@/lib/capacity';
import { SHIRT_SIZES, type Position } from '@/types';
import { AdminTableSkeleton } from '../PoboSkeleton';
import { AdminDetailModal, type AdminModalTarget } from './AdminDetailModal';
import { AdminFilterDropdown } from './AdminFilterDropdown';
import { Avatar, Card, EmptyState, Pill, SectionHeader, inputCls, tdCls, thCls } from './ui';

/** Every member with their full sign-up data; click any row to inspect full profile & payment history modal. */
export const MembersPanel: React.FC = () => {
  const { adminRecap, loadAdminRecap } = usePoboApp();
  const { rows: board } = useLeaderboard(FEATURES.pointsSystem);
  const [q, setQ] = useState('');
  const [posFilter, setPosFilter] = useState<'all' | Position>('all');
  const [shirtFilter, setShirtFilter] = useState<string>('all');
  const [filterOpen, setFilterOpen] = useState(false);
  const [draftPos, setDraftPos] = useState<'all' | Position>('all');
  const [draftShirt, setDraftShirt] = useState<string>('all');
  const [detailTarget, setDetailTarget] = useState<AdminModalTarget | null>(null);
  useEffect(() => {
    void loadAdminRecap();
  }, [loadAdminRecap]);

  const members = adminRecap?.members || [];
  const regs = adminRecap?.registrations || [];
  const needle = q.trim().toLowerCase();
  const list = members.filter(
    m =>
      (posFilter === 'all' || m.position === posFilter) &&
      (shirtFilter === 'all' || (m.shirtSize || '').toUpperCase() === shirtFilter) &&
      (!needle || [m.name, m.email, m.wa, m.address, m.memberCode].some(v => v?.toLowerCase().includes(needle)))
  );
  const statsOf = (id: string) => board?.find(r => `mem-${r.memberId}` === id);

  return (
    <div>
      <SectionHeader title={`Member (${members.length})`} subtitle="Data lengkap pendaftar. Klik baris mana saja untuk membuka detail profil, tiket, dan riwayat pembayaran." />
      <div className="flex flex-wrap items-center gap-2.5 mb-4">
        <AdminFilterDropdown
          open={filterOpen}
          onOpenChange={open => {
            if (open) {
              setDraftPos(posFilter);
              setDraftShirt(shirtFilter);
            }
            setFilterOpen(open);
          }}
          title="Filter Member"
          activeCount={(posFilter !== 'all' ? 1 : 0) + (shirtFilter !== 'all' ? 1 : 0)}
          chips={[
            ...(posFilter !== 'all' ? [{ label: `Posisi: ${POSITION_LABEL[posFilter]}`, onRemove: () => setPosFilter('all') }] : []),
            ...(shirtFilter !== 'all' ? [{ label: `Baju: ${shirtFilter}`, onRemove: () => setShirtFilter('all') }] : []),
          ]}
          onSave={() => {
            setPosFilter(draftPos);
            setShirtFilter(draftShirt);
            setFilterOpen(false);
          }}
          onReset={() => {
            setPosFilter('all');
            setShirtFilter('all');
            setDraftPos('all');
            setDraftShirt('all');
            setFilterOpen(false);
          }}
        >
          <div>
            <label htmlFor="m-pos" className="block text-[11px] font-medium text-zinc-500 mb-1">Posisi</label>
            <select id="m-pos" value={draftPos} onChange={e => setDraftPos(e.target.value as 'all' | Position)} className={inputCls}>
              <option value="all">Semua posisi</option>
              {POSITIONS.map(p => <option key={p} value={p}>{POSITION_LABEL[p]}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="m-shirt" className="block text-[11px] font-medium text-zinc-500 mb-1">Ukuran Baju</label>
            <select id="m-shirt" value={draftShirt} onChange={e => setDraftShirt(e.target.value)} className={inputCls}>
              <option value="all">Semua ukuran</option>
              {SHIRT_SIZES.map(sz => <option key={sz} value={sz}>{sz}</option>)}
            </select>
          </div>
        </AdminFilterDropdown>

        <div className="relative flex-1 min-w-[200px] max-w-md">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <label htmlFor="m-search" className="sr-only">Cari member</label>
          <input id="m-search" value={q} onChange={e => setQ(e.target.value)} placeholder="Cari nama, ID member, email, WA, domisili" className={`${inputCls} pl-9`} />
        </div>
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
                    'ID Member',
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
                      <td className={tdCls}>
                        <div className="font-mono text-xs font-bold text-zinc-900">{m.memberCode || '—'}</div>
                        <div className="mt-1">
                          {m.verifiedAt ? <Pill tone="green">Terverifikasi</Pill> : <Pill tone="zinc">Belum</Pill>}
                        </div>
                      </td>
                      <td className={tdCls}>{m.wa}</td>
                      <td className={tdCls}>{m.birthDate || m.year}</td>
                      <td className={tdCls}>{POSITION_LABEL[m.position]}</td>
                      <td className={tdCls}>{m.shirtSize ? <Pill tone="zinc">{m.shirtSize}</Pill> : '—'}</td>
                      <td className={tdCls}>{m.address || '—'}</td>
                      <td className={tdCls}>{mine.filter(r => r.status !== 'cancelled').length}</td>
                      {FEATURES.pointsSystem && (
                        <td className={`${tdCls} font-bold text-[var(--pobo-accent)]`}>{s ? `${s.points} · #${s.rank}` : '0'}</td>
                      )}
                      <td className={tdCls}>{m.registeredAt.slice(0, 10)}</td>
                      <td className={`${tdCls} text-xs font-semibold text-[var(--pobo-accent)]`}>Detail →</td>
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

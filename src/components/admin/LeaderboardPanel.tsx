'use client';

import React from 'react';
import { RefreshCw } from 'lucide-react';
import { useLeaderboard } from '@/lib/useLeaderboard';
import { POSITION_LABEL } from '@/lib/capacity';
import { Avatar, Button, Card, EmptyState, SectionHeader, tdCls, thCls } from './ui';

const MEDAL = ['bg-amber-400 text-amber-950', 'bg-zinc-300 text-zinc-800', 'bg-orange-300 text-orange-950'];

export const LeaderboardPanel: React.FC = () => {
  const { rows, reload } = useLeaderboard();
  return (
    <div className="max-w-6xl">
      <SectionHeader
        title="Leaderboard pemain"
        subtitle="Poin lintas semua event. Dihitung ulang otomatis dari skor, check-in, gol/assist, dan MVP."
        action={<Button onClick={reload}><RefreshCw className="w-4 h-4" /> Refresh</Button>}
      />
      <Card className="overflow-x-auto">
        {rows === null ? (
          <p className="p-4 text-sm text-zinc-500">Memuat…</p>
        ) : rows.length === 0 ? (
          <div className="p-4"><EmptyState>Belum ada pemain dengan poin.</EmptyState></div>
        ) : (
          <table className="w-full">
            <thead className="bg-zinc-50 border-b border-zinc-200">
              <tr>
                {['#', 'Pemain', 'Poin', 'Event', 'Hadir', 'Menang', 'Seri', 'Gol', 'Assist', 'Clean sheet', 'MVP'].map(h => (
                  <th key={h} className={thCls}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {rows.map(r => (
                <tr key={r.memberId} className="hover:bg-zinc-50">
                  <td className={tdCls}>
                    <span className={`inline-flex w-7 h-7 rounded-full items-center justify-center text-xs font-bold ${MEDAL[r.rank - 1] || 'text-zinc-500'}`}>{r.rank}</span>
                  </td>
                  <td className={tdCls}>
                    <div className="flex items-center gap-3">
                      <Avatar name={r.name} />
                      <div><div className="font-medium">{r.name}</div><div className="text-xs text-zinc-500">{POSITION_LABEL[r.position]}</div></div>
                    </div>
                  </td>
                  <td className={`${tdCls} font-bold text-[#ed3237]`}>{r.points}</td>
                  <td className={tdCls}>{r.events}</td>
                  <td className={tdCls}>{r.attended}</td>
                  <td className={tdCls}>{r.wins}</td>
                  <td className={tdCls}>{r.draws}</td>
                  <td className={tdCls}>{r.goals}</td>
                  <td className={tdCls}>{r.assists}</td>
                  <td className={tdCls}>{r.cleanSheets}</td>
                  <td className={tdCls}>{r.mvps}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
};

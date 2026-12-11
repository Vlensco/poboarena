'use client';

import React, { useState } from 'react';
import { Minus, Plus, Star } from 'lucide-react';
import { usePoboApp } from '@/context/PoboContext';
import { FEATURES } from '@/lib/features';
import { POSITION_LABEL } from '@/lib/capacity';
import { createEmptyTeams } from '@/data/initialData';
import type { Match, Player } from '@/types';
import { Button, Card, EmptyState, Field, SectionHeader, inputCls, tdCls, thCls } from './ui';

const MatchRow: React.FC<{ m: Match; nameA: string; nameB: string; onSave: (a: number | null, b: number | null, s: Match['status']) => void }> = ({
  m, nameA, nameB, onSave,
}) => {
  const [a, setA] = useState(m.scoreA === null ? '' : String(m.scoreA));
  const [b, setB] = useState(m.scoreB === null ? '' : String(m.scoreB));
  const [status, setStatus] = useState<Match['status']>(m.status);
  const dirty = a !== (m.scoreA === null ? '' : String(m.scoreA)) || b !== (m.scoreB === null ? '' : String(m.scoreB)) || status !== m.status;
  const num = (v: string) => (v === '' ? null : Math.max(0, Number(v) || 0));
  return (
    <li className="flex flex-wrap items-center gap-3 py-3">
      <span className="font-mono text-xs text-zinc-500 w-24">{m.time}</span>
      <span className="flex-1 min-w-[160px] text-sm font-medium text-right">{nameA}</span>
      <input aria-label={`Skor ${nameA}`} inputMode="numeric" value={a} onChange={e => setA(e.target.value.replace(/\D/g, ''))} className={`${inputCls} !w-14 text-center font-bold`} />
      <span className="text-zinc-400">–</span>
      <input aria-label={`Skor ${nameB}`} inputMode="numeric" value={b} onChange={e => setB(e.target.value.replace(/\D/g, ''))} className={`${inputCls} !w-14 text-center font-bold`} />
      <span className="flex-1 min-w-[160px] text-sm font-medium">{nameB}</span>
      <select aria-label="Status pertandingan" value={status} onChange={e => setStatus(e.target.value as Match['status'])} className={`${inputCls} !w-auto`}>
        <option value="upcoming">Belum main</option>
        <option value="live">Live</option>
        <option value="finished">Selesai</option>
      </select>
      <Button variant={dirty ? 'primary' : 'secondary'} disabled={!dirty} onClick={() => onSave(num(a), num(b), status)}>
        Simpan
      </Button>
    </li>
  );
};

const Stepper: React.FC<{ label: string; value: number; onChange: (v: number) => void }> = ({ label, value, onChange }) => (
  <div className="inline-flex items-center gap-1">
    <button type="button" aria-label={`Kurangi ${label}`} onClick={() => onChange(Math.max(0, value - 1))} className="w-8 h-8 rounded-md ring-1 ring-zinc-200 flex items-center justify-center hover:bg-zinc-50 cursor-pointer">
      <Minus className="w-3.5 h-3.5" />
    </button>
    <span className="w-6 text-center font-semibold">{value}</span>
    <button type="button" aria-label={`Tambah ${label}`} onClick={() => onChange(value + 1)} className="w-8 h-8 rounded-md ring-1 ring-zinc-200 flex items-center justify-center hover:bg-zinc-50 cursor-pointer">
      <Plus className="w-3.5 h-3.5" />
    </button>
  </div>
);

export const EventScores: React.FC = () => {
  const { state, handleUpdateScore, handleUpdatePlayerStats, handleUpdateEvent, showToast } = usePoboApp();
  const evt = state.currentEvent;
  const teams = { ...createEmptyTeams(), ...(evt.teams || {}) };
  const players: Player[] = evt.confirmed || [];

  return (
    <div className="space-y-6">
      <Card className="p-5">
        <SectionHeader
          title="Skor pertandingan"
          subtitle={
            FEATURES.pointsSystem
              ? 'Pertandingan berstatus Selesai dihitung ke klasemen dan poin pemain.'
              : 'Pertandingan berstatus Selesai otomatis diperbarui ke klasemen event.'
          }
        />
        {(evt.matches || []).length === 0 ? (
          <EmptyState>Belum ada jadwal. Buat di menu Tim &amp; Jadwal.</EmptyState>
        ) : (
          <ul className="divide-y divide-zinc-100">
            {(evt.matches || []).map(m => (
              <MatchRow
                key={`${m.id}-${m.scoreA}-${m.scoreB}-${m.status}`}
                m={m}
                nameA={teams[m.teamA]?.name || m.teamA}
                nameB={teams[m.teamB]?.name || m.teamB}
                onSave={(a, b, s) => {
                  handleUpdateScore(m.id, a, b, s);
                  showToast('success', 'Skor tersimpan.', 'Skor');
                }}
              />
            ))}
          </ul>
        )}
      </Card>

      <Card className="p-5">
        <SectionHeader title={FEATURES.pointsSystem ? 'Gol, assist & MVP' : 'Gol & assist'} />
        {FEATURES.pointsSystem && (
          <div className="max-w-sm mb-4">
            <Field label="MVP event (+poin MVP)">
              <select
                value={evt.mvpPlayerId || ''}
                onChange={e => handleUpdateEvent({ ...evt, mvpPlayerId: e.target.value || undefined })}
                className={inputCls}
              >
                <option value="">— Belum dipilih —</option>
                {players.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </Field>
          </div>
        )}
        {players.length === 0 ? (
          <EmptyState>Belum ada peserta.</EmptyState>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-zinc-50 border-b border-zinc-200">
                <tr><th className={thCls}>Pemain</th><th className={thCls}>Posisi</th><th className={thCls}>Gol</th><th className={thCls}>Assist</th></tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {players.map(p => (
                  <tr key={p.id}>
                    <td className={tdCls}>
                      {p.name} {FEATURES.pointsSystem && evt.mvpPlayerId === p.id && <Star className="inline w-4 h-4 text-zinc-900" aria-label="MVP" />}
                    </td>
                    <td className={tdCls}>{POSITION_LABEL[p.position]}</td>
                    <td className={tdCls}><Stepper label={`gol ${p.name}`} value={p.goals || 0} onChange={v => handleUpdatePlayerStats(p.id, v, p.assists || 0)} /></td>
                    <td className={tdCls}><Stepper label={`assist ${p.name}`} value={p.assists || 0} onChange={v => handleUpdatePlayerStats(p.id, p.goals || 0, v)} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
};

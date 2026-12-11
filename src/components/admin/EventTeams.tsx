'use client';

import React, { useState } from 'react';
import { Shuffle, CalendarClock, Copy, Users } from 'lucide-react';
import { usePoboApp } from '@/context/PoboContext';
import { isTeamTournament, POSITION_LABEL } from '@/lib/capacity';
import { roundRobinMatches } from '@/lib/teamDraw';
import { createEmptyTeams } from '@/data/initialData';
import { ALL_TEAM_KEYS, type Player, type Team, type TeamKey } from '@/types';
import { Button, Card, EmptyState, Field, Pill, SectionHeader, inputCls } from './ui';

export const TEAM_HEX: Record<string, string> = {
  emerald: '#10b981', amber: '#f59e0b', rose: '#f43f5e', sky: '#0ea5e9',
  purple: '#a855f7', yellow: '#eab308', cyan: '#06b6d4', pink: '#ec4899',
};

const rosterOf = (t: Team): Player[] => [...(t.gk ? [t.gk] : []), ...t.outfield];

export const EventTeams: React.FC = () => {
  const { state, handleGenerateTeams, handleUpdateEvent, handleSetTeamCaptains, requestConfirm, showToast } = usePoboApp();
  const evt = state.currentEvent;
  const isTournament = isTeamTournament(evt);
  const teams = { ...createEmptyTeams(), ...(evt.teams || {}) };
  const [maxTeams, setMaxTeams] = useState(String(evt.maxTeams ?? 4));
  const [perTeam, setPerTeam] = useState(String(evt.maxPlayersPerTeam ?? 9));
  const [gkPerTeam, setGkPerTeam] = useState(String(evt.maxGkPerTeam ?? 1));

  const usedKeys = ALL_TEAM_KEYS.filter(k => rosterOf(teams[k]).length > 0);
  const activeKeys = usedKeys.length ? usedKeys : ALL_TEAM_KEYS.slice(0, evt.maxTeams ?? 4);
  const placed = new Set(activeKeys.flatMap(k => rosterOf(teams[k]).map(p => p.id)));
  const unassigned = (evt.confirmed || []).filter(p => !placed.has(p.id));
  const matches = evt.matches || [];
  const registeredTeams = evt.registeredTeams || [];

  const draw = () => {
    const run = () =>
      handleGenerateTeams({
        maxTeams: Number(maxTeams) || 4,
        maxPlayersPerTeam: Number(perTeam) || 9,
        maxGkPerTeam: Number(gkPerTeam) || 0,
        captainMode: 'auto',
      });
    if (usedKeys.length) {
      requestConfirm({
        title: 'Acak ulang tim?',
        message: 'Pembagian tim yang sekarang akan diganti.',
        confirmLabel: 'Acak ulang',
        onConfirm: run,
      });
    } else run();
  };

  const movePlayer = (player: Player, target: TeamKey | '') => {
    const next = Object.fromEntries(
      Object.entries(teams).map(([k, t]) => [
        k,
        { ...t, gk: t.gk?.id === player.id ? null : t.gk, outfield: t.outfield.filter(p => p.id !== player.id) },
      ])
    ) as Record<TeamKey, Team>;
    if (target) {
      if (player.position === 'GK' && !next[target].gk) next[target].gk = player;
      else next[target].outfield = [...next[target].outfield, player];
    }
    handleUpdateEvent({ ...evt, teams: next });
  };

  const rebuildSchedule = () =>
    requestConfirm({
      title: 'Buat ulang jadwal?',
      message: `Jadwal round-robin untuk ${activeKeys.length} tim. Skor yang sudah diisi akan terhapus.`,
      confirmLabel: 'Buat jadwal',
      isDestructive: true,
      onConfirm: () => handleUpdateEvent({ ...evt, matches: roundRobinMatches(activeKeys) }),
    });

  return (
    <div className="space-y-6">
      {isTournament ? (
        <Card className="p-5 space-y-4">
          <SectionHeader
            title={`Tim terdaftar (${registeredTeams.length}/${evt.maxTeams ?? 4})`}
            subtitle="Mode Turnamen Per Tim — pemain bergabung memakai link invite dari Captain (tidak memakai acak tim)."
          />
          {registeredTeams.length === 0 ? (
            <EmptyState>Belum ada tim yang mendaftar &amp; membayar biaya tim.</EmptyState>
          ) : (
            <ul className="divide-y divide-zinc-100">
              {registeredTeams.map(rt => {
                const inviteUrl = `${typeof window !== 'undefined' ? window.location.origin : ''}/${evt.country || 'id'}/events/${evt.id}?invite=${rt.inviteCode || ''}`;
                return (
                  <li key={rt.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-sm">
                    <div className="flex items-center gap-2.5">
                      <Users className="w-4 h-4 text-zinc-400" />
                      <div>
                        <div className="font-semibold text-zinc-900">{rt.name}</div>
                        <div className="text-xs text-zinc-500">
                          Captain: {rt.captainName} · {rt.playerCount}/{rt.maxPlayers + rt.maxGk} pemain (OF {rt.outfieldCount}/{rt.maxPlayers} · GK {rt.gkCount}/{rt.maxGk})
                        </div>
                      </div>
                    </div>
                    {rt.inviteCode && (
                      <Button
                        variant="secondary"
                        onClick={() => {
                          navigator.clipboard.writeText(inviteUrl);
                          showToast('success', `Link invite tim "${rt.name}" disalin.`, 'Salin Invite');
                        }}
                      >
                        <Copy className="w-3.5 h-3.5" /> {rt.inviteCode}
                      </Button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      ) : (
        <Card className="p-5">
          <SectionHeader title="Acak tim otomatis" subtitle="Setiap tim dapat GK dan campuran Belakang/Tengah/Depan yang seimbang." />
          <div className="grid sm:grid-cols-4 gap-3 items-end">
            <Field label="Jumlah tim">
              <input type="number" min={2} max={8} value={maxTeams} onChange={e => setMaxTeams(e.target.value)} className={inputCls} />
            </Field>
            <Field label="Pemain lapangan / tim">
              <input type="number" min={1} value={perTeam} onChange={e => setPerTeam(e.target.value)} className={inputCls} />
            </Field>
            <Field label="GK / tim">
              <input type="number" min={0} max={2} value={gkPerTeam} onChange={e => setGkPerTeam(e.target.value)} className={inputCls} />
            </Field>
            <Button variant="primary" onClick={draw} disabled={(evt.confirmed || []).length === 0}>
              <Shuffle className="w-4 h-4" /> {usedKeys.length ? 'Acak ulang' : 'Acak tim'}
            </Button>
          </div>
        </Card>
      )}

      {usedKeys.length === 0 ? (
        <EmptyState>
          {isTournament
            ? 'Belum ada tim terdaftar di turnamen ini.'
            : 'Belum ada pembagian tim. Tekan "Acak tim" setelah peserta terkumpul.'}
        </EmptyState>
      ) : (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
          {activeKeys.map(k => {
            const t = teams[k];
            const roster = rosterOf(t);
            return (
              <Card key={k} className="overflow-hidden">
                <div className="h-1.5" style={{ background: TEAM_HEX[t.color] || '#18181b' }} />
                <div className="p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold text-zinc-900">{t.name}</h3>
                    <Pill>{roster.length} pemain</Pill>
                  </div>
                  <label className="flex items-center gap-2 text-xs text-zinc-500">
                    Kapten
                    <select
                      value={t.captain}
                      onChange={e => handleSetTeamCaptains(k, e.target.value, t.secondCaptain || '')}
                      className={`${inputCls} !min-h-[32px] text-xs`}
                    >
                      <option value="Not Assigned">—</option>
                      {roster.map(p => <option key={p.id} value={p.name}>{p.name}</option>)}
                    </select>
                  </label>
                  <ul className="divide-y divide-zinc-100">
                    {roster.map(p => (
                      <li key={p.id} className="flex items-center justify-between gap-2 py-1.5 text-sm">
                        <span className="truncate">
                          {p.name} <span className="text-xs text-zinc-400">{POSITION_LABEL[p.position]}</span>
                        </span>
                        <label className="sr-only" htmlFor={`mv-${p.id}`}>Pindahkan {p.name}</label>
                        <select
                          id={`mv-${p.id}`}
                          value={k}
                          onChange={e => movePlayer(p, e.target.value as TeamKey | '')}
                          className="text-xs border border-zinc-200 rounded-md px-1 py-1 bg-white"
                        >
                          {activeKeys.map(o => <option key={o} value={o}>{teams[o].name}</option>)}
                          <option value="">Keluarkan</option>
                        </select>
                      </li>
                    ))}
                  </ul>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {unassigned.length > 0 && usedKeys.length > 0 && (
        <Card className="p-4">
          <h3 className="font-semibold text-zinc-900 mb-2">Belum dapat tim ({unassigned.length})</h3>
          <ul className="flex flex-wrap gap-2">
            {unassigned.map(p => (
              <li key={p.id} className="flex items-center gap-1 text-sm bg-zinc-100 rounded-lg pl-2.5 pr-1 py-1">
                {p.name} <span className="text-xs text-zinc-400">{POSITION_LABEL[p.position]}</span>
                <select
                  aria-label={`Masukkan ${p.name} ke tim`}
                  value=""
                  onChange={e => e.target.value && movePlayer(p, e.target.value as TeamKey)}
                  className="text-xs border border-zinc-200 rounded-md px-1 py-0.5 bg-white"
                >
                  <option value="">+ Tim</option>
                  {activeKeys.map(o => <option key={o} value={o}>{teams[o].name}</option>)}
                </select>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card className="p-5">
        <SectionHeader
          title={`Jadwal pertandingan (${matches.length})`}
          action={
            <Button
              onClick={rebuildSchedule}
              disabled={isTournament ? registeredTeams.length < 2 : activeKeys.length < 2}
            >
              <CalendarClock className="w-4 h-4" /> Buat ulang jadwal
            </Button>
          }
        />
        {matches.length === 0 ? (
          <EmptyState>Belum ada jadwal.</EmptyState>
        ) : (
          <ul className="divide-y divide-zinc-100">
            {matches.map(m => (
              <li key={m.id} className="flex items-center gap-3 py-2.5 text-sm">
                <span className="font-mono text-xs text-zinc-500 w-28 shrink-0">{m.time}</span>
                <span className="flex-1">{teams[m.teamA]?.name} <span className="text-zinc-400">vs</span> {teams[m.teamB]?.name}</span>
                {m.status === 'finished' ? <Pill tone="dark">{m.scoreA}–{m.scoreB}</Pill> : m.status === 'live' ? <Pill tone="amber">Live</Pill> : <Pill>Belum main</Pill>}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
};

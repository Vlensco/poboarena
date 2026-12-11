'use client';

import React from 'react';
import { usePoboApp } from '@/context/PoboContext';
import { StandingsTab } from '../StandingsTab';
import { createEmptyTeams } from '@/data/initialData';
import { ALL_TEAM_KEYS, type Team, type TeamKey } from '@/types';
import { Card, EmptyState, SectionHeader } from './ui';

export const EventStandings: React.FC = () => {
  const { state } = usePoboApp();
  const evt = state.currentEvent;
  const all = { ...createEmptyTeams(), ...(evt.teams || {}) };
  // Only teams that actually have players, so empty colors don't fill the table.
  const teams = Object.fromEntries(
    ALL_TEAM_KEYS.filter(k => all[k].gk || all[k].outfield.length).map(k => [k, all[k]])
  ) as Record<TeamKey, Team>;
  const scorers = [...(evt.confirmed || [])]
    .filter(p => (p.goals || 0) + (p.assists || 0) > 0)
    .sort((a, b) => (b.goals || 0) - (a.goals || 0) || (b.assists || 0) - (a.assists || 0))
    .slice(0, 10);

  if (!Object.keys(teams).length) return <EmptyState>Klasemen muncul setelah tim diacak dan skor diisi.</EmptyState>;

  return (
    <div className="space-y-6">
      <StandingsTab teams={teams} matches={evt.matches || []} />
      <Card className="p-5">
        <SectionHeader title="Top skor & assist" />
        {scorers.length === 0 ? (
          <EmptyState>Belum ada gol tercatat.</EmptyState>
        ) : (
          <ol className="divide-y divide-zinc-100">
            {scorers.map((p, i) => (
              <li key={p.id} className="flex items-center gap-3 py-2 text-sm">
                <span className="w-6 text-zinc-400 font-semibold">{i + 1}</span>
                <span className="flex-1">{p.name}</span>
                <span><b>{p.goals || 0}</b> gol · <b>{p.assists || 0}</b> assist</span>
              </li>
            ))}
          </ol>
        )}
      </Card>
    </div>
  );
};

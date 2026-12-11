'use client';

import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import { Player, TeamKey, Team } from '../types';

interface StatsTabProps {
  confirmed: Player[];
  teams: Record<TeamKey, Team>;
  isAdmin: boolean;
  onUpdatePlayerStats: (playerId: string, goals: number, assists: number) => void;
}

export const StatsTab: React.FC<StatsTabProps> = ({
  confirmed,
  teams,
  isAdmin,
  onUpdatePlayerStats
}) => {
  const [selectedPlayerId, setSelectedPlayerId] = useState('');
  const [statType, setStatType] = useState<'goal' | 'assist'>('goal');

  const scorers = [...confirmed]
    .filter(p => (p.goals || 0) > 0)
    .sort((a, b) => (b.goals || 0) - (a.goals || 0));

  const assisters = [...confirmed]
    .filter(p => (p.assists || 0) > 0)
    .sort((a, b) => (b.assists || 0) - (a.assists || 0));

  const getPlayerTeam = (playerId: string) => {
    for (const key of ['green', 'orange', 'red', 'blue'] as TeamKey[]) {
      const t = teams[key];
      if (t.gk?.id === playerId) return t;
      if (t.outfield.some(p => p.id === playerId)) return t;
    }
    return null;
  };

  const handleAddStat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPlayerId) return;

    const player = confirmed.find(p => p.id === selectedPlayerId);
    if (!player) return;

    const currentGoals = player.goals || 0;
    const currentAssists = player.assists || 0;

    if (statType === 'goal') {
      onUpdatePlayerStats(player.id, currentGoals + 1, currentAssists);
    } else {
      onUpdatePlayerStats(player.id, currentGoals, currentAssists + 1);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white">Statistik &amp; Leaderboard Pemain</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Pencetak gol terbanyak dan pemberi assist selama sesi matchday
          </p>
        </div>
      </div>

      {isAdmin && (
        <form
          onSubmit={handleAddStat}
          className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
        >
          <span className="text-xs font-semibold text-slate-300 flex items-center gap-1.5 shrink-0">
            <Plus className="w-4 h-4 text-slate-400" strokeWidth={1.75} /> Catat Statistik:
          </span>

          <select
            value={selectedPlayerId}
            onChange={e => setSelectedPlayerId(e.target.value)}
            className="flex-1 bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-slate-500"
          >
            <option value="">-- Pilih Pemain --</option>
            {confirmed.map(p => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.position})
              </option>
            ))}
          </select>

          <div className="flex items-center gap-2">
            <select
              value={statType}
              onChange={e => setStatType(e.target.value as 'goal' | 'assist')}
              className="bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-xs text-white"
            >
              <option value="goal">Gol (+1)</option>
              <option value="assist">Assist (+1)</option>
            </select>

            <button
              type="submit"
              disabled={!selectedPlayerId}
              className="bg-red-600 hover:bg-red-500 text-white font-bold px-4 py-2.5 rounded-xl text-xs transition disabled:opacity-50 cursor-pointer"
            >
              Tambah
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <h3 className="font-bold text-white text-base">Top Skor</h3>
            <span className="text-xs text-slate-400 font-mono">{scorers.length} pemain</span>
          </div>

          <div className="space-y-2 max-h-96 overflow-y-auto">
            {scorers.length > 0 ? (
              scorers.map((player, idx) => {
                const team = getPlayerTeam(player.id);
                return (
                  <div
                    key={player.id}
                    className="bg-slate-950 border border-slate-800 rounded-xl p-3 flex items-center justify-between"
                  >
                    <div className="flex items-center gap-3">
                      <span className="w-7 h-7 rounded-lg bg-slate-800 text-slate-200 flex items-center justify-center font-mono font-bold text-xs">
                        {idx + 1}
                      </span>
                      <div>
                        <div className="font-semibold text-sm text-white flex items-center gap-2">
                          <span>{player.name}</span>
                          {player.jerseyNumber && (
                            <span className="text-[10px] bg-slate-800 text-slate-400 px-1.5 py-0.5 rounded font-mono">
                              #{player.jerseyNumber}
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-slate-400">
                          {team ? team.name : player.position}
                        </span>
                      </div>
                    </div>

                    <div className="text-right flex items-center gap-2">
                      <span className="text-lg font-bold text-white font-mono">
                        {player.goals}
                      </span>
                      <span className="text-[10px] text-slate-500 uppercase font-semibold">Gol</span>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="py-12 text-center text-slate-500 text-xs">
                Belum ada gol tercatat.
              </div>
            )}
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <h3 className="font-bold text-white text-base">Top Assist</h3>
            <span className="text-xs text-slate-400 font-mono">{assisters.length} pemain</span>
          </div>

          <div className="space-y-2 max-h-96 overflow-y-auto">
            {assisters.length > 0 ? (
              assisters.map((player, idx) => {
                const team = getPlayerTeam(player.id);
                return (
                  <div
                    key={player.id}
                    className="bg-slate-950 border border-slate-800 rounded-xl p-3 flex items-center justify-between"
                  >
                    <div className="flex items-center gap-3">
                      <span className="w-7 h-7 rounded-lg bg-slate-800 text-slate-200 flex items-center justify-center font-mono font-bold text-xs">
                        {idx + 1}
                      </span>
                      <div>
                        <div className="font-semibold text-sm text-white flex items-center gap-2">
                          <span>{player.name}</span>
                          {player.jerseyNumber && (
                            <span className="text-[10px] bg-slate-800 text-slate-400 px-1.5 py-0.5 rounded font-mono">
                              #{player.jerseyNumber}
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-slate-400">
                          {team ? team.name : player.position}
                        </span>
                      </div>
                    </div>

                    <div className="text-right flex items-center gap-2">
                      <span className="text-lg font-bold text-white font-mono">
                        {player.assists}
                      </span>
                      <span className="text-[10px] text-slate-500 uppercase font-semibold">Assist</span>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="py-12 text-center text-slate-500 text-xs">
                Belum ada assist tercatat.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

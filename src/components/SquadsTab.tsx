'use client';

import React from 'react';
import { Shuffle, Copy, Check } from 'lucide-react';
import { Team, TeamKey } from '../types';

interface SquadsTabProps {
  teams: Record<TeamKey, Team>;
  confirmedCount: number;
  onGenerateTeams: () => void;
  isAdmin: boolean;
}

export const SquadsTab: React.FC<SquadsTabProps> = ({
  teams,
  confirmedCount,
  onGenerateTeams,
  isAdmin
}) => {
  const [copiedKey, setCopiedKey] = React.useState<string | null>(null);

  const teamList = Object.values(teams);
  const totalRostered = teamList.reduce((acc, t) => acc + (t.gk ? 1 : 0) + t.outfield.length, 0);

  const handleCopySquad = (team: Team) => {
    const lines = [
      `*${team.name.toUpperCase()}*`,
      `Kapten: ${team.captain || 'N/A'}`,
      `GK: ${team.gk ? `${team.gk.name} (#${team.gk.jerseyNumber || 1})` : 'Belum ditentukan'}`,
      `Pemain Outfield:`,
      ...team.outfield.map((p, i) => `${i + 1}. ${p.name} (${p.position}) #${p.jerseyNumber || (i + 2)}`)
    ].join('\n');

    navigator.clipboard.writeText(lines);
    setCopiedKey(team.key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white">Pembagian Skuad (4 Tim)</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Komposisi per tim: 1 Kiper + 9 Pemain Outfield
          </p>
        </div>

        <div className="flex items-center gap-2">
          {isAdmin && (
            <button
              type="button"
              onClick={onGenerateTeams}
              className="bg-red-600 hover:bg-red-500 text-white font-bold px-4 py-2 rounded-xl text-xs transition flex items-center gap-2 cursor-pointer"
            >
              <Shuffle className="w-4 h-4" strokeWidth={1.75} /> Acak &amp; Bagi Tim
            </button>
          )}
        </div>
      </div>

      {totalRostered === 0 && (
        <div className="p-6 bg-slate-900 border border-slate-800 rounded-2xl text-center space-y-3">
          <p className="text-sm text-slate-300">
            Skuad belum dibagikan. Pemain terkonfirmasi saat ini: <strong>{confirmedCount} orang</strong>.
          </p>
          <button
            type="button"
            onClick={onGenerateTeams}
            className="bg-red-600 hover:bg-red-500 text-white font-bold px-5 py-2.5 rounded-xl text-xs transition cursor-pointer"
          >
            Bagi Skuad Sekarang
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        {teamList.map(team => {
          const dotColor =
            team.key === 'green'
              ? 'bg-emerald-500'
              : team.key === 'orange'
                ? 'bg-amber-500'
                : team.key === 'red'
                  ? 'bg-rose-500'
                  : 'bg-sky-500';

          const squadCount = (team.gk ? 1 : 0) + team.outfield.length;

          return (
            <div
              key={team.key}
              className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col justify-between space-y-4"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <div className="flex items-center gap-2.5">
                    <span className={`w-3 h-3 rounded-full ${dotColor}`} />
                    <h3 className="font-bold text-base text-white">{team.name}</h3>
                  </div>
                  <button
                    type="button"
                    title="Salin daftar skuad"
                    onClick={() => handleCopySquad(team)}
                    className="text-slate-400 hover:text-white p-1 rounded transition cursor-pointer"
                  >
                    {copiedKey === team.key ? (
                      <Check className="w-4 h-4 text-slate-300" strokeWidth={1.75} />
                    ) : (
                      <Copy className="w-4 h-4 text-slate-400" strokeWidth={1.75} />
                    )}
                  </button>
                </div>

                <div className="bg-slate-950 border border-slate-800 rounded-xl p-2.5 flex items-center justify-between text-xs">
                  <span className="text-slate-300 font-semibold truncate">
                    Kapten: {team.captain || 'Belum dipilih'}
                  </span>
                  <span className="text-[10px] text-slate-500 font-mono">{squadCount}/10</span>
                </div>

                <div>
                  <span className="text-[11px] uppercase tracking-wider text-slate-400 font-bold block mb-1">
                    Kiper (Maks 1)
                  </span>
                  {team.gk ? (
                    <div className="bg-slate-950 border border-slate-700 rounded-xl p-2.5 flex items-center justify-between text-xs">
                      <div className="font-semibold text-white flex items-center gap-2 truncate">
                        <span className="w-5 h-5 rounded-md bg-slate-800 text-slate-200 flex items-center justify-center text-[10px] font-bold shrink-0">
                          {team.gk.jerseyNumber || 1}
                        </span>
                        <span className="truncate">{team.gk.name}</span>
                      </div>
                      <span className="text-[10px] bg-slate-800 text-slate-300 px-1.5 py-0.5 rounded font-mono font-bold">
                        GK
                      </span>
                    </div>
                  ) : (
                    <div className="p-2.5 bg-slate-950/60 border border-dashed border-slate-800 rounded-xl text-xs text-slate-500 text-center">
                      Belum ada kiper
                    </div>
                  )}
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-slate-400 font-bold">
                    <span>Pemain Outfield</span>
                    <span className="font-mono text-slate-500">{team.outfield.length} / 9</span>
                  </div>

                  <div className="space-y-1 max-h-64 overflow-y-auto pr-1">
                    {team.outfield.length > 0 ? (
                      team.outfield.map((player, idx) => (
                        <div
                          key={player.id}
                          className="bg-slate-950 border border-slate-800/80 rounded-xl px-2.5 py-2 flex items-center justify-between text-xs"
                        >
                          <div className="flex items-center gap-2 truncate">
                            <span className="w-4 font-mono text-[10px] text-slate-500 font-bold">
                              {idx + 1}
                            </span>
                            <span className="font-medium text-slate-200 truncate">
                              {player.name}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-400">
                              {player.position.slice(0, 3)}
                            </span>
                            {player.jerseyNumber && (
                              <span className="text-[10px] text-slate-400 font-mono">
                                #{player.jerseyNumber}
                              </span>
                            )}
                          </div>
                        </div>
                      ))
                    ) : (
                      <p className="text-xs text-slate-600 py-3 text-center">
                        Pemain outfield belum dibagikan
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

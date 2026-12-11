'use client';

import React from 'react';
import { Calendar, Clock } from 'lucide-react';
import { Match, Team, TeamKey } from '../types';

interface ScheduleTabProps {
  matches: Match[];
  teams: Record<TeamKey, Team>;
  isAdmin: boolean;
  onUpdateScore: (matchId: number, scoreA: number | null, scoreB: number | null, status: 'upcoming' | 'live' | 'finished') => void;
}

export const ScheduleTab: React.FC<ScheduleTabProps> = ({
  matches,
  teams,
  isAdmin,
  onUpdateScore
}) => {
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <Calendar className="w-5 h-5 text-slate-400" strokeWidth={1.75} /> Matchday Schedule &amp; Results
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Sunday 4:00 PM - 6:00 PM • 6 Round-Robin Matches (25 minutes each)
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs bg-slate-900 border border-slate-800 text-slate-300 px-3 py-1.5 rounded-xl font-semibold">
          <Clock className="w-4 h-4 text-slate-400" strokeWidth={1.75} /> 4 Teams Round-Robin Format
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {matches.map(m => {
          const tA = teams[m.teamA];
          const tB = teams[m.teamB];

          const isFinished = m.status === 'finished';
          const isLive = m.status === 'live';

          return (
            <div
              key={m.id}
              className={`bg-slate-900 border rounded-3xl p-5 shadow-xl transition relative overflow-hidden ${isLive
                  ? 'border-rose-500/50 ring-1 ring-rose-500/20'
                  : 'border-slate-800'
                }`}
            >
              {/* Top status */}
              <div className="flex items-center justify-between text-xs text-slate-400 border-b border-slate-800/80 pb-3 mb-4">
                <span className="flex items-center gap-1.5 font-mono text-slate-300">
                  <Clock className="w-3.5 h-3.5 text-slate-400" /> {m.time}
                </span>

                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-mono text-slate-500 font-semibold">Match #{m.id}</span>
                  {isLive ? (
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-500/20 text-rose-400 border border-rose-500/40 flex items-center gap-1 animate-pulse">
                      <span className="w-1.5 h-1.5 rounded-full bg-rose-400" /> LIVE
                    </span>
                  ) : isFinished ? (
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-800 text-slate-300 border border-slate-700/60">
                      Full Time
                    </span>
                  ) : (
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                      Upcoming
                    </span>
                  )}
                </div>
              </div>

              {/* Matchup Center Display */}
              <div className="flex items-center justify-between gap-3 my-2">
                {/* Team A */}
                <div className="flex-1 flex items-center gap-2.5">
                  <span
                    className={`w-4 h-4 rounded-full shrink-0 ${m.teamA === 'green'
                        ? 'bg-emerald-500'
                        : m.teamA === 'orange'
                          ? 'bg-amber-500'
                          : m.teamA === 'red'
                            ? 'bg-rose-500'
                            : 'bg-sky-500'
                      }`}
                  />
                  <div className="truncate">
                    <span className="font-extrabold text-sm text-white block truncate">
                      {tA.name}
                    </span>
                    <span className="text-[10px] text-slate-400 block truncate">
                      C: {tA.captain || 'N/A'}
                    </span>
                  </div>
                </div>

                {/* Score */}
                <div className="px-4 py-2 rounded-2xl bg-slate-950 border border-slate-800 flex items-center justify-center min-w-[90px]">
                  {m.scoreA !== null && m.scoreB !== null ? (
                    <span className="font-black text-xl text-emerald-400 tracking-wider">
                      {m.scoreA} - {m.scoreB}
                    </span>
                  ) : (
                    <span className="text-xs font-bold text-slate-500 tracking-widest uppercase">
                      VS
                    </span>
                  )}
                </div>

                {/* Team B */}
                <div className="flex-1 flex items-center justify-end gap-2.5 text-right">
                  <div className="truncate">
                    <span className="font-extrabold text-sm text-white block truncate">
                      {tB.name}
                    </span>
                    <span className="text-[10px] text-slate-400 block truncate">
                      C: {tB.captain || 'N/A'}
                    </span>
                  </div>
                  <span
                    className={`w-4 h-4 rounded-full shrink-0 ${m.teamB === 'green'
                        ? 'bg-emerald-500'
                        : m.teamB === 'orange'
                          ? 'bg-amber-500'
                          : m.teamB === 'red'
                            ? 'bg-rose-500'
                            : 'bg-sky-500'
                      }`}
                  />
                </div>
              </div>

              {/* Quick Admin Score Controls if admin */}
              {isAdmin && (
                <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between gap-3 text-xs">
                  <span className="text-rose-400 font-semibold text-[11px]">Quick Admin Score:</span>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min="0"
                      value={m.scoreA ?? 0}
                      onChange={e =>
                        onUpdateScore(m.id, parseInt(e.target.value) || 0, m.scoreB ?? 0, m.status)
                      }
                      className="w-10 bg-slate-950 border border-slate-800 rounded-lg text-center font-bold py-1 text-xs text-white"
                    />
                    <span className="text-slate-500">-</span>
                    <input
                      type="number"
                      min="0"
                      value={m.scoreB ?? 0}
                      onChange={e =>
                        onUpdateScore(m.id, m.scoreA ?? 0, parseInt(e.target.value) || 0, m.status)
                      }
                      className="w-10 bg-slate-950 border border-slate-800 rounded-lg text-center font-bold py-1 text-xs text-white"
                    />
                    <select
                      value={m.status}
                      onChange={e =>
                        onUpdateScore(
                          m.id,
                          m.scoreA,
                          m.scoreB,
                          e.target.value as 'upcoming' | 'live' | 'finished'
                        )
                      }
                      className="bg-slate-950 text-slate-300 border border-slate-800 rounded-lg px-2 py-1 text-[11px]"
                    >
                      <option value="upcoming">Upcoming</option>
                      <option value="live">Live</option>
                      <option value="finished">Finished</option>
                    </select>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

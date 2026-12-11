'use client';

import React from 'react';
import { Match, Team, TeamKey } from '../types';

interface StandingsTabProps {
  teams: Record<TeamKey, Team>;
  matches: Match[];
}

interface TeamStanding {
  key: TeamKey;
  team: Team;
  p: number;
  w: number;
  d: number;
  l: number;
  gf: number;
  ga: number;
  gd: number;
  pts: number;
  form: ('W' | 'D' | 'L')[];
}

export const StandingsTab: React.FC<StandingsTabProps> = ({ teams, matches }) => {
  const standingsMap: Record<string, TeamStanding> = {};
  (Object.keys(teams) as TeamKey[]).forEach(k => {
    standingsMap[k] = { key: k, team: teams[k], p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, gd: 0, pts: 0, form: [] };
  });

  matches.forEach(m => {
    if (m.scoreA !== null && m.scoreB !== null) {
      const a = standingsMap[m.teamA];
      const b = standingsMap[m.teamB];
      if (!a || !b) return;

      a.p += 1;
      b.p += 1;
      a.gf += m.scoreA;
      a.ga += m.scoreB;
      b.gf += m.scoreB;
      b.ga += m.scoreA;

      if (m.scoreA > m.scoreB) {
        a.w += 1;
        a.pts += 3;
        a.form.push('W');
        b.l += 1;
        b.form.push('L');
      } else if (m.scoreA < m.scoreB) {
        b.w += 1;
        b.pts += 3;
        b.form.push('W');
        a.l += 1;
        a.form.push('L');
      } else {
        a.d += 1;
        a.pts += 1;
        a.form.push('D');
        b.d += 1;
        b.pts += 1;
        b.form.push('D');
      }
    }
  });

  const sortedStandings = Object.values(standingsMap).map(s => ({
    ...s,
    gd: s.gf - s.ga
  })).sort((a, b) => {
    if (b.pts !== a.pts) return b.pts - a.pts;
    if (b.gd !== a.gd) return b.gd - a.gd;
    return b.gf - a.gf;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white">Klasemen Liga</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Dihitung otomatis dari hasil skor pertandingan resmi
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-400 bg-slate-900 border border-slate-800 px-3 py-1.5 rounded-xl">
          <span>Menang: 3 poin · Seri: 1 poin · Kalah: 0 poin</span>
        </div>
      </div>

      {/* Standings Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-950/70 text-slate-400 text-xs uppercase tracking-wider font-semibold">
                <th className="py-4 px-4 w-12 text-center">Pos</th>
                <th className="py-4 px-4">Club</th>
                <th className="py-4 px-3 text-center">Played</th>
                <th className="py-4 px-3 text-center text-emerald-400">W</th>
                <th className="py-4 px-3 text-center text-amber-400">D</th>
                <th className="py-4 px-3 text-center text-rose-400">L</th>
                <th className="py-4 px-3 text-center">GF</th>
                <th className="py-4 px-3 text-center">GA</th>
                <th className="py-4 px-3 text-center">GD</th>
                <th className="py-4 px-5 text-center text-white font-extrabold">Pts</th>
                <th className="py-4 px-4 text-center">Recent Form</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 text-sm">
              {sortedStandings.map((item, idx) => {
                const team = item.team;
                const isLeader = idx === 0 && item.p > 0;

                const colorDot =
                  item.key === 'green'
                    ? 'bg-emerald-500 shadow-emerald-500/50'
                    : item.key === 'orange'
                    ? 'bg-amber-500 shadow-amber-500/50'
                    : item.key === 'red'
                    ? 'bg-rose-500 shadow-rose-500/50'
                    : 'bg-sky-500 shadow-sky-500/50';

                return (
                  <tr
                    key={item.key}
                    className={`hover:bg-slate-800/40 transition ${
                      isLeader ? 'bg-emerald-500/5' : ''
                    }`}
                  >
                    <td className="py-4 px-4 text-center font-mono font-bold text-slate-300 text-xs">
                      {idx + 1}
                    </td>

                    <td className="py-4 px-4 font-bold text-white">
                      <div className="flex items-center gap-3">
                        <span className={`w-3.5 h-3.5 rounded-full shadow-sm ${colorDot}`} />
                        <div>
                          <div className="text-sm font-extrabold">{team.name}</div>
                          <div className="text-[11px] text-slate-400 font-normal">
                            Captain: {team.captain || 'Not selected'}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="py-4 px-3 text-center text-slate-300 font-semibold">{item.p}</td>
                    <td className="py-4 px-3 text-center font-bold text-emerald-400">{item.w}</td>
                    <td className="py-4 px-3 text-center font-bold text-amber-400">{item.d}</td>
                    <td className="py-4 px-3 text-center font-bold text-rose-400">{item.l}</td>
                    <td className="py-4 px-3 text-center text-slate-400">{item.gf}</td>
                    <td className="py-4 px-3 text-center text-slate-400">{item.ga}</td>
                    <td className="py-4 px-3 text-center font-mono font-bold text-slate-200">
                      {item.gd > 0 ? `+${item.gd}` : item.gd}
                    </td>
                    <td className="py-4 px-5 text-center font-black text-lg text-emerald-400">
                      {item.pts}
                    </td>

                    <td className="py-4 px-4">
                      <div className="flex items-center justify-center gap-1.5">
                        {item.form.length > 0 ? (
                          item.form.slice(-5).map((f, i) => (
                            <span
                              key={i}
                              className={`w-5 h-5 rounded-md flex items-center justify-center text-[10px] font-black ${
                                f === 'W'
                                  ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                                  : f === 'D'
                                  ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40'
                                  : 'bg-rose-500/20 text-rose-400 border border-rose-500/40'
                              }`}
                            >
                              {f}
                            </span>
                          ))
                        ) : (
                          <span className="text-slate-600 text-xs">—</span>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

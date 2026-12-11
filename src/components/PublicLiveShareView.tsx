'use client';

import React, { useState } from 'react';
import {
  Calendar,
  Clock,
  MapPin,
  Share2,
  Check,
  Users,
  ArrowRight
} from 'lucide-react';
import { ALL_TEAM_KEYS, Match, MatchdayEvent, Player, Team, TeamKey } from '../types';
import { createEmptyTeams } from '../data/initialData';

interface PublicLiveShareViewProps {
  event: MatchdayEvent;
  eventsList?: MatchdayEvent[];
  onSelectEvent?: (event: MatchdayEvent) => void;
  confirmed: Player[];
  waiting: Player[];
  teams: Record<TeamKey, Team>;
  matches: Match[];
  onOpenRegistration?: () => void;
  onNotify: (type: 'success' | 'error' | 'info' | 'warning', message: string, title?: string) => void;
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

const TEAM_DOT_COLORS: Record<TeamKey, string> = {
  green: 'bg-emerald-500',
  orange: 'bg-amber-500',
  red: 'bg-rose-500',
  blue: 'bg-sky-500',
  purple: 'bg-purple-500',
  yellow: 'bg-yellow-400',
  cyan: 'bg-cyan-400',
  pink: 'bg-pink-400',
};

export const PublicLiveShareView: React.FC<PublicLiveShareViewProps> = ({
  event,
  eventsList = [event],
  onSelectEvent,
  confirmed,
  teams,
  matches,
  onOpenRegistration,
  onNotify
}) => {
  const [activeFilter, setActiveFilter] = useState<'all' | 'standings' | 'matches' | 'squads' | 'leaderboard'>('all');
  const [copiedLink, setCopiedLink] = useState(false);

  const shareUrl = `${typeof window !== 'undefined' ? window.location.origin : ''}/live`;

  const handleCopyShareLink = () => {
    navigator.clipboard.writeText(shareUrl);
    setCopiedLink(true);
    onNotify('success', 'Link klasemen & jadwal berhasil disalin.', 'Link Disalin');
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const fullTeams = { ...createEmptyTeams(), ...teams };
  const activeCount = Math.min(8, Math.max(2, event.maxTeams ?? 4));
  const activeKeys = ALL_TEAM_KEYS.slice(0, activeCount);
  const standingsMap: Record<string, TeamStanding> = {};
  activeKeys.forEach(k => {
    standingsMap[k] = { key: k, team: fullTeams[k], p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, gd: 0, pts: 0, form: [] };
  });

  matches.forEach(m => {
    if (m.scoreA !== null && m.scoreB !== null) {
      if (!standingsMap[m.teamA]) {
        standingsMap[m.teamA] = { key: m.teamA, team: fullTeams[m.teamA], p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, gd: 0, pts: 0, form: [] };
      }
      if (!standingsMap[m.teamB]) {
        standingsMap[m.teamB] = { key: m.teamB, team: fullTeams[m.teamB], p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, gd: 0, pts: 0, form: [] };
      }
      const a = standingsMap[m.teamA];
      const b = standingsMap[m.teamB];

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

  const sortedStandings = Object.values(standingsMap)
    .map(s => ({ ...s, gd: s.gf - s.ga }))
    .sort((a, b) => {
      if (b.pts !== a.pts) return b.pts - a.pts;
      if (b.gd !== a.gd) return b.gd - a.gd;
      return b.gf - a.gf;
    });

  const scorers = [...confirmed]
    .filter(p => (p.goals || 0) > 0)
    .sort((a, b) => (b.goals || 0) - (a.goals || 0));

  const assisters = [...confirmed]
    .filter(p => (p.assists || 0) > 0)
    .sort((a, b) => (b.assists || 0) - (a.assists || 0));

  const getPlayerTeam = (playerId: string) => {
    for (const key of ALL_TEAM_KEYS) {
      const t = fullTeams[key];
      if (t.gk?.id === playerId) return t;
      if (t.outfield.some(p => p.id === playerId)) return t;
    }
    return null;
  };

  const isNonFootball = event.category === 'workshop' || event.category === 'community';
  const gkCount = confirmed.filter(p => p.position === 'GK').length;
  const outfieldCount = confirmed.filter(p => p.position !== 'GK').length;
  const totalQuota = (event.maxOutfield || 36) + (event.maxGk ?? 0);
  const liveMatchesCount = isNonFootball ? 0 : matches.filter(m => m.status === 'live').length;
  const finishedMatchesCount = isNonFootball ? 0 : matches.filter(m => m.status === 'finished').length;

  return (
    <div className="space-y-6">
      {/* Compact Matchday Header */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-300 bg-slate-800 px-2.5 py-0.5 rounded-md border border-slate-700">
                Jadwal &amp; Klasemen
              </span>
              {liveMatchesCount > 0 && (
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-md bg-red-600/20 text-red-300 border border-red-500/40">
                  {liveMatchesCount} Pertandingan Berlangsung
                </span>
              )}
            </div>

            <h1 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
              {event.title}
            </h1>

            <div className="flex items-center gap-x-4 gap-y-1 text-xs text-slate-400 flex-wrap">
              <span className="flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-slate-400" strokeWidth={1.75} />
                {event.date}
              </span>
              <span className="flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-slate-400" strokeWidth={1.75} />
                {event.time}
              </span>
              <span className="flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-slate-400" strokeWidth={1.75} />
                {event.venue}
              </span>
              <span className="flex items-center gap-1.5 font-mono">
                <Users className="w-3.5 h-3.5 text-slate-400" strokeWidth={1.75} />
                {confirmed.length}/{totalQuota} Pemain
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {eventsList.length > 1 && onSelectEvent && (
              <select
                value={event.id}
                onChange={e => {
                  const found = eventsList.find(item => item.id === e.target.value);
                  if (found) onSelectEvent(found);
                }}
                className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs font-semibold text-white focus:outline-none focus:border-slate-500 cursor-pointer"
              >
                {eventsList.map(item => (
                  <option key={item.id} value={item.id}>
                    {item.title}
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={handleCopyShareLink}
              className="bg-slate-950 hover:bg-slate-800 text-slate-200 border border-slate-800 font-semibold px-3.5 py-2 rounded-xl text-xs transition flex items-center gap-1.5 cursor-pointer"
            >
              {copiedLink ? (
                <Check className="w-3.5 h-3.5 text-slate-300" strokeWidth={1.75} />
              ) : (
                <Share2 className="w-3.5 h-3.5 text-slate-400" strokeWidth={1.75} />
              )}
              <span>{copiedLink ? 'Tersalin' : 'Salin Link'}</span>
            </button>

            {onOpenRegistration && (
              <button
                type="button"
                onClick={onOpenRegistration}
                className="bg-red-600 hover:bg-red-500 text-white font-bold px-4 py-2 rounded-xl text-xs transition flex items-center gap-1.5 cursor-pointer"
              >
                <span>Daftar Event</span>
                <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
              </button>
            )}
          </div>
        </div>

        {/* Summary KPI Strip */}
        {!isNonFootball && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-slate-800">
            <div className="bg-slate-950 rounded-xl px-3.5 py-2.5 border border-slate-800">
              <span className="text-[11px] text-slate-500 block">Puncak Klasemen</span>
              <span className="text-xs font-bold text-white truncate block mt-0.5">
                {sortedStandings[0]?.p > 0
                  ? `${sortedStandings[0].team.name} (${sortedStandings[0].pts} poin)`
                  : 'Belum ada laga selesai'}
              </span>
            </div>
            <div className="bg-slate-950 rounded-xl px-3.5 py-2.5 border border-slate-800">
              <span className="text-[11px] text-slate-500 block">Pertandingan Selesai</span>
              <span className="text-xs font-bold text-white block mt-0.5">
                {finishedMatchesCount} / {matches.length} Laga
              </span>
            </div>
            <div className="bg-slate-950 rounded-xl px-3.5 py-2.5 border border-slate-800">
              <span className="text-[11px] text-slate-500 block">Top Skor</span>
              <span className="text-xs font-bold text-white truncate block mt-0.5">
                {scorers[0] ? `${scorers[0].name} (${scorers[0].goals} gol)` : 'Belum ada gol'}
              </span>
            </div>
            <div className="bg-slate-950 rounded-xl px-3.5 py-2.5 border border-slate-800">
              <span className="text-[11px] text-slate-500 block">Kuota Skuad</span>
              <span className="text-xs font-bold text-white block mt-0.5 font-mono">
                {outfieldCount}/{event.maxOutfield || 36} Outfield · {gkCount}/{event.maxGk || 4} GK
              </span>
            </div>
          </div>
        )}
      </div>

      {isNonFootball ? (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div>
              <h2 className="text-sm font-bold text-white">Daftar Peserta Terkonfirmasi</h2>
              <p className="text-xs text-slate-400">
                {confirmed.length} dari {totalQuota} kursi terisi
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {confirmed.map((p, i) => (
              <div
                key={p.id}
                className="bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 flex items-center justify-between text-xs"
              >
                <span className="text-slate-200 font-medium truncate">
                  {i + 1}. {p.name}
                </span>
                <span className="text-[11px] text-slate-500 font-mono">{p.address}</span>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <>
          {/* Clean Filter Tabs */}
          <div className="flex bg-slate-900 p-1 rounded-xl border border-slate-800 gap-1 overflow-x-auto text-xs font-semibold">
            {[
              { key: 'all', label: 'Ringkasan' },
              { key: 'standings', label: 'Klasemen' },
              { key: 'matches', label: `Jadwal (${matches.length})` },
              { key: 'squads', label: 'Skuad Tim' },
              { key: 'leaderboard', label: 'Top Skor & Assist' },
            ].map(tab => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveFilter(tab.key as typeof activeFilter)}
                className={`px-3.5 py-2 rounded-lg transition cursor-pointer whitespace-nowrap ${
                  activeFilter === tab.key
                    ? 'bg-slate-800 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* 1. KLASEMEN */}
          {(activeFilter === 'all' || activeFilter === 'standings') && (
            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <h2 className="text-base font-bold text-white">Klasemen Sementara</h2>
                <span className="text-xs text-slate-400">
                  Menang: 3 poin · Seri: 1 poin · Kalah: 0 poin
                </span>
              </div>

              <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-800 bg-slate-950/70 text-slate-400 text-[11px] uppercase tracking-wider font-semibold">
                        <th className="py-3 px-4 w-12 text-center">#</th>
                        <th className="py-3 px-4">Tim</th>
                        <th className="py-3 px-3 text-center">Main</th>
                        <th className="py-3 px-3 text-center">M</th>
                        <th className="py-3 px-3 text-center">S</th>
                        <th className="py-3 px-3 text-center">K</th>
                        <th className="py-3 px-3 text-center">GM</th>
                        <th className="py-3 px-3 text-center">GK</th>
                        <th className="py-3 px-3 text-center">SG</th>
                        <th className="py-3 px-5 text-center text-white">Poin</th>
                        <th className="py-3 px-4 text-center">Tren</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800 text-sm">
                      {sortedStandings.map((item, idx) => {
                        const team = item.team;
                        const isLeader = idx === 0 && item.p > 0;
                        const dotColor = TEAM_DOT_COLORS[item.key] || 'bg-slate-400';

                        return (
                          <tr
                            key={item.key}
                            className={`hover:bg-slate-800/30 transition ${isLeader ? 'bg-slate-800/20' : ''}`}
                          >
                            <td className="py-3 px-4 text-center font-mono font-bold text-slate-300 text-xs">
                              {idx + 1}
                            </td>
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-2.5">
                                <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${dotColor}`} />
                                <div>
                                  <div className="text-sm font-bold text-white">{team.name}</div>
                                  <div className="text-[11px] text-slate-400">
                                    Kapten: {team.captain || 'TBA'}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="py-3 px-3 text-center text-slate-300 text-xs">{item.p}</td>
                            <td className="py-3 px-3 text-center text-slate-200 font-semibold text-xs">{item.w}</td>
                            <td className="py-3 px-3 text-center text-slate-400 text-xs">{item.d}</td>
                            <td className="py-3 px-3 text-center text-slate-400 text-xs">{item.l}</td>
                            <td className="py-3 px-3 text-center text-slate-400 text-xs">{item.gf}</td>
                            <td className="py-3 px-3 text-center text-slate-400 text-xs">{item.ga}</td>
                            <td className="py-3 px-3 text-center font-mono text-slate-200 text-xs">
                              {item.gd > 0 ? `+${item.gd}` : item.gd}
                            </td>
                            <td className="py-3 px-5 text-center font-extrabold text-base text-white">
                              {item.pts}
                            </td>
                            <td className="py-3 px-4">
                              <div className="flex items-center justify-center gap-1">
                                {item.form.length > 0 ? (
                                  item.form.slice(-5).map((f, i) => (
                                    <span
                                      key={i}
                                      className={`w-5 h-5 rounded flex items-center justify-center text-[10px] font-bold border ${
                                        f === 'W'
                                          ? 'bg-slate-800 text-white border-slate-600'
                                          : f === 'D'
                                          ? 'bg-slate-900 text-slate-300 border-slate-700'
                                          : 'bg-slate-950 text-slate-500 border-slate-800'
                                      }`}
                                    >
                                      {f === 'W' ? 'M' : f === 'D' ? 'S' : 'K'}
                                    </span>
                                  ))
                                ) : (
                                  <span className="text-slate-600 text-xs">-</span>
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
          )}

          {/* 2. JADWAL & SKOR */}
          {(activeFilter === 'all' || activeFilter === 'matches') && (
            <div className="space-y-3">
              <div>
                <h2 className="text-base font-bold text-white">Jadwal &amp; Hasil Pertandingan</h2>
                <p className="text-xs text-slate-400">
                  {matches.length} pertandingan round-robin
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {matches.map(m => {
                  const tA = fullTeams[m.teamA];
                  const tB = fullTeams[m.teamB];
                  const isLive = m.status === 'live';
                  const isFinished = m.status === 'finished';

                  return (
                    <div
                      key={m.id}
                      className={`bg-slate-900 border rounded-2xl p-4 transition ${
                        isLive ? 'border-red-500/60' : 'border-slate-800'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs text-slate-400 border-b border-slate-800 pb-2.5 mb-3">
                        <span className="font-mono text-[11px] text-slate-300">{m.time}</span>
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] font-mono text-slate-500">Laga #{m.id}</span>
                          {isLive ? (
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-red-600/20 text-red-300 border border-red-500/40">
                              LIVE
                            </span>
                          ) : isFinished ? (
                            <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-800 text-slate-300">
                              Selesai
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-950 text-slate-400 border border-slate-800">
                              Terjadwal
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className={`w-2 h-2 rounded-full shrink-0 ${TEAM_DOT_COLORS[m.teamA]}`} />
                            <span className="font-bold text-xs text-white truncate">{tA.name}</span>
                          </div>
                          <span className="text-[10px] text-slate-500 block truncate pl-3.5">
                            {tA.captain || 'TBA'}
                          </span>
                        </div>

                        <div className="px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 min-w-[68px] text-center">
                          {m.scoreA !== null && m.scoreB !== null ? (
                            <span className="font-bold text-base text-white font-mono">
                              {m.scoreA} - {m.scoreB}
                            </span>
                          ) : (
                            <span className="text-[11px] font-semibold text-slate-500">VS</span>
                          )}
                        </div>

                        <div className="flex-1 min-w-0 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <span className="font-bold text-xs text-white truncate">{tB.name}</span>
                            <span className={`w-2 h-2 rounded-full shrink-0 ${TEAM_DOT_COLORS[m.teamB]}`} />
                          </div>
                          <span className="text-[10px] text-slate-500 block truncate pr-3.5">
                            {tB.captain || 'TBA'}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 3. TOP SKOR & ASSIST */}
          {(activeFilter === 'all' || activeFilter === 'leaderboard') && (
            <div className="space-y-3">
              <div>
                <h2 className="text-base font-bold text-white">Statistik Pemain</h2>
                <p className="text-xs text-slate-400">Daftar pencetak gol dan pemberi assist terbanyak</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Pencetak Gol */}
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
                    <h3 className="font-bold text-white text-sm">Top Skor</h3>
                    <span className="text-[11px] text-slate-400 font-mono">
                      {scorers.length} pemain
                    </span>
                  </div>

                  <div className="space-y-2 max-h-80 overflow-y-auto">
                    {scorers.length > 0 ? (
                      scorers.map((player, idx) => {
                        const team = getPlayerTeam(player.id);
                        return (
                          <div
                            key={player.id}
                            className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 flex items-center justify-between"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className="w-6 h-6 rounded-md bg-slate-800 text-slate-200 flex items-center justify-center font-mono font-bold text-xs shrink-0">
                                {idx + 1}
                              </span>
                              <div className="min-w-0">
                                <div className="font-semibold text-xs text-white truncate">{player.name}</div>
                                <span className="text-[10px] text-slate-400 block truncate">
                                  {team ? team.name : player.position}
                                </span>
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <span className="text-sm font-bold text-white font-mono">{player.goals}</span>
                              <span className="text-[10px] text-slate-500 uppercase">Gol</span>
                            </div>
                          </div>
                        );
                      })
                    ) : (
                      <div className="py-8 text-center text-slate-500 text-xs">
                        Belum ada gol tercatat.
                      </div>
                    )}
                  </div>
                </div>

                {/* Top Assist */}
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
                    <h3 className="font-bold text-white text-sm">Top Assist</h3>
                    <span className="text-[11px] text-slate-400 font-mono">
                      {assisters.length} pemain
                    </span>
                  </div>

                  <div className="space-y-2 max-h-80 overflow-y-auto">
                    {assisters.length > 0 ? (
                      assisters.map((player, idx) => {
                        const team = getPlayerTeam(player.id);
                        return (
                          <div
                            key={player.id}
                            className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 flex items-center justify-between"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className="w-6 h-6 rounded-md bg-slate-800 text-slate-200 flex items-center justify-center font-mono font-bold text-xs shrink-0">
                                {idx + 1}
                              </span>
                              <div className="min-w-0">
                                <div className="font-semibold text-xs text-white truncate">{player.name}</div>
                                <span className="text-[10px] text-slate-400 block truncate">
                                  {team ? team.name : player.position}
                                </span>
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <span className="text-sm font-bold text-white font-mono">{player.assists}</span>
                              <span className="text-[10px] text-slate-500 uppercase">Assist</span>
                            </div>
                          </div>
                        );
                      })
                    ) : (
                      <div className="py-8 text-center text-slate-500 text-xs">
                        Belum ada assist tercatat.
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 4. SKUAD TIM */}
          {(activeFilter === 'all' || activeFilter === 'squads') && (
            <div className="space-y-3">
              <div>
                <h2 className="text-base font-bold text-white">
                  Pembagian Skuad ({event.maxTeams ?? 4} Tim)
                </h2>
                <p className="text-xs text-slate-400">
                  {event.maxGkPerTeam ?? 1} Kiper + maksimal {event.maxPlayersPerTeam ?? 9} pemain outfield per tim
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {(Object.values(fullTeams) as Team[]).slice(0, event.maxTeams ?? 4).map(team => {
                  const squadCount = (team.gk ? 1 : 0) + team.outfield.length;
                  const maxPerSquad = (event.maxPlayersPerTeam ?? 9) + (event.maxGkPerTeam ?? 1);
                  const dotColor = TEAM_DOT_COLORS[team.key] || 'bg-slate-400';

                  return (
                    <div
                      key={team.key}
                      className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3"
                    >
                      <div className="flex items-start justify-between border-b border-slate-800 pb-2.5">
                        <div className="flex items-start gap-2 min-w-0">
                          <span className={`w-2.5 h-2.5 rounded-full mt-1.5 shrink-0 ${dotColor}`} />
                          <div className="min-w-0">
                            <h3 className="font-bold text-sm text-white truncate">{team.name}</h3>
                            <span className="text-[11px] text-slate-400 block truncate">
                              Kapten 1: {team.captain || 'TBA'}
                            </span>
                            <span className="text-[11px] text-slate-500 block truncate">
                              Kapten 2: {team.secondCaptain || 'TBA'}
                            </span>
                          </div>
                        </div>
                        <span className="text-[11px] font-mono font-semibold text-slate-300 bg-slate-950 px-2 py-0.5 rounded border border-slate-800 shrink-0">
                          {squadCount}/{maxPerSquad}
                        </span>
                      </div>

                      {/* Kiper */}
                      <div>
                        <span className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
                          Kiper
                        </span>
                        {team.gk ? (
                          <div className="bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-2 flex items-center justify-between text-xs">
                            <span className="font-semibold text-white truncate">{team.gk.name}</span>
                            <span className="text-[10px] font-mono bg-slate-800 text-slate-200 px-1.5 py-0.5 rounded">
                              GK
                            </span>
                          </div>
                        ) : (
                          <div className="p-2 bg-slate-950/60 border border-dashed border-slate-800 rounded-xl text-[11px] text-slate-500 text-center">
                            Belum ditentukan
                          </div>
                        )}
                      </div>

                      {/* Outfield */}
                      <div className="space-y-1">
                        <span className="text-[10px] font-bold uppercase text-slate-400 block">
                          Outfield ({team.outfield.length}/{event.maxPlayersPerTeam ?? 9})
                        </span>
                        <div className="space-y-1 max-h-52 overflow-y-auto pr-1">
                          {team.outfield.length > 0 ? (
                            team.outfield.map((p, idx) => (
                              <div
                                key={p.id}
                                className="bg-slate-950 border border-slate-800/80 rounded-xl px-2.5 py-1.5 flex items-center justify-between text-xs"
                              >
                                <span className="text-slate-200 truncate">
                                  {idx + 1}. {p.name}
                                </span>
                                <span className="text-[9px] font-mono font-semibold px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-400">
                                  {p.position === 'FORWARD'
                                    ? 'FWD'
                                    : p.position === 'MIDFIELD'
                                    ? 'MID'
                                    : p.position === 'BACK'
                                    ? 'DEF'
                                    : 'GK'}
                                </span>
                              </div>
                            ))
                          ) : (
                            <div className="p-3 bg-slate-950/50 border border-dashed border-slate-800 rounded-xl text-[11px] text-slate-500 text-center">
                              Menunggu pembagian tim
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};

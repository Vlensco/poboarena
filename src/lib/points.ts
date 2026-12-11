import type { MatchdayEvent, PlayerStats, PointsConfig, TeamKey } from '../types';

export const DEFAULT_POINTS: PointsConfig = { attend: 3, win: 3, draw: 1, goal: 2, assist: 1, cleanSheet: 2, mvp: 5 };

export interface StatReg {
  regId: number;
  memberId: number;
  eventId: string;
  checkedIn: boolean;
}

const empty = (memberId: number): PlayerStats => ({
  memberId, points: 0, events: 0, attended: 0, wins: 0, draws: 0, goals: 0, assists: 0, cleanSheets: 0, mvps: 0, streak: 0,
});

/** Player points across events, recomputed from scratch so score corrections fix points automatically. */
export function computePlayerStats(events: MatchdayEvent[], regs: StatReg[], cfg: PointsConfig): Map<number, PlayerStats> {
  const byId = new Map(events.map(e => [e.id, e]));
  const stats = new Map<number, PlayerStats>();

  for (const r of [...regs].sort((a, b) => a.regId - b.regId)) {
    const evt = byId.get(r.eventId);
    if (!evt) continue;
    const s = stats.get(r.memberId) ?? empty(r.memberId);
    stats.set(r.memberId, s);
    const pid = `reg-${r.regId}`;
    s.events += 1;

    // Streak: walk in signup order, ignore events that have not happened yet.
    const held = r.checkedIn || evt.status === 'completed';
    if (r.checkedIn) { s.attended += 1; s.streak += 1; } else if (held) s.streak = 0;

    const player = (evt.confirmed || []).find(p => p.id === pid);
    s.goals += player?.goals || 0;
    s.assists += player?.assists || 0;
    if (evt.mvpPlayerId === pid) s.mvps += 1;

    const teamKey = (Object.keys(evt.teams || {}) as TeamKey[]).find(k => {
      const t = evt.teams![k];
      return t.gk?.id === pid || t.outfield.some(p => p.id === pid);
    });
    if (!teamKey) continue;
    const isGk = evt.teams![teamKey].gk?.id === pid;
    for (const m of evt.matches || []) {
      if (m.status !== 'finished' || m.scoreA === null || m.scoreB === null) continue;
      if (m.teamA !== teamKey && m.teamB !== teamKey) continue;
      const mine = m.teamA === teamKey ? m.scoreA : m.scoreB;
      const theirs = m.teamA === teamKey ? m.scoreB : m.scoreA;
      if (mine > theirs) s.wins += 1;
      else if (mine === theirs) s.draws += 1;
      if (isGk && theirs === 0) s.cleanSheets += 1;
    }
  }

  for (const s of stats.values()) {
    s.points = s.attended * cfg.attend + s.wins * cfg.win + s.draws * cfg.draw + s.goals * cfg.goal +
      s.assists * cfg.assist + s.cleanSheets * cfg.cleanSheet + s.mvps * cfg.mvp;
  }
  return stats;
}

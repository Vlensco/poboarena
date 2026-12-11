import type { Match, Player, Position, Team, TeamKey } from '../types';

function shuffle<T>(arr: T[], rand: () => number): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Splits players into teams balanced per position: one GK per team first, then BACK, MIDFIELD,
 * FORWARD dealt in snake order so every team ends up with a similar mix.
 * Players that don't fit (maxPlayersPerTeam outfield slots) come back in `leftover`.
 */
export function drawBalancedTeams(
  players: Player[],
  baseTeams: Record<TeamKey, Team>,
  teamKeys: TeamKey[],
  maxPlayersPerTeam: number,
  maxGkPerTeam: number,
  rand: () => number = Math.random
): { teams: Record<TeamKey, Team>; leftover: Player[] } {
  const teams = Object.fromEntries(
    Object.entries(baseTeams).map(([k, t]) => [k, { ...t, gk: null, outfield: [] as Player[] }])
  ) as Record<TeamKey, Team>;
  const byPos = (pos: Position) => shuffle(players.filter(p => p.position === pos), rand);

  const gks = byPos('GK');
  const queue: Player[] = [];
  if (maxGkPerTeam >= 1) teamKeys.forEach(k => { const gk = gks.shift(); if (gk) teams[k].gk = gk; });
  queue.push(...gks); // extra keepers play outfield
  queue.push(...byPos('BACK'), ...byPos('MIDFIELD'), ...byPos('FORWARD'));

  const leftover: Player[] = [];
  const n = teamKeys.length;
  let step = 0;
  for (const p of queue) {
    let placed = false;
    for (let tries = 0; tries < n && !placed; tries++, step++) {
      const round = Math.floor(step / n);
      const pos = step % n;
      const key = teamKeys[round % 2 === 0 ? pos : n - 1 - pos];
      if (teams[key].outfield.length < maxPlayersPerTeam) {
        teams[key].outfield.push(p);
        placed = true;
      }
    }
    if (!placed) leftover.push(p);
  }
  return { teams, leftover };
}

/** Every team plays every other team once; 25-minute slots with a 5-minute break. */
export function roundRobinMatches(teamKeys: TeamKey[], startHour = 16, slotMinutes = 30): Match[] {
  const pairs: [TeamKey, TeamKey][] = [];
  for (let i = 0; i < teamKeys.length; i++)
    for (let j = i + 1; j < teamKeys.length; j++) pairs.push([teamKeys[i], teamKeys[j]]);
  // Interleave so a team rarely plays twice in a row.
  pairs.sort((a, b) => (teamKeys.indexOf(a[0]) + teamKeys.indexOf(a[1])) % 2 - (teamKeys.indexOf(b[0]) + teamKeys.indexOf(b[1])) % 2);
  const fmt = (mins: number) => `${String(Math.floor(mins / 60) % 24).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;
  return pairs.map(([a, b], i) => {
    const start = startHour * 60 + i * slotMinutes;
    return {
      id: i + 1,
      time: `${fmt(start)} - ${fmt(start + slotMinutes - 5)}`,
      teamA: a,
      teamB: b,
      scoreA: null,
      scoreB: null,
      status: 'upcoming' as const,
    };
  });
}

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computePlayerStats, DEFAULT_POINTS, type StatReg } from './points.ts';
import type { MatchdayEvent, Player, Team, TeamKey, Match } from '../types.ts';

const pl = (id: number, extra: Partial<Player> = {}): Player => ({
  id: `reg-${id}`, name: `P${id}`, year: 1996, position: 'BACK', wa: '', address: '', registeredAt: '', paidAmount: 0, orderId: '', ...extra,
});
const team = (key: TeamKey, gk: Player | null, outfield: Player[]): Team =>
  ({ key, name: key, color: '', bgClass: '', borderClass: '', textClass: '', captain: '', gk, outfield });
const match = (a: TeamKey, b: TeamKey, sa: number | null, sb: number | null, status: Match['status'] = 'finished'): Match =>
  ({ id: 1, time: '', teamA: a, teamB: b, scoreA: sa, scoreB: sb, status });

function event(matches: Match[], extra: Partial<MatchdayEvent> = {}): MatchdayEvent {
  const gk = pl(1, { position: 'GK' });
  const striker = pl(2, { position: 'FORWARD', goals: 2, assists: 1 });
  const opp = pl(3);
  return {
    id: 'e1', title: 't', date: '', time: '', venue: '', price: 0, description: '', imageUrl: '', maxOutfield: 36, maxGk: 4,
    status: 'completed', confirmed: [gk, striker, opp],
    teams: { green: team('green', gk, [striker]), orange: team('orange', null, [opp]) } as Record<TeamKey, Team>,
    matches, ...extra,
  };
}
const regs = (checked: boolean[]): StatReg[] =>
  [1, 2, 3].map((id, i) => ({ regId: id, memberId: id * 10, eventId: 'e1', checkedIn: checked[i] }));

test('win 2-0: win points for team, clean sheet for GK, goals and assists', () => {
  const s = computePlayerStats([event([match('green', 'orange', 2, 0)])], regs([false, false, false]), DEFAULT_POINTS);
  assert.equal(s.get(10)!.points, 3 + 2); // win + clean sheet
  assert.equal(s.get(10)!.cleanSheets, 1);
  assert.equal(s.get(20)!.points, 3 + 2 * 2 + 1); // win + 2 goals + 1 assist
  assert.equal(s.get(30)!.points, 0);
  assert.equal(s.get(30)!.wins, 0);
});

test('draw gives draw points, unfinished or null score gives nothing', () => {
  const s = computePlayerStats(
    [event([match('green', 'orange', 1, 1), match('green', 'orange', null, null), match('green', 'orange', 3, 0, 'live')])],
    regs([false, false, false]), DEFAULT_POINTS);
  assert.equal(s.get(30)!.points, 1);
  assert.equal(s.get(30)!.draws, 1);
});

test('attendance and MVP', () => {
  const s = computePlayerStats([event([], { mvpPlayerId: 'reg-3' })], regs([true, false, true]), DEFAULT_POINTS);
  assert.equal(s.get(10)!.points, 3);
  assert.equal(s.get(10)!.attended, 1);
  assert.equal(s.get(30)!.points, 3 + 5);
  assert.equal(s.get(30)!.mvps, 1);
});

test('streak counts consecutive attended events', () => {
  const e2 = { ...event([]), id: 'e2' };
  const e3 = { ...event([]), id: 'e3', status: 'open' as const };
  const r: StatReg[] = [
    { regId: 1, memberId: 10, eventId: 'e1', checkedIn: true },
    { regId: 4, memberId: 10, eventId: 'e2', checkedIn: true },
    { regId: 5, memberId: 10, eventId: 'e3', checkedIn: false }, // not held yet: ignored
  ];
  const s = computePlayerStats([event([]), e2, e3], r, DEFAULT_POINTS);
  assert.equal(s.get(10)!.streak, 2);
  assert.equal(s.get(10)!.events, 3);
});

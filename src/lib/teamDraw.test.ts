import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drawBalancedTeams, roundRobinMatches } from './teamDraw.ts';
import type { Player, Position, Team, TeamKey } from '../types.ts';

const mk = (pos: Position, n: number): Player[] =>
  Array.from({ length: n }, (_, i) => ({
    id: `${pos}-${i}`, name: `${pos}${i}`, year: 1996, position: pos, wa: '', address: '',
    registeredAt: '', paidAmount: 0, orderId: '',
  }));
const base = () => Object.fromEntries(['green','orange','red','blue','purple','yellow','cyan','pink'].map(k => [k, { key: k, name: k, color: '', bgClass: '', borderClass: '', textClass: '', captain: '', gk: null, outfield: [] }])) as unknown as Record<TeamKey, Team>;
const keys: TeamKey[] = ['green', 'orange', 'red', 'blue'];
const roster = (t: { gk: Player | null; outfield: Player[] }) => [...(t.gk ? [t.gk] : []), ...t.outfield];

test('every team gets 1 GK and one of each outfield position', () => {
  const players = [...mk('GK', 4), ...mk('BACK', 4), ...mk('MIDFIELD', 4), ...mk('FORWARD', 4)];
  const { teams, leftover } = drawBalancedTeams(players, base(), keys, 9, 1);
  assert.equal(leftover.length, 0);
  for (const k of keys) {
    assert.ok(teams[k].gk);
    for (const pos of ['BACK', 'MIDFIELD', 'FORWARD']) {
      assert.equal(teams[k].outfield.filter(p => p.position === pos).length, 1, `${k} ${pos}`);
    }
  }
});

test('fewer GKs than teams loses nobody', () => {
  const players = [...mk('GK', 3), ...mk('BACK', 8)];
  const { teams, leftover } = drawBalancedTeams(players, base(), keys, 9, 1);
  const placed = keys.flatMap(k => roster(teams[k]));
  assert.equal(placed.length + leftover.length, 11);
  assert.equal(keys.filter(k => teams[k].gk === null).length, 1);
});

test('players beyond capacity are returned as leftover', () => {
  const players = [...mk('BACK', 4), ...mk('MIDFIELD', 4), ...mk('FORWARD', 4)];
  const { teams, leftover } = drawBalancedTeams(players, base(), keys, 2, 1);
  assert.equal(leftover.length, 4);
  for (const k of keys) assert.equal(teams[k].outfield.length, 2);
});

test('round robin covers every pair once', () => {
  const three = roundRobinMatches(['green', 'orange', 'red']);
  assert.equal(three.length, 3);
  const four = roundRobinMatches(keys);
  assert.equal(four.length, 6);
  const pairs = new Set(four.map(m => [m.teamA, m.teamB].sort().join('-')));
  assert.equal(pairs.size, 6);
  assert.ok(four.every(m => m.status === 'upcoming' && m.scoreA === null));
});

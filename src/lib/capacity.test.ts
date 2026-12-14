import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getEventFormat, isFootballEvent, isSeminarEvent, isTeamTournament, serverCapacity } from './capacity.ts';
import type { MatchdayEvent, Position } from '../types.ts';

const evt = (extra: Partial<MatchdayEvent>): MatchdayEvent => ({
  id: 'e', title: 't', date: '', time: '', venue: '', price: 0, description: '', imageUrl: '',
  maxOutfield: 36, maxGk: 4, status: 'open', ...extra,
});
const counts = (c: Partial<Record<Position, number>>): Record<Position, number> => ({ GK: 0, BACK: 0, MIDFIELD: 0, FORWARD: 0, ...c });

test('role quota: full position blocks only that position', () => {
  const e = evt({ roleQuota: { GK: 4, BACK: 12, MIDFIELD: 12, FORWARD: 12 } });
  assert.equal(serverCapacity(e, counts({ MIDFIELD: 12 }), 'MIDFIELD'), true);
  assert.equal(serverCapacity(e, counts({ MIDFIELD: 12 }), 'BACK'), false);
});

test('no role quota falls back to maxOutfield / maxGk', () => {
  const e = evt({ maxOutfield: 2, maxGk: 1 });
  assert.equal(serverCapacity(e, counts({ GK: 1 }), 'GK'), true);
  assert.equal(serverCapacity(e, counts({ BACK: 1, FORWARD: 1 }), 'MIDFIELD'), true);
  assert.equal(serverCapacity(e, counts({ BACK: 1 }), 'MIDFIELD'), false);
});

test('non-football events use total participants', () => {
  const e = evt({ category: 'workshop', maxParticipants: 3 });
  assert.equal(serverCapacity(e, counts({ FORWARD: 3 }), 'FORWARD'), true);
  assert.equal(serverCapacity(e, counts({ FORWARD: 2 }), 'FORWARD'), false);
});

test('event format resolution handles fun_match, seminar, coaching, and tournament (merged into Acak Tim)', () => {
  const fun = evt({ category: 'football' });
  assert.equal(getEventFormat(fun), 'fun_match');
  assert.equal(isFootballEvent(fun), true);
  assert.equal(isSeminarEvent(fun), false);
  assert.equal(isTeamTournament(fun), false);

  const coach = evt({ category: 'coaching', maxParticipants: 20 });
  assert.equal(getEventFormat(coach), 'seminar');
  assert.equal(isSeminarEvent(coach), true);
  assert.equal(isFootballEvent(coach), false);

  const coachFootball = evt({ category: 'coaching', eventFormat: 'fun_match' });
  assert.equal(getEventFormat(coachFootball), 'fun_match');
  assert.equal(isFootballEvent(coachFootball), true);

  const cup = evt({ category: 'tournament' });
  assert.equal(getEventFormat(cup), 'fun_match');
  assert.equal(isTeamTournament(cup), false);
  assert.equal(isFootballEvent(cup), true);
});

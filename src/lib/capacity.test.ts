import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  extractTicketCode,
  getAvailablePositions,
  getEventFormat,
  getRemainingForPosition,
  isEventCompletelyFull,
  isFootballEvent,
  isSeminarEvent,
  isTeamTournament,
  serverCapacity,
} from './capacity.ts';
import type { MatchdayEvent, Position } from '../types.ts';

const evt = (extra: Partial<MatchdayEvent>): MatchdayEvent => ({
  id: 'e', title: 't', date: '', time: '', venue: '', price: 0, description: '', imageUrl: '',
  maxOutfield: 36, maxGk: 4, status: 'open', ...extra,
});
const counts = (c: Partial<Record<Position, number>>): Record<Position, number> => ({ GK: 0, BACK: 0, MIDFIELD: 0, FORWARD: 0, ...c });

test('role quota: full position blocks only that position and updates available positions', () => {
  const e = evt({ roleQuota: { GK: 2, BACK: 2, MIDFIELD: 2, FORWARD: 1 } });
  const c = counts({ FORWARD: 1 });
  assert.equal(serverCapacity(e, c, 'FORWARD'), true);
  assert.equal(serverCapacity(e, c, 'BACK'), false);
  assert.equal(getRemainingForPosition(e, c, 'FORWARD'), 0);
  assert.equal(getRemainingForPosition(e, c, 'BACK'), 2);
  assert.deepEqual(getAvailablePositions(e, c), ['GK', 'BACK', 'MIDFIELD']);
  assert.equal(isEventCompletelyFull(e, c), false);

  const fullCounts = counts({ GK: 2, BACK: 2, MIDFIELD: 2, FORWARD: 1 });
  assert.equal(isEventCompletelyFull(e, fullCounts), true);
  assert.deepEqual(getAvailablePositions(e, fullCounts), []);

  // Increasing slot quota automatically reopens availability
  const expanded = evt({ roleQuota: { GK: 2, BACK: 2, MIDFIELD: 2, FORWARD: 2 } });
  assert.equal(isEventCompletelyFull(expanded, fullCounts), false);
  assert.deepEqual(getAvailablePositions(expanded, fullCounts), ['FORWARD']);
});

test('no role quota falls back to maxOutfield / maxGk', () => {
  const e = evt({ maxOutfield: 2, maxGk: 1 });
  assert.equal(serverCapacity(e, counts({ GK: 1 }), 'GK'), true);
  assert.equal(serverCapacity(e, counts({ BACK: 1, FORWARD: 1 }), 'MIDFIELD'), true);
  assert.equal(serverCapacity(e, counts({ BACK: 1 }), 'MIDFIELD'), false);
  assert.equal(isEventCompletelyFull(e, counts({ GK: 1, BACK: 1, FORWARD: 1 })), true);
  assert.equal(isEventCompletelyFull(e, counts({ GK: 0, BACK: 1, FORWARD: 1 })), false);
});

test('non-football events use total participants', () => {
  const e = evt({ category: 'workshop', maxParticipants: 3 });
  assert.equal(serverCapacity(e, counts({ FORWARD: 3 }), 'FORWARD'), true);
  assert.equal(serverCapacity(e, counts({ FORWARD: 2 }), 'FORWARD'), false);
  assert.equal(isEventCompletelyFull(e, counts({ FORWARD: 3 })), true);
  assert.equal(isEventCompletelyFull(e, counts({ FORWARD: 2 })), false);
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

test('extractTicketCode parses both plain codes and multiline QR payloads with Nama + HP', () => {
  assert.equal(extractTicketCode('PB-73V5B7CFSB'), 'PB-73V5B7CFSB');
  assert.equal(
    extractTicketCode('PB-73V5B7CFSB\nNama: Nico Fransco\nNo. HP: 08123456789'),
    'PB-73V5B7CFSB'
  );
  assert.equal(extractTicketCode('  pb-abcd123456  '), 'PB-ABCD123456');
  assert.equal(extractTicketCode(''), '');
});

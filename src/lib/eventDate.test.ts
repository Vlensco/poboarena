import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseEventDate, daysUntil, sortByEventDate, countdownLabel } from './eventDate.ts';

const today = new Date(2026, 9, 20); // 20 Oct 2026

test('parses Indonesian, English and ISO dates', () => {
  assert.deepEqual(parseEventDate('Minggu, 4 Oktober 2026'), new Date(2026, 9, 4));
  assert.deepEqual(parseEventDate('Wednesday, 21 October 2026'), new Date(2026, 9, 21));
  assert.deepEqual(parseEventDate('2026-12-01'), new Date(2026, 11, 1));
  assert.equal(parseEventDate('besok sore'), null);
});

test('upcoming soonest first, then past most recent, unreadable last', () => {
  const evs = [
    { id: 'past-old', date: 'Jumat, 25 September 2026' },
    { id: 'tbd', date: 'TBA' },
    { id: 'far', date: 'Sunday, 25 October 2026' },
    { id: 'today', date: 'Selasa, 20 Oktober 2026' },
    { id: 'past-new', date: 'Minggu, 18 Oktober 2026' },
  ];
  assert.deepEqual(sortByEventDate(evs, today).map(e => e.id), ['today', 'far', 'past-new', 'past-old', 'tbd']);
});

test('countdown labels', () => {
  assert.equal(daysUntil('21 Oktober 2026', today), 1);
  assert.equal(countdownLabel('20 Oktober 2026', today)?.label, 'Hari ini');
  assert.equal(countdownLabel('21 Oktober 2026', today)?.label, 'Besok');
  assert.equal(countdownLabel('25 Oktober 2026', today)?.label, 'H-5');
  assert.equal(countdownLabel('18 Oktober 2026', today)?.label, 'Lewat 2 hari');
});

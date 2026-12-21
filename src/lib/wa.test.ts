import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatWa, normalizeWa } from './wa.ts';

test('normalizeWa accepts the usual ways people type an Indonesian mobile number', () => {
  for (const raw of ['081267062253', '+62 812-6706-2253', '6281267062253', '81267062253', '0812 6706 2253']) {
    assert.equal(normalizeWa(raw), '6281267062253', raw);
  }
});

test('normalizeWa rejects landlines, short, long and foreign numbers', () => {
  for (const raw of ['', '0211234567', '0812345', '08123456789012345', '+6591234567', 'abc']) {
    assert.equal(normalizeWa(raw), null, raw);
  }
});

test('formatWa shows a readable number', () => {
  assert.equal(formatWa('081267062253'), '+62 812-6706-2253');
});

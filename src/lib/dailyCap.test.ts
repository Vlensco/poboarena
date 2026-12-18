import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hasDaily, takeDaily } from './dailyCap.ts';

test('takeDaily stops at the limit and resets the next day', () => {
  const d1 = new Date('2026-12-18T10:00:00Z');
  assert.equal(takeDaily('t', 2, d1), true);
  assert.equal(takeDaily('t', 2, d1), true);
  assert.equal(takeDaily('t', 2, d1), false);
  assert.equal(hasDaily('t', 2, d1), false);
  const d2 = new Date('2026-12-19T00:00:01Z');
  assert.equal(hasDaily('t', 2, d2), true);
  assert.equal(takeDaily('t', 2, d2), true);
});

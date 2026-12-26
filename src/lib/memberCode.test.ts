import test from 'node:test';
import assert from 'node:assert/strict';
import { extractMemberCode, memberInitials, suggestMemberCode } from './memberCode.ts';

test('initials from the name', () => {
  assert.equal(memberInitials('Nico Fransco'), 'NF');
  assert.equal(memberInitials('  andré   de la cruz '), 'ADL');
  assert.equal(memberInitials('Budi'), 'B');
  assert.equal(memberInitials('王小明'), 'PB');
});

test('suggested codes are valid and use the initials', () => {
  for (let i = 0; i < 12; i++) {
    const c = suggestMemberCode('Nico Fransco', i);
    assert.match(c, /^POBO-NF\d{3,5}$/);
  }
  assert.equal(suggestMemberCode('Nico Fransco', 0, () => 0), 'POBO-NF100');
  assert.equal(suggestMemberCode('Nico Fransco', 0, () => 0.9999), 'POBO-NF999');
});

test('finding a member code in scanned text, never a ticket code', () => {
  assert.equal(extractMemberCode('POBO-NF123'), 'POBO-NF123');
  assert.equal(extractMemberCode('pobo-nf123\nNama: Nico'), 'POBO-NF123');
  assert.equal(extractMemberCode('PB-73V5B7CFSB'), '');
  assert.equal(extractMemberCode('XPOBO-NF123'), '');
});

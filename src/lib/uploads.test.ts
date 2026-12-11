import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveUpload } from './uploads.ts';

test('photo paths cannot escape the uploads folder', () => {
  assert.ok(resolveUpload(['evt-fyp-01', 'abc-123.jpg']));
  assert.equal(resolveUpload(['..', '.env']), null);
  assert.equal(resolveUpload(['evt-fyp-01', '..%2F.env']), null);
  assert.equal(resolveUpload(['evt', 'x.exe']), null);
  assert.equal(resolveUpload([]), null);
});

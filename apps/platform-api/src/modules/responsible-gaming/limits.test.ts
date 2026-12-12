import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canDeposit, canPlay } from './limits';

const zero = { deposited: { day: 0, week: 0, month: 0 }, lost: { day: 0, week: 0, month: 0 } };

test('deposit limit per period', () => {
  const u = { ...zero, deposited: { day: 9000, week: 9000, month: 9000 } };
  assert.deepEqual(canDeposit({ deposit: { day: 10000 } }, u, 2000), { ok: false, reason: 'deposit_limit', period: 'day' });
  assert.deepEqual(canDeposit({ deposit: { day: 10000 } }, u, 1000), { ok: true });
});

test('self-exclusion blocks deposits and play', () => {
  const l = { selfExcludedUntil: '2099-01-01T00:00:00Z' };
  assert.equal(canDeposit(l, zero, 1).ok, false);
  assert.equal(canPlay(l, zero).ok, false);
});

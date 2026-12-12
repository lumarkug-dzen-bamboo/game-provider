import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evaluate } from './rules';

test('clean deposit is allowed', () => {
  assert.equal(evaluate({ playerId: 'p', event: 'deposit', country: 'MX', ipCountry: 'MX', depositsLast24h: 1 }).action, 'allow');
});

test('withdrawal without turnover and without KYC is held or blocked', () => {
  const d = evaluate({ playerId: 'p', event: 'withdrawal', amountEur: 300000, lastDepositEur: 300000, wageredSinceLastDeposit: 1000, kycApproved: false });
  assert.deepEqual(d.hits.sort(), ['large_withdrawal_no_kyc', 'low_turnover_withdrawal']);
  assert.equal(d.action, 'block');
});

test('multi-account on bonus claim is flagged', () => {
  const d = evaluate({ playerId: 'p', event: 'bonus_claim', linkedAccounts: 2 });
  assert.equal(d.action, 'flag');
});

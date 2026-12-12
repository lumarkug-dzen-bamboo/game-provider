import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calculateCommission } from './commission';
import { applyBet, startWagering, type BonusTerms } from '../bonus/wagering';

test('CPA pays per qualified FTD', () => {
  const c = calculateCommission({ model: 'cpa', amount: 5000, minDeposit: 2000 }, { qualifiedFtds: 3, ngr: -100000, carryover: 0 });
  assert.equal(c.total, 15000);
});

test('revshare with negative carryover', () => {
  const deal = { model: 'revshare' as const, share: 0.3, negativeCarryover: true };
  const p1 = calculateCommission(deal, { qualifiedFtds: 0, ngr: -50000, carryover: 0 });
  assert.equal(p1.total, 0);
  assert.equal(p1.carryoverNext, -50000);
  const p2 = calculateCommission(deal, { qualifiedFtds: 0, ngr: 150000, carryover: p1.carryoverNext });
  assert.equal(p2.revshare, 30000);
});

test('hybrid adds CPA and revshare', () => {
  const c = calculateCommission({ model: 'hybrid', cpa: 2000, minDeposit: 1000, share: 0.2, negativeCarryover: false }, { qualifiedFtds: 2, ngr: 10000, carryover: 0 });
  assert.equal(c.total, 4000 + 2000);
});

test('wagering counts category contribution and max bet', () => {
  const t: BonusTerms = { amount: 1000, wagerMultiplier: 2, maxBet: 500, contribution: { slots: 1, live: 0.1 }, expiresAt: '2099-01-01T00:00:00Z' };
  let s = startWagering(t);
  s = applyBet(s, t, 400, 'live');
  assert.equal(s.wagered, 40);
  s = applyBet(s, t, 600, 'slots');
  assert.equal(s.violations, 1);
  for (let i = 0; i < 5; i++) s = applyBet(s, t, 400, 'slots');
  assert.equal(s.completed, true);
});

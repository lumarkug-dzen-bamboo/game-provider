import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PaymentRouter } from './payment-router';
import { CryptoPsp, type AddressScreening, type CryptoCustody } from './crypto';
import type { PaymentIntent, PspProvider, PspResult } from './psp';

const fake = (name: string, res: PspResult): PspProvider & { calls: number } => ({
  name, calls: 0, supports: () => true,
  async execute() { this.calls++; return res; },
});

const intent: PaymentIntent = { id: 'pi1', playerId: 'p1', direction: 'deposit', currency: 'MXN', amount: 10000, country: 'MX', method: 'card' };

test('cascade moves to next PSP on soft decline', async () => {
  const a = fake('a', { status: 'declined', retryable: true, reason: 'soft' });
  const b = fake('b', { status: 'approved', retryable: false });
  const out = await new PaymentRouter([a, b], [{ country: 'MX', cascade: ['a', 'b'] }]).route(intent);
  assert.equal(out.psp, 'b');
  assert.equal(out.attempts.length, 2);
});

test('cascade stops on hard decline', async () => {
  const a = fake('a', { status: 'declined', retryable: false, reason: 'stolen_card' });
  const b = fake('b', { status: 'approved', retryable: false });
  const out = await new PaymentRouter([a, b], [{ cascade: ['a', 'b'] }]).route(intent);
  assert.equal(out.result.status, 'declined');
  assert.equal(b.calls, 0);
});

test('no matching rule declines', async () => {
  const out = await new PaymentRouter([], [{ country: 'CA', cascade: ['x'] }]).route(intent);
  assert.equal(out.result.reason, 'no_route');
});

test('crypto withdrawal to a sanctioned address is blocked before payout', async () => {
  let paid = false;
  const custody: CryptoCustody = {
    name: 'test',
    depositAddress: async () => 'T-addr',
    payout: async () => { paid = true; return { status: 'pending', txHash: '0x1' }; },
  };
  const screening: AddressScreening = {
    screen: async (_n, addr) => addr === 'bad'
      ? { riskScore: 100, categories: ['sanctions'], decision: 'block' }
      : { riskScore: 1, categories: [], decision: 'allow' },
  };
  const psp = new CryptoPsp(custody, screening);
  const w = { ...intent, direction: 'withdrawal' as const, method: 'crypto', currency: 'USDT' as const };
  const blocked = await psp.execute({ ...w, destination: 'bad' });
  assert.equal(blocked.status, 'declined');
  assert.equal(paid, false);
  const ok = await psp.execute({ ...w, destination: 'good' });
  assert.equal(ok.status, 'pending');
  assert.equal(paid, true);
});

test('config routes: Canada Interac goes Gigadat then VoPay, USDT goes B2BINPAY then NOWPayments', async () => {
  const { loadRoutingRules } = await import('./routing-config');
  const { PROVIDERS } = await import('./payments.module');
  const { join } = await import('node:path');
  const router = new PaymentRouter(PROVIDERS(), loadRoutingRules(join(__dirname, '../../../../../config')));
  const interac = await router.route({ ...intent, country: 'CA', currency: 'CAD', method: 'interac' });
  assert.deepEqual(interac.attempts.map((a) => a.psp), ['gigadat', 'vopay']);
  const usdt = await router.route({ ...intent, country: 'CA', currency: 'USDT', method: 'crypto' });
  assert.deepEqual(usdt.attempts.map((a) => a.psp), ['b2binpay', 'nowpayments']);
  const cardMx = await router.route({ ...intent, country: 'MX', currency: 'MXN', method: 'card' });
  assert.equal(cardMx.result.reason, 'no_route');
});

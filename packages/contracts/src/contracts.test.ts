import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toMinor, formatMinor, resolveMarket, type JurisdictionConfig, type MarketConfig } from './index';

test('toMinor/formatMinor round-trip without floats', () => {
  assert.equal(toMinor('12.34', 'EUR'), 1234);
  assert.equal(toMinor('0.000001', 'USDT'), 1);
  assert.equal(toMinor('1500', 'CLP'), 1500);
  assert.equal(formatMinor(1234, 'EUR'), '12.34');
  assert.equal(formatMinor(5, 'USDC'), '0.000005');
  assert.throws(() => toMinor('1.001', 'EUR'));
});

const curacao = {
  code: 'curacao', status: 'active', blockedCountries: ['US'], blockedRegions: ['CA-ON', 'CA-AB'],
} as unknown as JurisdictionConfig;
const markets: MarketConfig[] = [
  { country: 'CA', jurisdiction: 'curacao', status: 'live', products: ['casino'], currencies: ['CAD'], languages: ['en', 'fr'] },
  { country: 'BR', jurisdiction: 'curacao', status: 'closed', products: [], currencies: [], languages: [] },
];

test('resolveMarket applies market, country and region rules', () => {
  assert.equal(resolveMarket('ca', 'QC', markets, [curacao]).allowed, true);
  assert.deepEqual(resolveMarket('CA', 'ON', markets, [curacao]), { allowed: false, reason: 'region_blocked' });
  assert.deepEqual(resolveMarket('BR', undefined, markets, [curacao]), { allowed: false, reason: 'market_closed' });
  assert.deepEqual(resolveMarket('DE', undefined, markets, [curacao]), { allowed: false, reason: 'no_market' });
});

test('licence mode: no real money before the licence unless config allows it', () => {
  const applying = { ...curacao, status: 'applying' } as JurisdictionConfig;
  const d = resolveMarket('CA', 'QC', markets, [applying]);
  assert.ok(d.allowed && d.mode === 'pre_licence' && d.realMoney === false);
  const allowed = resolveMarket('CA', 'QC', markets, [{ ...applying, preLicence: { realMoney: true } }]);
  assert.ok(allowed.allowed && allowed.realMoney === true);
  const licensed = resolveMarket('CA', 'QC', markets, [{ ...applying, status: 'active' }]);
  assert.ok(licensed.allowed && licensed.mode === 'licensed' && licensed.realMoney === true);
});

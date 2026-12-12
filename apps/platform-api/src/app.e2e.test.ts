import 'reflect-metadata';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { JurisdictionService } from './modules/compliance/jurisdiction.service';

test('app boots, loads config and enforces geo rules on registration', async () => {
  const app = await NestFactory.create(AppModule, { logger: false });
  await app.listen(0);
  const url = await app.getUrl();
  try {
    assert.equal((await fetch(`${url}/healthz`)).status, 200);
    const markets = await (await fetch(`${url}/v1/markets`)).json();
    assert.ok(markets.some((m: any) => m.country === 'CA'));

    // All markets are "planned" in config, so registration is closed everywhere for now.
    const res = await fetch(`${url}/v1/players/register`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'cf-ipcountry': 'MX' },
      body: JSON.stringify({ email: 'a@b.c', password: 'x', currency: 'MXN' }),
    });
    assert.equal(res.status, 403);
    assert.equal((await res.json()).reason, 'market_closed');

    const j = app.get(JurisdictionService);
    assert.equal(j.get('curacao')?.crypto.segregatedWallets, true);
    assert.equal(j.resolve('CA', 'ON').allowed, false);
    assert.deepEqual(j.resolve('UZ'), { allowed: false, reason: 'market_closed' });
    assert.deepEqual(j.resolve('KG'), { allowed: false, reason: 'market_closed' });
    // Licence is still being applied for: Canada is open, but without real money.
    const ca = j.resolve('CA', 'QC');
    assert.ok(ca.allowed && ca.mode === 'pre_licence' && ca.realMoney === false);
  } finally {
    await app.close();
  }
});

test('registration succeeds in a live market and publishes player.registered', async () => {
  const { mkdtempSync, mkdirSync, writeFileSync, readFileSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const dir = mkdtempSync(join(tmpdir(), 'cfg-'));
  mkdirSync(join(dir, 'jurisdictions'));
  mkdirSync(join(dir, 'markets'));
  mkdirSync(join(dir, 'payments'));
  const repoCfg = join(__dirname, '../../../config');
  const curacao = JSON.parse(readFileSync(join(repoCfg, 'jurisdictions/curacao.json'), 'utf8'));
  writeFileSync(join(dir, 'jurisdictions/curacao.json'), JSON.stringify({ ...curacao, status: 'active' }));
  writeFileSync(join(dir, 'markets/markets.json'), JSON.stringify([
    { country: 'MX', jurisdiction: 'curacao', status: 'live', products: ['casino'], currencies: ['MXN', 'USDT'], languages: ['es'] },
  ]));
  writeFileSync(join(dir, 'payments/routing.json'), readFileSync(join(repoCfg, 'payments/routing.json')));
  process.env.CONFIG_DIR = dir;
  const { EventBus } = await import('./common/event-bus');
  const app = await NestFactory.create(AppModule, { logger: false });
  const seen: string[] = [];
  app.get(EventBus).subscribe('player.registered', (e) => { seen.push(e.payload.playerId); });
  await app.listen(0);
  try {
    const res = await fetch(`${await app.getUrl()}/v1/players/register`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'cf-ipcountry': 'MX' },
      body: JSON.stringify({ email: 'Player@Example.com', password: 'x', currency: 'USDT' }),
    });
    assert.equal(res.status, 201);
    const p = await res.json();
    assert.equal(p.jurisdiction, 'curacao');
    assert.equal(p.email, 'player@example.com');
    assert.deepEqual(seen, [p.id]);
  } finally {
    await app.close();
    delete process.env.CONFIG_DIR;
  }
});

import { Injectable } from '@nestjs/common';
import type { Currency } from '@casino/contracts';

export interface WalletBalance { currency: Currency; real: number; bonus: number }

/**
 * Client for the Go wallet service (services/wallet). All money movement in
 * the platform goes through here; modules never touch balances directly.
 */
@Injectable()
export class WalletClient {
  constructor(private readonly baseUrl = process.env.WALLET_URL ?? 'http://localhost:8081') {}

  balance(playerId: string, currency: Currency): Promise<WalletBalance> {
    return this.call('GET', `/v1/players/${encodeURIComponent(playerId)}/balances/${currency}`);
  }

  deposit(key: string, playerId: string, psp: string, currency: Currency, amount: number) {
    return this.call('POST', '/v1/deposits', { idempotency_key: key, player_id: playerId, psp, currency, amount });
  }

  withdraw(key: string, playerId: string, psp: string, currency: Currency, amount: number) {
    return this.call('POST', '/v1/withdrawals', { idempotency_key: key, player_id: playerId, psp, currency, amount });
  }

  grantBonus(key: string, playerId: string, currency: Currency, amount: number) {
    return this.call('POST', '/v1/bonuses', { idempotency_key: key, player_id: playerId, currency, amount });
  }

  private async call<T>(method: string, path: string, body?: unknown): Promise<T> {
    const res = await fetch(this.baseUrl + path, {
      method,
      headers: { 'content-type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!res.ok) throw new Error(`wallet ${method} ${path}: ${res.status} ${await res.text()}`);
    return (await res.json()) as T;
  }
}

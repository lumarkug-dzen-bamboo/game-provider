import { ConflictException, Injectable } from '@nestjs/common';
import type { Currency, MarketConfig } from '@casino/contracts';
import { EventBus } from '../../common/event-bus';
import { newId, now } from '../../common/ids';

export interface Player {
  id: string;
  email: string;
  country: string;
  currency: Currency;
  jurisdiction: string;
  status: 'active' | 'self_excluded' | 'blocked';
  kycStatus: 'none' | 'pending' | 'approved' | 'rejected';
  vipLevel: number;
  affiliateClickId?: string;
  createdAt: string;
}

export interface RegisterInput {
  email: string;
  password: string;
  currency: Currency;
  affiliateClickId?: string;
  deviceId?: string;
  ip?: string;
}

/**
 * Player accounts. Storage is in-memory for now; the PostgreSQL repository,
 * password hashing (argon2id), 2FA and sessions are next in stage 1.
 */
@Injectable()
export class AccountsService {
  private readonly players = new Map<string, Player>();

  constructor(private readonly bus: EventBus) {}

  async register(input: RegisterInput, market: MarketConfig, jurisdiction: string): Promise<Player> {
    if ([...this.players.values()].some((p) => p.email === input.email.toLowerCase())) {
      throw new ConflictException({ error: 'email_taken' });
    }
    if (!market.currencies.includes(input.currency)) {
      throw new ConflictException({ error: 'currency_not_available', allowed: market.currencies });
    }
    const player: Player = {
      id: newId('pl'),
      email: input.email.toLowerCase(),
      country: market.country,
      currency: input.currency,
      jurisdiction,
      status: 'active',
      kycStatus: 'none',
      vipLevel: 0,
      affiliateClickId: input.affiliateClickId,
      createdAt: now(),
    };
    this.players.set(player.id, player);
    await this.bus.publish({
      id: newId('ev'), type: 'player.registered', occurredAt: now(), jurisdiction,
      payload: { playerId: player.id, country: player.country, currency: player.currency, affiliateClickId: input.affiliateClickId, deviceId: input.deviceId, ip: input.ip },
    });
    return player;
  }

  get(id: string): Player | undefined {
    return this.players.get(id);
  }

  update(id: string, patch: Partial<Player>): Player | undefined {
    const p = this.players.get(id);
    if (!p) return undefined;
    const next = { ...p, ...patch };
    this.players.set(id, next);
    return next;
  }
}

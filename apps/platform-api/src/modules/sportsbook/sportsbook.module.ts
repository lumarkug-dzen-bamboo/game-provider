import { Module } from '@nestjs/common';

/**
 * Sportsbook placeholder. Sports betting comes later through an external
 * provider (iframe/SDK front + seamless wallet), not an in-house trading
 * engine. What is already prepared:
 * - MarketConfig.products: a market opens 'sportsbook' by config.
 * - Money flows like casino: the provider calls a game-gateway adapter
 *   (bet / settle / cancel / cash-out), the wallet books it with the
 *   provider's ticket id as idempotency key.
 * - Bonus, risk and RG consume the same bus events, with product = sportsbook.
 */
export interface SportsbookLaunch {
  playerId: string;
  sessionId: string;
  currency: string;
  language: string;
  country: string;
}

export interface SportsbookProvider {
  readonly name: string;
  /** Returns the URL or token the front-end needs to render the sportsbook. */
  launch(req: SportsbookLaunch): Promise<{ url: string } | { token: string }>;
}

@Module({})
export class SportsbookModule {}

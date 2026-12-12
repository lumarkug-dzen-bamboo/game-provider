import { Module } from '@nestjs/common';

/**
 * Bonuses and promo: welcome packages, wagering, free spins (via aggregator),
 * cashback, promo codes, tournaments. Grants go through WalletClient.grantBonus;
 * wagering progress is updated from game.bet_placed events (see wagering.ts).
 */
@Module({})
export class BonusModule {}

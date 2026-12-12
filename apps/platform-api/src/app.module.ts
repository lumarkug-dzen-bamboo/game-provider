import { Controller, Get, Module } from '@nestjs/common';
import { CommonModule } from './common/common.module';
import { ComplianceModule } from './modules/compliance/compliance.module';
import { AccountsModule } from './modules/accounts/accounts.module';
import { KycModule } from './modules/kyc/kyc.module';
import { GamesModule } from './modules/games/games.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { BonusModule } from './modules/bonus/bonus.module';
import { AffiliatesModule } from './modules/affiliates/affiliates.module';
import { RiskModule } from './modules/risk/risk.module';
import { ResponsibleGamingModule } from './modules/responsible-gaming/responsible-gaming.module';
import { SupportModule } from './modules/support/support.module';
import { BackofficeModule } from './modules/backoffice/backoffice.module';
import { SportsbookModule } from './modules/sportsbook/sportsbook.module';

@Controller()
class HealthController {
  @Get('healthz')
  health() {
    return { ok: true };
  }
}

@Module({
  imports: [
    CommonModule,
    ComplianceModule,
    AccountsModule,
    KycModule,
    GamesModule,
    PaymentsModule,
    BonusModule,
    AffiliatesModule,
    RiskModule,
    ResponsibleGamingModule,
    SupportModule,
    BackofficeModule,
    SportsbookModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}

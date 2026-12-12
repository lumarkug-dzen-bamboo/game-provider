import { Controller, Get, Global, Module } from '@nestjs/common';
import { JurisdictionService } from './jurisdiction.service';
import { GeoGuard, RealMoneyGuard } from './geo.guard';

@Controller('v1/markets')
class MarketsController {
  constructor(private readonly j: JurisdictionService) {}
  @Get()
  list() {
    return this.j.listMarkets();
  }
}

@Global()
@Module({
  controllers: [MarketsController],
  providers: [{ provide: JurisdictionService, useFactory: () => new JurisdictionService() }, GeoGuard, RealMoneyGuard],
  exports: [JurisdictionService, GeoGuard, RealMoneyGuard],
})
export class ComplianceModule {}

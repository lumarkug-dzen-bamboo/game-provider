import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { JurisdictionService } from './jurisdiction.service';

/**
 * Blocks requests from countries/regions not allowed by any active licence.
 * Country/region come from the edge (Cloudflare CF-IPCountry / a GeoIP lookup);
 * VPN/proxy detection is added by the risk module.
 */
@Injectable()
export class GeoGuard implements CanActivate {
  constructor(private readonly jurisdictions: JurisdictionService) {}

  canActivate(ctx: ExecutionContext): boolean {
    const req = ctx.switchToHttp().getRequest();
    const country = String(req.headers['cf-ipcountry'] ?? req.headers['x-geo-country'] ?? '');
    const region = req.headers['x-geo-region'] ? String(req.headers['x-geo-region']) : undefined;
    const decision = this.jurisdictions.resolve(country, region);
    if (!decision.allowed) throw new ForbiddenException({ error: 'geo_blocked', reason: decision.reason });
    req.market = decision.market;
    req.jurisdiction = decision.jurisdiction;
    req.operatingMode = decision.mode;
    req.realMoney = decision.realMoney;
    return true;
  }
}

/**
 * Put after GeoGuard on every real-money endpoint (cashier, real-mode game
 * launch). Before the licence is granted the platform runs registration, KYC
 * and demo play only, unless the jurisdiction config sets preLicence.realMoney.
 */
@Injectable()
export class RealMoneyGuard implements CanActivate {
  canActivate(ctx: ExecutionContext): boolean {
    const req = ctx.switchToHttp().getRequest();
    if (req.realMoney !== true) {
      throw new ForbiddenException({ error: 'real_money_disabled', mode: req.operatingMode ?? 'unknown' });
    }
    return true;
  }
}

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
    return true;
  }
}

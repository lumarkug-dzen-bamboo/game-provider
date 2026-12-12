import { Injectable, OnModuleInit } from '@nestjs/common';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { resolveMarket, type GeoDecision, type JurisdictionConfig, type MarketConfig } from '@casino/contracts';

/** Loads licence and market rules from /config. Nothing compliance-related is hard-coded. */
@Injectable()
export class JurisdictionService implements OnModuleInit {
  private jurisdictions: JurisdictionConfig[] = [];
  private markets: MarketConfig[] = [];

  constructor(private readonly configDir = process.env.CONFIG_DIR ?? join(__dirname, '../../../../../config')) {}

  onModuleInit() {
    const jDir = join(this.configDir, 'jurisdictions');
    this.jurisdictions = readdirSync(jDir)
      .filter((f) => f.endsWith('.json'))
      .map((f) => JSON.parse(readFileSync(join(jDir, f), 'utf8')) as JurisdictionConfig);
    this.markets = JSON.parse(readFileSync(join(this.configDir, 'markets/markets.json'), 'utf8')) as MarketConfig[];
  }

  resolve(country: string, region?: string): GeoDecision {
    return resolveMarket(country, region, this.markets, this.jurisdictions);
  }

  get(code: string): JurisdictionConfig | undefined {
    return this.jurisdictions.find((j) => j.code === code);
  }

  listMarkets(): MarketConfig[] {
    return this.markets;
  }
}

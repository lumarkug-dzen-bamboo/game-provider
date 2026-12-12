import type { Currency } from './money';

/**
 * A licence regime. The platform never hard-codes compliance rules: KYC
 * thresholds, responsible-gaming limits, blocked countries and reporting all
 * come from this config. One platform can run several licences at once
 * (e.g. Curaçao for international traffic, a Nigerian state licence for NG).
 */
export interface JurisdictionConfig {
  code: string; // e.g. "curacao"
  name: string;
  status: 'active' | 'applying' | 'planned';
  regulator: string;
  licenceNumber?: string;
  /** Legal entity that holds the licence and owns the player liabilities. */
  legalEntity: string;
  /** ISO 3166-1 alpha-2 countries where play is not allowed under this licence. */
  blockedCountries: string[];
  /** ISO 3166-2 subdivisions blocked even if the country is allowed (e.g. CA-ON). */
  blockedRegions: string[];
  kyc: {
    /** Full KYC required before the first withdrawal. */
    beforeFirstWithdrawal: boolean;
    /** Full KYC once lifetime deposits exceed this amount (EUR minor units). */
    lifetimeDepositThresholdEur: number;
    sanctionsAndPepScreening: boolean;
    minimumAge: number;
  };
  responsibleGaming: {
    depositLimitsMandatory: boolean;
    selfExclusion: boolean;
    realityCheckMinutes?: number;
    /** National self-exclusion register to query, if any. */
    nationalRegister?: string;
  };
  crypto: {
    enabled: boolean;
    allowedCurrencies: Currency[];
    /** Player crypto funds held in wallets separate from operating funds. */
    segregatedWallets: boolean;
    /** Screen every deposit/withdrawal address (Chainalysis, Elliptic, ...). */
    addressScreening: boolean;
  };
  reporting: { regulatorReports: string[] };
}

/** A market is a country (or country minus regions) served under one jurisdiction. */
export interface MarketConfig {
  country: string; // ISO 3166-1 alpha-2
  jurisdiction: string; // JurisdictionConfig.code
  status: 'live' | 'test' | 'planned' | 'closed';
  currencies: Currency[];
  languages: string[];
  note?: string;
}

export type GeoDecision =
  | { allowed: true; jurisdiction: string; market: MarketConfig }
  | { allowed: false; reason: 'no_market' | 'market_closed' | 'country_blocked' | 'region_blocked' | 'jurisdiction_inactive' };

export function resolveMarket(
  country: string,
  region: string | undefined,
  markets: MarketConfig[],
  jurisdictions: JurisdictionConfig[],
): GeoDecision {
  const cc = country.toUpperCase();
  const market = markets.find((m) => m.country === cc);
  if (!market) return { allowed: false, reason: 'no_market' };
  if (market.status === 'closed' || market.status === 'planned') return { allowed: false, reason: 'market_closed' };
  const j = jurisdictions.find((x) => x.code === market.jurisdiction);
  if (!j || j.status === 'planned') return { allowed: false, reason: 'jurisdiction_inactive' };
  if (j.blockedCountries.includes(cc)) return { allowed: false, reason: 'country_blocked' };
  if (region && j.blockedRegions.includes(`${cc}-${region.toUpperCase()}`)) return { allowed: false, reason: 'region_blocked' };
  return { allowed: true, jurisdiction: j.code, market };
}

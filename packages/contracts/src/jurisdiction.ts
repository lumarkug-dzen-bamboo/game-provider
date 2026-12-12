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
  /**
   * What the platform may do while status is "applying" (licence not yet
   * granted). Default: no real money; registration, KYC and demo play only.
   */
  preLicence?: { realMoney: boolean };
}

export type Product = 'casino' | 'sportsbook';

/** A market is a country (or country minus regions) served under one jurisdiction. */
export interface MarketConfig {
  country: string; // ISO 3166-1 alpha-2
  jurisdiction: string; // JurisdictionConfig.code
  status: 'live' | 'test' | 'planned' | 'closed';
  /** Products open in this market. Sportsbook comes later via a provider. */
  products: Product[];
  currencies: Currency[];
  languages: string[];
  note?: string;
}

/**
 * Operating mode of a licence. "licensed" = real-money play. "pre_licence" =
 * the licence is being applied for: real money only if the config allows it.
 */
export type OperatingMode = 'licensed' | 'pre_licence';

export function operatingMode(j: JurisdictionConfig): OperatingMode {
  return j.status === 'active' ? 'licensed' : 'pre_licence';
}

export function realMoneyAllowed(j: JurisdictionConfig): boolean {
  return operatingMode(j) === 'licensed' || j.preLicence?.realMoney === true;
}

export type GeoDecision =
  | { allowed: true; jurisdiction: string; market: MarketConfig; mode: OperatingMode; realMoney: boolean }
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
  return { allowed: true, jurisdiction: j.code, market, mode: operatingMode(j), realMoney: realMoneyAllowed(j) };
}

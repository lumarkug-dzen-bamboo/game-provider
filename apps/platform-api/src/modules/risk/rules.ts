/**
 * Rule-based risk engine. Each rule returns a score contribution; the total
 * score maps to an action. Rules are data, tuned from the back office; ML
 * scoring and vendors (SEON, Fingerprint) feed extra signals later.
 */
export interface RiskContext {
  playerId: string;
  event: 'registration' | 'login' | 'deposit' | 'withdrawal' | 'bonus_claim';
  ip?: string;
  deviceId?: string;
  country?: string;
  ipCountry?: string;
  amountEur?: number; // minor units
  /** Other player ids seen on the same device / IP / payment instrument. */
  linkedAccounts?: number;
  depositsLast24h?: number;
  wageredSinceLastDeposit?: number; // minor units, EUR
  lastDepositEur?: number;
  kycApproved?: boolean;
  vpnOrProxy?: boolean;
}

export interface RiskRule {
  id: string;
  events: RiskContext['event'][];
  score: number;
  test(c: RiskContext): boolean;
}

export type RiskAction = 'allow' | 'flag' | 'hold_withdrawals' | 'block';

export interface RiskDecision {
  score: number;
  action: RiskAction;
  hits: string[];
}

export const DEFAULT_RULES: RiskRule[] = [
  { id: 'multi_account', events: ['registration', 'login', 'bonus_claim'], score: 40, test: (c) => (c.linkedAccounts ?? 0) > 0 },
  { id: 'geo_mismatch', events: ['registration', 'deposit', 'withdrawal'], score: 20, test: (c) => !!c.country && !!c.ipCountry && c.country !== c.ipCountry },
  { id: 'vpn_proxy', events: ['registration', 'login', 'deposit'], score: 25, test: (c) => !!c.vpnOrProxy },
  { id: 'deposit_velocity', events: ['deposit'], score: 20, test: (c) => (c.depositsLast24h ?? 0) >= 10 },
  // Withdraw without playing through the deposit: classic laundering / chargeback pattern.
  { id: 'low_turnover_withdrawal', events: ['withdrawal'], score: 35, test: (c) => (c.lastDepositEur ?? 0) > 0 && (c.wageredSinceLastDeposit ?? 0) < (c.lastDepositEur ?? 0) },
  { id: 'large_withdrawal_no_kyc', events: ['withdrawal'], score: 50, test: (c) => !c.kycApproved && (c.amountEur ?? 0) >= 200000 },
];

export const DEFAULT_THRESHOLDS: [number, RiskAction][] = [
  [80, 'block'],
  [50, 'hold_withdrawals'],
  [25, 'flag'],
];

export function evaluate(ctx: RiskContext, rules = DEFAULT_RULES, thresholds = DEFAULT_THRESHOLDS): RiskDecision {
  const hits = rules.filter((r) => r.events.includes(ctx.event) && r.test(ctx));
  const score = hits.reduce((s, r) => s + r.score, 0);
  const action = thresholds.find(([min]) => score >= min)?.[1] ?? 'allow';
  return { score, action, hits: hits.map((r) => r.id) };
}

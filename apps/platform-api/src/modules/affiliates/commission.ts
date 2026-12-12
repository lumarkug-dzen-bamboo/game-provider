/**
 * Affiliate commission models. Amounts in minor units of the reporting
 * currency. NGR = GGR - bonuses - payment fees - taxes (definition is set per
 * deal and must match the affiliate contract).
 */
export type Deal =
  | { model: 'cpa'; amount: number; minDeposit: number; baselineWagered?: number }
  | { model: 'revshare'; share: number; negativeCarryover: boolean }
  | { model: 'hybrid'; cpa: number; minDeposit: number; share: number; negativeCarryover: boolean };

export interface PeriodStats {
  /** Qualified new depositors (first deposit >= minDeposit) this period. */
  qualifiedFtds: number;
  ngr: number;
  /** Negative balance carried from previous periods (<= 0). */
  carryover: number;
}

export interface Commission {
  cpa: number;
  revshare: number;
  total: number;
  carryoverNext: number;
}

export function calculateCommission(deal: Deal, s: PeriodStats): Commission {
  const cpa = deal.model === 'revshare' ? 0 : s.qualifiedFtds * (deal.model === 'cpa' ? deal.amount : deal.cpa);
  let revshare = 0;
  let carryoverNext = 0;
  if (deal.model !== 'cpa') {
    const base = deal.negativeCarryover ? s.ngr + s.carryover : s.ngr;
    if (base > 0) revshare = Math.floor(base * deal.share);
    else if (deal.negativeCarryover) carryoverNext = base;
  }
  return { cpa, revshare, total: cpa + revshare, carryoverNext };
}

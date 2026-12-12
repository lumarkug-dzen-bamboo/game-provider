/**
 * Wagering (rollover) tracking. Each game category contributes a share of the
 * bet towards the requirement (e.g. slots 100%, live 10%).
 */
export interface BonusTerms {
  amount: number; // bonus amount, minor units
  wagerMultiplier: number; // e.g. 35 => 35x bonus
  maxBet: number; // minor units; bets above this break the terms
  contribution: Record<string, number>; // category -> 0..1
  expiresAt: string;
}

export interface WageringState {
  required: number;
  wagered: number;
  violations: number;
  completed: boolean;
}

export function startWagering(t: BonusTerms): WageringState {
  return { required: t.amount * t.wagerMultiplier, wagered: 0, violations: 0, completed: false };
}

export function applyBet(s: WageringState, t: BonusTerms, bet: number, category: string, at = new Date()): WageringState {
  if (s.completed || at > new Date(t.expiresAt)) return s;
  if (bet > t.maxBet) return { ...s, violations: s.violations + 1 };
  const wagered = s.wagered + Math.floor(bet * (t.contribution[category] ?? 0));
  return { ...s, wagered, completed: wagered >= s.required };
}

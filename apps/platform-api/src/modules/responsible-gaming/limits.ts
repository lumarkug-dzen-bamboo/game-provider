/**
 * Responsible gaming checks. Which limits are mandatory, reality-check
 * intervals and national self-exclusion registers come from the jurisdiction
 * config. Limit decreases apply immediately; increases after a cooling-off.
 */
export type Period = 'day' | 'week' | 'month';

export interface PlayerLimits {
  deposit?: Partial<Record<Period, number>>;
  loss?: Partial<Record<Period, number>>;
  sessionMinutes?: number;
  selfExcludedUntil?: string; // ISO; "permanent" handled as far-future date
  coolingOffUntil?: string;
}

export interface Usage {
  deposited: Record<Period, number>;
  lost: Record<Period, number>;
}

export type RgDecision = { ok: true } | { ok: false; reason: 'self_excluded' | 'cooling_off' | 'deposit_limit' | 'loss_limit'; period?: Period };

const PERIODS: Period[] = ['day', 'week', 'month'];

export function canDeposit(l: PlayerLimits, u: Usage, amount: number, at = new Date()): RgDecision {
  if (l.selfExcludedUntil && new Date(l.selfExcludedUntil) > at) return { ok: false, reason: 'self_excluded' };
  if (l.coolingOffUntil && new Date(l.coolingOffUntil) > at) return { ok: false, reason: 'cooling_off' };
  for (const p of PERIODS) {
    const lim = l.deposit?.[p];
    if (lim !== undefined && u.deposited[p] + amount > lim) return { ok: false, reason: 'deposit_limit', period: p };
  }
  return { ok: true };
}

export function canPlay(l: PlayerLimits, u: Usage, at = new Date()): RgDecision {
  if (l.selfExcludedUntil && new Date(l.selfExcludedUntil) > at) return { ok: false, reason: 'self_excluded' };
  if (l.coolingOffUntil && new Date(l.coolingOffUntil) > at) return { ok: false, reason: 'cooling_off' };
  for (const p of PERIODS) {
    const lim = l.loss?.[p];
    if (lim !== undefined && u.lost[p] >= lim) return { ok: false, reason: 'loss_limit', period: p };
  }
  return { ok: true };
}

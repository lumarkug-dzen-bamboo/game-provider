import type { Currency } from './money';

/**
 * Domain events published on the bus (NATS JetStream or Kafka).
 * Risk, affiliates, CRM and analytics consume these instead of calling the
 * wallet, so they can be replaced or added without touching the core.
 */
interface Base<T extends string, P> {
  id: string;
  type: T;
  occurredAt: string; // ISO 8601
  /** Licence under which the action happened. */
  jurisdiction: string;
  payload: P;
}

export type PlayerRegistered = Base<'player.registered', {
  playerId: string; country: string; currency: Currency; affiliateClickId?: string; deviceId?: string; ip?: string;
}>;
export type PlayerLoggedIn = Base<'player.logged_in', { playerId: string; ip: string; deviceId?: string }>;
export type DepositCompleted = Base<'payment.deposit_completed', {
  playerId: string; amount: number; currency: Currency; psp: string; method: string; first: boolean;
}>;
export type WithdrawalRequested = Base<'payment.withdrawal_requested', {
  playerId: string; amount: number; currency: Currency; psp: string; destination: string;
}>;
export type BetPlaced = Base<'game.bet_placed', {
  playerId: string; amount: number; currency: Currency; gameId: string; roundId: string; aggregator: string; bonusPart: number;
}>;
export type WinPaid = Base<'game.win_paid', {
  playerId: string; amount: number; currency: Currency; gameId: string; roundId: string; aggregator: string;
}>;
export type BonusGranted = Base<'bonus.granted', { playerId: string; bonusId: string; amount: number; currency: Currency; wager: number }>;
export type KycStatusChanged = Base<'kyc.status_changed', { playerId: string; status: 'pending' | 'approved' | 'rejected'; provider: string }>;
export type RiskAlertRaised = Base<'risk.alert_raised', { playerId: string; rule: string; score: number; action: 'flag' | 'hold_withdrawals' | 'block' }>;

export type PlatformEvent =
  | PlayerRegistered
  | PlayerLoggedIn
  | DepositCompleted
  | WithdrawalRequested
  | BetPlaced
  | WinPaid
  | BonusGranted
  | KycStatusChanged
  | RiskAlertRaised;

export type EventType = PlatformEvent['type'];
export type EventOf<T extends EventType> = Extract<PlatformEvent, { type: T }>;

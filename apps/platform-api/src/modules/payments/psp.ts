import type { Currency } from '@casino/contracts';

export type PaymentDirection = 'deposit' | 'withdrawal';

export interface PaymentIntent {
  id: string;
  playerId: string;
  direction: PaymentDirection;
  currency: Currency;
  amount: number; // minor units
  country: string;
  method: string; // card, bank_transfer, spei, pix, crypto, ...
  destination?: string; // payout address / IBAN for withdrawals
}

export interface PspResult {
  status: 'pending' | 'redirect' | 'approved' | 'declined' | 'error';
  pspReference?: string;
  redirectUrl?: string;
  /** Soft declines and technical errors may cascade to the next PSP; hard declines must not. */
  retryable: boolean;
  reason?: string;
}

/** Port for payment service providers and orchestrators. */
export interface PspProvider {
  readonly name: string;
  supports(intent: PaymentIntent): boolean;
  execute(intent: PaymentIntent): Promise<PspResult>;
}

import type { Currency } from '@casino/contracts';
import type { PaymentIntent, PspProvider, PspResult } from './psp';

export type Network = 'TRON' | 'ETHEREUM' | 'POLYGON' | 'BSC' | 'SOLANA';

export interface ScreeningResult {
  riskScore: number; // 0..100
  categories: string[]; // sanctions, mixer, darknet, ...
  decision: 'allow' | 'review' | 'block';
}

/** Blockchain analytics (Chainalysis, Elliptic, ...). Mandatory under Curaçao from 2027-06. */
export interface AddressScreening {
  screen(network: Network, address: string, currency: Currency): Promise<ScreeningResult>;
}

/** Custody / processing for USDT and USDC with segregated player-funds wallets. */
export interface CryptoCustody {
  readonly name: string;
  depositAddress(playerId: string, network: Network, currency: Currency): Promise<string>;
  /** Pays out from the segregated player-funds wallet. */
  payout(intentId: string, network: Network, currency: Currency, amount: number, address: string): Promise<{ txHash?: string; status: 'pending' | 'failed' }>;
}

/**
 * Crypto gateway as a PSP: every withdrawal address is screened before payout,
 * and deposits are screened by the webhook handler before crediting the wallet.
 */
export class CryptoPsp implements PspProvider {
  readonly name = 'crypto';

  constructor(
    private readonly custody: CryptoCustody,
    private readonly screening: AddressScreening,
    private readonly network: Network = 'TRON',
  ) {}

  supports(i: PaymentIntent): boolean {
    return i.method === 'crypto' && (i.currency === 'USDT' || i.currency === 'USDC');
  }

  async execute(i: PaymentIntent): Promise<PspResult> {
    if (i.direction === 'deposit') {
      const address = await this.custody.depositAddress(i.playerId, this.network, i.currency);
      return { status: 'pending', pspReference: address, retryable: false };
    }
    if (!i.destination) return { status: 'declined', retryable: false, reason: 'no_destination' };
    const s = await this.screening.screen(this.network, i.destination, i.currency);
    if (s.decision !== 'allow') {
      return { status: 'declined', retryable: false, reason: `address_${s.decision}:${s.categories.join(',')}` };
    }
    const out = await this.custody.payout(i.id, this.network, i.currency, i.amount, i.destination);
    return out.status === 'pending'
      ? { status: 'pending', pspReference: out.txHash, retryable: false }
      : { status: 'error', retryable: false, reason: 'payout_failed' };
  }
}

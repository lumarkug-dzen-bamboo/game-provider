import type { PaymentIntent, PspProvider, PspResult } from '../psp';

/**
 * Base for providers whose contract is not signed yet. The adapter declares
 * what it supports so routing can be configured and tested now; execute()
 * answers "not integrated" until the sandbox API is wired in.
 */
export abstract class PendingProvider implements PspProvider {
  abstract readonly name: string;
  protected abstract readonly methods: string[];
  protected abstract readonly currencies: string[];
  protected readonly countries?: string[];

  supports(i: PaymentIntent): boolean {
    return (
      this.methods.includes(i.method) &&
      this.currencies.includes(i.currency) &&
      (!this.countries || this.countries.includes(i.country))
    );
  }

  async execute(_i: PaymentIntent): Promise<PspResult> {
    return { status: 'error', retryable: true, reason: `${this.name}_not_integrated` };
  }
}

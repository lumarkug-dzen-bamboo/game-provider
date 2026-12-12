import { PendingProvider } from './stub';

/**
 * Stablecoin gateways. B2BINPAY is the main one (built-in AML monitoring),
 * NOWPayments the reserve. Our own address screening (AddressScreening port)
 * and segregated player-funds accounting apply on top of either.
 */
export class B2BinPayProvider extends PendingProvider {
  readonly name = 'b2binpay';
  protected readonly methods = ['crypto'];
  protected readonly currencies = ['USDT', 'USDC'];
}

export class NowPaymentsProvider extends PendingProvider {
  readonly name = 'nowpayments';
  protected readonly methods = ['crypto'];
  protected readonly currencies = ['USDT', 'USDC'];
}

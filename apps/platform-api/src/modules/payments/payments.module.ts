import { Module } from '@nestjs/common';
import { PaymentRouter } from './payment-router';
import { loadRoutingRules } from './routing-config';
import { GigadatProvider, VoPayProvider } from './providers/interac';
import { B2BinPayProvider, NowPaymentsProvider } from './providers/crypto-gateways';

/**
 * Payments: PSP port, cascade routing, deposits, withdrawal approval queue,
 * reconciliation.
 *
 * First wave (Canada): Interac via Gigadat, then VoPay; USDT/USDC via
 * B2BINPAY, then NOWPayments. Rules live in config/payments/routing.json.
 * Cards and e-wallets are stage 2.
 *
 * Flow: intent -> RealMoneyGuard (licence mode) -> risk + RG checks -> router
 * -> PSP webhook -> wallet.deposit (idempotency key = PSP reference) ->
 * payment.deposit_completed event.
 */
export const PROVIDERS = () => [new GigadatProvider(), new VoPayProvider(), new B2BinPayProvider(), new NowPaymentsProvider()];

@Module({
  providers: [{ provide: PaymentRouter, useFactory: () => new PaymentRouter(PROVIDERS(), loadRoutingRules()) }],
  exports: [PaymentRouter],
})
export class PaymentsModule {}

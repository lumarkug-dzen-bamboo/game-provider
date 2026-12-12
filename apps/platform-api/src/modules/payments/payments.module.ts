import { Module } from '@nestjs/common';
import { PaymentRouter } from './payment-router';

/**
 * Payments: PSP port, cascade routing, deposits, withdrawal approval queue,
 * reconciliation. Routing rules will move to config/back office; PSP adapters
 * are added once contracts are signed (orchestrator, cards, local methods,
 * crypto custody + blockchain analytics).
 *
 * Flow: intent -> risk + RG checks -> router -> PSP webhook -> wallet.deposit
 * (idempotency key = PSP reference) -> payment.deposit_completed event.
 */
@Module({
  providers: [{ provide: PaymentRouter, useFactory: () => new PaymentRouter([], []) }],
  exports: [PaymentRouter],
})
export class PaymentsModule {}

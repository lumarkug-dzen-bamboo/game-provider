import { Global, Module } from '@nestjs/common';
import { EventBus, InMemoryEventBus } from './event-bus';
import { WalletClient } from './wallet.client';

@Global()
@Module({
  providers: [{ provide: EventBus, useClass: InMemoryEventBus }, { provide: WalletClient, useFactory: () => new WalletClient() }],
  exports: [EventBus, WalletClient],
})
export class CommonModule {}

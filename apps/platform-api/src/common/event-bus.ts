import { Injectable, Logger } from '@nestjs/common';
import type { EventOf, EventType, PlatformEvent } from '@casino/contracts';

type Handler<T extends EventType> = (e: EventOf<T>) => Promise<void> | void;

/**
 * Event bus port. Production adapter: NATS JetStream or Kafka (outbox pattern
 * from the modules' DB transactions). The in-memory adapter is for dev/tests.
 */
export abstract class EventBus {
  abstract publish(event: PlatformEvent): Promise<void>;
  abstract subscribe<T extends EventType>(type: T, handler: Handler<T>): void;
}

@Injectable()
export class InMemoryEventBus extends EventBus {
  private readonly log = new Logger('EventBus');
  private readonly handlers = new Map<EventType, Handler<any>[]>();

  async publish(event: PlatformEvent): Promise<void> {
    for (const h of this.handlers.get(event.type) ?? []) {
      try {
        await h(event);
      } catch (err) {
        this.log.error(`handler failed for ${event.type}: ${String(err)}`);
      }
    }
  }

  subscribe<T extends EventType>(type: T, handler: Handler<T>): void {
    this.handlers.set(type, [...(this.handlers.get(type) ?? []), handler]);
  }
}

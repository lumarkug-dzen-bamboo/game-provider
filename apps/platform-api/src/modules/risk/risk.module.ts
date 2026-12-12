import { Module } from '@nestjs/common';
import { EventBus } from '../../common/event-bus';
import { newId, now } from '../../common/ids';
import { evaluate } from './rules';

/**
 * Risk and fraud: consumes bus events, scores them (rules.ts) and raises
 * risk.alert_raised. Payments also calls evaluate() synchronously before
 * approving a withdrawal.
 */
@Module({})
export class RiskModule {
  constructor(bus: EventBus) {
    bus.subscribe('player.registered', async (e) => {
      // TODO: enrich with device graph (linked accounts) and IP intelligence.
      const d = evaluate({ playerId: e.payload.playerId, event: 'registration', country: e.payload.country, deviceId: e.payload.deviceId, ip: e.payload.ip });
      if (d.action !== 'allow') {
        await bus.publish({
          id: newId('ev'), type: 'risk.alert_raised', occurredAt: now(), jurisdiction: e.jurisdiction,
          payload: { playerId: e.payload.playerId, rule: d.hits.join(','), score: d.score, action: d.action === 'block' ? 'block' : d.action === 'hold_withdrawals' ? 'hold_withdrawals' : 'flag' },
        });
      }
    });
  }
}

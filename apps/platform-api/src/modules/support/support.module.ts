import { Module } from '@nestjs/common';

/**
 * Support and CRM. Chat/tickets via Intercom, Zendesk or LiveChat; CRM
 * campaigns via Smartico or Optimove fed from bus events. This module owns
 * the "player 360" view for agents (profile, payments, bonuses, risk flags)
 * and pushes events to the CRM vendor.
 */
@Module({})
export class SupportModule {}

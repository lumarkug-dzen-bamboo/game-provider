import { Controller, Get, Module, Query, Res } from '@nestjs/common';
import { EventBus } from '../../common/event-bus';
import { newId } from '../../common/ids';

/**
 * Affiliates: click tracking, attribution on player.registered, CPA/RevShare/
 * hybrid commissions (commission.ts), postbacks, payouts, partner cabinet.
 * Can be swapped for Affilka / MyAffiliates / Income Access: they would
 * consume the same events.
 */
@Controller('v1/aff')
class TrackingController {
  /** Click redirect: /v1/aff/click?a=AFF_ID&c=CAMPAIGN&to=/landing */
  @Get('click')
  click(@Query('a') affiliateId: string, @Query('c') campaign: string, @Query('to') to = '/', @Res() res: any) {
    const clickId = newId('clk');
    // TODO: persist click {clickId, affiliateId, campaign, ip, ua, ts}
    res.cookie?.('aff_click', clickId, { maxAge: 30 * 24 * 3600 * 1000, httpOnly: true, sameSite: 'lax' });
    const safe = typeof to === 'string' && to.startsWith('/') && !to.startsWith('//') ? to : '/';
    return res.redirect(302, safe);
  }
}

@Module({ controllers: [TrackingController] })
export class AffiliatesModule {
  constructor(bus: EventBus) {
    bus.subscribe('player.registered', async (_e) => {
      // TODO: attribute player to click -> affiliate; schedule CPA qualification
    });
  }
}

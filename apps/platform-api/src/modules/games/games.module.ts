import { Body, Controller, Get, Module, Post } from '@nestjs/common';

export interface Game { id: string; provider: string; aggregator: string; title: string; category: 'slots' | 'live' | 'crash' | 'table'; rtp?: number; blockedCountries: string[] }

/**
 * Game catalogue and launch. Bets/wins never pass through here: the
 * aggregator calls services/game-gateway, which books them in the wallet.
 * The catalogue is synced from the aggregator's game list API.
 */
@Controller('v1/games')
class GamesController {
  private readonly catalogue: Game[] = [];

  @Get()
  list() {
    return this.catalogue;
  }

  @Post('launch')
  launch(@Body() body: { gameId: string; demo?: boolean }) {
    // TODO stage 1: create game session, check RG limits and game geo rules, ask game-gateway for a launch URL.
    return { gameId: body.gameId, demo: !!body.demo, url: null, todo: 'launch via game-gateway' };
  }
}

@Module({ controllers: [GamesController] })
export class GamesModule {}

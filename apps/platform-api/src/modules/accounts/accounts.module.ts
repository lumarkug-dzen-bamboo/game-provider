import { Body, Controller, Get, NotFoundException, Param, Post, Req, UseGuards } from '@nestjs/common';
import { GeoGuard } from '../compliance/geo.guard';
import { AccountsService, type RegisterInput } from './accounts.service';
import { Module } from '@nestjs/common';

@Controller('v1/players')
class AccountsController {
  constructor(private readonly accounts: AccountsService) {}

  @Post('register')
  @UseGuards(GeoGuard)
  register(@Body() body: RegisterInput, @Req() req: any) {
    return this.accounts.register({ ...body, ip: req.ip }, req.market, req.jurisdiction);
  }

  @Get(':id')
  get(@Param('id') id: string) {
    const p = this.accounts.get(id);
    if (!p) throw new NotFoundException();
    return p;
  }
}

@Module({ controllers: [AccountsController], providers: [AccountsService], exports: [AccountsService] })
export class AccountsModule {}

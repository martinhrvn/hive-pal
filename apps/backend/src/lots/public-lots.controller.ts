import { Controller, Get, Header, Param } from '@nestjs/common';
import { LotsService } from './lots.service';

/** Lots opened from a QR code on a jar; no login. */
@Controller('public/lots')
export class PublicLotsController {
  constructor(private readonly lotsService: LotsService) {}

  @Get(':token')
  // Switching a lot off must take effect at once.
  @Header('Cache-Control', 'no-store')
  @Header('X-Robots-Tag', 'noindex')
  findOne(@Param('token') token: string) {
    return this.lotsService.findPublic(token);
  }
}

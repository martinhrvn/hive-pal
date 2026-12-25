import { Module } from '@nestjs/common';
import { LotNumbersService } from './lot-numbers.service';
import { LotsController } from './lots.controller';
import { LotsService } from './lots.service';
import { PublicLotsController } from './public-lots.controller';

@Module({
  controllers: [LotsController, PublicLotsController],
  providers: [LotsService, LotNumbersService],
  exports: [LotNumbersService],
})
export class LotsModule {}

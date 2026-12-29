import { Module } from '@nestjs/common';
import { ActionsService } from './actions.service';
import { ActionsController } from './actions.controller';
import { QueensModule } from '../queens/queens.module';
import { UsersModule } from '../users/users.module';

@Module({
  imports: [UsersModule, QueensModule],
  controllers: [ActionsController],
  providers: [ActionsService],
  exports: [ActionsService],
})
export class ActionsModule {}

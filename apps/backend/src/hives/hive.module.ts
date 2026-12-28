import { Module } from '@nestjs/common';
import { HiveController } from './hive.controller';
import { HiveService } from './hive.service';
import { SplitService } from './split.service';
import { CombineService } from './combine.service';
import { MetricsService } from '../metrics/metrics.service';
import { QueensModule } from '../queens/queens.module';
import { LoggerModule } from '../logger/logger.module';
import { ActionsModule } from '../actions/actions.module';
import { UsersModule } from '../users/users.module';
import { InspectionsModule } from '../inspections/inspections.module';
import { PrometheusModule } from '../health/prometheus/prometheus.module';

@Module({
  imports: [
    LoggerModule,
    ActionsModule,
    UsersModule,
    InspectionsModule,
    PrometheusModule,
    QueensModule,
  ],
  controllers: [HiveController],
  providers: [HiveService, SplitService, CombineService, MetricsService],
  exports: [HiveService],
})
export class HiveModule {}

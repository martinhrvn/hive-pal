import { Module } from '@nestjs/common';
import { MulterModule } from '@nestjs/platform-express';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { parseByteLimit } from '../utils/byte-limit';
import { LoggerModule } from '../logger/logger.module';
import { QueensModule } from '../queens/queens.module';
import { LotsModule } from '../lots/lots.module';
import { AccountTransferController } from './account-transfer.controller';
import { AccountTransferService } from './account-transfer.service';
import { AccountTransferExportRunner } from './account-transfer.export.runner';
import { AccountTransferImportRunner } from './account-transfer.import.runner';
import { AccountTransferSweeperService } from './account-transfer.sweeper.service';

const DEFAULT_MAX_IMPORT_SIZE = 2 * 1024 * 1024 * 1024; // 2 GB

@Module({
  imports: [
    LoggerModule,
    LotsModule,
    QueensModule,
    MulterModule.registerAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => ({
        limits: {
          fileSize: parseByteLimit(
            configService.get('MAX_IMPORT_SIZE_BYTES'),
            DEFAULT_MAX_IMPORT_SIZE,
          ),
        },
      }),
      inject: [ConfigService],
    }),
  ],
  controllers: [AccountTransferController],
  providers: [
    AccountTransferService,
    AccountTransferExportRunner,
    AccountTransferImportRunner,
    AccountTransferSweeperService,
  ],
})
export class AccountTransferModule {}

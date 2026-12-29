import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  Req,
  UseInterceptors,
  ClassSerializerInterceptor,
  Query,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { QueensService } from './queens.service';
import { ApiCreatedResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { ApiaryContextGuard } from '../guards/apiary-context.guard';
import { ApiaryPermissionGuard } from '../guards/apiary-permission.guard';
import { ApiaryOptional } from '../guards/apiary-optional.decorator';
import { RequestWithApiaryScope } from '../interface/request-with.apiary';
import { CustomLoggerService } from '../logger/logger.service';
import { ZodValidation } from '../common';
import {
  createQueenSchema,
  updateQueenSchema,
  recordQueenTransferSchema,
  updateQueenMovementSchema,
  CreateQueen,
  UpdateQueen,
  HiveQueenStay,
  QueenResponse,
  RecordQueenTransfer,
  UpdateQueenMovement,
  QueenDetail,
} from 'shared-schemas';

@ApiTags('queens')
@UseGuards(JwtAuthGuard, ApiaryContextGuard, ApiaryPermissionGuard)
@Controller('queens')
@UseInterceptors(ClassSerializerInterceptor)
export class QueensController {
  constructor(
    private readonly queensService: QueensService,
    private readonly logger: CustomLoggerService,
  ) {
    this.logger.setContext('QueensController');
  }

  @Post()
  @ApiaryOptional()
  @ApiCreatedResponse({ type: Object })
  @ZodValidation(createQueenSchema)
  create(
    @Body() createQueenDto: CreateQueen,
    @Req() req: RequestWithApiaryScope,
  ): Promise<QueenResponse> {
    this.logger.log(`Creating queen for hive ${createQueenDto.hiveId}`);
    return this.queensService.create(createQueenDto, {
      apiaryId: req.apiaryId,
      userId: req.user.id,
    });
  }

  @Get('hive/:hiveId/history')
  @ApiaryOptional()
  @ApiOkResponse({ type: Object, isArray: true })
  getHiveHistory(
    @Param('hiveId') hiveId: string,
    @Req() req: RequestWithApiaryScope,
  ): Promise<HiveQueenStay[]> {
    this.logger.log(`Getting queen history for hive ${hiveId}`);
    return this.queensService.getHiveQueenHistory(hiveId, {
      apiaryId: req.apiaryId,
      userId: req.user.id,
      allApiaries: req.allApiaries,
    });
  }

  @Get()
  @ApiaryOptional()
  @ApiOkResponse({ type: Object, isArray: true })
  findAll(
    @Req() req: RequestWithApiaryScope,
    @Query('status') status?: string,
    @Query('hiveId') hiveId?: string,
  ): Promise<QueenResponse[]> {
    this.logger.log(`Finding all queens in apiary ${req.apiaryId ?? 'ALL'}`);
    return this.queensService.findAll(
      {
        apiaryId: req.apiaryId,
        userId: req.user.id,
        allApiaries: req.allApiaries,
      },
      { status, hiveId },
    );
  }

  @Get(':id/history')
  @ApiaryOptional()
  @ApiOkResponse({ type: Object })
  getHistory(
    @Param('id') id: string,
    @Req() req: RequestWithApiaryScope,
  ): Promise<QueenDetail> {
    this.logger.log(`Getting history for queen ${id}`);
    return this.queensService.getQueenHistory(id, {
      apiaryId: req.apiaryId,
      userId: req.user.id,
      allApiaries: req.allApiaries,
    });
  }

  @Post(':id/transfer')
  @ApiaryOptional()
  @ApiOkResponse({ type: Object })
  @ZodValidation(recordQueenTransferSchema)
  recordTransfer(
    @Param('id') id: string,
    @Body() dto: RecordQueenTransfer,
    @Req() req: RequestWithApiaryScope,
  ): Promise<QueenDetail> {
    this.logger.log(`Recording transfer for queen ${id}`);
    return this.queensService.recordTransfer(id, dto, {
      apiaryId: req.apiaryId,
      userId: req.user.id,
    });
  }

  @Patch(':id/movements/:movementId')
  @ApiaryOptional()
  @ApiOkResponse({ type: Object })
  @ZodValidation(updateQueenMovementSchema)
  updateMovement(
    @Param('id') id: string,
    @Param('movementId') movementId: string,
    @Body() dto: UpdateQueenMovement,
    @Req() req: RequestWithApiaryScope,
  ): Promise<QueenDetail> {
    this.logger.log(`Updating movement ${movementId} of queen ${id}`);
    return this.queensService.updateMovement(id, movementId, dto, {
      apiaryId: req.apiaryId,
      userId: req.user.id,
    });
  }

  @Delete(':id/movements/:movementId')
  @ApiaryOptional()
  @ApiOkResponse({ type: Object })
  removeMovement(
    @Param('id') id: string,
    @Param('movementId') movementId: string,
    @Req() req: RequestWithApiaryScope,
  ): Promise<QueenDetail> {
    this.logger.log(`Deleting movement ${movementId} of queen ${id}`);
    return this.queensService.removeMovement(id, movementId, {
      apiaryId: req.apiaryId,
      userId: req.user.id,
    });
  }

  @Get(':id')
  @ApiaryOptional()
  @ApiOkResponse({ type: Object })
  findOne(
    @Param('id') id: string,
    @Req() req: RequestWithApiaryScope,
  ): Promise<QueenResponse> {
    this.logger.log(
      `Finding queen with ID ${id} in apiary ${req.apiaryId ?? 'ALL'}`,
    );
    return this.queensService.findOne(id, {
      apiaryId: req.apiaryId,
      userId: req.user.id,
      allApiaries: req.allApiaries,
    });
  }

  @Patch(':id')
  @ApiaryOptional()
  @ApiOkResponse({ type: Object })
  @ZodValidation(updateQueenSchema)
  update(
    @Param('id') id: string,
    @Body() updateQueenDto: UpdateQueen,
    @Req() req: RequestWithApiaryScope,
  ): Promise<QueenResponse> {
    this.logger.log(`Updating queen with ID ${id}`);
    this.logger.debug(`Update data: ${JSON.stringify(updateQueenDto)}`);
    return this.queensService.update(id, updateQueenDto, {
      apiaryId: req.apiaryId,
      userId: req.user.id,
    });
  }

  @Delete(':id')
  @ApiaryOptional()
  @ApiOkResponse({ type: Object })
  remove(@Param('id') id: string, @Req() req: RequestWithApiaryScope) {
    this.logger.log(`Removing queen with ID ${id}`);
    return this.queensService.remove(id, {
      apiaryId: req.apiaryId,
      userId: req.user.id,
    });
  }
}

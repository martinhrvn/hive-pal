import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  Request,
} from '@nestjs/common';
import { HarvestsService } from './harvests.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ApiaryContextGuard } from '../guards/apiary-context.guard';
import { ApiaryPermissionGuard } from '../guards/apiary-permission.guard';
import { ZodValidation } from '../common/decorators/zod-validation.decorator';
import {
  CreateHarvest,
  UpdateHarvest,
  SetHarvestWeight,
  UpdateHarvestTraceability,
  GenerateHarvestLot,
  generateHarvestLotSchema,
  HarvestFilter,
  createHarvestSchema,
  updateHarvestSchema,
  setHarvestWeightSchema,
  updateHarvestTraceabilitySchema,
  harvestFilterSchema,
} from 'shared-schemas';
import { RequestWithUser } from '../auth/interface/request-with-user.interface';
import { RequestWithApiaryScope } from '../interface/request-with.apiary';
import { ApiaryOptional } from '../guards/apiary-optional.decorator';

@Controller('harvests')
@UseGuards(JwtAuthGuard)
export class HarvestsController {
  constructor(private readonly harvestsService: HarvestsService) {}

  @Post()
  @UseGuards(ApiaryContextGuard, ApiaryPermissionGuard)
  @ApiaryOptional()
  @ZodValidation(createHarvestSchema)
  async create(
    @Request() req: RequestWithApiaryScope,
    @Body() createHarvestDto: CreateHarvest,
  ) {
    return this.harvestsService.create(
      req.apiaryId,
      req.user.id,
      createHarvestDto,
    );
  }

  @Get()
  @ZodValidation(harvestFilterSchema)
  async findAll(
    @Request() req: RequestWithUser,
    @Query() filter: HarvestFilter,
  ) {
    return this.harvestsService.findAll(req.user.id, filter);
  }

  @Get(':id')
  async findOne(@Request() req: RequestWithUser, @Param('id') id: string) {
    return this.harvestsService.findOne(id, req.user.id);
  }

  @Put(':id')
  @ZodValidation(updateHarvestSchema)
  async update(
    @Request() req: RequestWithUser,
    @Param('id') id: string,
    @Body() updateHarvestDto: UpdateHarvest,
  ) {
    return this.harvestsService.update(id, req.user.id, updateHarvestDto);
  }

  @Put(':id/weight')
  @ZodValidation(setHarvestWeightSchema)
  async setWeight(
    @Request() req: RequestWithUser,
    @Param('id') id: string,
    @Body() setWeightDto: SetHarvestWeight,
  ) {
    return this.harvestsService.setWeight(id, req.user.id, setWeightDto);
  }

  @Put(':id/traceability')
  @ZodValidation(updateHarvestTraceabilitySchema)
  async updateTraceability(
    @Request() req: RequestWithUser,
    @Param('id') id: string,
    @Body() dto: UpdateHarvestTraceability,
  ) {
    return this.harvestsService.updateTraceability(id, req.user.id, dto);
  }

  @Post(':id/lot')
  @ZodValidation(generateHarvestLotSchema)
  async generateLot(
    @Request() req: RequestWithUser,
    @Param('id') id: string,
    @Body() dto: GenerateHarvestLot,
  ) {
    return this.harvestsService.generateLot(id, req.user.id, dto.timeZone);
  }

  @Post(':id/finalize')
  async finalize(@Request() req: RequestWithUser, @Param('id') id: string) {
    return this.harvestsService.finalize(id, req.user.id);
  }

  @Post(':id/reopen')
  async reopen(@Request() req: RequestWithUser, @Param('id') id: string) {
    return this.harvestsService.reopen(id, req.user.id);
  }

  @Delete(':id')
  async delete(@Request() req: RequestWithUser, @Param('id') id: string) {
    await this.harvestsService.delete(id, req.user.id);
    return { message: 'Harvest deleted successfully' };
  }
}

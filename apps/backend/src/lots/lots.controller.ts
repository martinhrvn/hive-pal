import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Request,
  UseGuards,
} from '@nestjs/common';
import {
  AddLotHarvest,
  addLotHarvestSchema,
  CreateLot,
  createLotSchema,
  LotSettings,
  lotSettingsSchema,
  SetLotPublic,
  setLotPublicSchema,
  UpdateLot,
  updateLotSchema,
} from 'shared-schemas';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RequestWithUser } from '../auth/interface/request-with-user.interface';
import { ZodValidation } from '../common/decorators/zod-validation.decorator';
import { LotsService } from './lots.service';

@Controller('lots')
@UseGuards(JwtAuthGuard)
export class LotsController {
  constructor(private readonly lotsService: LotsService) {}

  @Get()
  findAll(@Request() req: RequestWithUser) {
    return this.lotsService.findAll(req.user.id);
  }

  @Post()
  @ZodValidation(createLotSchema)
  create(@Request() req: RequestWithUser, @Body() dto: CreateLot) {
    return this.lotsService.create(req.user.id, dto);
  }

  // Before :id, which would match "settings".
  @Get('settings')
  getSettings(@Request() req: RequestWithUser) {
    return this.lotsService.getSettings(req.user.id);
  }

  @Put('settings')
  @ZodValidation(lotSettingsSchema)
  updateSettings(@Request() req: RequestWithUser, @Body() dto: LotSettings) {
    return this.lotsService.updateSettings(req.user.id, dto);
  }

  @Get(':id')
  findOne(@Request() req: RequestWithUser, @Param('id') id: string) {
    return this.lotsService.findOne(id, req.user.id);
  }

  @Put(':id')
  @ZodValidation(updateLotSchema)
  update(
    @Request() req: RequestWithUser,
    @Param('id') id: string,
    @Body() dto: UpdateLot,
  ) {
    return this.lotsService.update(id, req.user.id, dto);
  }

  @Delete(':id')
  async delete(@Request() req: RequestWithUser, @Param('id') id: string) {
    await this.lotsService.delete(id, req.user.id);
  }

  @Put(':id/public')
  @ZodValidation(setLotPublicSchema)
  setPublic(
    @Request() req: RequestWithUser,
    @Param('id') id: string,
    @Body() dto: SetLotPublic,
  ) {
    return this.lotsService.setPublic(id, req.user.id, dto.isPublic);
  }

  @Get(':id/available-harvests')
  findAvailableHarvests(
    @Request() req: RequestWithUser,
    @Param('id') id: string,
  ) {
    return this.lotsService.findAvailableHarvests(id, req.user.id);
  }

  @Post(':id/harvests')
  @ZodValidation(addLotHarvestSchema)
  addHarvest(
    @Request() req: RequestWithUser,
    @Param('id') id: string,
    @Body() dto: AddLotHarvest,
  ) {
    return this.lotsService.addHarvest(id, req.user.id, dto.harvestId);
  }

  @Delete(':id/harvests/:harvestId')
  async removeHarvest(
    @Request() req: RequestWithUser,
    @Param('id') id: string,
    @Param('harvestId') harvestId: string,
  ) {
    await this.lotsService.removeHarvest(id, req.user.id, harvestId);
  }
}

import { Controller, Get, Query } from '@nestjs/common';
import { Roles } from '../../auth/presentation/decorators';
import { GetUtilizationUseCase } from '../application/use-cases/get-utilization.use-case';
import { DashboardQueryDto } from './dto/dashboard-query.dto';

@Controller('admin/dashboard')
@Roles('ADMIN')
export class DashboardController {
  constructor(private readonly getUtilization: GetUtilizationUseCase) {}

  @Get()
  utilization(@Query() query: DashboardQueryDto) {
    return this.getUtilization.execute(query.from, query.to);
  }
}

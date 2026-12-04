import { Module } from '@nestjs/common';
import { ReservationsModule } from '../reservations/reservations.module';
import { ResourcesModule } from '../resources/resources.module';
import { GetUtilizationUseCase } from './application/use-cases/get-utilization.use-case';
import { DashboardController } from './presentation/dashboard.controller';

@Module({
  imports: [ReservationsModule, ResourcesModule],
  controllers: [DashboardController],
  providers: [GetUtilizationUseCase],
})
export class DashboardModule {}

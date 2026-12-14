import { forwardRef, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ResourcesModule } from '../resources/resources.module';
import { CancelReservationUseCase } from './application/use-cases/cancel-reservation.use-case';
import { CheckInReservationUseCase } from './application/use-cases/check-in-reservation.use-case';
import { CreateReservationUseCase } from './application/use-cases/create-reservation.use-case';
import { GetAdminReservationsUseCase } from './application/use-cases/get-admin-reservations.use-case';
import { GetAvailabilityUseCase } from './application/use-cases/get-availability.use-case';
import { GetMyReservationsUseCase } from './application/use-cases/get-my-reservations.use-case';
import { GetReservationAuditUseCase } from './application/use-cases/get-reservation-audit.use-case';
import { ReleaseReservationUseCase } from './application/use-cases/release-reservation.use-case';
import { MarkNoShowsUseCase } from './application/use-cases/mark-no-shows.use-case';
import { CHECK_IN_ENABLED } from './domain/check-in-policy';
import { RESERVATION_REPOSITORY } from './domain/reservation-repository.interface';
import { PrismaReservationRepository } from './infrastructure/persistence/prisma-reservation.repository';
import { NoShowScheduler } from './infrastructure/scheduling/no-show.scheduler';
import { AdminReservationsController } from './presentation/admin-reservations.controller';
import { ReservationsController } from './presentation/reservations.controller';

@Module({
  imports: [forwardRef(() => ResourcesModule)],
  controllers: [ReservationsController, AdminReservationsController],
  providers: [
    CreateReservationUseCase,
    CancelReservationUseCase,
    CheckInReservationUseCase,
    ReleaseReservationUseCase,
    MarkNoShowsUseCase,
    GetMyReservationsUseCase,
    GetAdminReservationsUseCase,
    GetReservationAuditUseCase,
    GetAvailabilityUseCase,
    NoShowScheduler,
    {
      provide: CHECK_IN_ENABLED,
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        config.get<string>('CHECK_IN_ENABLED', 'false').trim().toLowerCase() ===
        'true',
    },
    { provide: RESERVATION_REPOSITORY, useClass: PrismaReservationRepository },
  ],
  exports: [RESERVATION_REPOSITORY, GetAvailabilityUseCase],
})
export class ReservationsModule {}

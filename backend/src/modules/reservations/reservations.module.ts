import { forwardRef, Module } from '@nestjs/common';
import { ResourcesModule } from '../resources/resources.module';
import { CancelReservationUseCase } from './application/use-cases/cancel-reservation.use-case';
import { CreateReservationUseCase } from './application/use-cases/create-reservation.use-case';
import { GetAdminReservationsUseCase } from './application/use-cases/get-admin-reservations.use-case';
import { GetAvailabilityUseCase } from './application/use-cases/get-availability.use-case';
import { GetMyReservationsUseCase } from './application/use-cases/get-my-reservations.use-case';
import { GetReservationAuditUseCase } from './application/use-cases/get-reservation-audit.use-case';
import { ReleaseReservationUseCase } from './application/use-cases/release-reservation.use-case';
import { RESERVATION_REPOSITORY } from './domain/reservation-repository.interface';
import { PrismaReservationRepository } from './infrastructure/persistence/prisma-reservation.repository';
import { AdminReservationsController } from './presentation/admin-reservations.controller';
import { ReservationsController } from './presentation/reservations.controller';

@Module({
  imports: [forwardRef(() => ResourcesModule)],
  controllers: [ReservationsController, AdminReservationsController],
  providers: [
    CreateReservationUseCase,
    CancelReservationUseCase,
    ReleaseReservationUseCase,
    GetMyReservationsUseCase,
    GetAdminReservationsUseCase,
    GetReservationAuditUseCase,
    GetAvailabilityUseCase,
    { provide: RESERVATION_REPOSITORY, useClass: PrismaReservationRepository },
  ],
  exports: [RESERVATION_REPOSITORY, GetAvailabilityUseCase],
})
export class ReservationsModule {}

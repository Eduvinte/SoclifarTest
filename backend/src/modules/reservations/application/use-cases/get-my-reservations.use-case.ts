import { Inject, Injectable } from '@nestjs/common';
import {
  RESERVATION_REPOSITORY,
  ReservationRepositoryPort,
} from '../../domain/reservation-repository.interface';

@Injectable()
export class GetMyReservationsUseCase {
  constructor(
    @Inject(RESERVATION_REPOSITORY)
    private readonly reservations: ReservationRepositoryPort,
  ) {}

  execute(userId: string) {
    return this.reservations.findMine(userId);
  }
}

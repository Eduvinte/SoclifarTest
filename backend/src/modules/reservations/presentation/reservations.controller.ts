import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { CurrentUser } from '../../auth/presentation/decorators';
import { User } from '../../auth/domain/user.entity';
import { CancelReservationUseCase } from '../application/use-cases/cancel-reservation.use-case';
import { CheckInReservationUseCase } from '../application/use-cases/check-in-reservation.use-case';
import { CreateReservationUseCase } from '../application/use-cases/create-reservation.use-case';
import { GetMyReservationsUseCase } from '../application/use-cases/get-my-reservations.use-case';
import { CreateReservationDto } from './dto/create-reservation.dto';

@Controller('reservations')
export class ReservationsController {
  constructor(
    private readonly createReservation: CreateReservationUseCase,
    private readonly getMyReservations: GetMyReservationsUseCase,
    private readonly cancelReservation: CancelReservationUseCase,
    private readonly checkInReservation: CheckInReservationUseCase,
  ) {}

  @Post()
  create(@CurrentUser() user: User, @Body() dto: CreateReservationDto) {
    return this.createReservation.execute({
      userId: user.id,
      resourceId: dto.resourceId,
      startAt: dto.startAt,
      endAt: dto.endAt,
    });
  }

  @Get('me')
  mine(@CurrentUser() user: User) {
    return this.getMyReservations.execute(user.id);
  }

  @Post(':id/cancel')
  @HttpCode(200)
  cancel(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.cancelReservation.execute(user.id, id);
  }

  @Post(':id/check-in')
  @HttpCode(200)
  checkIn(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.checkInReservation.execute(user.id, id);
  }
}

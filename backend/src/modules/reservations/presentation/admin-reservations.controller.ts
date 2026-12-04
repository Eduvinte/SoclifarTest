import {
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { CurrentUser, Roles } from '../../auth/presentation/decorators';
import { User } from '../../auth/domain/user.entity';
import { GetAdminReservationsUseCase } from '../application/use-cases/get-admin-reservations.use-case';
import { ReleaseReservationUseCase } from '../application/use-cases/release-reservation.use-case';
import { AdminReservationsQueryDto } from './dto/admin-reservations-query.dto';

@Controller('admin/reservations')
@Roles('ADMIN')
export class AdminReservationsController {
  constructor(
    private readonly getAdminReservations: GetAdminReservationsUseCase,
    private readonly releaseReservation: ReleaseReservationUseCase,
  ) {}

  @Get()
  list(@Query() query: AdminReservationsQueryDto) {
    return this.getAdminReservations.execute({
      resourceId: query.resourceId,
      status: query.status,
      from: query.from,
      to: query.to,
    });
  }

  @Post(':id/release')
  @HttpCode(200)
  release(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.releaseReservation.execute(user.id, id);
  }
}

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
import { GetReservationAuditUseCase } from '../application/use-cases/get-reservation-audit.use-case';
import { ReleaseReservationUseCase } from '../application/use-cases/release-reservation.use-case';
import { AdminReservationsQueryDto } from './dto/admin-reservations-query.dto';
import { ReservationAuditQueryDto } from './dto/reservation-audit-query.dto';

@Controller('admin/reservations')
@Roles('ADMIN')
export class AdminReservationsController {
  constructor(
    private readonly getAdminReservations: GetAdminReservationsUseCase,
    private readonly getReservationAudit: GetReservationAuditUseCase,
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

  @Get('events')
  audit(@Query() query: ReservationAuditQueryDto) {
    return this.getReservationAudit.execute(query.eventType);
  }

  @Post(':id/release')
  @HttpCode(200)
  release(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.releaseReservation.execute(user.id, id);
  }
}

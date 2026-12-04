import { IsEnum, IsOptional } from 'class-validator';
import { ReservationEventType } from '../../domain/reservation.entity';

export class ReservationAuditQueryDto {
  @IsOptional()
  @IsEnum(ReservationEventType)
  eventType?: ReservationEventType;
}

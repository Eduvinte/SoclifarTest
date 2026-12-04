import { Type } from 'class-transformer';
import { IsDate, IsUUID } from 'class-validator';

export class CreateReservationDto {
  @IsUUID()
  resourceId!: string;

  @IsDate()
  @Type(() => Date)
  startAt!: Date;

  @IsDate()
  @Type(() => Date)
  endAt!: Date;
}

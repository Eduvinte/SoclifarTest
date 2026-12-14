import { Inject, Injectable } from '@nestjs/common';
import {
  BusinessRuleViolationError,
  NotFoundError,
  OverlapConflictError,
} from '../../../../shared/domain/errors';
import {
  RESOURCE_REPOSITORY,
  ResourceRepositoryPort,
} from '../../../resources/domain/resource-repository.interface';
import { assertBusinessRules } from '../../domain/business-rules';
import {
  ReservationEventActorType,
  ReservationEventType,
} from '../../domain/reservation.entity';
import { CHECK_IN_ENABLED } from '../../domain/check-in-policy';
import {
  RESERVATION_REPOSITORY,
  ReservationRepositoryPort,
} from '../../domain/reservation-repository.interface';

export interface CreateReservationInput {
  userId: string;
  resourceId: string;
  startAt: Date;
  endAt: Date;
}

@Injectable()
export class CreateReservationUseCase {
  constructor(
    @Inject(RESERVATION_REPOSITORY)
    private readonly reservations: ReservationRepositoryPort,
    @Inject(RESOURCE_REPOSITORY)
    private readonly resources: ResourceRepositoryPort,
    @Inject(CHECK_IN_ENABLED)
    private readonly checkInEnabled: boolean,
  ) {}

  async execute(input: CreateReservationInput) {
    const now = new Date();
    assertBusinessRules(input.startAt, input.endAt, now);

    const resource = await this.resources.findById(input.resourceId);
    if (!resource) {
      throw new NotFoundError('El recurso no existe');
    }
    if (!resource.active) {
      throw new BusinessRuleViolationError(
        'El recurso no está disponible (inactivo)',
      );
    }

    // Verificación temprana para dar un error claro; la restricción EXCLUDE
    // de PostgreSQL es la garantía real ante condiciones de carrera.
    const overlapping = await this.reservations.findOverlapping(
      input.resourceId,
      input.startAt,
      input.endAt,
    );
    if (overlapping.length > 0) {
      throw new OverlapConflictError(
        'El recurso ya está reservado en ese horario',
      );
    }

    return this.reservations.createWithEvent(
      {
        resourceId: input.resourceId,
        userId: input.userId,
        startAt: input.startAt,
        endAt: input.endAt,
        checkInRequired: this.checkInEnabled,
      },
      {
        actorUserId: input.userId,
        actorType: ReservationEventActorType.USER,
        eventType: ReservationEventType.CREATED,
        details: {
          resourceId: input.resourceId,
          startAt: input.startAt.toISOString(),
          endAt: input.endAt.toISOString(),
        },
      },
    );
  }
}

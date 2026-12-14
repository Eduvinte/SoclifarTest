import {
  BusinessRuleViolationError,
  NotFoundError,
  OverlapConflictError,
} from '../../../../shared/domain/errors';
import {
  Resource,
  ResourceType,
} from '../../../resources/domain/resource.entity';
import { ResourceRepositoryPort } from '../../../resources/domain/resource-repository.interface';
import {
  ReservationEventType,
  ReservationStatus,
} from '../../domain/reservation.entity';
import { ReservationRepositoryPort } from '../../domain/reservation-repository.interface';
import { nextBusinessSlot } from '../../../../testing/next-business-slot';
import { CreateReservationUseCase } from './create-reservation.use-case';

const { startAt: monday08, endAt: monday09 } = nextBusinessSlot();

const resource = new Resource(
  'res-1',
  'Sala Norte',
  ResourceType.MEETING_ROOM,
  'Santiago',
  true,
  new Date(),
  new Date(),
);

describe('CreateReservationUseCase', () => {
  const reservations = {
    findOverlapping: jest.fn(),
    createWithEvent: jest.fn(),
  } as unknown as jest.Mocked<ReservationRepositoryPort>;

  const resources = {
    findById: jest.fn(),
  } as unknown as jest.Mocked<ResourceRepositoryPort>;

  const useCase = new CreateReservationUseCase(reservations, resources, true);

  beforeEach(() => {
    jest.clearAllMocks();
    resources.findById.mockResolvedValue(resource);
    reservations.findOverlapping.mockResolvedValue([]);
    reservations.createWithEvent.mockResolvedValue({ id: 'new-id' } as never);
  });

  it('crea la reserva con evento de auditoría CREATED y actor = usuario', async () => {
    await useCase.execute({
      userId: 'u1',
      resourceId: 'res-1',
      startAt: monday08,
      endAt: monday09,
    });

    expect(reservations.createWithEvent).toHaveBeenCalledTimes(1);
    const [data, event] = reservations.createWithEvent.mock.calls[0];
    expect(data).toMatchObject({
      userId: 'u1',
      resourceId: 'res-1',
      checkInRequired: true,
    });
    expect(event).toMatchObject({
      actorUserId: 'u1',
      eventType: ReservationEventType.CREATED,
    });
  });

  it('rechaza con 400 si las reglas de negocio fallan (pasado)', async () => {
    const past = new Date(Date.now() - 60_000);
    await expect(
      useCase.execute({
        userId: 'u1',
        resourceId: 'res-1',
        startAt: past,
        endAt: monday09,
      }),
    ).rejects.toThrow(BusinessRuleViolationError);
    expect(reservations.createWithEvent).not.toHaveBeenCalled();
  });

  it('rechaza con 404 si el recurso no existe', async () => {
    resources.findById.mockResolvedValue(null);
    await expect(
      useCase.execute({
        userId: 'u1',
        resourceId: 'missing',
        startAt: monday08,
        endAt: monday09,
      }),
    ).rejects.toThrow(NotFoundError);
  });

  it('rechaza con 400 si el recurso está inactivo', async () => {
    resources.findById.mockResolvedValue({
      ...resource,
      active: false,
    });
    await expect(
      useCase.execute({
        userId: 'u1',
        resourceId: 'res-1',
        startAt: monday08,
        endAt: monday09,
      }),
    ).rejects.toThrow(BusinessRuleViolationError);
  });

  it('rechaza con 409 si ya existe una reserva que se solapa', async () => {
    reservations.findOverlapping.mockResolvedValue([
      { status: ReservationStatus.CONFIRMED } as never,
    ]);
    await expect(
      useCase.execute({
        userId: 'u1',
        resourceId: 'res-1',
        startAt: monday08,
        endAt: monday09,
      }),
    ).rejects.toThrow(OverlapConflictError);
    expect(reservations.createWithEvent).not.toHaveBeenCalled();
  });

  it('si la DB levanta la violación EXCLUDE (23P01) el repositorio la convierte a 409', async () => {
    reservations.createWithEvent.mockRejectedValue(
      new OverlapConflictError('El recurso ya está reservado en ese horario'),
    );
    await expect(
      useCase.execute({
        userId: 'u1',
        resourceId: 'res-1',
        startAt: monday08,
        endAt: monday09,
      }),
    ).rejects.toThrow(OverlapConflictError);
  });
});

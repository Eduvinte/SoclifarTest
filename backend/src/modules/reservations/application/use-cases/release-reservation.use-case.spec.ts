import {
  InvalidStateError,
  NotFoundError,
} from '../../../../shared/domain/errors';
import {
  Reservation,
  ReservationEventType,
  ReservationStatus,
} from '../../domain/reservation.entity';
import { ReservationRepositoryPort } from '../../domain/reservation-repository.interface';
import { nextBusinessSlot } from '../../../../testing/next-business-slot';
import { ReleaseReservationUseCase } from './release-reservation.use-case';

const slot = nextBusinessSlot();
const mk = (id: string, status = ReservationStatus.CONFIRMED) =>
  new Reservation(
    id,
    'res-1',
    'user-1',
    slot.startAt,
    slot.endAt,
    status,
    true,
    slot.startAt,
  );

describe('ReleaseReservationUseCase', () => {
  const reservations = {
    findById: jest.fn(),
    transitionStatusWithEvent: jest.fn(),
  } as unknown as jest.Mocked<ReservationRepositoryPort>;

  const useCase = new ReleaseReservationUseCase(reservations);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('libera la reserva con evento RELEASED y actor = admin', async () => {
    reservations.findById.mockResolvedValue(mk('r1'));
    reservations.transitionStatusWithEvent.mockResolvedValue({
      id: 'r1',
    } as Reservation);

    await useCase.execute('admin-1', 'r1');

    expect(reservations.transitionStatusWithEvent).toHaveBeenCalledWith(
      'r1',
      [ReservationStatus.CONFIRMED, ReservationStatus.CHECKED_IN],
      ReservationStatus.RELEASED,
      expect.objectContaining({
        actorUserId: 'admin-1',
        eventType: ReservationEventType.RELEASED,
      }),
    );
  });

  it('permite liberar una reserva con check-in', async () => {
    reservations.findById.mockResolvedValue(
      mk('r1', ReservationStatus.CHECKED_IN),
    );
    reservations.transitionStatusWithEvent.mockResolvedValue({
      id: 'r1',
    } as Reservation);

    await expect(useCase.execute('admin-1', 'r1')).resolves.toBeDefined();
  });

  it('rechaza con 404 si la reserva no existe', async () => {
    reservations.findById.mockResolvedValue(null);
    await expect(useCase.execute('admin-1', 'missing')).rejects.toThrow(
      NotFoundError,
    );
  });

  it('rechaza con 409 si la reserva ya no está confirmada', async () => {
    reservations.findById.mockResolvedValue(
      mk('r1', ReservationStatus.CANCELLED),
    );
    await expect(useCase.execute('admin-1', 'r1')).rejects.toThrow(
      InvalidStateError,
    );
  });
});

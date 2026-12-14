import { NotFoundError, NotOwnerError } from '../../../../shared/domain/errors';
import {
  Reservation,
  ReservationEventType,
  ReservationStatus,
} from '../../domain/reservation.entity';
import { ReservationRepositoryPort } from '../../domain/reservation-repository.interface';
import { nextBusinessSlot } from '../../../../testing/next-business-slot';
import { CancelReservationUseCase } from './cancel-reservation.use-case';

const slot = nextBusinessSlot();
const mk = (id: string, userId = 'user-1') =>
  new Reservation(
    id,
    'res-1',
    userId,
    slot.startAt,
    slot.endAt,
    ReservationStatus.CONFIRMED,
    true,
    slot.startAt,
  );

describe('CancelReservationUseCase', () => {
  const reservations = {
    findById: jest.fn(),
    transitionStatusWithEvent: jest.fn(),
  } as unknown as jest.Mocked<ReservationRepositoryPort>;

  const useCase = new CancelReservationUseCase(reservations);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('cancela la reserva propia con evento CANCELLED y actor correcto', async () => {
    reservations.findById.mockResolvedValue(mk('r1', 'user-1'));
    reservations.transitionStatusWithEvent.mockResolvedValue({
      id: 'r1',
    } as Reservation);

    await useCase.execute('user-1', 'r1');

    expect(reservations.transitionStatusWithEvent).toHaveBeenCalledWith(
      'r1',
      [ReservationStatus.CONFIRMED],
      ReservationStatus.CANCELLED,
      expect.objectContaining({
        actorUserId: 'user-1',
        eventType: ReservationEventType.CANCELLED,
      }),
    );
  });

  it('rechaza con 404 si la reserva no existe', async () => {
    reservations.findById.mockResolvedValue(null);
    await expect(useCase.execute('user-1', 'missing')).rejects.toThrow(
      NotFoundError,
    );
  });

  it('rechaza con 403 si el usuario no es dueño', async () => {
    reservations.findById.mockResolvedValue(mk('r1', 'other-user'));
    await expect(useCase.execute('user-1', 'r1')).rejects.toThrow(
      NotOwnerError,
    );
    expect(reservations.transitionStatusWithEvent).not.toHaveBeenCalled();
  });
});

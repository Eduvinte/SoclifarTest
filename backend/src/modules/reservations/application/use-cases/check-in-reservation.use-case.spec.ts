import {
  BusinessRuleViolationError,
  NotFoundError,
  NotOwnerError,
} from '../../../../shared/domain/errors';
import {
  Reservation,
  ReservationEventActorType,
  ReservationEventType,
  ReservationStatus,
} from '../../domain/reservation.entity';
import { ReservationRepositoryPort } from '../../domain/reservation-repository.interface';
import { CheckInReservationUseCase } from './check-in-reservation.use-case';

const startAt = new Date('2026-12-14T15:00:00.000Z');
const mk = (userId = 'user-1', checkInRequired = true) =>
  new Reservation(
    'reservation-1',
    'resource-1',
    userId,
    startAt,
    new Date(startAt.getTime() + 60 * 60_000),
    ReservationStatus.CONFIRMED,
    checkInRequired,
    new Date('2026-12-10T15:00:00.000Z'),
  );

describe('CheckInReservationUseCase', () => {
  const reservations = {
    findById: jest.fn(),
    transitionStatusWithEvent: jest.fn(),
  } as unknown as jest.Mocked<ReservationRepositoryPort>;
  const useCase = new CheckInReservationUseCase(reservations);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('registra el check-in del dueño y su evento', async () => {
    reservations.findById.mockResolvedValue(mk());
    reservations.transitionStatusWithEvent.mockResolvedValue({
      id: 'reservation-1',
    } as Reservation);
    const now = new Date(startAt.getTime() - 10 * 60_000);

    await useCase.execute('user-1', 'reservation-1', now);

    expect(reservations.transitionStatusWithEvent).toHaveBeenCalledWith(
      'reservation-1',
      [ReservationStatus.CONFIRMED],
      ReservationStatus.CHECKED_IN,
      {
        actorUserId: 'user-1',
        actorType: ReservationEventActorType.USER,
        eventType: ReservationEventType.CHECKED_IN,
        details: { checkedInAt: now.toISOString() },
      },
    );
  });

  it('rechaza reserva inexistente, ajena, temprana o exenta', async () => {
    reservations.findById.mockResolvedValue(null);
    await expect(useCase.execute('user-1', 'missing', startAt)).rejects.toThrow(
      NotFoundError,
    );

    reservations.findById.mockResolvedValue(mk('other-user'));
    await expect(
      useCase.execute('user-1', 'reservation-1', startAt),
    ).rejects.toThrow(NotOwnerError);

    reservations.findById.mockResolvedValue(mk());
    await expect(
      useCase.execute(
        'user-1',
        'reservation-1',
        new Date(startAt.getTime() - 16 * 60_000),
      ),
    ).rejects.toThrow(BusinessRuleViolationError);

    reservations.findById.mockResolvedValue(mk('user-1', false));
    await expect(
      useCase.execute('user-1', 'reservation-1', startAt),
    ).rejects.toThrow(BusinessRuleViolationError);
  });
});

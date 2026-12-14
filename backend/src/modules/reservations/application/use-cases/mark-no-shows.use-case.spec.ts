import { NO_SHOW_GRACE_MINUTES } from '../../domain/reservation.entity';
import { NO_SHOW_BATCH_SIZE } from '../../domain/check-in-policy';
import { ReservationRepositoryPort } from '../../domain/reservation-repository.interface';
import { MarkNoShowsUseCase } from './mark-no-shows.use-case';

describe('MarkNoShowsUseCase', () => {
  const reservations = {
    markNoShows: jest.fn(),
  } as unknown as jest.Mocked<ReservationRepositoryPort>;
  const useCase = new MarkNoShowsUseCase(reservations);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('procesa reservas cuyo inicio superó la tolerancia', async () => {
    reservations.markNoShows.mockResolvedValue(2);
    const now = new Date('2026-12-14T15:30:00.000Z');

    await expect(useCase.execute(now)).resolves.toBe(2);

    expect(reservations.markNoShows).toHaveBeenCalledWith(
      new Date(now.getTime() - NO_SHOW_GRACE_MINUTES * 60_000),
      NO_SHOW_BATCH_SIZE,
    );
  });
});

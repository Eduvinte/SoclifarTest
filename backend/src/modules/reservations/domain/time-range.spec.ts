import { TimeRange } from './time-range';

const range = (start: string, end: string) =>
  new TimeRange(new Date(start), new Date(end));

describe('TimeRange (intervalo semiabierto [startAt, endAt))', () => {
  it('detecta solapamiento parcial', () => {
    expect(
      range('2026-01-05T14:00:00Z', '2026-01-05T16:00:00Z').overlaps(
        range('2026-01-05T15:00:00Z', '2026-01-05T17:00:00Z'),
      ),
    ).toBe(true);
  });

  it('detecta solapamiento total (contenido)', () => {
    expect(
      range('2026-01-05T14:00:00Z', '2026-01-05T18:00:00Z').overlaps(
        range('2026-01-05T15:00:00Z', '2026-01-05T16:00:00Z'),
      ),
    ).toBe(true);
  });

  it('NO se solapan si uno termina exactamente cuando el otro empieza (contiguos)', () => {
    expect(
      range('2026-01-05T14:00:00Z', '2026-01-05T15:00:00Z').overlaps(
        range('2026-01-05T15:00:00Z', '2026-01-05T16:00:00Z'),
      ),
    ).toBe(false);
    expect(
      range('2026-01-05T14:00:00Z', '2026-01-05T15:00:00Z').isContiguousWith(
        range('2026-01-05T15:00:00Z', '2026-01-05T16:00:00Z'),
      ),
    ).toBe(true);
  });

  it('NO se solapan rangos completamente separados', () => {
    expect(
      range('2026-01-05T14:00:00Z', '2026-01-05T15:00:00Z').overlaps(
        range('2026-01-05T16:00:00Z', '2026-01-05T17:00:00Z'),
      ),
    ).toBe(false);
  });

  it('rechaza rangos inválidos (startAt >= endAt)', () => {
    expect(() =>
      range('2026-01-05T15:00:00Z', '2026-01-05T15:00:00Z'),
    ).toThrow();
    expect(() =>
      range('2026-01-05T16:00:00Z', '2026-01-05T15:00:00Z'),
    ).toThrow();
  });

  it('calcula duración en minutos', () => {
    expect(
      range('2026-01-05T14:00:00Z', '2026-01-05T16:00:00Z').durationMinutes(),
    ).toBe(120);
  });
});

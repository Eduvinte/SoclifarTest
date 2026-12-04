/**
 * Rango temporal semiabierto [startAt, endAt).
 * Dos rangos se solapan si: a.startAt < b.endAt AND a.endAt > b.startAt.
 * Reservas contiguas (fin == inicio) NO se solapan.
 */
export class TimeRange {
  constructor(
    readonly startAt: Date,
    readonly endAt: Date,
  ) {
    if (startAt.getTime() >= endAt.getTime()) {
      throw new Error('TimeRange: startAt debe ser anterior a endAt');
    }
  }

  overlaps(other: TimeRange): boolean {
    return (
      this.startAt.getTime() < other.endAt.getTime() &&
      this.endAt.getTime() > other.startAt.getTime()
    );
  }

  isContiguousWith(other: TimeRange): boolean {
    return (
      this.endAt.getTime() === other.startAt.getTime() ||
      other.endAt.getTime() === this.startAt.getTime()
    );
  }

  durationMinutes(): number {
    return Math.round((this.endAt.getTime() - this.startAt.getTime()) / 60_000);
  }
}

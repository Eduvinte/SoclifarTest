import {
  BusinessRuleViolationError,
  InvalidStateError,
  NotOwnerError,
} from '../../../shared/domain/errors';
import { Reservation, ReservationStatus } from './reservation.entity';

const base = new Date('2026-01-05T12:00:00Z');
const mk = (
  id: string,
  status: ReservationStatus = ReservationStatus.CONFIRMED,
  checkInRequired = true,
) =>
  new Reservation(
    id,
    'res-1',
    'user-1',
    base,
    new Date(base.getTime() + 3600_000),
    status,
    checkInRequired,
    base,
  );

describe('Reservation — transiciones de estado', () => {
  describe('cancel()', () => {
    const now = new Date('2026-01-04T12:00:00Z'); // antes del startAt

    it('permite al dueño cancelar una reserva futura', () => {
      const r = mk('r1');
      r.cancel('user-1', now);
      expect(r.status).toBe(ReservationStatus.CANCELLED);
    });

    it('rechaza que otro usuario cancele (403 NotOwner)', () => {
      expect(() => mk('r1').cancel('user-2', now)).toThrow(NotOwnerError);
    });

    it('rechaza cancelar una reserva ya cancelada o liberada (409)', () => {
      const cancelled = mk('r1', ReservationStatus.CANCELLED);
      expect(() => cancelled.cancel('user-1', now)).toThrow(InvalidStateError);
      const released = mk('r1', ReservationStatus.RELEASED);
      expect(() => released.cancel('user-1', now)).toThrow(InvalidStateError);
    });

    it('rechaza cancelar una reserva ya iniciada (400)', () => {
      const afterStart = new Date('2026-01-05T13:00:00Z');
      expect(() => mk('r1').cancel('user-1', afterStart)).toThrow(
        BusinessRuleViolationError,
      );
    });
  });

  describe('release()', () => {
    it('libera una reserva confirmada', () => {
      const r = mk('r1');
      r.release();
      expect(r.status).toBe(ReservationStatus.RELEASED);
    });

    it('libera una reserva con check-in', () => {
      const r = mk('r1', ReservationStatus.CHECKED_IN);
      r.release();
      expect(r.status).toBe(ReservationStatus.RELEASED);
    });

    it('rechaza liberar una reserva no confirmada (409)', () => {
      expect(() => mk('r1', ReservationStatus.CANCELLED).release()).toThrow(
        InvalidStateError,
      );
      expect(() => mk('r1', ReservationStatus.RELEASED).release()).toThrow(
        InvalidStateError,
      );
    });
  });

  describe('checkIn()', () => {
    it('permite al dueño hacer check-in dentro de la ventana', () => {
      const r = mk('r1');
      r.checkIn('user-1', new Date(base.getTime() - 10 * 60_000));
      expect(r.status).toBe(ReservationStatus.CHECKED_IN);
    });

    it('rechaza check-in ajeno, temprano o al vencer la tolerancia', () => {
      expect(() =>
        mk('r1').checkIn('user-2', new Date(base.getTime())),
      ).toThrow(NotOwnerError);
      expect(() =>
        mk('r1').checkIn('user-1', new Date(base.getTime() - 16 * 60_000)),
      ).toThrow(BusinessRuleViolationError);
      expect(() =>
        mk('r1').checkIn('user-1', new Date(base.getTime() + 15 * 60_000)),
      ).toThrow(BusinessRuleViolationError);
    });

    it('rechaza una reserva exenta o con estado no confirmado', () => {
      const exempt = mk('r1', ReservationStatus.CONFIRMED, false);
      expect(() => exempt.checkIn('user-1', base)).toThrow(
        BusinessRuleViolationError,
      );
      expect(() =>
        mk('r1', ReservationStatus.CHECKED_IN).checkIn('user-1', base),
      ).toThrow(InvalidStateError);
    });
  });
});

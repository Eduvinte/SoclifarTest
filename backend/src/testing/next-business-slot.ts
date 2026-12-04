import { fromZonedTime, toZonedTime } from 'date-fns-tz';
import { RESERVATION_TZ } from '../modules/reservations/domain/business-rules';

/**
 * Devuelve un slot de reserva válido (lunes 09:00-10:00 local de la sede)
 * calculado dinámicamente respecto a la fecha actual.
 */
export function nextBusinessSlot(from = new Date()): {
  startAt: Date;
  endAt: Date;
} {
  const local = toZonedTime(from, RESERVATION_TZ);
  const target = new Date(
    local.getFullYear(),
    local.getMonth(),
    local.getDate(),
    9,
    0,
    0,
  );
  const daysUntilMonday = (1 - local.getDay() + 7) % 7;
  target.setDate(target.getDate() + daysUntilMonday);
  if (daysUntilMonday === 0 && local.getHours() >= 9) {
    target.setDate(target.getDate() + 7);
  }
  const startAt = fromZonedTime(target, RESERVATION_TZ);
  return { startAt, endAt: new Date(startAt.getTime() + 3600_000) };
}

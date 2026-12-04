import { toZonedTime } from 'date-fns-tz';
import { differenceInMinutes } from 'date-fns';
import { BusinessRuleViolationError } from '../../../shared/domain/errors';

export const RESERVATION_TZ = 'America/Santiago';
export const SLOT_MINUTES = 15;
export const MIN_ANTICIPATION_MINUTES = 15;
export const MAX_DURATION_MINUTES = 4 * 60;
export const BUSINESS_START_HOUR = 8; // 08:00
export const BUSINESS_END_HOUR = 19; // 19:00

const DAYS_OF_WEEK_IN_SPANISH = [
  'Domingo',
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado',
];

/**
 * Política de reglas de negocio para reservas.
 * Todas las validaciones de horario se hacen en hora local de la sede
 * (America/Santiago), no en UTC — especialmente importante en días de cambio DST.
 */
export function assertBusinessRules(
  startAt: Date,
  endAt: Date,
  now: Date,
): void {
  if (!(startAt.getTime() < endAt.getTime())) {
    throw new BusinessRuleViolationError(
      'La fecha de inicio debe ser anterior a la de fin',
    );
  }

  const startLocal = toZonedTime(startAt, RESERVATION_TZ);
  const endLocal = toZonedTime(endAt, RESERVATION_TZ);

  assertOnSlot(
    startLocal,
    'La hora de inicio debe caer en un slot de 15 minutos',
  );
  assertOnSlot(endLocal, 'La hora de fin debe caer en un slot de 15 minutos');

  // Anticipación mínima (tiempo real, no wall-clock)
  if (startAt.getTime() < now.getTime() + MIN_ANTICIPATION_MINUTES * 60_000) {
    throw new BusinessRuleViolationError(
      `La reserva debe comenzar al menos ${MIN_ANTICIPATION_MINUTES} minutos en el futuro`,
    );
  }

  // Duración máxima medida en hora local (wall-clock): el día del cambio DST,
  // 4 horas locales pueden ser 3 o 5 horas reales — la regla es sobre hora local.
  const localDuration = differenceInMinutes(endLocal, startLocal);
  if (localDuration > MAX_DURATION_MINUTES) {
    throw new BusinessRuleViolationError(
      `La duración máxima es de ${MAX_DURATION_MINUTES / 60} horas`,
    );
  }
  if (localDuration <= 0) {
    throw new BusinessRuleViolationError('La duración debe ser positiva');
  }

  // Horario hábil: mismo día (sin cruce de medianoche), lunes a viernes, 08:00–19:00.
  const startDay = startLocal.getDay();
  const endDay = endLocal.getDay();
  if (startDay === 0 || startDay === 6) {
    throw new BusinessRuleViolationError(
      `El horario hábil es de lunes a viernes (${DAYS_OF_WEEK_IN_SPANISH[startDay]})`,
    );
  }
  if (
    startLocal.getFullYear() !== endLocal.getFullYear() ||
    startLocal.getMonth() !== endLocal.getMonth() ||
    startLocal.getDate() !== endLocal.getDate()
  ) {
    throw new BusinessRuleViolationError(
      'Las reservas no pueden cruzar la medianoche',
    );
  }
  if (endDay !== startDay) {
    throw new BusinessRuleViolationError(
      'Las reservas no pueden cruzar la medianoche',
    );
  }

  const startHour = startLocal.getHours();
  const endHour = endLocal.getHours();
  const endMinutes = endLocal.getMinutes();
  if (startHour < BUSINESS_START_HOUR) {
    throw new BusinessRuleViolationError(
      `El horario hábil comienza a las ${BUSINESS_START_HOUR}:00`,
    );
  }
  if (
    endHour > BUSINESS_END_HOUR ||
    (endHour === BUSINESS_END_HOUR && endMinutes > 0)
  ) {
    throw new BusinessRuleViolationError(
      `El horario hábil termina a las ${BUSINESS_END_HOUR}:00`,
    );
  }
}

function assertOnSlot(localDate: Date, message: string): void {
  const ok =
    localDate.getMinutes() % SLOT_MINUTES === 0 &&
    localDate.getSeconds() === 0 &&
    localDate.getMilliseconds() === 0;
  if (!ok) {
    throw new BusinessRuleViolationError(message);
  }
}

const TZ = 'America/Santiago';

const dateFormatter = new Intl.DateTimeFormat('es-CL', {
  timeZone: TZ,
  weekday: 'short',
  day: '2-digit',
  month: 'short',
});

const timeFormatter = new Intl.DateTimeFormat('es-CL', {
  timeZone: TZ,
  hour: '2-digit',
  minute: '2-digit',
});

const dayFormatter = new Intl.DateTimeFormat('es-CL', {
  timeZone: TZ,
  weekday: 'long',
  day: '2-digit',
  month: 'long',
  year: 'numeric',
});

const dateTimeFormatter = new Intl.DateTimeFormat('es-CL', {
  timeZone: TZ,
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

/** "lun 08 dic" */
export function formatDateShort(value: string | Date): string {
  return dateFormatter.format(toDate(value));
}

/** "09:00" */
export function formatTime(value: string | Date): string {
  return timeFormatter.format(toDate(value));
}

/** "09:00 – 10:00" */
export function formatTimeRange(startAt: string | Date, endAt: string | Date): string {
  return `${formatTime(startAt)} – ${formatTime(endAt)}`;
}

/** "lunes 08 de diciembre de 2026" */
export function formatDateLong(value: string | Date): string {
  return dayFormatter.format(toDate(value));
}

/** "04 dic 2026, 13:45" */
export function formatDateTime(value: string | Date): string {
  return dateTimeFormatter.format(toDate(value));
}

/** "lun 08 dic, 09:00 – 10:00" */
export function formatSlot(startAt: string | Date, endAt: string | Date): string {
  return `${formatDateShort(startAt)}, ${formatTimeRange(startAt, endAt)}`;
}

/** Hora local (America/Santiago) como "HH:MM" de una fecha UTC. */
export function localTimeOf(value: string | Date): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: TZ,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(toDate(value));
  const hour = parts.find((p) => p.type === 'hour')?.value ?? '00';
  const minute = parts.find((p) => p.type === 'minute')?.value ?? '00';
  return `${hour}:${minute}`;
}

/** Día de la semana local: 0 (domingo) a 6 (sábado). */
export function localWeekday(value: string | Date): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: TZ,
    weekday: 'short',
  }).formatToParts(toDate(value));
  const weekday = parts.find((p) => p.type === 'weekday')?.value;
  const map: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  return map[weekday ?? 'Sun'] ?? 0;
}

function toDate(value: string | Date): Date {
  return value instanceof Date ? value : new Date(value);
}

const BUSINESS_START_HOUR = 8;
const BUSINESS_END_HOUR = 19;

/**
 * Offset (en minutos) de America/Santiago para un "wall time" dado
 * (un Date cuyos campos representan la hora local de la sede).
 */
function zoneOffsetMinutes(wallTime: Date): number {
  const utcGuess = wallTime.getTime();
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: RESERVATION_TZ,
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(new Date(utcGuess));
  const value = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  const realWallAsUtc = Date.UTC(
    value('year'),
    value('month') - 1,
    value('day'),
    value('hour'),
    value('minute'),
    value('second'),
  );
  return Math.round((realWallAsUtc - utcGuess) / 60_000);
}

/**
 * Convierte un wall time local (America/Santiago) al instante UTC real.
 */
export function zonedToUtc(wallTime: Date): Date {
  return new Date(wallTime.getTime() - zoneOffsetMinutes(wallTime) * 60_000);
}

/**
 * Rango UTC del horario hábil (08:00–19:00 local) de un día local dado.
 */
export function zonedBusinessDayRange(localDay: Date): { from: Date; to: Date } {
  const startWall = new Date(Date.UTC(
    localDay.getFullYear(),
    localDay.getMonth(),
    localDay.getDate(),
    BUSINESS_START_HOUR,
    0,
    0,
  ));
  const endWall = new Date(Date.UTC(
    localDay.getFullYear(),
    localDay.getMonth(),
    localDay.getDate(),
    BUSINESS_END_HOUR,
    0,
    0,
  ));
  return { from: zonedToUtc(startWall), to: zonedToUtc(endWall) };
}

export const RESERVATION_TZ = TZ;

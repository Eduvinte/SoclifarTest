import type { ReservationStatus, ResourceType } from '@/shared/types/api';

/** Reglas de negocio (espejo de backend, solo para UX; la autoridad es el backend). */
export const SLOT_MINUTES = 15;
export const MIN_ANTICIPATION_MINUTES = 15;
export const CHECK_IN_EARLY_MINUTES = 15;
export const NO_SHOW_GRACE_MINUTES = 15;
export const MAX_DURATION_HOURS = 4;
export const BUSINESS_START_HOUR = 8;
export const BUSINESS_END_HOUR = 19;
export const RESERVATION_TZ = 'America/Santiago';

export const RESOURCE_TYPE_LABELS: Record<ResourceType, string> = {
  MEETING_ROOM: 'Sala de reunión',
  AV_EQUIPMENT: 'Equipo audiovisual',
  VISITOR_PARKING: 'Estacionamiento visita',
};

export const RESERVATION_STATUS_LABELS: Record<ReservationStatus, string> = {
  CONFIRMED: 'Confirmada',
  CHECKED_IN: 'Check-in realizado',
  CANCELLED: 'Cancelada',
  RELEASED: 'Liberada',
  NO_SHOW: 'No se presentó',
};

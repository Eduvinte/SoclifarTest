-- Estados del flujo de check-in y no-show.
ALTER TYPE "reservation_status" ADD VALUE 'CHECKED_IN';
ALTER TYPE "reservation_status" ADD VALUE 'NO_SHOW';

ALTER TYPE "reservation_event_type" ADD VALUE 'CHECKED_IN';
ALTER TYPE "reservation_event_type" ADD VALUE 'NO_SHOW';

-- PostgreSQL exige confirmar los nuevos valores antes de usarlos en una
-- restricción. La estructura se aplica en la migración siguiente.

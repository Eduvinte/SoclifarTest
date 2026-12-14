-- Los eventos automáticos se atribuyen explícitamente al sistema, no a un usuario ficticio.
CREATE TYPE "reservation_event_actor_type" AS ENUM ('USER', 'SYSTEM');

ALTER TABLE "reservation_events"
  ADD COLUMN "actor_type" "reservation_event_actor_type" NOT NULL DEFAULT 'USER',
  ALTER COLUMN "actor_user_id" DROP NOT NULL;

ALTER TABLE "reservation_events" ADD CONSTRAINT "reservation_events_actor_consistency"
  CHECK (
    ("actor_type" = 'USER' AND "actor_user_id" IS NOT NULL)
    OR ("actor_type" = 'SYSTEM' AND "actor_user_id" IS NULL)
  );

-- Rollout seguro: las reservas existentes quedan exentas. La aplicación decide
-- si las nuevas requieren check-in mediante CHECK_IN_ENABLED.
ALTER TABLE "reservations"
  ADD COLUMN "check_in_required" BOOLEAN NOT NULL DEFAULT false;

-- CONFIRMED y CHECKED_IN son estados bloqueantes. NO_SHOW libera el recurso.
ALTER TABLE "reservations" DROP CONSTRAINT "reservations_no_overlap";
ALTER TABLE "reservations" ADD CONSTRAINT "reservations_no_overlap"
  EXCLUDE USING gist (
    "resource_id" WITH =,
    tstzrange("start_at", "end_at") WITH &&
  )
  WHERE ("status" IN ('CONFIRMED', 'CHECKED_IN'));

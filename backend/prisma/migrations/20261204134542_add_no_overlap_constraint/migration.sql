-- Extensión requerida por la restricción EXCLUDE (btree_gist).
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- Regla crítica de no-solapamiento: dos reservas CONFIRMED del mismo recurso
-- no pueden superponerse en el tiempo (intervalos semiabiertos [start_at, end_at)).
-- Solo aplica a reservas CONFIRMED: canceladas/liberadas no bloquean disponibilidad.
-- Esta es la última barrera contra condiciones de carrera; la app la complementa
-- con una verificación en transacción y mapea 23P01 -> HTTP 409.
ALTER TABLE "reservations" ADD CONSTRAINT "reservations_no_overlap"
  EXCLUDE USING gist (
    "resource_id" WITH =,
    tstzrange("start_at", "end_at") WITH &&
  )
  WHERE ("status" = 'CONFIRMED');

import { OverlapConflictError } from '../../../../shared/domain/errors';

/**
 * Convierte errores de PostgreSQL (vía Prisma) en errores de dominio.
 * La violación de la restricción EXCLUDE (código SQLSTATE 23P01) es la
 * garantía final de no-solapamiento ante condiciones de carrera.
 */
export function mapPrismaError(error: unknown): unknown {
  if (!(error instanceof Error)) {
    return error;
  }
  const code =
    (error as { code?: string }).code ??
    (error as { meta?: { code?: string } }).meta?.code;
  const message = error.message ?? '';
  if (
    code === '23P01' ||
    message.includes('23P01') ||
    message.includes('exclusion_violation')
  ) {
    return new OverlapConflictError(
      'El recurso ya está reservado en ese horario',
    );
  }
  return error;
}

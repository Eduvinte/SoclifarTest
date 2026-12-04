'use client';

import { useState } from 'react';
import { useAdminReservations } from '@/features/admin/hooks/use-admin-reservations';
import { useReleaseReservation } from '@/features/admin/hooks/use-release-reservation';
import { formatSlot } from '@/shared/lib/dates';
import { RESOURCE_TYPE_LABELS } from '@/shared/lib/constants';
import type { ReservationStatus } from '@/shared/types/api';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/ui/table';
import { Button } from '@/shared/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select';
import { Alert } from '@/shared/ui/alert';
import { Skeleton } from '@/shared/ui/skeleton';
import { EmptyState } from '@/shared/ui/empty-state';
import { ReservationStatusBadge } from '@/shared/ui/reservation-status-badge';
import { Spinner } from '@/shared/ui/spinner';

type StatusFilter = ReservationStatus | 'ALL';

export function AdminReservationsTable() {
  const [status, setStatus] = useState<StatusFilter>('ALL');
  const { reservations, loading, error, reload } = useAdminReservations(status);
  const { release, releasingId } = useReleaseReservation();

  async function onRelease(id: string) {
    const ok = await release(id);
    if (ok) {
      void reload();
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <Select value={status} onValueChange={(value) => setStatus(value as StatusFilter)}>
          <SelectTrigger className="w-48">
            <SelectValue>
              {status === 'ALL'
                ? 'Todas'
                : status === 'CONFIRMED'
                  ? 'Confirmadas'
                  : status === 'CANCELLED'
                    ? 'Canceladas'
                    : 'Liberadas'}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Todas</SelectItem>
            <SelectItem value="CONFIRMED">Confirmadas</SelectItem>
            <SelectItem value="CANCELLED">Canceladas</SelectItem>
            <SelectItem value="RELEASED">Liberadas</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {error ? <Alert variant="destructive">{error}</Alert> : null}

      {loading ? (
        <Skeleton className="h-48 w-full" />
      ) : reservations.length === 0 ? (
        <EmptyState title="Sin reservas" description="No hay reservas que coincidan con el filtro." />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-surface shadow-sm">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Recurso</TableHead>
                <TableHead>Usuario</TableHead>
                <TableHead>Horario</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {reservations.map((reservation) => (
                <TableRow key={reservation.id}>
                  <TableCell>
                    <span className="block font-medium">{reservation.resourceName}</span>
                    <span className="text-xs text-text-muted">
                      {reservation.resourceType ? RESOURCE_TYPE_LABELS[reservation.resourceType] : ''}
                    </span>
                  </TableCell>
                  <TableCell>{reservation.userName ?? '—'}</TableCell>
                  <TableCell className="tabular-nums">
                    {formatSlot(reservation.startAt, reservation.endAt)}
                  </TableCell>
                  <TableCell>
                    <ReservationStatusBadge status={reservation.status} />
                  </TableCell>
                  <TableCell className="text-right">
                    {reservation.status === 'CONFIRMED' ? (
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={releasingId === reservation.id}
                        onClick={() => onRelease(reservation.id)}
                      >
                        {releasingId === reservation.id ? (
                          <Spinner aria-label="Liberando" />
                        ) : (
                          'Liberar'
                        )}
                      </Button>
                    ) : null}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}

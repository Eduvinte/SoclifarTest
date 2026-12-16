'use client';

import { useState } from 'react';
import { useAdminReservations } from '@/features/admin/hooks/use-admin-reservations';
import { useReleaseReservation } from '@/features/admin/hooks/use-release-reservation';
import { formatDateTime, formatSlot } from '@/shared/lib/dates';
import { RESERVATION_STATUS_LABELS, RESOURCE_TYPE_LABELS } from '@/shared/lib/constants';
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
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select';
import { Alert } from '@/shared/ui/alert';
import { Skeleton } from '@/shared/ui/skeleton';
import { EmptyState } from '@/shared/ui/empty-state';
import { ReservationStatusBadge } from '@/shared/ui/reservation-status-badge';
import { Spinner } from '@/shared/ui/spinner';

type StatusFilter = ReservationStatus | 'ALL';

const STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: 'ALL', label: 'Todas' },
  { value: 'CONFIRMED', label: RESERVATION_STATUS_LABELS.CONFIRMED },
  { value: 'CHECKED_IN', label: RESERVATION_STATUS_LABELS.CHECKED_IN },
  { value: 'CANCELLED', label: RESERVATION_STATUS_LABELS.CANCELLED },
  { value: 'RELEASED', label: RESERVATION_STATUS_LABELS.RELEASED },
  { value: 'NO_SHOW', label: RESERVATION_STATUS_LABELS.NO_SHOW },
];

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
          <SelectTrigger className="w-48" aria-label="Filtrar reservas por estado">
            <SelectValue>
              {STATUS_OPTIONS.find((option) => option.value === status)?.label}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {STATUS_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectGroup>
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
                <TableHead aria-sort="descending">Creada</TableHead>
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
                  <TableCell className="tabular-nums">
                    <time dateTime={reservation.createdAt}>{formatDateTime(reservation.createdAt)}</time>
                  </TableCell>
                  <TableCell>
                    <ReservationStatusBadge status={reservation.status} />
                  </TableCell>
                  <TableCell className="text-right">
                    {reservation.status === 'CONFIRMED' || reservation.status === 'CHECKED_IN' ? (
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

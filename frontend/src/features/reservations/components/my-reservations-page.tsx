'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { useMyReservations } from '@/features/reservations/hooks/use-my-reservations';
import { useCancelReservation } from '@/features/reservations/hooks/use-cancel-reservation';
import { useCheckInReservation } from '@/features/reservations/hooks/use-check-in-reservation';
import { formatDateTime, formatSlot } from '@/shared/lib/dates';
import {
  CHECK_IN_EARLY_MINUTES,
  NO_SHOW_GRACE_MINUTES,
  RESOURCE_TYPE_LABELS,
} from '@/shared/lib/constants';
import type { Reservation } from '@/shared/types/api';
import { Card, CardContent } from '@/shared/ui/card';
import { Button } from '@/shared/ui/button';
import { Alert } from '@/shared/ui/alert';
import { Skeleton } from '@/shared/ui/skeleton';
import { EmptyState } from '@/shared/ui/empty-state';
import { ReservationStatusBadge } from '@/shared/ui/reservation-status-badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import { Spinner } from '@/shared/ui/spinner';
import Link from 'next/link';
import { buttonVariants } from '@/shared/ui/button';
import { cn } from '@/shared/lib/utils';
import { CalendarDaysIcon, CheckCircle2Icon, PackageIcon, PlusIcon } from 'lucide-react';

interface ReservationCardProps {
  reservation: Reservation;
  canCancel: boolean;
  canCheckIn: boolean;
  checkInHint?: string;
  onCancel?: () => void;
  onCheckIn?: () => void;
  checkingIn?: boolean;
}

function ReservationCard({
  reservation,
  canCancel,
  canCheckIn,
  checkInHint,
  onCancel,
  onCheckIn,
  checkingIn,
}: ReservationCardProps) {
  return (
    <Card className="transition-shadow hover:shadow-md">
      <CardContent className="flex flex-wrap items-center justify-between gap-4 py-1">
        <div className="flex min-w-0 items-center gap-4">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
            <PackageIcon className="size-5" aria-hidden="true" />
          </span>
          <div className="flex min-w-0 flex-col gap-1">
            <span className="truncate font-semibold">{reservation.resourceName ?? 'Recurso'}</span>
            <span className="text-sm text-text-muted">
              {reservation.resourceType ? RESOURCE_TYPE_LABELS[reservation.resourceType] : ''} ·{' '}
              {formatSlot(reservation.startAt, reservation.endAt)}
            </span>
          </div>
        </div>
        <div className="flex flex-col items-end gap-2">
          <div className="flex flex-wrap items-center justify-end gap-2">
            <ReservationStatusBadge status={reservation.status} />
            {canCheckIn && onCheckIn ? (
              <Button size="sm" onClick={onCheckIn} disabled={checkingIn}>
                {checkingIn ? <Spinner aria-label="Registrando check-in" /> : <CheckCircle2Icon />}
                Hacer check-in
              </Button>
            ) : null}
            {reservation.status === 'CONFIRMED' && canCancel && onCancel ? (
              <Button variant="destructive" size="sm" onClick={onCancel}>
                Cancelar
              </Button>
            ) : null}
          </div>
          {checkInHint ? <span className="text-xs text-text-muted">{checkInHint}</span> : null}
        </div>
      </CardContent>
    </Card>
  );
}

function getCheckInState(reservation: Reservation, now: number) {
  if (!reservation.checkInRequired || reservation.status !== 'CONFIRMED') {
    return { enabled: false };
  }
  const start = new Date(reservation.startAt).getTime();
  const opensAt = start - CHECK_IN_EARLY_MINUTES * 60_000;
  const closesAt = start + NO_SHOW_GRACE_MINUTES * 60_000;
  if (now < opensAt) {
    return {
      enabled: false,
      hint: `Check-in disponible desde ${formatDateTime(new Date(opensAt))}`,
    };
  }
  if (now >= closesAt) {
    return { enabled: false, hint: 'Ventana de check-in vencida' };
  }
  return {
    enabled: true,
    hint: `Disponible hasta ${formatDateTime(new Date(closesAt))}`,
  };
}

export function MyReservationsPage() {
  const { upcoming, history, loading, error, reload, now } = useMyReservations();
  const { cancel, cancellingId } = useCancelReservation();
  const { checkIn, checkingInId } = useCheckInReservation();
  const [toCancel, setToCancel] = useState<Reservation | null>(null);

  async function confirmCancel() {
    if (!toCancel) {
      return;
    }
    const ok = await cancel(toCancel.id);
    if (ok) {
      toast.success('Reserva cancelada');
      setToCancel(null);
      void reload();
    }
  }

  async function performCheckIn(reservation: Reservation) {
    const ok = await checkIn(reservation.id);
    if (ok) {
      void reload();
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="flex flex-col gap-1">
          <p className="text-sm font-semibold text-primary">Tu agenda</p>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Mis reservas</h1>
          <p className="text-sm text-text-muted">Revisa tus próximas reservas y el historial de tu cuenta.</p>
        </div>
        <Link href="/" className={cn(buttonVariants(), 'self-start sm:self-auto')}>
          <PlusIcon />
          Nueva reserva
        </Link>
      </div>

      {error ? <Alert variant="destructive">{error}</Alert> : null}

      <section className="flex flex-col gap-3">
        <h2 className="flex items-center gap-2 text-base font-semibold">
          <CalendarDaysIcon className="size-5 text-primary" aria-hidden="true" />
          Próximas reservas
        </h2>
        {loading ? (
          <Skeleton className="h-20 w-full" />
        ) : upcoming.length === 0 ? (
          <EmptyState
            title="No tienes reservas próximas"
            description="Selecciona un recurso en Disponibilidad para crear una."
          />
        ) : (
          upcoming.map((reservation) => {
            const checkInState = getCheckInState(reservation, now);
            return (
              <ReservationCard
                key={reservation.id}
                reservation={reservation}
                canCancel={
                  reservation.status === 'CONFIRMED' &&
                  new Date(reservation.startAt).getTime() > now
                }
                canCheckIn={checkInState.enabled}
                checkInHint={checkInState.hint}
                checkingIn={checkingInId === reservation.id}
                onCheckIn={() => void performCheckIn(reservation)}
                onCancel={() => setToCancel(reservation)}
              />
            );
          })
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-base font-semibold">Historial</h2>
        {loading ? (
          <Skeleton className="h-20 w-full" />
        ) : history.length === 0 ? (
          <EmptyState title="Sin historial" description="Tus reservas pasadas o canceladas aparecerán aquí." />
        ) : (
          history.map((reservation) => (
            <ReservationCard
              key={reservation.id}
              reservation={reservation}
              canCancel={false}
              canCheckIn={false}
            />
          ))
        )}
      </section>

      <Dialog open={toCancel !== null} onOpenChange={(open) => !open && setToCancel(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancelar reserva</DialogTitle>
            <DialogDescription>
              {toCancel
                ? `¿Seguro que quieres cancelar la reserva de ${toCancel.resourceName ?? 'este recurso'} el ${formatSlot(toCancel.startAt, toCancel.endAt)}?`
                : ''}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setToCancel(null)}>
              Volver
            </Button>
            <Button variant="destructive" onClick={confirmCancel} disabled={cancellingId !== null}>
              {cancellingId !== null ? <Spinner aria-label="Cancelando" /> : 'Cancelar reserva'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

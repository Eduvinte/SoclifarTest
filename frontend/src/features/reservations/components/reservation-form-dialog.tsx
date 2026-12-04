'use client';

import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { useCreateReservation } from '@/features/reservations/hooks/use-create-reservation';
import { formatTime, localTimeOf } from '@/shared/lib/dates';
import { MAX_DURATION_HOURS } from '@/shared/lib/constants';
import { Button } from '@/shared/ui/button';
import { Label } from '@/shared/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import { Alert } from '@/shared/ui/alert';
import { Spinner } from '@/shared/ui/spinner';

interface ReservationFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  resourceId: string;
  defaultStartAt: Date;
  defaultEndAt: Date;
  onCreated: () => void;
}

const DURATION_OPTIONS = [15, 30, 45, 60, 90, 120, 150, 180, 210, 240];

export function ReservationFormDialog({
  open,
  onOpenChange,
  resourceId,
  defaultStartAt,
  defaultEndAt,
  onCreated,
}: ReservationFormDialogProps) {
  const { create, pending, error } = useCreateReservation();
  const [duration, setDuration] = useState(() =>
    Math.max(15, Math.round((defaultEndAt.getTime() - defaultStartAt.getTime()) / 60_000)),
  );

  const startAt = defaultStartAt;
  const endAt = useMemo(() => new Date(startAt.getTime() + duration * 60_000), [startAt, duration]);

  const options = useMemo(() => {
    const maxUntilBusinessEnd = Math.max(15, 19 * 60 - minutesOf(localTimeOf(startAt)));
    const capped = Math.min(MAX_DURATION_HOURS * 60, maxUntilBusinessEnd);
    return DURATION_OPTIONS.filter((option) => option <= capped);
  }, [startAt]);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    const created = await create({ resourceId, startAt, endAt });
    if (created) {
      toast.success('Reserva creada', {
        description: `${formatTime(startAt)} – ${formatTime(endAt)}`,
      });
      onOpenChange(false);
      onCreated();
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Crear reserva</DialogTitle>
          <DialogDescription>
            Inicio: {formatTime(startAt)} · duración máxima {MAX_DURATION_HOURS} horas
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          {error ? (
            <Alert variant="destructive" role="alert" aria-live="polite">
              {error}
            </Alert>
          ) : null}
          <div className="flex flex-col gap-2">
            <Label htmlFor="duration">Duración</Label>
            <Select value={String(duration)} onValueChange={(value) => setDuration(Number(value))}>
              <SelectTrigger id="duration">
                <SelectValue>
                  {duration < 60 ? `${duration} min` : `${duration / 60} ${duration === 60 ? 'hora' : 'horas'}`}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {options.map((option) => (
                  <SelectItem key={option} value={String(option)}>
                    {option < 60 ? `${option} min` : `${option / 60} ${option === 60 ? 'hora' : 'horas'}`}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? <Spinner aria-label="Creando reserva" /> : 'Confirmar reserva'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function minutesOf(time: string): number {
  const [hours, minutes] = time.split(':').map(Number);
  return (hours ?? 0) * 60 + (minutes ?? 0);
}

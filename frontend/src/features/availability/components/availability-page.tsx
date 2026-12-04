'use client';

import { useEffect, useMemo, useState } from 'react';
import { useResources } from '@/features/availability/hooks/use-resources';
import { useAvailability } from '@/features/availability/hooks/use-availability';
import { Slot, SlotColumn, SlotGrid } from '@/features/availability/components/slot-grid';
import { ReservationFormDialog } from '@/features/reservations/components/reservation-form-dialog';
import { useAuth } from '@/features/auth/hooks/use-auth';
import {
  formatDateLong,
  formatDateShort,
  localWeekday,
  zonedBusinessDayRange,
} from '@/shared/lib/dates';
import { BUSINESS_END_HOUR, BUSINESS_START_HOUR, RESOURCE_TYPE_LABELS, SLOT_MINUTES } from '@/shared/lib/constants';
import { Button } from '@/shared/ui/button';
import { Card, CardContent } from '@/shared/ui/card';
import { Label } from '@/shared/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select';
import { Skeleton } from '@/shared/ui/skeleton';
import { Alert } from '@/shared/ui/alert';
import { EmptyState } from '@/shared/ui/empty-state';
import { Calendar } from '@/shared/ui/calendar';
import { CalendarIcon, ChevronLeftIcon, ChevronRightIcon } from 'lucide-react';
import Link from 'next/link';

interface SelectedRange {
  startAt: Date;
  endAt: Date;
}

function buildDaySlots(localDay: Date, isBusy: (start: Date, end: Date) => boolean): Slot[] {
  const { from, to } = zonedBusinessDayRange(localDay);
  const slots: Slot[] = [];
  const now = Date.now();
  for (let cursor = from.getTime(); cursor < to.getTime(); cursor += SLOT_MINUTES * 60_000) {
    const startAt = new Date(cursor);
    const endAt = new Date(cursor + SLOT_MINUTES * 60_000);
    slots.push({ startAt, endAt, busy: isBusy(startAt, endAt), past: startAt.getTime() <= now });
  }
  return slots;
}

const weekdayShort = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];

export function AvailabilityPage() {
  const { resources, loading: loadingResources, error: resourcesError } = useResources();
  const { status } = useAuth();

  const [resourceId, setResourceId] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  const [selectedDate, setSelectedDate] = useState<Date>(() => new Date(0));
  const [view, setView] = useState<'day' | 'week'>('day');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedRange, setSelectedRange] = useState<SelectedRange | null>(null);
  const [calendarOpen, setCalendarOpen] = useState(false);

  // El reloj solo se lee en el cliente (Next bloquea Date.now() en prerender).
  useEffect(() => {
    const now = new Date();
    setSelectedDate(new Date(now.getFullYear(), now.getMonth(), now.getDate()));
    setMounted(true);
  }, []);

  const activeResourceId = resourceId ?? resources[0]?.id ?? null;

  const weekStart = useMemo(() => {
    const day = localWeekday(selectedDate); // 0 domingo
    const monday = new Date(selectedDate);
    monday.setDate(monday.getDate() - ((day + 6) % 7));
    return monday;
  }, [selectedDate]);

  const range = useMemo(() => {
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekEnd.getDate() + 6);
    const { from } = zonedBusinessDayRange(weekStart);
    const { to } = zonedBusinessDayRange(weekEnd);
    return { from, to };
  }, [weekStart]);

  const { loading: loadingAvailability, error: availabilityError, isBusy, reload } = useAvailability({
    resourceId: activeResourceId,
    from: range.from,
    to: range.to,
    enabled: activeResourceId !== null,
  });

  const columns: SlotColumn[] = useMemo(() => {
    if (!mounted) {
      return [];
    }
    if (view === 'day') {
      const day = new Date(selectedDate);
      return [
        {
          key: 'day',
          title: formatDateShort(day),
          subtitle: weekdayShort[localWeekday(day)],
          slots: buildDaySlots(day, isBusy),
        },
      ];
    }
    return Array.from({ length: 7 }, (_, i) => {
      const day = new Date(weekStart);
      day.setDate(day.getDate() + i);
      return {
        key: day.toISOString(),
        title: weekdayShort[localWeekday(day)],
        subtitle: formatDateShort(day),
        slots: buildDaySlots(day, isBusy),
      };
    });
  }, [mounted, view, selectedDate, weekStart, isBusy]);

  const selectRange = (slot: Slot) => {
    setSelectedRange({ startAt: slot.startAt, endAt: slot.endAt });
    setDialogOpen(true);
  };

  const changeDay = (delta: number) => {
    const next = new Date(selectedDate);
    next.setDate(next.getDate() + delta);
    setSelectedDate(next);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold">Disponibilidad</h1>
        <p className="text-sm text-text-muted">
          Horario hábil: {BUSINESS_START_HOUR}:00 – {BUSINESS_END_HOUR}:00 · slots de {SLOT_MINUTES} min · máximo 4
          horas por reserva
        </p>
      </div>

      {status === 'anonymous' ? (
        <Alert role="alert">
          <Link href="/login" className="font-medium underline">
            Inicia sesión
          </Link>{' '}
          para reservar recursos.
        </Alert>
      ) : null}

      <Card>
        <CardContent className="flex flex-wrap items-end gap-3 py-4">
          <div className="flex flex-col gap-2">
            <Label>Recurso</Label>
            {loadingResources ? (
              <Skeleton className="h-9 w-56" />
            ) : (
              <Select value={activeResourceId ?? ''} onValueChange={setResourceId}>
                <SelectTrigger className="w-64">
                  <SelectValue placeholder="Selecciona un recurso" />
                </SelectTrigger>
                <SelectContent>
                  {resources.map((resource) => (
                    <SelectItem key={resource.id} value={resource.id}>
                      {resource.name} · {RESOURCE_TYPE_LABELS[resource.type]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Button variant="outline" size="icon" onClick={() => changeDay(view === 'day' ? -1 : -7)} aria-label="Anterior">
              <ChevronLeftIcon />
            </Button>
            <Button
              variant="outline"
              className="min-w-40"
              onClick={() => setCalendarOpen((open) => !open)}
            >
              <CalendarIcon />
              {view === 'day' ? formatDateLong(selectedDate) : `Semana del ${formatDateShort(weekStart)}`}
            </Button>
            {calendarOpen ? (
              <div className="absolute z-10 mt-56">
                <Calendar
                  mode="single"
                  selected={selectedDate}
                  onSelect={(day) => {
                    if (day) {
                      setSelectedDate(day);
                      setCalendarOpen(false);
                    }
                  }}
                />
              </div>
            ) : null}
            <Button variant="outline" size="icon" onClick={() => changeDay(view === 'day' ? 1 : 7)} aria-label="Siguiente">
              <ChevronRightIcon />
            </Button>
          </div>

          <div className="flex gap-1">
            <Button variant={view === 'day' ? 'default' : 'outline'} onClick={() => setView('day')}>
              Día
            </Button>
            <Button variant={view === 'week' ? 'default' : 'outline'} onClick={() => setView('week')}>
              Semana
            </Button>
          </div>
        </CardContent>
      </Card>

      {resourcesError ? <Alert variant="destructive">{resourcesError}</Alert> : null}
      {availabilityError ? <Alert variant="destructive">{availabilityError}</Alert> : null}

      {loadingResources ? (
        <Skeleton className="h-64 w-full" />
      ) : resources.length === 0 ? (
        <EmptyState title="No hay recursos disponibles" description="Pide al administrador que cree recursos." />
      ) : loadingAvailability ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <SlotGrid columns={columns} onSelect={selectRange} selected={selectedRange} />
      )}

      {activeResourceId && selectedRange ? (
        <ReservationFormDialog
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          resourceId={activeResourceId}
          defaultStartAt={selectedRange.startAt}
          defaultEndAt={selectedRange.endAt}
          onCreated={() => {
            void reload();
          }}
        />
      ) : null}
    </div>
  );
}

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
import { Button, buttonVariants } from '@/shared/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card';
import { Label } from '@/shared/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select';
import { Skeleton } from '@/shared/ui/skeleton';
import { Spinner } from '@/shared/ui/spinner';
import { Alert } from '@/shared/ui/alert';
import { EmptyState } from '@/shared/ui/empty-state';
import { Calendar } from '@/shared/ui/calendar';
import {
  ArrowRightIcon,
  CalendarCheck2Icon,
  CalendarIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  Building2Icon,
  Clock3Icon,
  InfoIcon,
  MapPinIcon,
} from 'lucide-react';
import Link from 'next/link';
import { cn } from '@/shared/lib/utils';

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
const monthShort = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic'];

export function AvailabilityPage() {
  const { status } = useAuth();
  const isAuthenticated = status === 'authenticated';
  const { resources, loading: loadingResources, error: resourcesError } = useResources({
    enabled: isAuthenticated,
  });

  const [resourceId, setResourceId] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  const [selectedDate, setSelectedDate] = useState<Date>(() => new Date(0));
  const [view, setView] = useState<'day' | 'week'>('week');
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
  const activeResource = resources.find((resource) => resource.id === activeResourceId);

  const weekStart = useMemo(() => {
    const day = localWeekday(selectedDate); // 0 domingo
    const monday = new Date(selectedDate);
    monday.setDate(monday.getDate() - ((day + 6) % 7));
    return monday;
  }, [selectedDate]);

  const range = useMemo(() => {
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekEnd.getDate() + 4);
    const { from } = zonedBusinessDayRange(weekStart);
    const { to } = zonedBusinessDayRange(weekEnd);
    return { from, to };
  }, [weekStart]);

  const { loading: loadingAvailability, error: availabilityError, isBusy, reload } = useAvailability({
    resourceId: activeResourceId,
    from: range.from,
    to: range.to,
    enabled: isAuthenticated && activeResourceId !== null,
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
          date: day,
          slots: buildDaySlots(day, isBusy),
        },
      ];
    }
    return Array.from({ length: 5 }, (_, i) => {
      const day = new Date(weekStart);
      day.setDate(day.getDate() + i);
      return {
        key: day.toISOString(),
        title: weekdayShort[localWeekday(day)],
        subtitle: `${day.getDate()} ${monthShort[day.getMonth()]}`,
        date: day,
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

  const workweekEnd = useMemo(() => {
    const friday = new Date(weekStart);
    friday.setDate(friday.getDate() + 4);
    return friday;
  }, [weekStart]);

  if (status === 'loading') {
    return (
      <div className="flex justify-center py-16">
        <Spinner aria-label="Comprobando sesión" className="size-6" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="grid min-h-[calc(100vh-11rem)] place-items-center py-8">
        <Card className="w-full max-w-2xl text-center shadow-md">
          <CardHeader className="items-center gap-3 px-6 pt-4">
            <span className="flex size-14 items-center justify-center rounded-2xl bg-primary-soft text-primary">
              <CalendarCheck2Icon className="size-7" aria-hidden="true" />
            </span>
            <CardTitle className="text-2xl font-bold sm:text-3xl">Reserva recursos sin complicaciones</CardTitle>
            <p className="max-w-lg text-sm leading-6 text-text-muted sm:text-base">
              Consulta disponibilidad, organiza tus próximas reservas y encuentra el horario que necesitas desde un solo lugar.
            </p>
          </CardHeader>
          <CardContent className="flex flex-col items-center gap-4 pb-4">
            <div className="flex flex-col gap-3 sm:flex-row">
              <Link href="/login" className={cn(buttonVariants({ size: 'lg' }), 'min-w-40')}>
                Iniciar sesión
                <ArrowRightIcon />
              </Link>
              <Link href="/registro" className={cn(buttonVariants({ variant: 'outline', size: 'lg' }), 'min-w-40')}>
                Crear cuenta
              </Link>
            </div>
            <p className="flex items-center gap-2 text-xs text-text-muted">
              <Clock3Icon className="size-4" aria-hidden="true" />
              Reservas de lunes a viernes, de {BUSINESS_START_HOUR}:00 a {BUSINESS_END_HOUR}:00
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="flex flex-col gap-1">
          <p className="text-sm font-semibold text-primary">Calendario de recursos</p>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Disponibilidad</h1>
          <p className="text-sm leading-6 text-text-muted">Reserva y gestiona espacios y recursos de manera simple.</p>
        </div>
        <Link href="/mis-reservas" className={buttonVariants({ variant: 'outline' })}>
          <CalendarCheck2Icon />
          Ver mis reservas
        </Link>
      </div>

      <Card className="overflow-visible">
        <CardContent className="grid gap-4 py-1 lg:grid-cols-[minmax(220px,1fr)_auto_auto] lg:items-end">
          <div className="flex min-w-0 flex-col gap-2">
            <Label>Recurso</Label>
            {loadingResources ? (
              <Skeleton className="h-10 w-full" />
            ) : (
              <Select value={activeResourceId ?? ''} onValueChange={setResourceId}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Selecciona un recurso">
                    {activeResource
                      ? `${activeResource.name} · ${RESOURCE_TYPE_LABELS[activeResource.type]}`
                      : 'Selecciona un recurso'}
                  </SelectValue>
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

          <div className="relative grid min-w-0 grid-cols-[2.5rem_minmax(0,1fr)_2.5rem] items-center gap-2">
            <Button variant="outline" size="icon" onClick={() => changeDay(view === 'day' ? -1 : -7)} aria-label="Anterior">
              <ChevronLeftIcon />
            </Button>
            <Button
              variant="outline"
              className="min-w-0 overflow-hidden px-2 sm:px-4"
              onClick={() => setCalendarOpen((open) => !open)}
            >
              <CalendarIcon />
              <span className="truncate sm:hidden">
                {view === 'day' ? formatDateShort(selectedDate) : `${weekStart.getDate()}–${workweekEnd.getDate()} ${monthShort[workweekEnd.getMonth()]}`}
              </span>
              <span className="hidden truncate sm:inline">
                {view === 'day'
                  ? formatDateLong(selectedDate)
                  : `${formatDateShort(weekStart)} – ${formatDateShort(workweekEnd)}`}
              </span>
            </Button>
            {calendarOpen ? (
              <div className="absolute left-10 top-12 z-50 rounded-xl bg-surface shadow-md">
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

          <div className="grid grid-cols-2 gap-1 rounded-xl bg-surface-alt p-1">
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

      <div className="grid min-w-0 gap-5 xl:grid-cols-[minmax(0,1fr)_280px]">
        <div id="availability-calendar" className="min-w-0">
          {loadingResources ? (
            <Skeleton className="h-[560px] w-full" />
          ) : resources.length === 0 ? (
            <EmptyState title="No hay recursos disponibles" description="Pide al administrador que cree recursos." />
          ) : loadingAvailability ? (
            <Skeleton className="h-[560px] w-full" />
          ) : (
            <SlotGrid columns={columns} onSelect={selectRange} selected={selectedRange} activeDate={selectedDate} />
          )}
        </div>

        {activeResource ? (
          <aside className="flex flex-col gap-4">
            <Card>
              <CardHeader>
                <span className="mb-1 flex size-10 items-center justify-center rounded-xl bg-primary-soft text-primary">
                  <Building2Icon className="size-5" aria-hidden="true" />
                </span>
                <CardTitle>{activeResource.name}</CardTitle>
                <CardDescription>{RESOURCE_TYPE_LABELS[activeResource.type]}</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-3 text-sm">
                <p className="flex items-start gap-2 text-text-muted">
                  <MapPinIcon className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                  <span><strong className="font-medium text-foreground">Sede:</strong> {activeResource.site}</span>
                </p>
                {activeResource.description ? (
                  <p className="flex items-start gap-2 text-text-muted">
                    <InfoIcon className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                    <span>{activeResource.description}</span>
                  </p>
                ) : null}
              </CardContent>
            </Card>

            <Card className="bg-primary-soft/40">
              <CardHeader>
                <span className="mb-1 flex size-10 items-center justify-center rounded-xl bg-surface text-primary shadow-sm">
                  <CalendarCheck2Icon className="size-5" aria-hidden="true" />
                </span>
                <CardTitle>Nueva reserva</CardTitle>
                <CardDescription>Selecciona un bloque libre del calendario para continuar.</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-2 rounded-xl bg-surface px-3 py-3 text-xs text-text-muted shadow-sm">
                  <Clock3Icon className="size-4 shrink-0 text-primary" aria-hidden="true" />
                  {BUSINESS_START_HOUR}:00–{BUSINESS_END_HOUR}:00 · bloques de {SLOT_MINUTES} min · máximo 4 h
                </div>
              </CardContent>
            </Card>
          </aside>
        ) : null}
      </div>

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

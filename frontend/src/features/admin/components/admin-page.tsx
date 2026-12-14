'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useAuth } from '@/features/auth/hooks/use-auth';
import { AdminReservationsTable } from '@/features/admin/components/admin-reservations-table';
import { ResourcesManager } from '@/features/admin/components/resources-manager';
import { Dashboard } from '@/features/admin/components/dashboard';
import { useReservationAudit } from '@/features/admin/hooks/use-reservation-audit';
import { Button } from '@/shared/ui/button';
import { Alert } from '@/shared/ui/alert';
import { Badge } from '@/shared/ui/badge';
import { EmptyState } from '@/shared/ui/empty-state';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select';
import { Skeleton } from '@/shared/ui/skeleton';
import { Spinner } from '@/shared/ui/spinner';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/shared/ui/table';
import { formatDateTime, formatSlot } from '@/shared/lib/dates';
import type { ReservationEventType } from '@/shared/types/api';
import Link from 'next/link';
import { BarChart3Icon, CalendarClockIcon, DatabaseIcon, HistoryIcon } from 'lucide-react';

type Tab = 'reservations' | 'resources' | 'dashboard' | 'audit';
type EventFilter = ReservationEventType | 'ALL';

const EVENT_LABELS: Record<ReservationEventType, string> = {
  CREATED: 'Creada',
  CHECKED_IN: 'Check-in',
  CANCELLED: 'Cancelada',
  RELEASED: 'Liberada',
  NO_SHOW: 'No-show',
};

const EVENT_FILTERS: { value: EventFilter; label: string }[] = [
  { value: 'ALL', label: 'Todos los eventos' },
  { value: 'CREATED', label: 'Creaciones' },
  { value: 'CHECKED_IN', label: 'Check-ins' },
  { value: 'CANCELLED', label: 'Cancelaciones' },
  { value: 'RELEASED', label: 'Liberaciones' },
  { value: 'NO_SHOW', label: 'No-shows' },
];

export function AdminPage() {
  const { user, status } = useAuth();
  const router = useRouter();
  const [tab, setTab] = useState<Tab>('reservations');
  const [eventFilter, setEventFilter] = useState<EventFilter>('ALL');
  const { events, loading: auditLoading, error: auditError } = useReservationAudit(
    eventFilter === 'ALL' ? undefined : eventFilter,
    tab === 'audit' && status === 'authenticated' && user?.role === 'ADMIN',
  );

  useEffect(() => {
    if (status === 'anonymous') {
      router.replace('/login');
    } else if (status === 'authenticated' && user?.role !== 'ADMIN') {
      router.replace('/');
    }
  }, [status, user, router]);

  if (status === 'loading' || status === 'anonymous' || user?.role !== 'ADMIN') {
    return (
      <div className="flex justify-center py-16">
        <Spinner aria-label="Cargando administración" className="size-6" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <p className="text-sm font-semibold text-primary">Panel de control</p>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Administración</h1>
        <p className="text-sm text-text-muted">
          Gestiona recursos, libera reservas, revisa la utilización y consulta la auditoría.
        </p>
      </div>

      <div className="flex flex-wrap gap-1 rounded-xl border border-border bg-surface p-1.5 shadow-sm">
        <Button variant={tab === 'reservations' ? 'default' : 'outline'} onClick={() => setTab('reservations')}>
          <CalendarClockIcon />
          Reservas
        </Button>
        <Button variant={tab === 'resources' ? 'default' : 'outline'} onClick={() => setTab('resources')}>
          <DatabaseIcon />
          Recursos
        </Button>
        <Button variant={tab === 'dashboard' ? 'default' : 'outline'} onClick={() => setTab('dashboard')}>
          <BarChart3Icon />
          Dashboard
        </Button>
        <Button variant={tab === 'audit' ? 'default' : 'outline'} onClick={() => setTab('audit')}>
          <HistoryIcon />
          Auditoría
        </Button>
      </div>

      {tab === 'reservations' ? <AdminReservationsTable /> : null}
      {tab === 'resources' ? <ResourcesManager /> : null}
      {tab === 'dashboard' ? <Dashboard /> : null}
      {tab === 'audit' ? (
        <div className="flex flex-col gap-4">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div className="flex flex-col gap-1">
              <h2 className="text-lg font-semibold">Trazabilidad de reservas</h2>
              <p className="text-sm text-text-muted">
                Últimos 100 eventos, ordenados desde el más reciente. Cada fila indica qué ocurrió,
                quién realizó la acción y cuándo.
              </p>
            </div>
            <Select value={eventFilter} onValueChange={(value) => setEventFilter(value as EventFilter)}>
              <SelectTrigger className="w-full sm:w-52" aria-label="Filtrar eventos de auditoría">
                <SelectValue>
                  {EVENT_FILTERS.find((option) => option.value === eventFilter)?.label}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {EVENT_FILTERS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {auditError ? <Alert variant="destructive">{auditError}</Alert> : null}

          {auditLoading ? (
            <Skeleton className="h-64 w-full" />
          ) : events.length === 0 ? (
            <EmptyState
              title="Sin eventos de auditoría"
              description="Los eventos de creación, cancelación y liberación aparecerán aquí."
            />
          ) : (
            <div className="overflow-hidden rounded-xl border border-border bg-surface shadow-sm">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Evento</TableHead>
                    <TableHead>Recurso y reserva</TableHead>
                    <TableHead>Responsable</TableHead>
                    <TableHead>Propietario</TableHead>
                    <TableHead>Registrado</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {events.map((event) => (
                    <TableRow key={event.id}>
                      <TableCell>
                        <div className="flex flex-col items-start gap-1.5">
                          <Badge
                            variant={
                              event.eventType === 'CREATED'
                                ? 'default'
                                : event.eventType === 'CANCELLED' || event.eventType === 'NO_SHOW'
                                  ? 'destructive'
                                  : 'secondary'
                            }
                          >
                            {EVENT_LABELS[event.eventType]}
                          </Badge>
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className="block font-medium">{event.reservation.resourceName}</span>
                        <span className="block text-xs text-text-muted">
                          {event.reservation.resourceSite} · {formatSlot(event.reservation.startAt, event.reservation.endAt)}
                        </span>
                      </TableCell>
                      <TableCell>
                        <span className="block font-medium">
                          {event.actorType === 'SYSTEM' ? 'Sistema' : event.actor?.name}
                        </span>
                        <span className="block text-xs text-text-muted">
                          {event.actorType === 'SYSTEM' ? 'Proceso automático' : event.actor?.email}
                        </span>
                      </TableCell>
                      <TableCell>
                        <span className="block">{event.reservation.userName}</span>
                        <span className="block text-xs text-text-muted">{event.reservation.userEmail}</span>
                      </TableCell>
                      <TableCell className="tabular-nums">{formatDateTime(event.createdAt)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </div>
      ) : null}

      <Alert className="bg-primary-soft/40">
        <Link href="/" className="font-medium underline">
          Volver a disponibilidad
        </Link>
      </Alert>
    </div>
  );
}

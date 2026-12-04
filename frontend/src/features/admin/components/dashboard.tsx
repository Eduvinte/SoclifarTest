'use client';

import { useEffect, useMemo, useState } from 'react';
import { useDashboard } from '@/features/admin/hooks/use-dashboard';
import { formatDateShort, localWeekday, zonedBusinessDayRange } from '@/shared/lib/dates';
import { RESOURCE_TYPE_LABELS } from '@/shared/lib/constants';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { Button } from '@/shared/ui/button';
import { Alert } from '@/shared/ui/alert';
import { Skeleton } from '@/shared/ui/skeleton';
import {
  BarChart3Icon,
  CalendarCheck2Icon,
  ChevronLeftIcon,
  ChevronRightIcon,
  Clock3Icon,
  type LucideIcon,
} from 'lucide-react';

function StatCard({ title, value, hint, icon: Icon }: { title: string; value: string; hint: string; icon: LucideIcon }) {
  return (
    <Card>
      <CardHeader className="grid grid-cols-[1fr_auto] items-start pb-1">
        <CardTitle className="text-sm font-medium text-text-muted">{title}</CardTitle>
        <span className="flex size-10 items-center justify-center rounded-xl bg-primary-soft text-primary">
          <Icon className="size-5" aria-hidden="true" />
        </span>
      </CardHeader>
      <CardContent>
        <span className="text-3xl font-bold tracking-tight tabular-nums">{value}</span>
        <span className="mt-1 block text-xs text-text-muted">{hint}</span>
      </CardContent>
    </Card>
  );
}

function minutesToHours(minutes: number): string {
  const hours = Math.round((minutes / 60) * 10) / 10;
  return `${hours.toLocaleString('es-CL')} h`;
}

export function Dashboard() {
  const [weekStart, setWeekStart] = useState<Date>(() => new Date(0));

  // El reloj solo se lee en el cliente (Next bloquea Date.now() en prerender).
  useEffect(() => {
    const now = new Date();
    const day = localWeekday(now);
    const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    monday.setDate(monday.getDate() - ((day + 6) % 7));
    setWeekStart(monday);
  }, []);

  const range = useMemo(() => {
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekEnd.getDate() + 7);
    return {
      from: zonedBusinessDayRange(weekStart).from,
      to: zonedBusinessDayRange(weekEnd).from,
    };
  }, [weekStart]);

  const { data, loading, error } = useDashboard(range.from, range.to);

  const changeWeek = (delta: number) => {
    const next = new Date(weekStart);
    next.setDate(next.getDate() + delta * 7);
    setWeekStart(next);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-surface p-2 shadow-sm">
        <Button variant="outline" size="icon" onClick={() => changeWeek(-1)} aria-label="Semana anterior">
          <ChevronLeftIcon />
        </Button>
        <span className="text-sm font-medium">
          Semana del {formatDateShort(weekStart)}
        </span>
        <Button variant="outline" size="icon" onClick={() => changeWeek(1)} aria-label="Semana siguiente">
          <ChevronRightIcon />
        </Button>
      </div>

      {error ? <Alert variant="destructive">{error}</Alert> : null}

      {loading || !data ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <StatCard
              title="Reservas confirmadas"
              value={String(data.totals.reservations)}
              hint="En la semana seleccionada"
              icon={CalendarCheck2Icon}
            />
            <StatCard
              title="Horas reservadas"
              value={minutesToHours(data.totals.reservedMinutes)}
              hint={`De ${minutesToHours(data.totals.businessMinutes)} hábiles por recurso`}
              icon={Clock3Icon}
            />
            <StatCard
              title="Ocupación"
              value={`${data.totals.utilizationPercent}%`}
              hint="Horas confirmadas vs horario hábil"
              icon={BarChart3Icon}
            />
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Top recursos por uso</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {data.topResources.length === 0 ? (
                <p className="text-sm text-text-muted">Sin reservas en esta semana.</p>
              ) : (
                data.topResources.slice(0, 5).map((resource) => (
                  <div key={resource.id} className="flex flex-col gap-1">
                    <div className="flex justify-between text-sm">
                      <span className="font-medium">{resource.name}</span>
                      <span className="tabular-nums text-text-muted">
                        {resource.reservations} reservas · {minutesToHours(resource.reservedMinutes)}
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface-alt">
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{ width: `${Math.min(100, resource.utilizationPercent)}%` }}
                      />
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Por tipo de recurso</CardTitle>
            </CardHeader>
            <CardContent>
              {data.byType.length === 0 ? (
                <p className="text-sm text-text-muted">Sin datos en esta semana.</p>
              ) : (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {data.byType.map((stat) => (
                    <div key={stat.type} className="rounded-md border border-border p-3">
                      <span className="block text-sm font-medium">
                        {RESOURCE_TYPE_LABELS[stat.type]}
                      </span>
                      <span className="text-sm tabular-nums text-text-muted">
                        {stat.reservations} reservas · {minutesToHours(stat.reservedMinutes)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

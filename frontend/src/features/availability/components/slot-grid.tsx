'use client';

import { LockKeyholeIcon } from 'lucide-react';
import { cn } from '@/shared/lib/utils';
import { localTimeOf } from '@/shared/lib/dates';

export interface Slot {
  startAt: Date;
  endAt: Date;
  busy: boolean;
  past: boolean;
}

export interface SlotColumn {
  key: string;
  title: string;
  subtitle?: string;
  date?: Date;
  slots: Slot[];
}

interface SlotGridProps {
  columns: SlotColumn[];
  onSelect: (slot: Slot) => void;
  selected?: { startAt: Date } | null;
  activeDate?: Date;
}

interface BusyBlock {
  startRow: number;
  endRow: number;
  startAt: Date;
  endAt: Date;
}

const ROW_HEIGHT = 18;

function getBusyBlocks(slots: Slot[]): BusyBlock[] {
  const blocks: BusyBlock[] = [];
  let startRow: number | null = null;

  slots.forEach((slot, index) => {
    if (slot.busy && startRow === null) {
      startRow = index;
    }

    const endsBlock = startRow !== null && (!slot.busy || index === slots.length - 1);
    if (!endsBlock || startRow === null) {
      return;
    }

    const endRow = slot.busy && index === slots.length - 1 ? index + 1 : index;
    blocks.push({
      startRow,
      endRow,
      startAt: slots[startRow].startAt,
      endAt: slots[endRow - 1].endAt,
    });
    startRow = null;
  });

  return blocks;
}

function isSameDay(left?: Date, right?: Date): boolean {
  if (!left || !right) {
    return false;
  }
  return (
    left.getFullYear() === right.getFullYear() &&
    left.getMonth() === right.getMonth() &&
    left.getDate() === right.getDate()
  );
}

export function SlotGrid({ columns, onSelect, selected, activeDate }: SlotGridProps) {
  const rowCount = columns[0]?.slots.length ?? 0;
  const isWeek = columns.length > 1;
  const calendarColumns = `72px repeat(${columns.length}, minmax(${isWeek ? '108px' : '240px'}, 1fr))`;

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-surface shadow-sm">
      <div
        className="max-h-[62dvh] overflow-auto overscroll-contain [scrollbar-gutter:stable] xl:max-h-[max(24rem,calc(100dvh-26.5rem))]"
        role="region"
        aria-label="Calendario de disponibilidad"
        tabIndex={0}
      >
        <div className={cn(isWeek ? 'min-w-[620px]' : 'min-w-[360px]')}>
          <div
            className="sticky top-0 z-30 grid border-b border-border bg-surface shadow-[0_1px_0_var(--border)]"
            style={{ gridTemplateColumns: calendarColumns }}
          >
            <div className="sticky left-0 z-40 flex items-center bg-surface px-3 py-4 text-xs font-semibold uppercase tracking-wide text-text-muted">
              Hora
            </div>
            {columns.map((column) => {
              const active = isSameDay(column.date, activeDate);
              return (
                <div key={column.key} className="border-l border-border p-2">
                  <div
                    className={cn(
                      'rounded-xl px-3 py-2 text-center transition-colors',
                      active ? 'bg-primary-soft text-primary-dark' : 'text-foreground',
                    )}
                  >
                    <span className="block text-sm font-semibold capitalize">{column.title}</span>
                    {column.subtitle ? (
                      <span className={cn('block text-xs', active ? 'text-primary' : 'text-text-muted')}>
                        {column.subtitle}
                      </span>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="grid" style={{ gridTemplateColumns: calendarColumns }}>
            <div
              className="sticky left-0 z-20 border-r border-border bg-surface"
              style={{ height: rowCount * ROW_HEIGHT }}
            >
              {columns[0]?.slots.map((slot, row) =>
                row % 2 === 0 ? (
                  <span
                    key={slot.startAt.toISOString()}
                    className={cn(
                      'absolute left-0 w-full pr-3 text-right text-xs font-medium tabular-nums text-foreground',
                      row === 0 ? 'translate-y-0' : '-translate-y-1/2',
                    )}
                    style={{ top: row === 0 ? 4 : row * ROW_HEIGHT }}
                  >
                    {localTimeOf(slot.startAt)}
                  </span>
                ) : null,
              )}
              {columns[0]?.slots.length ? (
                <span
                  className="absolute bottom-0 left-0 w-full pr-3 text-right text-xs font-medium tabular-nums text-foreground"
                >
                  {localTimeOf(columns[0].slots[columns[0].slots.length - 1].endAt)}
                </span>
              ) : null}
            </div>

            {columns.map((column) => {
              const busyBlocks = getBusyBlocks(column.slots);
              const active = isSameDay(column.date, activeDate);

              return (
                <div
                  key={column.key}
                  className={cn('relative border-l border-border', active && 'bg-primary-soft/20')}
                  style={{ height: rowCount * ROW_HEIGHT }}
                >
                  {column.slots.map((slot, row) => {
                    const isSelected = selected?.startAt.getTime() === slot.startAt.getTime();
                    return (
                      <button
                        key={slot.startAt.toISOString()}
                        type="button"
                        disabled={slot.busy || slot.past}
                        onClick={() => onSelect(slot)}
                        className={cn(
                          'absolute left-0 z-0 w-full border-b transition-colors focus-visible:z-20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary',
                          row % 4 === 3 ? 'border-border' : 'border-border/50',
                          slot.past ? 'cursor-not-allowed bg-surface-alt/70' : 'hover:bg-primary-soft/70',
                          isSelected && 'bg-primary-soft ring-2 ring-inset ring-primary',
                        )}
                        style={{ top: row * ROW_HEIGHT, height: ROW_HEIGHT }}
                        aria-label={`Reservar ${column.title} ${column.subtitle ?? ''}, ${localTimeOf(slot.startAt)}`}
                      />
                    );
                  })}

                  {busyBlocks.map((block) => {
                    const height = Math.max((block.endRow - block.startRow) * ROW_HEIGHT - 2, ROW_HEIGHT - 2);
                    return (
                      <div
                        key={block.startAt.toISOString()}
                        className="absolute left-1.5 right-1.5 z-10 flex overflow-hidden rounded-md border border-primary/15 bg-primary-soft px-2 py-1 text-primary-dark shadow-sm"
                        style={{ top: block.startRow * ROW_HEIGHT + 1, height }}
                        role="status"
                        aria-label={`Reservado de ${localTimeOf(block.startAt)} a ${localTimeOf(block.endAt)}`}
                      >
                        <LockKeyholeIcon className="mr-1.5 mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden="true" />
                        <span className="min-w-0 leading-tight">
                          <span className="block truncate text-[11px] font-semibold">Reservado</span>
                          {height >= 36 ? (
                            <span className="block truncate text-[10px] text-primary-dark/75">
                              {localTimeOf(block.startAt)}–{localTimeOf(block.endAt)}
                            </span>
                          ) : null}
                        </span>
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-surface px-4 py-3 text-xs text-text-muted">
        <div className="flex flex-wrap items-center gap-4">
          <span className="flex items-center gap-2">
            <span className="size-2.5 rounded-full bg-primary" aria-hidden="true" />
            Seleccionado
          </span>
          <span className="flex items-center gap-2">
            <span className="size-2.5 rounded-full bg-primary-soft ring-1 ring-primary/20" aria-hidden="true" />
            Reservado
          </span>
          <span className="flex items-center gap-2">
            <span className="size-2.5 rounded-full bg-surface-alt ring-1 ring-border" aria-hidden="true" />
            No disponible
          </span>
        </div>
        <span>Selecciona un bloque libre para reservar</span>
      </div>
    </div>
  );
}

'use client';

import { cn } from '@/shared/lib/utils';
import { formatTime } from '@/shared/lib/dates';
import { Button } from '@/shared/ui/button';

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
  slots: Slot[];
}

interface SlotGridProps {
  columns: SlotColumn[];
  onSelect: (slot: Slot) => void;
  selected?: { startAt: Date } | null;
}

export function SlotGrid({ columns, onSelect, selected }: SlotGridProps) {
  const rowCount = columns[0]?.slots.length ?? 0;

  return (
    <div className="overflow-x-auto rounded-md border border-border bg-surface">
      <table className="w-full border-collapse">
        <thead>
          <tr className="border-b border-border bg-surface-alt">
            <th className="w-16 p-2 text-left text-xs font-medium text-text-muted">Hora</th>
            {columns.map((column) => (
              <th key={column.key} className="min-w-24 p-2 text-center">
                <span className="block text-xs font-semibold">{column.title}</span>
                {column.subtitle ? (
                  <span className="block text-[10px] font-normal text-text-muted">{column.subtitle}</span>
                ) : null}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: rowCount }, (_, row) => (
            <tr key={row} className="border-b border-border/60 last:border-b-0">
              <td className="p-1 text-right pr-2 text-xs tabular-nums text-text-muted">
                {formatTime(columns[0].slots[row].startAt)}
              </td>
              {columns.map((column) => {
                const slot = column.slots[row];
                const isSelected =
                  selected != null && selected.startAt.getTime() === slot.startAt.getTime();
                return (
                  <td key={column.key} className="p-1 text-center">
                    <Button
                      type="button"
                      variant={isSelected ? 'default' : slot.busy ? 'ghost' : 'outline'}
                      disabled={slot.busy || slot.past}
                      onClick={() => onSelect(slot)}
                      className={cn(
                        'h-6 w-full px-0 text-[10px]',
                        slot.busy && 'cursor-not-allowed bg-surface-alt text-text-muted opacity-60',
                        slot.past && 'cursor-not-allowed opacity-40',
                      )}
                      aria-label={`Reservar ${formatTime(slot.startAt)}`}
                    >
                      {slot.busy ? 'Ocupado' : 'Libre'}
                    </Button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

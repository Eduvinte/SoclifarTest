import { Badge } from '@/shared/ui/badge';
import { RESERVATION_STATUS_LABELS } from '@/shared/lib/constants';
import type { ReservationStatus } from '@/shared/types/api';

interface ReservationStatusBadgeProps {
  status: ReservationStatus;
}

const CLASSES_BY_STATUS: Record<ReservationStatus, string> = {
  CONFIRMED: 'bg-success/10 text-success border-success/20',
  CHECKED_IN: 'bg-primary-soft text-primary border-primary/20',
  RELEASED: 'bg-warning/10 text-warning border-warning/20',
  CANCELLED: 'bg-text-muted/10 text-text-muted border-border',
  NO_SHOW: 'bg-destructive/10 text-destructive border-destructive/20',
};

export function ReservationStatusBadge({ status }: ReservationStatusBadgeProps) {
  return (
    <Badge variant="outline" className={CLASSES_BY_STATUS[status]}>
      {RESERVATION_STATUS_LABELS[status]}
    </Badge>
  );
}

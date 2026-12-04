import { Card, CardContent } from '@/shared/ui/card';

interface EmptyStateProps {
  title: string;
  description?: string;
  action?: React.ReactNode;
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <Card className="w-full">
      <CardContent className="flex flex-col items-center gap-2 py-10 text-center">
        <p className="text-sm font-medium">{title}</p>
        {description ? <p className="text-sm text-text-muted">{description}</p> : null}
        {action}
      </CardContent>
    </Card>
  );
}

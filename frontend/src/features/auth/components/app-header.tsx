'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/features/auth/hooks/use-auth';
import { Button, buttonVariants } from '@/shared/ui/button';
import { cn } from '@/shared/lib/utils';

const NAV_ITEMS = [
  { href: '/', label: 'Disponibilidad' },
  { href: '/mis-reservas', label: 'Mis reservas' },
];

export function AppHeader() {
  const { user, status, logout } = useAuth();
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-10 border-b border-border bg-surface">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3">
        <Link href="/" className="text-base font-semibold text-primary">
          Soclifar · Reservas
        </Link>

        <nav className="flex items-center gap-1">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
                pathname === item.href
                  ? 'bg-primary-soft text-primary-dark'
                  : 'text-text-muted hover:bg-surface-alt hover:text-foreground',
              )}
            >
              {item.label}
            </Link>
          ))}
          {user?.role === 'ADMIN' ? (
            <Link
              href="/admin"
              className={cn(
                'rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
                pathname === '/admin'
                  ? 'bg-primary-soft text-primary-dark'
                  : 'text-text-muted hover:bg-surface-alt hover:text-foreground',
              )}
            >
              Admin
            </Link>
          ) : null}
        </nav>

        <div className="flex items-center gap-3">
          {status === 'loading' ? null : user ? (
            <>
              <span className="text-sm text-text-muted">
                {user.name}
                {user.role === 'ADMIN' ? ' (admin)' : ''}
              </span>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  void logout();
                }}
              >
                Salir
              </Button>
            </>
          ) : (
            <Link href="/login" className={cn(buttonVariants({ size: 'sm' }))}>
              Ingresar
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}

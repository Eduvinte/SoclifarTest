'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  CalendarDaysIcon,
  CalendarRangeIcon,
  LayoutDashboardIcon,
  LogOutIcon,
  ShieldCheckIcon,
} from 'lucide-react';
import { useAuth } from '@/features/auth/hooks/use-auth';
import { Button, buttonVariants } from '@/shared/ui/button';
import { cn } from '@/shared/lib/utils';

const NAV_ITEMS = [
  { href: '/', label: 'Disponibilidad', icon: CalendarRangeIcon },
  { href: '/mis-reservas', label: 'Mis reservas', icon: CalendarDaysIcon },
];

export function AppHeader() {
  const { user, status, logout } = useAuth();
  const pathname = usePathname();
  const isAuthPage = pathname === '/login' || pathname === '/registro';
  const isAuthenticated = status === 'authenticated';
  const initials = user?.name
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  if (isAuthPage) {
    return null;
  }

  const navigation = user?.role === 'ADMIN'
    ? [...NAV_ITEMS, { href: '/admin', label: 'Administración', icon: LayoutDashboardIcon }]
    : NAV_ITEMS;

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-border bg-surface/95 backdrop-blur">
        <div
          className={cn(
            'flex min-h-16 items-center justify-between gap-4 px-4 md:px-8',
            isAuthenticated ? '' : 'mx-auto max-w-[1440px]',
          )}
        >
          <Link href="/" className="flex items-center gap-3" aria-label="Soclifar Reservas">
            <span className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
              <CalendarDaysIcon className="size-5" aria-hidden="true" />
            </span>
            <span className="leading-tight">
              <span className="block text-base font-bold tracking-tight">Soclifar</span>
              <span className="hidden text-xs text-text-muted sm:block">Reservas de recursos</span>
            </span>
          </Link>

          <div className="flex items-center gap-3">
            {status === 'loading' ? null : user ? (
              <>
                <div className="hidden items-center gap-3 sm:flex">
                  <span className="flex size-9 items-center justify-center rounded-full bg-primary-soft text-xs font-bold text-primary-dark">
                    {initials}
                  </span>
                  <span className="hidden leading-tight lg:block">
                    <span className="block text-sm font-semibold">{user.name}</span>
                    <span className="block text-xs text-text-muted">
                      {user.role === 'ADMIN' ? 'Administrador' : 'Usuario'}
                    </span>
                  </span>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="md:hidden"
                  onClick={() => {
                    void logout();
                  }}
                  aria-label="Cerrar sesión"
                >
                  <LogOutIcon />
                </Button>
              </>
            ) : (
              <Link href="/login" className={cn(buttonVariants({ size: 'sm' }))}>
                Ingresar
              </Link>
            )}
          </div>
        </div>

        {isAuthenticated ? (
          <nav className="flex gap-1 overflow-x-auto border-t border-border px-3 py-2 md:hidden" aria-label="Navegación principal">
            {navigation.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                    active
                      ? 'bg-primary-soft text-primary-dark'
                      : 'text-text-muted hover:bg-surface-alt hover:text-foreground',
                  )}
                >
                  <Icon className="size-4" aria-hidden="true" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        ) : null}
      </header>

      {isAuthenticated ? (
        <aside
          data-app-sidebar
          className="fixed inset-y-0 left-0 top-16 z-30 hidden w-64 flex-col border-r border-border bg-surface px-4 py-5 md:flex"
        >
          <nav className="flex flex-col gap-1" aria-label="Navegación principal">
            <p className="mb-2 px-3 text-xs font-semibold uppercase tracking-[0.12em] text-text-muted">
              Espacio de trabajo
            </p>
            {navigation.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors',
                    active
                      ? 'bg-primary-soft text-primary-dark'
                      : 'text-text-muted hover:bg-surface-alt hover:text-foreground',
                  )}
                >
                  <Icon className="size-5" aria-hidden="true" />
                  {item.label}
                  {item.href === '/admin' ? (
                    <span className="ml-auto rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold uppercase text-primary">
                      Admin
                    </span>
                  ) : null}
                </Link>
              );
            })}
          </nav>

          <div className="mt-auto border-t border-border pt-4">
            <div className="mb-3 flex items-center gap-3 rounded-xl bg-surface-alt p-3">
              <span className="flex size-9 items-center justify-center rounded-full bg-primary-soft text-xs font-bold text-primary-dark">
                {initials}
              </span>
              <span className="min-w-0 leading-tight">
                <span className="block truncate text-sm font-semibold">{user?.name}</span>
                <span className="flex items-center gap-1 text-xs text-text-muted">
                  {user?.role === 'ADMIN' ? <ShieldCheckIcon className="size-3" aria-hidden="true" /> : null}
                  {user?.role === 'ADMIN' ? 'Administrador' : 'Usuario'}
                </span>
              </span>
            </div>
            <Button
              variant="ghost"
              className="w-full justify-start text-text-muted"
              onClick={() => {
                void logout();
              }}
            >
              <LogOutIcon />
              Cerrar sesión
            </Button>
          </div>
        </aside>
      ) : null}
    </>
  );
}

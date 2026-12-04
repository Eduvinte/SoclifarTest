'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useAuth } from '@/features/auth/hooks/use-auth';
import { AdminReservationsTable } from '@/features/admin/components/admin-reservations-table';
import { ResourcesManager } from '@/features/admin/components/resources-manager';
import { Dashboard } from '@/features/admin/components/dashboard';
import { Button } from '@/shared/ui/button';
import { Alert } from '@/shared/ui/alert';
import { Spinner } from '@/shared/ui/spinner';
import Link from 'next/link';

type Tab = 'reservations' | 'resources' | 'dashboard';

export function AdminPage() {
  const { user, status } = useAuth();
  const router = useRouter();
  const [tab, setTab] = useState<Tab>('reservations');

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
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold">Administración</h1>
        <p className="text-sm text-text-muted">
          Gestiona recursos, libera reservas y revisa la utilización.
        </p>
      </div>

      <div className="flex gap-1">
        <Button variant={tab === 'reservations' ? 'default' : 'outline'} onClick={() => setTab('reservations')}>
          Reservas
        </Button>
        <Button variant={tab === 'resources' ? 'default' : 'outline'} onClick={() => setTab('resources')}>
          Recursos
        </Button>
        <Button variant={tab === 'dashboard' ? 'default' : 'outline'} onClick={() => setTab('dashboard')}>
          Dashboard
        </Button>
      </div>

      {tab === 'reservations' ? <AdminReservationsTable /> : null}
      {tab === 'resources' ? <ResourcesManager /> : null}
      {tab === 'dashboard' ? <Dashboard /> : null}

      <Alert>
        <Link href="/" className="font-medium underline">
          Volver a disponibilidad
        </Link>
      </Alert>
    </div>
  );
}

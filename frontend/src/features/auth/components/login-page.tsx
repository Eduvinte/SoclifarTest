'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useLogin } from '@/features/auth/hooks/use-login';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card';
import { Alert } from '@/shared/ui/alert';
import { Spinner } from '@/shared/ui/spinner';
import { CalendarDaysIcon, LockKeyholeIcon, MailIcon } from 'lucide-react';

export function LoginPage() {
  const { login, pending, error } = useLogin();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    await login(email, password);
  }

  return (
    <div className="grid min-h-[calc(100vh-4rem)] place-items-center py-6">
      <Card className="w-full max-w-md shadow-md">
        <CardHeader className="items-center pb-2 text-center">
          <Link href="/" className="mb-3 flex items-center gap-2 text-lg font-bold tracking-tight">
            <span className="flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
              <CalendarDaysIcon className="size-5" aria-hidden="true" />
            </span>
            Soclifar
          </Link>
          <CardTitle className="text-2xl font-bold">Iniciar sesión</CardTitle>
          <CardDescription>Ingresa a tu cuenta para administrar tus reservas.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={onSubmit} className="flex flex-col gap-4">
            {error ? (
              <Alert variant="destructive" role="alert" aria-live="polite">
                {error}
              </Alert>
            ) : null}
            <div className="flex flex-col gap-2">
              <Label htmlFor="email">Correo electrónico</Label>
              <div className="relative">
                <MailIcon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-text-muted" aria-hidden="true" />
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  placeholder="nombre@empresa.cl"
                  className="pl-10"
                  required
                />
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="password">Contraseña</Label>
              <div className="relative">
                <LockKeyholeIcon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-text-muted" aria-hidden="true" />
                <Input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  placeholder="Tu contraseña"
                  className="pl-10"
                  required
                />
              </div>
            </div>
            <Button type="submit" size="lg" className="mt-1 w-full" disabled={pending}>
              {pending ? <Spinner aria-label="Ingresando" /> : 'Ingresar'}
            </Button>
            <p className="text-center text-sm text-text-muted">
              ¿No tienes cuenta?{' '}
              <Link href="/registro" className="text-primary hover:underline">
                Regístrate
              </Link>
            </p>
            <div className="rounded-xl border border-primary/15 bg-primary-soft/60 px-3 py-3 text-xs leading-5 text-text-muted">
              <span className="block font-semibold text-primary-dark">Cuentas de demostración</span>
              <span className="block">Usuario: user@demo.cl / User123!</span>
              <span className="block">Admin: admin@demo.cl / Admin123!</span>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { useAdminResources } from '@/features/admin/hooks/use-admin-resources';
import { RESOURCE_TYPE_LABELS } from '@/shared/lib/constants';
import type { Resource, ResourceType } from '@/shared/types/api';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/ui/table';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select';
import { Alert } from '@/shared/ui/alert';
import { Skeleton } from '@/shared/ui/skeleton';
import { EmptyState } from '@/shared/ui/empty-state';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import { Spinner } from '@/shared/ui/spinner';
import { Badge } from '@/shared/ui/badge';

interface ResourceFormState {
  id?: string;
  name: string;
  type: ResourceType;
  site: string;
  description: string;
}

const EMPTY_FORM: ResourceFormState = {
  name: '',
  type: 'MEETING_ROOM',
  site: 'Santiago',
  description: '',
};

interface ResourceFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initial: ResourceFormState;
  pending: boolean;
  onSubmit: (form: ResourceFormState) => Promise<boolean>;
}

function ResourceForm({ open, onOpenChange, initial, pending, onSubmit }: ResourceFormProps) {
  const [form, setForm] = useState<ResourceFormState>(initial);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const ok = await onSubmit(form);
    if (ok) {
      onOpenChange(false);
      setForm(EMPTY_FORM);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{initial.id ? 'Editar recurso' : 'Crear recurso'}</DialogTitle>
          <DialogDescription>Los recursos inactivos no se pueden reservar.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="resource-name">Nombre</Label>
            <Input
              id="resource-name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              minLength={2}
              required
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="resource-type">Tipo</Label>
            <Select
              value={form.type}
              onValueChange={(value) => setForm({ ...form, type: value as ResourceType })}
            >
              <SelectTrigger id="resource-type">
                <SelectValue>{RESOURCE_TYPE_LABELS[form.type]}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(RESOURCE_TYPE_LABELS) as ResourceType[]).map((type) => (
                  <SelectItem key={type} value={type}>
                    {RESOURCE_TYPE_LABELS[type]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="resource-site">Sede</Label>
            <Input
              id="resource-site"
              value={form.site}
              onChange={(e) => setForm({ ...form, site: e.target.value })}
              required
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="resource-description">Descripción (opcional)</Label>
            <Input
              id="resource-description"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? <Spinner aria-label="Guardando" /> : 'Guardar'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function ResourcesManager() {
  const { resources, loading, error, pending, create, update } = useAdminResources();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ResourceFormState | null>(null);

  async function save(form: ResourceFormState): Promise<boolean> {
    const ok = form.id ? await update(form.id, form) : await create(form);
    if (ok) {
      toast.success(form.id ? 'Recurso actualizado' : 'Recurso creado');
    }
    return ok;
  }

  async function toggleActive(resource: Resource) {
    const ok = await update(resource.id, { active: !resource.active });
    if (ok) {
      toast.success(resource.active ? 'Recurso desactivado' : 'Recurso activado');
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div>
        <Button
          onClick={() => {
            setEditing(EMPTY_FORM);
            setFormOpen(true);
          }}
        >
          Crear recurso
        </Button>
      </div>

      {error ? <Alert variant="destructive">{error}</Alert> : null}

      {loading ? (
        <Skeleton className="h-48 w-full" />
      ) : resources.length === 0 ? (
        <EmptyState title="Sin recursos" description="Crea el primer recurso para empezar." />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-surface shadow-sm">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nombre</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead>Sede</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {resources.map((resource) => (
                <TableRow key={resource.id}>
                  <TableCell className="font-medium">{resource.name}</TableCell>
                  <TableCell>{RESOURCE_TYPE_LABELS[resource.type]}</TableCell>
                  <TableCell>{resource.site}</TableCell>
                  <TableCell>
                    {resource.active ? (
                      <Badge variant="outline" className="bg-success/10 text-success border-success/20">
                        Activo
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="bg-text-muted/10 text-text-muted border-border">
                        Inactivo
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setEditing({
                            id: resource.id,
                            name: resource.name,
                            type: resource.type,
                            site: resource.site,
                            description: resource.description ?? '',
                          });
                          setFormOpen(true);
                        }}
                      >
                        Editar
                      </Button>
                      <Button
                        variant={resource.active ? 'secondary' : 'default'}
                        size="sm"
                        onClick={() => toggleActive(resource)}
                      >
                        {resource.active ? 'Desactivar' : 'Activar'}
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {editing ? (
        <ResourceForm
          open={formOpen}
          onOpenChange={setFormOpen}
          initial={editing}
          pending={pending}
          onSubmit={save}
        />
      ) : null}
    </div>
  );
}

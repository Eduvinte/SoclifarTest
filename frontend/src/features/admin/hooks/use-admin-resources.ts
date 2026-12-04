'use client';

import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { adminService } from '../services/admin.service';
import type { Resource } from '@/shared/types/api';

export function useAdminResources() {
  const [resources, setResources] = useState<Resource[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      setResources(await adminService.listResources());
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudieron cargar los recursos');
    }
  }, []);

  useEffect(() => {
    let active = true;
    void fetchData().finally(() => {
      if (active) {
        setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [fetchData]);

  const reload = useCallback(async () => {
    setLoading(true);
    await fetchData();
    setLoading(false);
  }, [fetchData]);

  async function create(input: {
    name: string;
    type: Resource['type'];
    site: string;
    description?: string;
  }): Promise<boolean> {
    setPending(true);
    try {
      await adminService.createResource(input);
      await reload();
      return true;
    } catch (err) {
      toastError(err);
      return false;
    } finally {
      setPending(false);
    }
  }

  async function update(
    id: string,
    input: Partial<{ name: string; type: Resource['type']; site: string; description: string; active: boolean }>,
  ): Promise<boolean> {
    setPending(true);
    try {
      await adminService.updateResource(id, input);
      await reload();
      return true;
    } catch (err) {
      toastError(err);
      return false;
    } finally {
      setPending(false);
    }
  }

  return { resources, loading, error, pending, reload, create, update };
}

function toastError(err: unknown): void {
  const message = err instanceof Error ? err.message : 'No se pudo guardar el recurso';
  toast.error(message);
}

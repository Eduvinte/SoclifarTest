'use client';

import { useEffect, useState } from 'react';
import { resourceService } from '../services/resource.service';
import type { Resource } from '@/shared/types/api';

export function useResources() {
  const [resources, setResources] = useState<Resource[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    resourceService
      .listActive()
      .then((data) => {
        if (active) {
          setResources(data);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'No se pudieron cargar los recursos');
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  return { resources, loading, error };
}

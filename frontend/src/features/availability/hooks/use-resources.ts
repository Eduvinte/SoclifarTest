'use client';

import { useEffect, useState } from 'react';
import { resourceService } from '../services/resource.service';
import type { Resource } from '@/shared/types/api';

interface UseResourcesOptions {
  enabled?: boolean;
}

export function useResources({ enabled = true }: UseResourcesOptions = {}) {
  const [resources, setResources] = useState<Resource[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) {
      setResources([]);
      setError(null);
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);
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
  }, [enabled]);

  return { resources, loading, error };
}

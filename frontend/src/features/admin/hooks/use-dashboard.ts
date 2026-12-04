'use client';

import { useCallback, useEffect, useState } from 'react';
import { adminService } from '../services/admin.service';
import type { DashboardData } from '@/shared/types/api';

export function useDashboard(from: Date, to: Date) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    try {
      setData(await adminService.getDashboard(from, to));
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cargar el dashboard');
    }
  }, [from, to]);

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

  return { data, loading, error };
}

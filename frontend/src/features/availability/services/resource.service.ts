import { http } from '@/shared/infra/http-client';
import type { Resource } from '@/shared/types/api';

export const resourceService = {
  listActive() {
    return http<Resource[]>('/resources');
  },
};

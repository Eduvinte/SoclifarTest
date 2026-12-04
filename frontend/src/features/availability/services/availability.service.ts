import { http } from '@/shared/infra/http-client';
import type { Availability } from '@/shared/types/api';

export const availabilityService = {
  get(resourceId: string, from: Date, to: Date) {
    return http<Availability>(
      `/resources/${resourceId}/availability?from=${from.toISOString()}&to=${to.toISOString()}`,
    );
  },
};

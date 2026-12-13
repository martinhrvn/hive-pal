import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../client';
import type { ApiaryMapPoint } from 'shared-schemas';

// Query keys
const ADMIN_APIARIES_KEYS = {
  all: ['admin', 'apiaries'] as const,
  map: () => [...ADMIN_APIARIES_KEYS.all, 'map'] as const,
  userMap: (userId: string) =>
    [...ADMIN_APIARIES_KEYS.all, 'user', userId, 'map'] as const,
};

// Get all apiaries with coordinates for map display (admin only)
export const useAdminApiariesMap = () => {
  return useQuery<ApiaryMapPoint[]>({
    queryKey: ADMIN_APIARIES_KEYS.map(),
    queryFn: async () => {
      const response = await apiClient.get<ApiaryMapPoint[]>(
        '/api/apiaries/admin/map',
      );
      return response.data;
    },
    staleTime: 60000, // 1 minute
  });
};

// Get one user's apiaries with coordinates, fetched only when a preview opens.
export const useUserApiariesMap = (userId: string | undefined) => {
  return useQuery<ApiaryMapPoint[]>({
    queryKey: ADMIN_APIARIES_KEYS.userMap(userId ?? ''),
    queryFn: async () => {
      const response = await apiClient.get<ApiaryMapPoint[]>(
        `/api/apiaries/admin/user/${userId}/map`,
      );
      return response.data;
    },
    enabled: !!userId,
    staleTime: 60000, // 1 minute
  });
};

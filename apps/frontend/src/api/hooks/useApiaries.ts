import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../client';
import {
  CreateApiary,
  UpdateApiary,
  ApiaryResponse,
  ApiaryListResponse,
  ApplyApiarySeasonsResponse,
} from 'shared-schemas';
import type { UseQueryOptions } from '@tanstack/react-query';
import { logApiError } from '../errorLogger';
import { sharedListStaleTime } from '../stale-time';

// Query keys
const APIARIES_KEYS = {
  all: ['apiaries'] as const,
  lists: () => [...APIARIES_KEYS.all, 'list'] as const,
  list: () => [...APIARIES_KEYS.lists()] as const,
  details: () => [...APIARIES_KEYS.all, 'detail'] as const,
  detail: (id: string) => [...APIARIES_KEYS.details(), id] as const,
};

// Get all apiaries
export const useApiaries = (
  queryOptions?: Omit<
    UseQueryOptions<ApiaryListResponse>,
    'queryKey' | 'queryFn'
  >,
) => {
  const query = useQuery<ApiaryListResponse>({
    queryKey: APIARIES_KEYS.list(),
    queryFn: async () => {
      try {
        const response =
          await apiClient.get<ApiaryListResponse>('/api/apiaries');
        return response.data;
      } catch (error) {
        logApiError(error, '/api/apiaries', 'GET');
        throw error;
      }
    },
    staleTime: sharedListStaleTime,
    ...queryOptions,
  });

  // Listed one by one on purpose: spreading the query subscribes every caller to
  // all of its state, so they would re-render on each background refetch.
  return {
    data: query.data?.apiaries,
    pendingMemberships: query.data?.pendingMemberships ?? 0,
    isPending: query.isPending,
    isLoading: query.isLoading,
    isLoadingError: query.isLoadingError,
    refetch: query.refetch,
  };
};

// Get a single apiary by ID
export const useApiary = (id: string, options = {}) => {
  return useQuery<ApiaryResponse>({
    queryKey: APIARIES_KEYS.detail(id),
    queryFn: async () => {
      try {
        const response = await apiClient.get<ApiaryResponse>(
          `/api/apiaries/${id}`,
        );
        return response.data;
      } catch (error) {
        logApiError(error, `/api/apiaries/${id}`, 'GET');
        throw error;
      }
    },
    enabled: !!id,
    ...options,
  });
};

// Create a new apiary
export const useCreateApiary = (callbacks?: { onSuccess: () => void }) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: CreateApiary) => {
      const response = await apiClient.post<ApiaryResponse>(
        '/api/apiaries',
        data,
      );
      return response.data;
    },
    onSuccess: async () => {
      callbacks?.onSuccess?.();
      // Invalidate apiary lists to refresh data
      await queryClient.invalidateQueries({
        queryKey: APIARIES_KEYS.lists(),
      });
    },
    onError: error => {
      logApiError(error, '/api/apiaries', 'POST');
    },
  });
};

// Update an existing apiary
export const useUpdateApiary = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateApiary }) => {
      const response = await apiClient.patch<ApiaryResponse>(
        `/api/apiaries/${id}`,
        data,
      );

      return response.data;
    },
    onSuccess: async (_data, variables) => {
      // Invalidate the specific apiary and all lists
      await queryClient.invalidateQueries({
        queryKey: APIARIES_KEYS.detail(variables.id),
      });
      await queryClient.invalidateQueries({
        queryKey: APIARIES_KEYS.lists(),
      });
      // Season templates are inherited by hives, so their cached settings and
      // feeding/inspection summaries may have changed too.
      await queryClient.invalidateQueries({ queryKey: ['hives'] });
    },
    onError: (error, variables) => {
      logApiError(error, `/api/apiaries/${variables.id}`, 'PATCH');
    },
  });
};

/** Copy the apiary's season template into every hive in the apiary. */
export const useApplyApiarySeasons = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (apiaryId: string) => {
      const response = await apiClient.post<ApplyApiarySeasonsResponse>(
        `/api/apiaries/${apiaryId}/seasons/apply`,
      );
      return response.data;
    },
    onSuccess: async (_data, apiaryId) => {
      await queryClient.invalidateQueries({
        queryKey: APIARIES_KEYS.detail(apiaryId),
      });
      await queryClient.invalidateQueries({ queryKey: ['hives'] });
    },
    onError: error => {
      logApiError(error, '/api/apiaries/seasons/apply', 'POST');
    },
  });
};

// Delete an apiary
export const useDeleteApiary = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await fetch(`/api/apiaries/${id}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
      });

      if (!response.ok) {
        const error = new Error(`Failed to delete apiary with id ${id}`);
        logApiError(error, `/api/apiaries/${id}`, 'DELETE');
        throw error;
      }

      return id;
    },
    onSuccess: async () => {
      // Remove from cache and invalidate lists
      queryClient.invalidateQueries({ queryKey: APIARIES_KEYS.lists() });
    },
  });
};

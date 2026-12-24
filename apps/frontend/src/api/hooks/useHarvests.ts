import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
  type UseQueryOptions,
} from '@tanstack/react-query';
import { apiClient } from '../client';
import {
  CreateHarvest,
  UpdateHarvest,
  SetHarvestWeight,
  UpdateHarvestTraceability,
  HarvestResponse,
  HarvestListResponse,
  HarvestFilter,
} from 'shared-schemas';

// Query keys
const HARVESTS_KEYS = {
  all: ['harvests'] as const,
  lists: () => [...HARVESTS_KEYS.all, 'list'] as const,
  list: (filters: HarvestFilter | undefined) =>
    [...HARVESTS_KEYS.lists(), filters] as const,
  details: () => [...HARVESTS_KEYS.all, 'detail'] as const,
  detail: (id: string) => [...HARVESTS_KEYS.details(), id] as const,
};

/** Refetch what shows this harvest: its page, the lists and the reports. */
const invalidateHarvest = (queryClient: QueryClient, harvestId: string) => {
  queryClient.invalidateQueries({ queryKey: HARVESTS_KEYS.detail(harvestId) });
  invalidateHarvestLists(queryClient);
};

const invalidateHarvestLists = (queryClient: QueryClient) => {
  queryClient.invalidateQueries({ queryKey: HARVESTS_KEYS.lists() });
  queryClient.invalidateQueries({ queryKey: ['reports'] });
  queryClient.invalidateQueries({ queryKey: ['lots'] });
};

// Get all harvests with optional filtering
export const useHarvests = (
  filters?: HarvestFilter,
  queryOptions?: UseQueryOptions<HarvestListResponse[]>,
) => {
  return useQuery<HarvestListResponse[]>({
    queryKey: HARVESTS_KEYS.list(filters),
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.apiaryId) params.append('apiaryId', filters.apiaryId);
      if (filters?.status) params.append('status', filters.status);
      if (filters?.startDate) params.append('startDate', filters.startDate);
      if (filters?.endDate) params.append('endDate', filters.endDate);

      const response = await apiClient.get<HarvestListResponse[]>(
        '/api/harvests',
        { params },
      );
      return response.data;
    },
    ...queryOptions,
  });
};

// Get a single harvest
export const useHarvest = (
  harvestId: string,
  queryOptions?: UseQueryOptions<HarvestResponse>,
) => {
  return useQuery<HarvestResponse>({
    queryKey: HARVESTS_KEYS.detail(harvestId),
    queryFn: async () => {
      const response = await apiClient.get<HarvestResponse>(
        `/api/harvests/${harvestId}`,
      );
      return response.data;
    },
    enabled: !!harvestId,
    ...queryOptions,
  });
};

// Create a new harvest
export const useCreateHarvest = () => {
  const queryClient = useQueryClient();

  return useMutation<HarvestResponse, Error, CreateHarvest>({
    mutationFn: async (data: CreateHarvest) => {
      const response = await apiClient.post<HarvestResponse>(
        '/api/harvests',
        data,
      );
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: HARVESTS_KEYS.all });
    },
  });
};

// Update a harvest
export const useUpdateHarvest = () => {
  const queryClient = useQueryClient();

  return useMutation<
    HarvestResponse,
    Error,
    { harvestId: string; data: UpdateHarvest }
  >({
    mutationFn: async ({ harvestId, data }) => {
      const response = await apiClient.put<HarvestResponse>(
        `/api/harvests/${harvestId}`,
        data,
      );
      return response.data;
    },
    onSuccess: (_, variables) => {
      invalidateHarvest(queryClient, variables.harvestId);
    },
  });
};

// Set harvest weight
export const useSetHarvestWeight = () => {
  const queryClient = useQueryClient();

  return useMutation<
    HarvestResponse,
    Error,
    { harvestId: string; data: SetHarvestWeight }
  >({
    mutationFn: async ({ harvestId, data }) => {
      const response = await apiClient.put<HarvestResponse>(
        `/api/harvests/${harvestId}/weight`,
        data,
      );
      return response.data;
    },
    onSuccess: (_, variables) => {
      invalidateHarvest(queryClient, variables.harvestId);
    },
  });
};

// Update lot number, moisture, honey type and best-before date
export const useUpdateHarvestTraceability = () => {
  const queryClient = useQueryClient();

  return useMutation<
    HarvestResponse,
    Error,
    { harvestId: string; data: UpdateHarvestTraceability }
  >({
    mutationFn: async ({ harvestId, data }) => {
      const response = await apiClient.put<HarvestResponse>(
        `/api/harvests/${harvestId}/traceability`,
        data,
      );
      return response.data;
    },
    onSuccess: (_, variables) => {
      invalidateHarvest(queryClient, variables.harvestId);
    },
  });
};

/** Creates a lot with the next number and puts the harvest in it. */
export const useGenerateHarvestLot = () => {
  const queryClient = useQueryClient();

  return useMutation<HarvestResponse, Error, string>({
    mutationFn: async (harvestId: string) => {
      const response = await apiClient.post<HarvestResponse>(
        `/api/harvests/${harvestId}/lot`,
        { timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone },
      );
      return response.data;
    },
    onSuccess: (_, harvestId) => {
      invalidateHarvest(queryClient, harvestId);
    },
  });
};

// Finalize a harvest
export const useFinalizeHarvest = () => {
  const queryClient = useQueryClient();

  return useMutation<HarvestResponse, Error, string>({
    mutationFn: async (harvestId: string) => {
      const response = await apiClient.post<HarvestResponse>(
        `/api/harvests/${harvestId}/finalize`,
      );
      return response.data;
    },
    onSuccess: (_, harvestId) => {
      invalidateHarvest(queryClient, harvestId);
      // Also invalidate actions since new actions were created
      queryClient.invalidateQueries({ queryKey: ['actions'] });
    },
  });
};

// Reopen a harvest
export const useReopenHarvest = () => {
  const queryClient = useQueryClient();

  return useMutation<HarvestResponse, Error, string>({
    mutationFn: async (harvestId: string) => {
      const response = await apiClient.post<HarvestResponse>(
        `/api/harvests/${harvestId}/reopen`,
      );
      return response.data;
    },
    onSuccess: (_, harvestId) => {
      invalidateHarvest(queryClient, harvestId);
      // Also invalidate actions since actions were deleted
      queryClient.invalidateQueries({ queryKey: ['actions'] });
    },
  });
};

// Delete a harvest
export const useDeleteHarvest = () => {
  const queryClient = useQueryClient();

  return useMutation<void, Error, string>({
    mutationFn: async (harvestId: string) => {
      await apiClient.delete(`/api/harvests/${harvestId}`);
    },
    onSuccess: () => {
      // Not the detail query: the page is still open and would get a 404.
      invalidateHarvestLists(queryClient);
      // Finalized harvests have actions, which are deleted with them
      queryClient.invalidateQueries({ queryKey: ['actions'] });
    },
  });
};

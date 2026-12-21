import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CreateManualWeights,
  CreateMeasurementBatchResponse,
  MeasurementFilter,
  MeasurementResponse,
} from 'shared-schemas';
import { apiClient } from '../client';
import { apiaryHeaderConfig } from './useHives';
import { useApiaryScope } from '@/hooks/use-apiary-scope';

export const MEASUREMENTS_KEYS = {
  all: ['measurements'] as const,
  hive: (hiveId: string) => [...MEASUREMENTS_KEYS.all, 'hive', hiveId] as const,
  list: (
    scope: string | null,
    hiveId: string,
    filters: MeasurementFilter | undefined,
  ) => [...MEASUREMENTS_KEYS.hive(hiveId), scope, filters] as const,
};

export const useMeasurements = (
  hiveId: string | undefined,
  filters?: MeasurementFilter,
  options?: { enabled?: boolean },
) => {
  const scope = useApiaryScope();
  return useQuery<MeasurementResponse[]>({
    queryKey: MEASUREMENTS_KEYS.list(scope, hiveId ?? '', filters),
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.metric) params.set('metric', filters.metric);
      if (filters?.from) params.set('from', filters.from);
      if (filters?.to) params.set('to', filters.to);
      if (filters?.limit) params.set('limit', String(filters.limit));
      const query = params.toString();
      const response = await apiClient.get<MeasurementResponse[]>(
        `/api/hives/${hiveId}/measurements${query ? `?${query}` : ''}`,
      );
      return response.data;
    },
    enabled: !!hiveId && !!scope && options?.enabled !== false,
  });
};

export const useRecordManualWeights = () => {
  const queryClient = useQueryClient();

  return useMutation<
    CreateMeasurementBatchResponse,
    Error,
    CreateManualWeights & { hiveId: string; apiaryId?: string }
  >({
    mutationFn: async ({ hiveId, apiaryId, ...data }) => {
      const response = await apiClient.post<CreateMeasurementBatchResponse>(
        `/api/hives/${hiveId}/measurements/manual`,
        data,
        apiaryHeaderConfig(apiaryId),
      );
      return response.data;
    },
    onSuccess: async (_data, variables) => {
      await queryClient.invalidateQueries({
        queryKey: MEASUREMENTS_KEYS.hive(variables.hiveId),
      });
    },
  });
};

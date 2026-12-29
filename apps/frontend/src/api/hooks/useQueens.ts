import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../client';
import { useApiaryStore } from '@/hooks/use-apiary';
import {
  CreateQueen,
  UpdateQueen,
  QueenResponse,
  QueenDetail,
  RecordQueenTransfer,
  HiveQueenStay,
  UpdateQueenMovement,
} from 'shared-schemas';
import type { UseQueryOptions } from '@tanstack/react-query';

const QUEENS_KEYS = {
  all: ['queens'] as const,
  lists: () => [...QUEENS_KEYS.all, 'list'] as const,
  // Scope ('all' or the selected apiary id) keeps single- and cross-apiary
  // results in separate cache entries.
  list: (scope: string | null, params?: { hiveId?: string; status?: string }) =>
    [...QUEENS_KEYS.lists(), scope, params] as const,
  details: () => [...QUEENS_KEYS.all, 'detail'] as const,
  detail: (id: string) => [...QUEENS_KEYS.details(), id] as const,
  history: (id: string) => [...QUEENS_KEYS.all, 'history', id] as const,
  hiveHistory: (hiveId: string) =>
    [...QUEENS_KEYS.all, 'hiveHistory', hiveId] as const,
};

export const useQueens = (
  params?: { hiveId?: string; status?: string },
  queryOptions?: UseQueryOptions<QueenResponse[]>,
) => {
  const activeApiaryId = useApiaryStore(state => state.activeApiaryId);
  const viewAllApiaries = useApiaryStore(state => state.viewAllApiaries);
  const scope = viewAllApiaries ? 'all' : activeApiaryId;
  return useQuery<QueenResponse[]>({
    queryKey: QUEENS_KEYS.list(scope, params),
    queryFn: async () => {
      const urlParams = new URLSearchParams();
      if (params?.hiveId) urlParams.append('hiveId', params.hiveId);
      if (params?.status) urlParams.append('status', params.status);
      const query = urlParams.toString();
      const url = query ? `/api/queens?${query}` : '/api/queens';
      const response = await apiClient.get<QueenResponse[]>(url);
      return response.data;
    },
    ...queryOptions,
  });
};

export const useQueen = (id: string, options = {}) => {
  return useQuery<QueenResponse>({
    queryKey: QUEENS_KEYS.detail(id),
    queryFn: async () => {
      const response = await apiClient.get<QueenResponse>(`/api/queens/${id}`);
      return response.data;
    },
    enabled: !!id,
    ...options,
  });
};

export const useQueenHistory = (queenId: string) => {
  return useQuery<QueenDetail>({
    queryKey: QUEENS_KEYS.history(queenId),
    queryFn: async () => {
      const response = await apiClient.get<QueenDetail>(
        `/api/queens/${queenId}/history`,
      );
      return response.data;
    },
    enabled: !!queenId,
  });
};

export const useHiveQueenHistory = (hiveId: string) => {
  return useQuery<HiveQueenStay[]>({
    queryKey: QUEENS_KEYS.hiveHistory(hiveId),
    queryFn: async () => {
      const response = await apiClient.get<HiveQueenStay[]>(
        `/api/queens/hive/${hiveId}/history`,
      );
      return response.data;
    },
    enabled: !!hiveId,
  });
};

export const useCreateQueen = (callbacks?: { onSuccess: () => void }) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: CreateQueen) => {
      const response = await apiClient.post<QueenResponse>('/api/queens', data);
      return response.data;
    },
    onSuccess: async () => {
      callbacks?.onSuccess?.();
      // Also refreshes the mother's daughters list
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: QUEENS_KEYS.all }),
        queryClient.invalidateQueries({ queryKey: ['hives'] }),
      ]);
    },
  });
};

export const useUpdateQueen = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateQueen }) => {
      const response = await apiClient.patch<QueenResponse>(
        `/api/queens/${id}`,
        data,
      );
      return response.data;
    },
    onSuccess: async () => {
      // Detail, history, lists and lineage of other queens all show these fields
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: QUEENS_KEYS.all }),
        queryClient.invalidateQueries({ queryKey: ['hives'] }),
      ]);
    },
  });
};

/** Changes where she was or is, which her page, lists and hives all show. */
const useMovementMutation = <T>(send: (input: T) => Promise<unknown>) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: send,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: QUEENS_KEYS.all }),
        queryClient.invalidateQueries({ queryKey: ['hives'] }),
      ]);
    },
  });
};

export const useRecordQueenTransfer = () =>
  useMovementMutation(
    ({ queenId, data }: { queenId: string; data: RecordQueenTransfer }) =>
      apiClient.post<QueenDetail>(`/api/queens/${queenId}/transfer`, data),
  );

type MovementRef = { queenId: string; movementId: string };

export const useUpdateQueenMovement = () =>
  useMovementMutation(
    ({
      queenId,
      movementId,
      data,
    }: MovementRef & { data: UpdateQueenMovement }) =>
      apiClient.patch<QueenDetail>(
        `/api/queens/${queenId}/movements/${movementId}`,
        data,
      ),
  );

export const useDeleteQueenMovement = () =>
  useMovementMutation(({ queenId, movementId }: MovementRef) =>
    apiClient.delete<QueenDetail>(
      `/api/queens/${queenId}/movements/${movementId}`,
    ),
  );

export const useDeleteQueen = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id }: { id: string }) => {
      await apiClient.delete(`/api/queens/${id}`);
      return id;
    },
    onSuccess: async id => {
      await Promise.all([
        // Skip the deleted queen's own queries: refetching them would 404
        // while her page is still mounted
        queryClient.invalidateQueries({
          queryKey: QUEENS_KEYS.all,
          predicate: query => !query.queryKey.includes(id),
        }),
        queryClient.invalidateQueries({ queryKey: ['hives'] }),
      ]);
    },
  });
};

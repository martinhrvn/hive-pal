import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import axios from 'axios';
import type {
  CreateLot,
  LotHarvest,
  LotListItem,
  LotResponse,
  LotSettings,
  PublicLot,
  UpdateLot,
} from 'shared-schemas';
import { apiClient } from '../client';

const LOTS_KEYS = {
  all: ['lots'] as const,
  list: () => [...LOTS_KEYS.all, 'list'] as const,
  settings: () => [...LOTS_KEYS.all, 'settings'] as const,
  detail: (id: string) => [...LOTS_KEYS.all, 'detail', id] as const,
  availableHarvests: (id: string) =>
    [...LOTS_KEYS.all, 'available-harvests', id] as const,
  public: (token: string) => ['public-lot', token] as const,
};

/** Harvests and reports show lot numbers, so they go stale with the lots. */
const invalidateLots = (queryClient: QueryClient) => {
  queryClient.invalidateQueries({ queryKey: LOTS_KEYS.all });
  queryClient.invalidateQueries({ queryKey: ['harvests'] });
  queryClient.invalidateQueries({ queryKey: ['reports'] });
};

export const useLots = ({ enabled = true } = {}) =>
  useQuery({
    queryKey: LOTS_KEYS.list(),
    queryFn: async () => (await apiClient.get<LotListItem[]>('/api/lots')).data,
    enabled,
  });

export const useLot = (id: string) =>
  useQuery({
    queryKey: LOTS_KEYS.detail(id),
    queryFn: async () =>
      (await apiClient.get<LotResponse>(`/api/lots/${id}`)).data,
    enabled: !!id,
  });

export const useLotSettings = () =>
  useQuery({
    queryKey: LOTS_KEYS.settings(),
    queryFn: async () =>
      (await apiClient.get<LotSettings>('/api/lots/settings')).data,
  });

/** Harvests that can still be added to the lot. */
export const useAvailableHarvests = (lotId: string) =>
  useQuery({
    queryKey: LOTS_KEYS.availableHarvests(lotId),
    queryFn: async () =>
      (
        await apiClient.get<LotHarvest[]>(
          `/api/lots/${lotId}/available-harvests`,
        )
      ).data,
  });

/** A lot opened from its QR code; needs no login. */
export const usePublicLot = (token: string) =>
  useQuery({
    queryKey: LOTS_KEYS.public(token),
    // Plain axios: without the auth interceptors.
    queryFn: async () =>
      (
        await axios.get<PublicLot>(
          `/api/public/lots/${encodeURIComponent(token)}`,
        )
      ).data,
    enabled: !!token,
    retry: false,
  });

export const useCreateLot = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: CreateLot) =>
      (await apiClient.post<LotResponse>('/api/lots', data)).data,
    onSuccess: () => invalidateLots(queryClient),
  });
};

export const useUpdateLot = (id: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: UpdateLot) =>
      (await apiClient.put<LotResponse>(`/api/lots/${id}`, data)).data,
    onSuccess: () => invalidateLots(queryClient),
  });
};

export const useDeleteLot = (id: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      await apiClient.delete(`/api/lots/${id}`);
    },
    onSuccess: () => {
      // Not the lot itself: its page is still open and would get a 404.
      queryClient.invalidateQueries({ queryKey: LOTS_KEYS.list() });
      queryClient.invalidateQueries({ queryKey: ['harvests'] });
      queryClient.invalidateQueries({ queryKey: ['reports'] });
    },
  });
};

export const useSetLotPublic = (id: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (isPublic: boolean) =>
      (await apiClient.put<LotResponse>(`/api/lots/${id}/public`, { isPublic }))
        .data,
    onSuccess: lot => {
      queryClient.setQueryData(LOTS_KEYS.detail(id), lot);
      queryClient.invalidateQueries({ queryKey: LOTS_KEYS.list() });
    },
  });
};

export const useAddLotHarvest = (id: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (harvestId: string) => {
      await apiClient.post(`/api/lots/${id}/harvests`, { harvestId });
    },
    onSuccess: () => invalidateLots(queryClient),
  });
};

export const useRemoveLotHarvest = (id: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (harvestId: string) => {
      await apiClient.delete(`/api/lots/${id}/harvests/${harvestId}`);
    },
    onSuccess: () => invalidateLots(queryClient),
  });
};

export const useUpdateLotSettings = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: LotSettings) =>
      (await apiClient.put<LotSettings>('/api/lots/settings', data)).data,
    onSuccess: settings =>
      queryClient.setQueryData(LOTS_KEYS.settings(), settings),
  });
};

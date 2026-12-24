import {
  QueryClient,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { apiClient } from '../client';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import {
  ActiveIngredient,
  AppliedIngredientTotal,
  CreateActiveIngredientDto,
  CreateTreatmentProductDto,
  HiveWithdrawal,
  TreatmentProduct,
  UpdateTreatmentProductDto,
} from 'shared-schemas';
import { AxiosError } from 'axios';
import { endOfDay, startOfDay } from 'date-fns';

const TP_KEYS = {
  all: ['treatment-products'] as const,
  lists: () => [...TP_KEYS.all, 'list'] as const,
  ingredients: () => ['active-ingredients'] as const,
  hiveSummary: (hiveId: string) =>
    [...TP_KEYS.all, 'hive-summary', hiveId] as const,
  apiaryTotals: (apiaryId: string) =>
    [...TP_KEYS.all, 'apiary-totals', apiaryId] as const,
  withdrawals: () => [...TP_KEYS.all, 'withdrawals'] as const,
};

/**
 * Refetch the applied-ingredient totals (a hive's card, apiary reports) and
 * withdrawal periods.
 * Call it after anything that adds, changes or removes a treatment: a
 * standalone action or an inspection with one.
 */
export const invalidateTreatmentTotals = (queryClient: QueryClient) =>
  Promise.all([
    queryClient.invalidateQueries({
      queryKey: [...TP_KEYS.all, 'hive-summary'],
    }),
    queryClient.invalidateQueries({
      queryKey: [...TP_KEYS.all, 'apiary-totals'],
    }),
    queryClient.invalidateQueries({ queryKey: TP_KEYS.withdrawals() }),
  ]);

const errMsg = (e: AxiosError<{ message?: string }>, fallback: string) =>
  e.response?.data?.message ?? fallback;

export const useTreatmentProducts = () =>
  useQuery<TreatmentProduct[]>({
    queryKey: TP_KEYS.lists(),
    queryFn: async () =>
      (await apiClient.get<TreatmentProduct[]>('/api/treatment-products')).data,
  });

export const useActiveIngredients = () =>
  useQuery<ActiveIngredient[]>({
    queryKey: TP_KEYS.ingredients(),
    queryFn: async () =>
      (await apiClient.get<ActiveIngredient[]>('/api/active-ingredients')).data,
  });

export const useCreateTreatmentProduct = () => {
  const { t } = useTranslation('common');
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (dto: CreateTreatmentProductDto) =>
      (await apiClient.post<TreatmentProduct>('/api/treatment-products', dto))
        .data,
    onSuccess: () => {
      toast.success(t('treatmentProducts.toasts.created'));
      qc.invalidateQueries({ queryKey: TP_KEYS.lists() });
    },
    onError: (e: AxiosError<{ message?: string }>) =>
      toast.error(errMsg(e, t('treatmentProducts.toasts.createFailed'))),
  });
};

export const useUpdateTreatmentProduct = () => {
  const { t } = useTranslation('common');
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      dto,
    }: {
      id: string;
      dto: UpdateTreatmentProductDto;
    }) =>
      (
        await apiClient.put<TreatmentProduct>(
          `/api/treatment-products/${id}`,
          dto,
        )
      ).data,
    onSuccess: () => {
      toast.success(t('treatmentProducts.toasts.updated'));
      qc.invalidateQueries({ queryKey: TP_KEYS.lists() });
    },
    onError: (e: AxiosError<{ message?: string }>) =>
      toast.error(errMsg(e, t('treatmentProducts.toasts.updateFailed'))),
  });
};

export const useDeleteTreatmentProduct = () => {
  const { t } = useTranslation('common');
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) =>
      (await apiClient.delete(`/api/treatment-products/${id}`)).data,
    onSuccess: () => {
      toast.success(t('treatmentProducts.toasts.deleted'));
      qc.invalidateQueries({ queryKey: TP_KEYS.lists() });
    },
    onError: (e: AxiosError<{ message?: string }>) =>
      toast.error(errMsg(e, t('treatmentProducts.toasts.deleteFailed'))),
  });
};

export const useCreateActiveIngredient = () => {
  const { t } = useTranslation('common');
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (dto: CreateActiveIngredientDto) =>
      (await apiClient.post<ActiveIngredient>('/api/active-ingredients', dto))
        .data,
    onSuccess: () => {
      toast.success(t('treatmentProducts.toasts.ingredientAdded'));
      qc.invalidateQueries({ queryKey: TP_KEYS.ingredients() });
    },
    onError: (e: AxiosError<{ message?: string }>) =>
      toast.error(errMsg(e, t('treatmentProducts.toasts.ingredientAddFailed'))),
  });
};

// --- Per-colony aggregation views ---

export interface HiveTreatmentSummary {
  hiveId: string;
  from: string | null;
  to: string | null;
  ingredientTotals: AppliedIngredientTotal[];
  withdrawal: {
    inWithdrawal: boolean;
    until: string | null;
    product: { id: string; name: string } | null;
  };
}

export const useHiveTreatmentSummary = (
  hiveId: string | undefined,
  range?: { from?: string; to?: string },
) =>
  useQuery<HiveTreatmentSummary>({
    queryKey: [...TP_KEYS.hiveSummary(hiveId ?? ''), range?.from, range?.to],
    enabled: !!hiveId,
    queryFn: async () =>
      (
        await apiClient.get<HiveTreatmentSummary>(
          `/api/hives/${hiveId}/treatment-summary`,
          { params: { from: range?.from, to: range?.to } },
        )
      ).data,
  });

/** Hives of the apiary in withdrawal at some point on the given day. */
export const useApiaryWithdrawals = (
  apiaryId: string | null | undefined,
  day: Date,
  { enabled = true }: { enabled?: boolean } = {},
) => {
  const from = startOfDay(day).toISOString();
  const to = endOfDay(day).toISOString();
  return useQuery<HiveWithdrawal[]>({
    queryKey: [...TP_KEYS.withdrawals(), apiaryId, from, to],
    enabled: enabled && !!apiaryId,
    queryFn: async () =>
      (
        await apiClient.get<HiveWithdrawal[]>(
          `/api/apiaries/${apiaryId}/withdrawals`,
          { params: { from, to } },
        )
      ).data,
  });
};

export interface ApiaryTreatmentTotals {
  apiaryId: string;
  from: string | null;
  to: string | null;
  byHive: Array<{
    hiveId: string;
    hiveName: string;
    ingredientTotals: AppliedIngredientTotal[];
  }>;
}

export const useApiaryTreatmentTotals = (
  apiaryId: string | undefined,
  range?: { from?: string; to?: string },
) =>
  useQuery<ApiaryTreatmentTotals>({
    queryKey: [...TP_KEYS.apiaryTotals(apiaryId ?? ''), range?.from, range?.to],
    enabled: !!apiaryId,
    queryFn: async () =>
      (
        await apiClient.get<ApiaryTreatmentTotals>(
          `/api/apiaries/${apiaryId}/treatment-ingredient-totals`,
          { params: { from: range?.from, to: range?.to } },
        )
      ).data,
  });

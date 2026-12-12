import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { apiClient } from '../client';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import type { CreateFeedbackDto, Feedback, FeedbackSort } from 'shared-schemas';
import { AxiosError } from 'axios';

// Submit new feedback
export const useSubmitFeedback = () => {
  const { t } = useTranslation('common');
  return useMutation({
    mutationFn: async (data: CreateFeedbackDto) => {
      const response = await apiClient.post('/api/feedback', data);
      return response.data;
    },
    onSuccess: () => {
      toast.success(t('feedback.toasts.submitted'));
    },
    onError: (error: AxiosError<{ message: string }>) => {
      toast.error(
        error.response?.data?.message || t('feedback.toasts.submitFailed'),
      );
    },
  });
};

export interface FeedbackListParams {
  type?: string;
  status?: string;
  sort?: FeedbackSort;
  order?: 'asc' | 'desc';
  limit: number;
  offset: number;
}

export interface FeedbackListResponse {
  feedbacks: Feedback[];
  total: number;
  limit: number;
  offset: number;
}

export const FEEDBACK_KEYS = {
  all: ['feedback', 'all'] as const,
  list: (params: FeedbackListParams) => [...FEEDBACK_KEYS.all, params] as const,
};

// Admin: Get all feedback
export const useAllFeedback = (
  params: FeedbackListParams,
  options?: { enabled?: boolean },
) => {
  return useQuery({
    queryKey: FEEDBACK_KEYS.list(params),
    queryFn: async () => {
      const response = await apiClient.get<FeedbackListResponse>(
        '/api/feedback',
        // Empty filters are left out; the API rejects empty enum values.
        {
          params: {
            ...params,
            type: params.type || undefined,
            status: params.status || undefined,
          },
        },
      );
      return response.data;
    },
    placeholderData: keepPreviousData,
    enabled: options?.enabled,
  });
};

// Admin: Update feedback status
export const useUpdateFeedbackStatus = () => {
  const { t } = useTranslation('admin');
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const response = await apiClient.patch(`/api/feedback/${id}/status`, {
        status,
      });
      return response.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: FEEDBACK_KEYS.all });
      toast.success(t('feedback.toasts.statusUpdated'));
    },
    onError: (error: AxiosError<{ message: string }>) => {
      toast.error(
        error.response?.data?.message ||
          t('feedback.toasts.statusUpdateFailed'),
      );
    },
  });
};

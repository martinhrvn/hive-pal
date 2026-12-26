import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../client';
import { logApiError } from '../errorLogger';
import { sharedListStaleTime } from '../stale-time';
import {
  CreateHive,
  CreateHiveResponse,
  HiveDetailResponse,
  HiveFilter,
  HiveResponse,
  HiveWithBoxesResponse,
  UpdateHive,
  UpdateHiveResponse,
  UpdateHiveBoxes,
  SplitHive,
  SplitHiveResponse,
  CombineHivesInput,
  CombineHivesResponse,
} from 'shared-schemas';
import { useApiaryStore } from '@/hooks/use-apiary';
import type { UseQueryOptions } from '@tanstack/react-query';

// Query keys
const HIVES_KEYS = {
  all: ['hives'] as const,
  lists: () => [...HIVES_KEYS.all, 'list'] as const,
  // The active apiary is part of the key: the hives list is apiary-scoped (via
  // the x-apiary-id header) and the query cache is persisted to localStorage, so
  // omitting it would let one apiary's result (e.g. an empty list) be served for
  // another apiary.
  list: (apiaryId: string | null, filters: HiveFilter | undefined) =>
    [...HIVES_KEYS.lists(), apiaryId, filters] as const,
  listsWithBoxes: () => [...HIVES_KEYS.all, 'listWithBoxes'] as const,
  listWithBoxes: (apiaryId: string | null, filters: HiveFilter | undefined) =>
    [...HIVES_KEYS.listsWithBoxes(), apiaryId, filters] as const,
  details: () => [...HIVES_KEYS.all, 'detail'] as const,
  detail: (id: string) => [...HIVES_KEYS.details(), id] as const,
};

/**
 * Returns a function that resolves a hive's apiary id from the React Query
 * cache (hive lists + hive details), without triggering a fetch. Used to pin
 * inspection writes to the hive's own apiary in view-all mode. Returns
 * undefined when the hive isn't cached — callers then fall back to the active
 * apiary (correct in single-apiary mode).
 */
export const useHiveApiaryLookup = () => {
  const queryClient = useQueryClient();
  return (hiveId?: string): string | undefined => {
    if (!hiveId) return undefined;
    const lists = queryClient.getQueriesData<HiveResponse[]>({
      queryKey: HIVES_KEYS.lists(),
    });
    for (const [, data] of lists) {
      const hive = data?.find(h => h.id === hiveId);
      if (hive?.apiaryId) return hive.apiaryId;
    }
    const detail = queryClient.getQueryData<HiveDetailResponse>(
      HIVES_KEYS.detail(hiveId),
    );
    return detail?.apiaryId;
  };
};

// URL of the hive list endpoint with the filters as query parameters.
const hiveListUrl = (
  filters?: HiveFilter,
  extra: Record<string, string> = {},
) => {
  const params = new URLSearchParams(extra);
  if (filters?.apiaryId) params.append('apiaryId', filters.apiaryId);
  if (filters?.status) params.append('status', filters.status);
  if (filters?.includeInactive !== undefined)
    params.append('includeInactive', filters.includeInactive.toString());
  const query = params.toString();
  return query ? `/api/hives?${query}` : '/api/hives';
};

// Get all hives with optional filtering
export const useHives = (
  filters?: HiveFilter & {
    // Fetch hives from every apiary the user can access, regardless of the
    // selected apiary (e.g. to pick a transfer target in another apiary).
    allApiaries?: boolean;
  },
  queryOptions?: Omit<UseQueryOptions<HiveResponse[]>, 'queryKey' | 'queryFn'>,
) => {
  const activeApiaryId = useApiaryStore(state => state.activeApiaryId);
  const viewAllApiaries = useApiaryStore(state => state.viewAllApiaries);
  // Scope of this query, used for cache-keying and enablement:
  //  - an explicit filters.apiaryId wins (a component asked for one apiary),
  //  - otherwise 'all' when asked for or in view-all mode, or the selected
  //    apiary in single mode.
  // Keeping 'all' distinct from a concrete id prevents an all-apiaries result
  // being served for a single apiary (or vice versa) from the persisted cache.
  const scope =
    filters?.apiaryId ??
    (filters?.allApiaries || viewAllApiaries ? 'all' : activeApiaryId);
  return useQuery<HiveResponse[]>({
    ...queryOptions,
    queryKey: HIVES_KEYS.list(scope, filters),
    queryFn: async () => {
      try {
        // An explicit apiary filter forces that apiary regardless of view-all;
        // allApiaries forces the cross-apiary scope regardless of the selection.
        const response = await apiClient.get<HiveResponse[]>(
          hiveListUrl(filters),
          apiaryHeaderConfig(
            filters?.apiaryId ?? (filters?.allApiaries ? 'all' : undefined),
          ),
        );
        return response.data;
      } catch (error) {
        logApiError(error, '/api/hives', 'GET');
        throw error;
      }
    },
    enabled: !!scope && queryOptions?.enabled !== false,
    staleTime: sharedListStaleTime,
    ...queryOptions,
  });
};

export const useHiveOptions = (filters?: HiveFilter) => {
  const { data, ...queryOptions } = useHives(filters);
  return {
    ...queryOptions,
    data: data?.map(hive => ({ value: hive.id, label: hive.name })),
  };
};

// Get all hives with boxes for apiary layout
export const useHivesWithBoxes = (
  filters?: HiveFilter,
  queryOptions?: Omit<
    UseQueryOptions<HiveWithBoxesResponse[]>,
    'queryKey' | 'queryFn'
  >,
) => {
  const activeApiaryId = useApiaryStore(state => state.activeApiaryId);
  const viewAllApiaries = useApiaryStore(state => state.viewAllApiaries);
  const scope = filters?.apiaryId ?? (viewAllApiaries ? 'all' : activeApiaryId);
  return useQuery<HiveWithBoxesResponse[]>({
    ...queryOptions,
    queryKey: HIVES_KEYS.listWithBoxes(scope, filters),
    queryFn: async () => {
      // An explicit apiary filter forces that apiary regardless of view-all.
      const response = await apiClient.get<HiveWithBoxesResponse[]>(
        hiveListUrl(filters, { includeBoxes: 'true' }),
        apiaryHeaderConfig(filters?.apiaryId),
      );
      return response.data;
    },
    enabled: !!scope && queryOptions?.enabled !== false,
    staleTime: sharedListStaleTime,
    ...queryOptions,
  });
};

// Get a single hive by ID
export const useHive = (id: string, options = {}) => {
  return useQuery<HiveDetailResponse>({
    queryKey: HIVES_KEYS.detail(id),
    queryFn: async () => {
      try {
        const response = await apiClient.get<HiveDetailResponse>(
          `/api/hives/${id}`,
        );
        return response.data;
      } catch (error) {
        logApiError(error, `/api/hives/${id}`, 'GET');
        throw error;
      }
    },
    enabled: !!id,
    ...options,
  });
};

// Create a new hive
export const useCreateHive = (callbacks?: { onSuccess: () => void }) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: CreateHive) => {
      // Target the apiary the hive is being created in, so the backend checks
      // the user's role on that apiary (important in cross-apiary view-all mode,
      // where the selected apiary may differ from the chosen target).
      const response = await apiClient.post<CreateHiveResponse>(
        '/api/hives',
        data,
        apiaryHeaderConfig(data.apiaryId),
      );
      return response.data;
    },
    onSuccess: async () => {
      callbacks?.onSuccess?.();
      // Invalidate hive lists to refresh data
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: HIVES_KEYS.lists() }),
        queryClient.invalidateQueries({
          queryKey: HIVES_KEYS.listsWithBoxes(),
        }),
      ]);
    },
    onError: error => {
      logApiError(error, '/api/hives', 'POST');
    },
  });
};

// Build an axios config that pins the request to a specific apiary. Used for
// cross-apiary writes in "view all" mode, where the mutation targets a hive
// that may not belong to the currently selected apiary. When apiaryId is
// undefined the interceptor falls back to the selected apiary.
export const apiaryHeaderConfig = (apiaryId?: string) =>
  apiaryId ? { headers: { 'x-apiary-id': apiaryId } } : undefined;

// Update an existing hive
export const useUpdateHive = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      data,
      apiaryId,
    }: {
      id: string;
      data: UpdateHive;
      apiaryId?: string;
    }) => {
      const response = await apiClient.patch<UpdateHiveResponse>(
        `/api/hives/${id}`,
        data,
        apiaryHeaderConfig(apiaryId),
      );

      return response.data;
    },
    onSuccess: async (_data, variables) => {
      // Invalidate the specific hive and all lists
      await queryClient.invalidateQueries({
        queryKey: HIVES_KEYS.detail(variables.id),
      });

      await queryClient.invalidateQueries({
        queryKey: HIVES_KEYS.lists(),
      });

      // The apiary layout and the minimaps read this list.
      await queryClient.invalidateQueries({
        queryKey: HIVES_KEYS.listsWithBoxes(),
      });
    },
    onError: (error, variables) => {
      logApiError(error, `/api/hives/${variables.id}`, 'PATCH');
    },
  });
};

const MOVE_HIVE_KEY = ['moveHive'] as const;

type MoveHive = {
  id: string;
  apiaryId: string;
  /** The cell to put the hive in, or null to take it off the layout. */
  cell: { row: number; col: number } | null;
};

/**
 * Moves a hive on the apiary layout. The layout and the minimaps show the move
 * right away and put the hive back if it could not be saved.
 */
export const useMoveHive = () => {
  const queryClient = useQueryClient();
  const queryKey = HIVES_KEYS.listsWithBoxes();

  const setPosition = (
    id: string,
    position: Pick<HiveWithBoxesResponse, 'positionRow' | 'positionCol'>,
  ) =>
    queryClient.setQueriesData<HiveWithBoxesResponse[]>({ queryKey }, hives =>
      hives?.map(hive => (hive.id === id ? { ...hive, ...position } : hive)),
    );

  return useMutation({
    mutationKey: MOVE_HIVE_KEY,
    mutationFn: async ({ id, apiaryId, cell }: MoveHive) => {
      // The position has to be null: undefined is dropped from the request.
      const data: UpdateHive = {
        id,
        positionRow: cell?.row ?? null,
        positionCol: cell?.col ?? null,
      };
      await apiClient.patch<UpdateHiveResponse>(
        `/api/hives/${id}`,
        data,
        apiaryHeaderConfig(apiaryId),
      );
    },
    onMutate: async ({ id, cell }) => {
      // A list already on its way would undo the move on screen.
      await queryClient.cancelQueries({ queryKey });
      const hive = queryClient
        .getQueriesData<HiveWithBoxesResponse[]>({ queryKey })
        .flatMap(([, hives]) => hives ?? [])
        .find(h => h.id === id);
      setPosition(id, { positionRow: cell?.row, positionCol: cell?.col });
      return {
        previous: {
          positionRow: hive?.positionRow,
          positionCol: hive?.positionCol,
        },
      };
    },
    onError: (error, { id }, context) => {
      // Only this hive: another one may have been moved in the meantime.
      if (context) setPosition(id, context.previous);
      logApiError(error, `/api/hives/${id}`, 'PATCH');
    },
    onSettled: async (_data, _error, { id }) => {
      await queryClient.invalidateQueries({ queryKey: HIVES_KEYS.detail(id) });
      // With another move still being saved, the lists would come back without
      // it. The last move refreshes them.
      if (queryClient.isMutating({ mutationKey: MOVE_HIVE_KEY }) > 1) return;
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: HIVES_KEYS.lists() }),
        queryClient.invalidateQueries({ queryKey }),
      ]);
    },
  });
};

// Delete a hive
export const useDeleteHive = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, apiaryId }: { id: string; apiaryId?: string }) => {
      try {
        await apiClient.delete(
          `/api/hives/${id}`,
          apiaryHeaderConfig(apiaryId),
        );
      } catch (error) {
        logApiError(error, `/api/hives/${id}`, 'DELETE');
        throw error;
      }

      return id;
    },
    onSuccess: async () => {
      // Remove from cache and invalidate lists
      queryClient.invalidateQueries({ queryKey: HIVES_KEYS.lists() });
      queryClient.invalidateQueries({ queryKey: HIVES_KEYS.listsWithBoxes() });
    },
  });
};

// Permanently delete a hive and all its data (archiving is useDeleteHive)
export const usePermanentlyDeleteHive = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, apiaryId }: { id: string; apiaryId?: string }) => {
      try {
        await apiClient.delete(
          `/api/hives/${id}/permanent`,
          apiaryHeaderConfig(apiaryId),
        );
      } catch (error) {
        logApiError(error, `/api/hives/${id}/permanent`, 'DELETE');
        throw error;
      }

      return id;
    },
    onSuccess: async id => {
      queryClient.removeQueries({ queryKey: HIVES_KEYS.detail(id) });
      // The hive's inspections, harvests, queens etc. are gone too. Only mark
      // them stale: refetching now would hit the deleted hive's endpoints from
      // the still-mounted hive page.
      queryClient.invalidateQueries({ refetchType: 'none' });
      await queryClient.invalidateQueries({ queryKey: HIVES_KEYS.lists() });
    },
  });
};

// Update hive boxes
export const useUpdateHiveBoxes = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      boxes,
      apiaryId,
    }: {
      id: string;
      boxes: UpdateHiveBoxes['boxes'];
      apiaryId?: string;
    }) => {
      const response = await apiClient.put<UpdateHiveResponse>(
        `/api/hives/${id}/boxes`,
        { boxes },
        apiaryHeaderConfig(apiaryId),
      );
      return response.data;
    },
    onSuccess: async (_data, variables) => {
      // Invalidate the specific hive and hive lists so box-added markers refresh.
      await queryClient.invalidateQueries({
        queryKey: HIVES_KEYS.detail(variables.id),
      });
      await queryClient.invalidateQueries({
        queryKey: HIVES_KEYS.lists(),
      });
      await queryClient.invalidateQueries({
        queryKey: HIVES_KEYS.listsWithBoxes(),
      });
    },
    onError: (error, variables) => {
      logApiError(error, `/api/hives/${variables.id}/boxes`, 'PUT');
    },
  });
};

// Split a colony: create a new hive from a source hive (Volksteilung / Ableger).
export const useSplitHive = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: SplitHive }) => {
      const response = await apiClient.post<SplitHiveResponse>(
        `/api/hives/${id}/split`,
        data,
      );
      return response.data;
    },
    onSuccess: async (_data, variables) => {
      // A split touches the source hive, creates a new hive, moves or adds
      // queens, and adds timeline actions + a todo, so refresh broadly.
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: HIVES_KEYS.detail(variables.id),
        }),
        queryClient.invalidateQueries({ queryKey: HIVES_KEYS.lists() }),
        queryClient.invalidateQueries({
          queryKey: HIVES_KEYS.listsWithBoxes(),
        }),
        queryClient.invalidateQueries({ queryKey: ['actions'] }),
        queryClient.invalidateQueries({ queryKey: ['todos'] }),
        queryClient.invalidateQueries({ queryKey: ['queens'] }),
      ]);
    },
    onError: (error, variables) => {
      logApiError(error, `/api/hives/${variables.id}/split`, 'POST');
    },
  });
};

// Undo a split (restore frames, delete the daughter). `force` overrides the
// guardrail that blocks undo once the daughter has its own records.
export const useUndoSplit = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      hiveId,
      splitId,
      force,
    }: {
      hiveId: string;
      splitId: string;
      force?: boolean;
    }) => {
      await apiClient.delete(
        `/api/hives/${hiveId}/splits/${splitId}${force ? '?force=true' : ''}`,
      );
    },
    onSuccess: async (_data, variables) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: HIVES_KEYS.detail(variables.hiveId),
        }),
        queryClient.invalidateQueries({ queryKey: HIVES_KEYS.lists() }),
        queryClient.invalidateQueries({
          queryKey: HIVES_KEYS.listsWithBoxes(),
        }),
        queryClient.invalidateQueries({ queryKey: ['actions'] }),
        queryClient.invalidateQueries({ queryKey: ['todos'] }),
        queryClient.invalidateQueries({ queryKey: ['queens'] }),
      ]);
    },
    onError: (error, variables) => {
      logApiError(
        error,
        `/api/hives/${variables.hiveId}/splits/${variables.splitId}`,
        'DELETE',
      );
    },
  });
};

// Combine (unite) two colonies: `id` survives, `data.absorbedHiveId` is
// archived. Queens, boxes and both timelines change, so refresh broadly.
export const useCombineHives = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      data,
    }: {
      id: string;
      data: CombineHivesInput;
    }) => {
      const response = await apiClient.post<CombineHivesResponse>(
        `/api/hives/${id}/combine`,
        data,
      );
      return response.data;
    },
    onSuccess: async (_data, variables) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: HIVES_KEYS.detail(variables.id),
        }),
        queryClient.invalidateQueries({
          queryKey: HIVES_KEYS.detail(variables.data.absorbedHiveId),
        }),
        queryClient.invalidateQueries({ queryKey: HIVES_KEYS.lists() }),
        queryClient.invalidateQueries({
          queryKey: HIVES_KEYS.listsWithBoxes(),
        }),
        queryClient.invalidateQueries({ queryKey: ['actions'] }),
        queryClient.invalidateQueries({ queryKey: ['queens'] }),
      ]);
    },
    onError: (error, variables) => {
      logApiError(error, `/api/hives/${variables.id}/combine`, 'POST');
    },
  });
};

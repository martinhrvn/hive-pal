import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { authClient, useSession } from '@/lib/auth-client';
import type { UpdateUserInfo, UserResponse } from 'shared-schemas';
import { apiClient } from '../client';
import { logApiError } from '../errorLogger';

export const useLogin = () =>
  useMutation({
    mutationFn: async (credentials: { email: string; password: string }) => {
      const result = await authClient.signIn.email(credentials);
      if (result.error) throw result.error;
      return result.data;
    },
    onError: error => {
      logApiError(error, '/api/auth/sign-in/email', 'POST');
    },
  });

export const useRegister = () =>
  useMutation({
    mutationFn: async (data: {
      email: string;
      password: string;
      name?: string;
      privacyPolicyConsent?: boolean;
      newsletterConsent?: boolean;
    }) => {
      const now = new Date();
      const result = await authClient.signUp.email({
        email: data.email,
        password: data.password,
        name: data.name ?? data.email,
        privacyPolicyConsent: data.privacyPolicyConsent ?? false,
        privacyConsentTimestamp: data.privacyPolicyConsent ? now : undefined,
        newsletterConsent: data.newsletterConsent ?? false,
        newsletterConsentTimestamp: data.newsletterConsent ? now : undefined,
      } as never);
      if (result.error) throw result.error;
      return result.data;
    },
    onError: error => {
      logApiError(error, '/api/auth/sign-up/email', 'POST');
    },
  });

export const useChangePassword = () =>
  useMutation({
    mutationFn: async (data: {
      currentPassword: string;
      newPassword: string;
    }) => {
      const result = await authClient.changePassword({
        currentPassword: data.currentPassword,
        newPassword: data.newPassword,
      });
      if (result.error) throw result.error;
      return result.data;
    },
    onError: error => {
      logApiError(error, '/api/auth/change-password', 'POST');
    },
  });

/**
 * Grants or withdraws newsletter consent. The timestamp records the latest
 * change, so a withdrawal is dated too. better-auth refreshes the session after
 * /update-user, which updates `session.user.newsletterConsent`.
 */
export const useUpdateNewsletterConsent = () =>
  useMutation({
    mutationFn: async (newsletterConsent: boolean) => {
      const result = await authClient.updateUser({
        newsletterConsent,
        newsletterConsentTimestamp: new Date(),
      } as never);
      if (result.error) throw result.error;
      return result.data;
    },
    onError: error => {
      logApiError(error, '/api/auth/update-user', 'POST');
    },
  });

export const useUserProfile = () => {
  const { data, isPending, error } = useSession();
  return {
    data: data?.user ?? null,
    isLoading: isPending,
    error,
  };
};

export const useAuth = () => ({
  login: useLogin(),
  register: useRegister(),
  changePassword: useChangePassword(),
  profile: useUserProfile(),
});

const USER_PROFILE_KEYS = {
  all: ['users', 'profile'] as const,
};

/** The signed-in user's profile row (fields Better Auth's session omits). */
export const useUserProfileDetails = () =>
  useQuery({
    queryKey: USER_PROFILE_KEYS.all,
    queryFn: async () => {
      const response = await apiClient.get<UserResponse>('/api/users/profile');
      return response.data;
    },
    staleTime: 60_000,
  });

export const useUpdateUserProfile = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: UpdateUserInfo) => {
      const response = await apiClient.put<UserResponse>(
        '/api/users/profile',
        data,
      );
      return response.data;
    },
    onSuccess: profile => {
      queryClient.setQueryData(USER_PROFILE_KEYS.all, profile);
    },
    onError: error => {
      logApiError(error, '/api/users/profile', 'PUT');
    },
  });
};

export const LINKED_ACCOUNTS_QUERY_KEY = ['auth', 'linked-accounts'] as const;

export interface LinkedAccount {
  /** Account row id, which is what `unlinkAccount` expects. */
  id: string;
  /** Sign-in method: 'credential', the OIDC provider id, … */
  providerId: string;
}

/** Sign-in methods linked to the current user. */
export const useLinkedAccounts = () =>
  useQuery({
    queryKey: LINKED_ACCOUNTS_QUERY_KEY,
    queryFn: async (): Promise<LinkedAccount[]> => {
      const result = await authClient.listAccounts();
      if (result.error) throw result.error;
      return (result.data ?? []).map(({ id, providerId }) => ({
        id,
        providerId,
      }));
    },
  });

export const useUnlinkAccount = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (accountId: string) => {
      const result = await authClient.unlinkAccount({ accountId });
      if (result.error) throw result.error;
      return result.data;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: LINKED_ACCOUNTS_QUERY_KEY }),
    onError: error => {
      logApiError(error, '/api/auth/unlink-account', 'POST');
    },
  });
};

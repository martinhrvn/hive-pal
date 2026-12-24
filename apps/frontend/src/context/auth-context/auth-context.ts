import { createContext } from 'react';

export interface AuthUser {
  id: string;
  email: string;
  name?: string | null;
  role?: string | null;
  passwordChangeRequired?: boolean;
  consentRequired?: boolean;
}

interface AuthContextType {
  user: AuthUser | null;
  /**
   * True for a confirmed session, and also while a returning user's session is
   * still being checked (see lib/session-cache.ts).
   */
  isLoggedIn: boolean;
  /** Whether the server has confirmed the session behind `user`. */
  isSessionVerified: boolean;
  isLoading: boolean;
  login: (
    username: string,
    password: string,
    from?: string,
  ) => Promise<boolean>;
  register: (
    email: string,
    password: string,
    name?: string,
    privacyPolicyConsent?: boolean,
    newsletterConsent?: boolean,
    redirectTo?: string,
  ) => Promise<boolean>;
  logout: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextType | null>(null);

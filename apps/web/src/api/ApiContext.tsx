import { createContext, useContext } from 'react';
import type { AuthMeData } from '@hbads-busbox/api-client';
import { defaultApiClient, type ConsoleApiClient } from './client';

export interface SessionContextValue {
  session: AuthMeData;
  refreshSession: () => Promise<void>;
  isRefreshing: boolean;
  logout: () => Promise<void>;
  isLoggingOut: boolean;
}

export const ApiClientContext = createContext<ConsoleApiClient>(defaultApiClient);
export const SessionContext = createContext<SessionContextValue | null>(null);

export function useApiClient(): ConsoleApiClient {
  return useContext(ApiClientContext);
}

export function useSession(): SessionContextValue {
  const ctx = useContext(SessionContext);
  if (!ctx) {
    throw new Error('useSession must be used inside AuthGuard');
  }
  return ctx;
}

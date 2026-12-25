import { useQuery } from '@tanstack/react-query';
import { useSession } from '../api/ApiContext';
import type { ConsoleApiClient } from '../api/client';
import { businessQueryKey } from './queryKeys';

/** 只使用当前身份可读的 M7 投影。撤权、刷新失败及租户不匹配时不沿用缓存。 */
export function useIdentityEntitlements(
  client: Pick<ConsoleApiClient, 'getIdentityEntitlements'>,
  enabled = true,
) {
  const { session } = useSession();
  const allowed = session.authenticated && session.permissions.includes('busbox.overview.read');
  const query = useQuery({
    queryKey: businessQueryKey(session.tenantId, { kind: 'live' }, 'identity', {
      view: 'entitlements', sub: session.sub, sessionId: session.sessionId, allowed,
    }),
    enabled: enabled && allowed,
    queryFn: async ({ signal }) => {
      const { data } = await client.getIdentityEntitlements(signal);
      return data?.tenantId === session.tenantId ? data : null;
    },
    staleTime: 0,
    gcTime: 0,
    retry: false,
  });
  return {
    allowed,
    data: allowed && query.isSuccess ? query.data : null,
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error,
  };
}

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { BusboxApiError, type AuthMeData } from '@hbads-busbox/api-client';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Center } from '@astryxdesign/core/Center';
import { Icon } from '@astryxdesign/core/Icon';
import { HStack, VStack } from '@astryxdesign/core/Layout';
import { Link } from '@astryxdesign/core/Link';
import { Heading, Text } from '@astryxdesign/core/Text';
import { ShieldCheckIcon } from '@heroicons/react/24/outline';
import { SessionContext, useApiClient } from '../api/ApiContext';
import { formatApiProblemMessage } from '../api/errors';
import type { AppLocale } from '../i18n/locale';
import { getMessages } from '../i18n/messages';
import { applySessionRefreshToCache, recheckUnauthorizedSession } from '../state/invalidation';
import { AUTH_ME_QUERY_KEY } from '../state/queryKeys';
import { useUiStore } from '../state/uiStore';
import { useAssistantStore } from '../state/assistantStore';
import { defaultAgentClient } from '../api/agentClient';
import { assistantOwnerKey } from '../domain/assistantAccess';

const REFRESH_LEAD_MS = 15_000;

export function buildLoginHref(returnTo?: string): string {
  const safePath =
    returnTo && returnTo.startsWith('/') && !returnTo.startsWith('//') ? returnTo : '/';
  return `/auth/login?return_to=${encodeURIComponent(safePath)}`;
}

export function AuthGuard({
  locale,
  currentLocation,
  children,
}: {
  locale: AppLocale;
  currentLocation: string;
  children: ReactNode;
}) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const setNotice = useUiStore(s => s.setNotice);
  const msg = getMessages(locale);

  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [loggedOut, setLoggedOut] = useState(false);

  const authQuery = useQuery<AuthMeData, Error>({
    queryKey: AUTH_ME_QUERY_KEY,
    queryFn: async ({ signal }) => {
      const envelope = await api.getAuthMe(signal);
      return envelope.data;
    },
    staleTime: 30_000,
    retry: (failureCount, error) => {
      if (error instanceof BusboxApiError && (error.status === 401 || error.status === 403)) {
        return false;
      }
      return failureCount < 1;
    },
  });

  // Exclude /auth/me itself to prevent a loop when the session has ended.
  useEffect(() => {
    const unsubscribeQueries = queryClient.getQueryCache().subscribe(event => {
      if (event.type === 'updated' && event.action.type === 'error' &&
        event.query !== queryClient.getQueryCache().find({ queryKey: AUTH_ME_QUERY_KEY, exact: true })) {
        recheckUnauthorizedSession(queryClient, event.action.error);
      }
    });
    const unsubscribeMutations = queryClient.getMutationCache().subscribe(event => {
      if (event.type === 'updated' && event.action.type === 'error') {
        recheckUnauthorizedSession(queryClient, event.action.error);
      }
    });
    return () => {
      unsubscribeQueries();
      unsubscribeMutations();
    };
  }, [queryClient]);

  const refreshSession = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const env = await api.refreshSession();
      // Strictly updates auth metadata ONLY — never invalidates business data caches!
      await applySessionRefreshToCache(queryClient, env.data);
      setNotice({
        status: 'info',
        title: msg.auth.sessionRefreshed,
      });
    } catch (err) {
      const problem = formatApiProblemMessage(err, locale);
      setNotice({
        status: 'error',
        title: problem.title,
        description: problem.description,
      });
      if (err instanceof BusboxApiError && [401, 403].includes(err.status)) {
        await queryClient.resetQueries({ queryKey: AUTH_ME_QUERY_KEY, exact: true });
      }
    } finally {
      setIsRefreshing(false);
    }
  }, [api, locale, msg.auth.sessionRefreshed, queryClient, setNotice]);

  const logout = useCallback(async () => {
    setIsLoggingOut(true);
    try {
      const env = await api.logout();
      queryClient.clear();
      setLoggedOut(true);
      if (env.data.endSessionUrl && typeof window !== 'undefined') {
        window.location.assign(env.data.endSessionUrl);
      }
    } catch (err) {
      const problem = formatApiProblemMessage(err, locale);
      setNotice({
        status: 'error',
        title: problem.title,
        description: problem.description,
      });
    } finally {
      setIsLoggingOut(false);
    }
  }, [api, locale, queryClient, setNotice]);

  // Silent scheduled background refresh before access token expiry (zero business cache invalidation).
  useEffect(() => {
    const session = authQuery.data;
    if (!session?.authenticated || !session.hasRefreshToken || !session.accessExpiresAt) {
      return;
    }
    const expiresMs = Date.parse(session.accessExpiresAt);
    if (!Number.isFinite(expiresMs)) {
      return;
    }
    const delayMs = expiresMs - Date.now() - REFRESH_LEAD_MS;
    if (delayMs <= 0 || delayMs > 24 * 60 * 60 * 1000) {
      return;
    }
    const timer = window.setTimeout(() => {
      void api
        .refreshSession()
        .then(env => applySessionRefreshToCache(queryClient, env.data))
        .catch(err => {
          if (err instanceof BusboxApiError && [401, 403].includes(err.status)) {
            void queryClient.resetQueries({ queryKey: AUTH_ME_QUERY_KEY, exact: true });
          }
        });
    }, delayMs);
    return () => window.clearTimeout(timer);
  }, [api, authQuery.data, queryClient]);

  const lastOwner = useRef<string | undefined>(undefined);
  const identity = authQuery.data && JSON.stringify([authQuery.data.tenantId, authQuery.data.sub]);
  useLayoutEffect(() => {
    if (lastOwner.current && lastOwner.current !== identity) {
      queryClient.removeQueries({ predicate: q => q.queryKey[0] !== 'auth' && !q.isActive() });
      queryClient.getMutationCache().clear();
      useUiStore.getState().clearNotice();
    }
    lastOwner.current = identity;
  }, [identity, queryClient]);

  const denied = authQuery.error instanceof BusboxApiError && [401, 403].includes(authQuery.error.status);
  const isUnauthenticated = loggedOut || !authQuery.data?.authenticated || denied;
  // A stream can outlive both assistant views while the user works elsewhere.
  const ownerKey = !isUnauthenticated && authQuery.data ? assistantOwnerKey(authQuery.data) : null;
  useLayoutEffect(() => {
    const previous = useAssistantStore.getState();
    if (previous.ownerKey !== null && previous.ownerKey !== ownerKey) {
      previous.reset();
      defaultAgentClient.resetSession();
    }
  }, [ownerKey]);

  if (authQuery.isPending && !loggedOut) {
    return (
      <Center height="100vh" padding={6}>
        <Card padding={6} width={440} elevation="low">
          <VStack gap={3} hAlign="center">
            <Icon icon={ShieldCheckIcon} size="lg" color="blue" />
            <Text type="body" color="secondary">
              {msg.auth.loading}
            </Text>
          </VStack>
        </Card>
      </Center>
    );
  }

  if (isUnauthenticated) {
    const loginHref = buildLoginHref(currentLocation);
    return (
      <Center height="100vh" padding={6}>
        <Card padding={6} width={480} elevation="low">
          <VStack gap={5}>
            <HStack gap={3} vAlign="center">
              <Icon icon={ShieldCheckIcon} size="lg" color="blue" />
              <VStack gap={0.5}>
                <Heading level={2}>
                  {loggedOut ? msg.auth.signedOutTitle : msg.auth.signInTitle}
                </Heading>
                <Text type="supporting" color="secondary">
                  {msg.brandName} · {msg.brandSubtitle}
                </Text>
              </VStack>
            </HStack>
            <Text type="body" color="secondary">
              {loggedOut ? msg.auth.signedOutDescription : msg.auth.signInDescription}
            </Text>
            <HStack gap={3} vAlign="center" wrap="wrap">
              <Link href={loginHref} type="body">
                {msg.auth.signInAction}
              </Link>
              <Button
                label={msg.auth.retryAction}
                variant="secondary"
                size="sm"
                onClick={() => {
                  setLoggedOut(false);
                  void authQuery.refetch();
                }}
              />
            </HStack>
          </VStack>
        </Card>
      </Center>
    );
  }

  const session = authQuery.data;

  if (authQuery.isError && !session) {
    const problem = formatApiProblemMessage(authQuery.error, locale);
    return (
      <Center height="100vh" padding={6}>
        <Card padding={6} width={480} elevation="low">
          <VStack gap={4}>
            <Banner status="error" title={problem.title} description={problem.description} />
            <HStack gap={2}>
              <Button
                label={msg.auth.retryAction}
                variant="primary"
                size="sm"
                onClick={() => void authQuery.refetch()}
              />
            </HStack>
          </VStack>
        </Card>
      </Center>
    );
  }

  if (!session) {
    return null;
  }

  return (
    <SessionContext.Provider key={identity}
      value={{
        session,
        refreshSession,
        isRefreshing,
        logout,
        isLoggingOut,
      }}
    >
      {children}
    </SessionContext.Provider>
  );
}

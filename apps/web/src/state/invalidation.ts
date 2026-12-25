import type { QueryClient } from '@tanstack/react-query';
import { BusboxApiError, type AuthMeData, type DataChangedMeta, type TrackRef } from '@hbads-busbox/api-client';
import { isStepUpRequiredError } from '../api/errors';
import type { AgUiDataChangedEvent } from '../api/agentTypes';
import { AUTH_ME_QUERY_KEY, domainQueryPrefix, type BusinessDomain } from './queryKeys';

export interface AuthRefreshData {
  refreshed: boolean;
  tenantId: string;
  sub: string;
  acr: string;
  sessionVersion: number;
  accessExpiresAt: string;
  hasRefreshToken: boolean;
}

// Confirm session expiry with the BFF. An individual operation may return a 401
// while the business session is still valid. Never replay the failed operation.
export function recheckUnauthorizedSession(queryClient: QueryClient | undefined, error: unknown) {
  if (error instanceof BusboxApiError && error.status === 401 && !isStepUpRequiredError(error)) {
    void queryClient?.refetchQueries(
      { queryKey: AUTH_ME_QUERY_KEY, exact: true, type: 'active' },
      { cancelRefetch: false },
    );
  }
}

/**
 * Selectively invalidates ONLY the exact [tenant, tenantId, track, targetId, domain] caches
 * announced in backend `meta.dataChanged`. Never performs blanket invalidateAll.
 */
export async function invalidateFromDataChanged(
  queryClient: QueryClient,
  tenantId: string,
  dataChanged: DataChangedMeta | undefined,
): Promise<void> {
  if (!dataChanged || dataChanged.domains.length === 0) {
    return;
  }
  const uniqueDomains = Array.from(new Set(dataChanged.domains));
  await Promise.all(
    uniqueDomains.map(domain =>
      queryClient.invalidateQueries({
        queryKey: domainQueryPrefix(tenantId, dataChanged.track, domain),
      }),
    ),
  );
}

/**
 * Selectively invalidates TanStack Query entries announced by an AG-UI `data_changed` SSE event.
 * Strictly delegates to `invalidateFromDataChanged` so only the affected `(tenantId, track, domains)`
 * prefixes are invalidated and full-app cache wipes never occur.
 */
export async function invalidateFromAgentDataChanged(
  queryClient: QueryClient,
  tenantId: string,
  event: Pick<AgUiDataChangedEvent, 'track' | 'domains' | 'entityIds'> | undefined,
): Promise<void> {
  if (!event || event.domains.length === 0) {
    return;
  }
  await invalidateFromDataChanged(queryClient, tenantId, {
    track: event.track,
    domains: event.domains,
    entityIds: event.entityIds,
  });
}

/**
 * Invalidates specific business domains across ALL tracks (`live` and every active workspace)
 * strictly within `tenantId`. Used when a tenant-global mutation such as `m7_tenant_config.update`
 * atomically migrates `directionMode` across Live stops and active workspace deltas.
 */
export async function invalidateDomainsAcrossTracks(
  queryClient: QueryClient,
  tenantId: string,
  domains: readonly BusinessDomain[],
): Promise<void> {
  const domainSet = new Set<string>(domains);
  if (domainSet.size === 0) return;
  await queryClient.invalidateQueries({
    predicate: query => {
      const key = query.queryKey;
      return (
        Array.isArray(key) &&
        key.length >= 5 &&
        key[0] === 'tenant' &&
        key[1] === tenantId &&
        key[2] === 'track' &&
        typeof key[4] === 'string' &&
        domainSet.has(key[4])
      );
    },
  });
}

export interface InvalidateM7Options {
  domains?: readonly BusinessDomain[];
  directionModeChanged?: boolean;
  dataChanged?: DataChangedMeta;
}

/**
 * M7 governance cache invalidation helper:
 * - Applies exact `meta.dataChanged` invalidations;
 * - Invalidates requested M7 governance domains (`overview`, `settings`, `audit_logs`, `identity`);
 * - When `directionMode` changed (or `dataChanged.domains` reports `stops`/`workspaces` after a
 *   tenant-global config update), invalidates `stops` and `workspaces` across ALL tracks for `tenantId`.
 */
export async function invalidateM7Domains(
  queryClient: QueryClient,
  tenantId: string,
  options: InvalidateM7Options = {},
): Promise<void> {
  const { domains = [], directionModeChanged = false, dataChanged } = options;

  if (dataChanged) {
    await invalidateFromDataChanged(queryClient, tenantId, dataChanged);
  }

  const liveDomains = new Set<BusinessDomain>(domains);
  if (liveDomains.has('settings') || dataChanged?.domains.includes('settings')) {
    liveDomains.add('bus_companies');
    // Route details include the resolved per-line landmark bindings on every track.
    await invalidateDomainsAcrossTracks(queryClient, tenantId, ['lines']);
  }
  if (liveDomains.size > 0) {
    await Promise.all(
      Array.from(liveDomains).map(domain =>
        queryClient.invalidateQueries({
          queryKey: domainQueryPrefix(tenantId, { kind: 'live' }, domain),
        }),
      ),
    );
  }

  const touchesStopsOrWorkspaces =
    directionModeChanged ||
    Boolean(
      dataChanged?.domains.some(d => d === 'stops' || d === 'workspaces'),
    );

  if (touchesStopsOrWorkspaces) {
    await invalidateDomainsAcrossTracks(queryClient, tenantId, ['stops', 'workspaces']);
  }
}

export interface InvalidateM2Options {
  shelfSpecsChanged?: boolean;
  signageChanged?: boolean;
  dataChanged?: DataChangedMeta;
}

/**
 * M2 signage & shelf-spec cache invalidation helper:
 * - Applies exact `meta.dataChanged` invalidations;
 * - Invalidates `shelf_specs`, `sign_layout`, `boards`, `stops`, `workspaces`, and `overview`
 *   cleanly scoped to `tenantId` & active `track` (never blanket invalidateAll).
 */
export async function invalidateM2Domains(
  queryClient: QueryClient,
  tenantId: string,
  track: TrackRef,
  options: InvalidateM2Options = {},
): Promise<void> {
  const { shelfSpecsChanged = false, signageChanged = false, dataChanged } = options;

  if (dataChanged) {
    await invalidateFromDataChanged(queryClient, tenantId, dataChanged);
  }

  const tasks: Array<Promise<void>> = [];

  if (shelfSpecsChanged) {
    tasks.push(
      queryClient.invalidateQueries({
        queryKey: domainQueryPrefix(tenantId, { kind: 'live' }, 'shelf_specs'),
      }),
      invalidateDomainsAcrossTracks(queryClient, tenantId, ['sign_layout', 'boards']),
      queryClient.invalidateQueries({
        queryKey: domainQueryPrefix(tenantId, { kind: 'live' }, 'overview'),
      }),
    );
  }

  if (signageChanged) {
    const trackDomains: BusinessDomain[] = ['sign_layout', 'boards', 'stops'];
    for (const domain of trackDomains) {
      tasks.push(
        queryClient.invalidateQueries({
          queryKey: domainQueryPrefix(tenantId, track, domain),
        }),
      );
    }
    tasks.push(
      queryClient.invalidateQueries({
        queryKey: domainQueryPrefix(tenantId, { kind: 'live' }, 'shelf_specs'),
      }),
      queryClient.invalidateQueries({
        queryKey: domainQueryPrefix(tenantId, { kind: 'live' }, 'overview'),
      }),
    );
    if (track.kind === 'workspace') {
      tasks.push(
        invalidateDomainsAcrossTracks(queryClient, tenantId, ['workspaces']),
      );
    }
  }

  await Promise.all(tasks);
}

export interface InvalidateM4Options {
  queueChanged?: boolean;
  anomaliesChanged?: boolean;
  batchesChanged?: boolean;
  snapshotChanged?: boolean;
  outputsChanged?: boolean;
  packagesChanged?: boolean;
  overviewChanged?: boolean;
  dataChanged?: DataChangedMeta;
}

/**
 * M4 production & delivery cache invalidation helper:
 * - Applies exact `meta.dataChanged` invalidations;
 * - Selectively invalidates linked M4 domains (`production_queue`, `batches`, `batch_snapshot`,
 *   `outputs`, `delivery_packages`, `eval_anomalies`, `overview`) strictly scoped to `tenantId`.
 */
export async function invalidateM4Domains(
  queryClient: QueryClient,
  tenantId: string,
  options: InvalidateM4Options = {},
): Promise<void> {
  const {
    queueChanged = false,
    anomaliesChanged = false,
    batchesChanged = false,
    snapshotChanged = false,
    outputsChanged = false,
    packagesChanged = false,
    overviewChanged = true,
    dataChanged,
  } = options;

  if (dataChanged) {
    await invalidateFromDataChanged(queryClient, tenantId, dataChanged);
  }

  const tasks: Array<Promise<void>> = [];

  if (queueChanged) {
    tasks.push(invalidateDomainsAcrossTracks(queryClient, tenantId, ['production_queue']));
  }

  const globalDomains = new Set<BusinessDomain>();
  if (anomaliesChanged) globalDomains.add('eval_anomalies');
  if (batchesChanged) globalDomains.add('batches');
  if (snapshotChanged) globalDomains.add('batch_snapshot');
  if (outputsChanged) globalDomains.add('outputs');
  // A rollback or a later delivery changes the eligibility of every package sharing that output.
  if (packagesChanged || outputsChanged) globalDomains.add('delivery_packages');
  if (overviewChanged) globalDomains.add('overview');

  for (const domain of globalDomains) {
    tasks.push(
      queryClient.invalidateQueries({
        queryKey: domainQueryPrefix(tenantId, { kind: 'live' }, domain),
      }),
    );
  }

  await Promise.all(tasks);
}

/**
 * Applies BFF `/auth/refresh` response metadata directly into the auth query entry.
 * Intentionally NEVER invalidates or refetches any `['tenant', ...]` business queries.
 */
export async function applySessionRefreshToCache(
  queryClient: QueryClient,
  refreshed: AuthRefreshData,
): Promise<void> {
  const auth = { queryKey: AUTH_ME_QUERY_KEY, exact: true };
  const current = queryClient.getQueryData<AuthMeData>(AUTH_ME_QUERY_KEY);
  if (!current) return;
  if (current.tenantId !== refreshed.tenantId || current.sub !== refreshed.sub) {
    // 先撤掉旧身份再重新读取完整的 /auth/me，不把旧链接、权益和权限拼到新身份上。
    await queryClient.resetQueries(auth, { throwOnError: true });
    return;
  }
  queryClient.setQueryData<AuthMeData | undefined>(AUTH_ME_QUERY_KEY, prev => {
    if (!prev) {
      return prev;
    }
    return {
      ...prev,
      acr: refreshed.acr,
      sessionVersion: refreshed.sessionVersion,
      accessExpiresAt: refreshed.accessExpiresAt,
      hasRefreshToken: refreshed.hasRefreshToken,
    };
  });
  await queryClient.refetchQueries({ ...auth, type: 'active' }, { throwOnError: true });
}

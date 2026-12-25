import { QueryClient } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import type { AuthMeData, DataChangedMeta } from '@hbads-busbox/api-client';
import {
  AUTH_ME_QUERY_KEY,
  businessQueryKey,
  domainQueryPrefix,
  trackToTargetId,
} from '../src/state/queryKeys';
import {
  applySessionRefreshToCache,
  invalidateFromDataChanged,
} from '../src/state/invalidation';

describe('Slice 2: TanStack Query tenant/track cache isolation & selective invalidation', () => {
  it('builds strictly isolated 6-segment query keys [tenant, tenantId, track, targetId, domain, params]', () => {
    const liveKey = businessQueryKey('tenant-a', { kind: 'live' }, 'regions', { includeDisabled: true });
    const wsKey = businessQueryKey(
      'tenant-a',
      { kind: 'workspace', workspaceId: 'ws-01' },
      'stops',
      { q: '广场' },
    );

    expect(liveKey).toEqual(['tenant', 'tenant-a', 'track', 'live', 'regions', { includeDisabled: true }]);
    expect(wsKey).toEqual(['tenant', 'tenant-a', 'track', 'ws-01', 'stops', { q: '广场' }]);
    expect(trackToTargetId({ kind: 'live' })).toBe('live');
    expect(trackToTargetId({ kind: 'workspace', workspaceId: 'ws-99' })).toBe('ws-99');
    expect(domainQueryPrefix('tenant-a', { kind: 'live' }, 'code_tables')).toEqual([
      'tenant',
      'tenant-a',
      'track',
      'live',
      'code_tables',
    ]);
  });

  it('isolates cache invalidation across tenants, tracks, and domains using meta.dataChanged', async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { staleTime: 60_000 } },
    });

    const tenantALiveRegions = businessQueryKey('tenant-a', { kind: 'live' }, 'regions', {});
    const tenantALiveCompanies = businessQueryKey('tenant-a', { kind: 'live' }, 'bus_companies', {});
    const tenantALiveStops = businessQueryKey('tenant-a', { kind: 'live' }, 'stops', {});
    const tenantAWs1Stops = businessQueryKey(
      'tenant-a',
      { kind: 'workspace', workspaceId: 'ws-1' },
      'stops',
      {},
    );
    const tenantAWs2Stops = businessQueryKey(
      'tenant-a',
      { kind: 'workspace', workspaceId: 'ws-2' },
      'stops',
      {},
    );
    const tenantBLiveRegions = businessQueryKey('tenant-b', { kind: 'live' }, 'regions', {});

    for (const key of [
      tenantALiveRegions,
      tenantALiveCompanies,
      tenantALiveStops,
      tenantAWs1Stops,
      tenantAWs2Stops,
      tenantBLiveRegions,
    ]) {
      queryClient.setQueryData(key, { seeded: true });
    }

    // Mutating regions on tenant-a live emits domains: ['regions', 'stops'] on track: live
    const liveDataChanged: DataChangedMeta = {
      track: { kind: 'live' },
      domains: ['regions', 'stops'],
      entityIds: ['reg-1'],
    };
    await invalidateFromDataChanged(queryClient, 'tenant-a', liveDataChanged);

    expect(queryClient.getQueryState(tenantALiveRegions)?.isInvalidated).toBe(true);
    expect(queryClient.getQueryState(tenantALiveStops)?.isInvalidated).toBe(true);
    // Unrelated domain, workspace tracks, and Tenant B remain untouched!
    expect(queryClient.getQueryState(tenantALiveCompanies)?.isInvalidated).toBe(false);
    expect(queryClient.getQueryState(tenantAWs1Stops)?.isInvalidated).toBe(false);
    expect(queryClient.getQueryState(tenantAWs2Stops)?.isInvalidated).toBe(false);
    expect(queryClient.getQueryState(tenantBLiveRegions)?.isInvalidated).toBe(false);

    // Mutating stops on tenant-a ws-1 invalidates ONLY ws-1 stops, NOT ws-2 stops
    const ws1Changed: DataChangedMeta = {
      track: { kind: 'workspace', workspaceId: 'ws-1' },
      domains: ['stops'],
      entityIds: ['stop-9'],
    };
    await invalidateFromDataChanged(queryClient, 'tenant-a', ws1Changed);

    expect(queryClient.getQueryState(tenantAWs1Stops)?.isInvalidated).toBe(true);
    expect(queryClient.getQueryState(tenantAWs2Stops)?.isInvalidated).toBe(false);
  });

  it('updates auth session cache on /auth/refresh without invalidating or refetching any business query', async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { staleTime: 60_000 } },
    });

    const initialAuth: AuthMeData = {
      authenticated: true,
      tenantId: 'tenant-a',
      sub: 'user-1',
      acr: 'aal1',
      sessionId: 'sess-1',
      sessionVersion: 1,
      accessExpiresAt: '2026-12-04T10:00:00Z',
      hasRefreshToken: true,
      permissions: ['busbox.master.read', 'busbox.master.write'],
      entitlements: {},
    };
    queryClient.setQueryData(AUTH_ME_QUERY_KEY, initialAuth);

    const companiesKey = businessQueryKey('tenant-a', { kind: 'live' }, 'bus_companies', {});
    const fetchCompanies = vi.fn().mockResolvedValue({ items: [] });
    await queryClient.prefetchQuery({ queryKey: companiesKey, queryFn: fetchCompanies });
    expect(fetchCompanies).toHaveBeenCalledTimes(1);

    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

    applySessionRefreshToCache(queryClient, {
      refreshed: true,
      tenantId: 'tenant-a',
      sub: 'user-1',
      acr: 'aal2',
      sessionVersion: 2,
      accessExpiresAt: '2026-12-04T10:01:00Z',
      hasRefreshToken: true,
    });

    expect(invalidateSpy).not.toHaveBeenCalled();
    expect(queryClient.getQueryState(companiesKey)?.isInvalidated).toBe(false);
    expect(fetchCompanies).toHaveBeenCalledTimes(1);

    const updatedAuth = queryClient.getQueryData<AuthMeData>(AUTH_ME_QUERY_KEY);
    expect(updatedAuth?.sessionVersion).toBe(2);
    expect(updatedAuth?.acr).toBe('aal2');
    expect(updatedAuth?.accessExpiresAt).toBe('2026-12-04T10:01:00Z');
    // Preserves permissions & sessionId from /auth/me
    expect(updatedAuth?.permissions).toEqual(['busbox.master.read', 'busbox.master.write']);
    expect(updatedAuth?.sessionId).toBe('sess-1');
  });

  it('更换租户或用户后，旧会话的权限、权益和 GTA 入口必须在重新鉴权前清空', async () => {
    for (const [tenantId, sub] of [['tenant-b', 'one'], ['tenant-a', 'two']]) {
      const client = new QueryClient();
      client.setQueryData(AUTH_ME_QUERY_KEY, {
        tenantId: 'tenant-a', sub: 'one', authenticated: true, sessionId: 'old',
        gtaAccountUrl: 'https://accounts.example.org/t/a/account',
        permissions: ['busbox.overview.read'], entitlements: { 'busbox.feature.agent': true },
      });
      await applySessionRefreshToCache(client, {
        tenantId, sub, refreshed: true, acr: 'aal1', sessionVersion: 1,
        accessExpiresAt: '2026-12-04T10:01:00Z', hasRefreshToken: true,
      });
      expect(client.getQueryData(AUTH_ME_QUERY_KEY)).toBeUndefined();
    }
  });
});

import { Banner } from '@astryxdesign/core/Banner';
import { useQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useApiClient, useSession } from '../api/ApiContext';
import type { DisplayRules } from '../api/types';
import { businessQueryKey } from '../state/queryKeys';

// The list endpoints can project just these display rules. Editors need them
// even before a first record exists. Never initialize a form with a guessed mode.
export function NetworkRules<K extends keyof DisplayRules>({
  source, locale, children,
}: {
  source: K;
  locale: string;
  children: (rules: DisplayRules[K]) => ReactNode;
}) {
  const { session } = useSession();
  const api = useApiClient();
  const rules = useQuery({
    queryKey: businessQueryKey(session.tenantId, { kind: 'live' }, 'settings', {
      scope: 'network', source, sub: session.sub, permissions: session.permissions,
    }),
    queryFn: ({ signal }) => api.getDisplayRules(source, signal),
    staleTime: 60_000,
    retry: false,
  });
  const en = locale === 'en-US';
  if (rules.isPending) return <span>{en ? 'Loading network rules…' : '正在加载线网规则…'}</span>;
  if (rules.isError) return <Banner status="error" title={en ? 'Could not load network rules. Check your access and refresh.' : '无法读取线网规则，请确认权限后刷新页面。'} />;
  return children(rules.data);
}

import type { TrackRef } from '@hbads-busbox/api-client';

export const AUTH_ME_QUERY_KEY = ['auth', 'me'] as const;

export type BusinessDomain =
  | 'regions'
  | 'landmarks'
  | 'metro_lines'
  | 'code_tables'
  | 'custom_fields'
  | 'bus_companies'
  | 'settings'
  | 'stops'
  | 'lines'
  | 'patterns'
  | 'workspaces'
  | 'static_schemas'
  | 'design_tokens'
  | 'cas_resources'
  | 'templates'
  | 'overview'
  | 'identity'
  | 'audit_logs'
  | 'shelf_specs'
  | 'sign_layout'
  | 'boards'
  | 'production_queue'
  | 'batches'
  | 'batch_snapshot'
  | 'outputs'
  | 'delivery_packages'
  | 'eval_anomalies'
  | 'agent_approvals'
  | 'agent_policy'
  | 'agent_evals'
  | 'agent_sessions'
  | 'sandbox_jobs'
  | (string & {});

export type QueryParamsRecord = Readonly<Record<string, unknown>>;

export type BusinessQueryKey<
  TDomain extends BusinessDomain = BusinessDomain,
  TParams extends QueryParamsRecord = QueryParamsRecord,
> = readonly ['tenant', string, 'track', string, TDomain, TParams];

export function trackToTargetId(track: TrackRef): string {
  return track.kind === 'workspace' ? track.workspaceId : 'live';
}

export function targetIdToTrack(targetId: string | undefined | null): TrackRef {
  const trimmed = targetId?.trim();
  if (!trimmed || trimmed === 'live') {
    return { kind: 'live' };
  }
  return { kind: 'workspace', workspaceId: trimmed };
}

export function domainQueryPrefix(
  tenantId: string,
  track: TrackRef,
  domain: BusinessDomain,
): readonly ['tenant', string, 'track', string, BusinessDomain] {
  return ['tenant', tenantId, 'track', trackToTargetId(track), domain] as const;
}

export function businessQueryKey<
  TDomain extends BusinessDomain,
  TParams extends QueryParamsRecord = QueryParamsRecord,
>(
  tenantId: string,
  track: TrackRef,
  domain: TDomain,
  params: TParams,
): BusinessQueryKey<TDomain, TParams> {
  return ['tenant', tenantId, 'track', trackToTargetId(track), domain, params] as const;
}

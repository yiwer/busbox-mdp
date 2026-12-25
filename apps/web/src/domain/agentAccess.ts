export function isAgentFeatureEntitled(
  entitlements: Record<string, unknown> | undefined,
): boolean {
  if (!entitlements) return false;
  const raw = entitlements['busbox.feature.agent'];
  return raw === true;
}

export function resolveAgentAccess(
  session:
    | {
        permissions?: readonly string[];
        entitlements?: Record<string, unknown>;
      }
    | null
    | undefined,
): {
  hasAgentAccess: boolean;
  blockReason: 'missing_permission' | 'missing_entitlement' | null;
} {
  if (!isAgentFeatureEntitled(session?.entitlements)) {
    return { hasAgentAccess: false, blockReason: 'missing_entitlement' };
  }
  const perms = session?.permissions ?? [];
  if (!perms.includes('busbox.agent.use')) {
    return { hasAgentAccess: false, blockReason: 'missing_permission' };
  }
  return { hasAgentAccess: true, blockReason: null };
}

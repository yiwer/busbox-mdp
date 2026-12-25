import type { AuthMeData } from '@hbads-busbox/api-client';
import { resolveAgentAccess } from './agentAccess';

export function canUseAssistant(session: AuthMeData): boolean {
  return session.authenticated && resolveAgentAccess(session).hasAgentAccess;
}

export function assistantOwnerKey(session: AuthMeData): string {
  return JSON.stringify([
    session.tenantId, session.sub, session.sessionId, [...session.permissions].sort(), canUseAssistant(session),
  ]);
}

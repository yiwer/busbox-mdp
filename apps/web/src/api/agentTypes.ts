import type { ToolsetId, TrackRef } from '@hbads-busbox/api-client';
import type {
  ApprovalCheckItem,
  ApprovalDiffChange,
  ApprovalMode,
  ApprovalRiskLevel,
  ApprovalTicketStatus,
} from './m8Types';

// ── 1. Agent Sessions & Runs (`agent_sessions` / `agent_runs`) ───────────────

export type AgentSessionKind = 'general' | 'drawer' | 'studio' | (string & {});

export interface AgentSessionRecord {
  id: string;
  tenantId: string;
  ownerSub: string;
  title: string;
  pinned: boolean;
  archived: boolean;
  sessionKind: AgentSessionKind;
  lastRoute: string | null;
  rev: number;
  turnCount?: number;
  lastPreview?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AgentSessionListResponse {
  items: AgentSessionRecord[];
  totalCount?: number;
  nextCursor?: string | null;
}

export interface CreateAgentSessionInput {
  title?: string;
  sessionKind?: AgentSessionKind;
  lastRoute?: string | null;
}

export interface UpdateAgentSessionInput {
  baseRev?: number;
  title?: string;
  pinned?: boolean;
  archived?: boolean;
  lastRoute?: string | null;
}

export interface AgentSessionExportResult {
  sessionId: string;
  filename: string;
  markdown: string;
}

export type AgentRunStatus =
  | 'queued'
  | 'running'
  | 'waiting_approval'
  | 'waiting_client'
  | 'completed'
  | 'failed'
  | 'cancelled';

export interface PageContextPayload {
  route: string;
  track: TrackRef;
  selectedEntityIds?: string[];
  studioTemplateId?: string;
  studioNodeId?: string;
  toolsetHint?: ToolsetId;
  extra?: Record<string, unknown>;
}

export interface AgentRunAttachmentRef {
  stagedResourceId: string;
  fileName: string;
  mimeType?: string;
  sizeBytes?: number;
  fileSha256?: string;
  kind: 'table' | 'document';
}

export interface StartAgentRunInput {
  sessionId: string;
  prompt: string;
  pageContext?: PageContextPayload;
  attachments?: AgentRunAttachmentRef[];
  extensionInputs?: Record<string, unknown>;
  idempotencyKey?: string;
  maxSteps?: number;
}

export interface StartAgentRunResponse {
  runId: string;
  sessionId: string;
  status: AgentRunStatus;
  activeProfile?: ToolsetId | string;
  traceId?: string;
  createdAt?: string;
}

export interface ClientToolRequestPayload {
  callId: string;
  name: 'ui.navigate' | 'map.focusStop' | 'studio.highlightNode' | (string & {});
  args: Record<string, unknown>;
}

export interface AgentRunRecord {
  id: string;
  tenantId: string;
  sessionId: string;
  initiatorSub: string;
  actSub: string | null;
  status: AgentRunStatus;
  pageContext: PageContextPayload;
  activeProfile: ToolsetId | string;
  stepCount: number;
  maxSteps: number;
  creditsUsed?: number;
  chargedMicro?: number;
  traceId: string;
  pendingApprovalId: string | null;
  pendingClientCall?: ClientToolRequestPayload | null;
  errorCode?: string | null;
  errorMessage?: string | null;
  createdAt: string;
  updatedAt?: string;
  finishedAt: string | null;
}

export interface CancelAgentRunResponse {
  runId: string;
  status: AgentRunStatus;
  cancelled: boolean;
}

export interface SubmitClientToolResultInput {
  ok: boolean;
  output?: Record<string, unknown>;
  errorMessage?: string;
}

export interface SubmitClientToolResultResponse {
  runId: string;
  callId: string;
  accepted: boolean;
  status?: AgentRunStatus;
}

// ── 2. RFC 6902 JSON Patch (for `state_delta`) ───────────────────────────────

export interface JsonPatchOperation {
  op: 'add' | 'remove' | 'replace' | 'move' | 'copy' | 'test';
  path: string;
  from?: string;
  value?: unknown;
}

// ── 3. AG-UI 9-Event SSE Union Contract (`08-bb-agent-architecture.md` §3.3) ─

export type AgUiEventType =
  | 'text_delta'
  | 'tool_call_start'
  | 'tool_call_result'
  | 'approval_card'
  | 'client_tool_request'
  | 'state_delta'
  | 'data_changed'
  | 'steer_applied'
  | 'run_finished'
  | 'run_error';

interface AgUiEventBase<TType extends AgUiEventType> {
  type: TType;
  eventId?: string;
  runId: string;
  seq: number;
}

export interface AgUiTextDeltaEvent extends AgUiEventBase<'text_delta'> {
  delta: string;
}

export interface AgUiToolCallStartEvent extends AgUiEventBase<'tool_call_start'> {
  toolCallId: string;
  toolName: string;
  riskLevel: 'L0' | 'L1' | 'L2' | (string & {});
  summary: string;
  target?: string;
  node?: string;
}

export interface AgUiToolCallResultEvent extends AgUiEventBase<'tool_call_result'> {
  toolCallId: string;
  ok: boolean;
  durationMs: number;
  summary: string;
  dataPreview?: unknown;
  errorMessage?: string;
}

export interface AgUiApprovalCardEvent extends AgUiEventBase<'approval_card'> {
  approvalId: string;
  toolCallId?: string;
  requestId?: string;
  isLocalAgentApproval?: boolean;
  riskLevel: ApprovalRiskLevel;
  targetTrack: TrackRef;
  targetId: string;
  targetType?: string;
  targetLabel?: string;
  opName?: string;
  action?: string;
  title?: string;
  baseRev: number;
  ticketRev?: number;
  domainDigest: string;
  diffSummary: ApprovalDiffChange[] | Record<string, unknown> | string;
  checks?: ApprovalCheckItem[];
  confirmLabel?: string;
  requiresAal2: boolean;
  status: ApprovalTicketStatus;
  mode?: ApprovalMode;
  expiresAt?: string;
  previewUrl?: string;
  reviewUrl?: string;
}

export interface AgUiClientToolRequestEvent extends AgUiEventBase<'client_tool_request'> {
  callId: string;
  name:
    | 'ui.navigate'
    | 'map.focusStop'
    | 'studio.highlightNode'
    | 'canvas.inspect_bounds'
    | 'canvas.patch_preview'
    | (string & {});
  args: Record<string, unknown>;
}

export interface AgUiStateDeltaEvent extends AgUiEventBase<'state_delta'> {
  target: string;
  baseRev: number;
  patch: JsonPatchOperation[];
  highlightNodeIds?: string[];
}

export interface AgUiDataChangedEvent extends AgUiEventBase<'data_changed'> {
  track: TrackRef;
  domains: string[];
  entityIds: string[];
}

export interface AgentRunFiveDimUsage {
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  reasoningTokens: number;
}

/** 计算 KV-Cache 命中率百分比（0–100，保留 1 位小数）。 */
export function computeCacheHitRatePct(cacheReadTokens: number, inputTokens: number): number {
  if (!(inputTokens > 0) || !(cacheReadTokens >= 0)) {
    return 0;
  }
  return Number(Math.min(100, (cacheReadTokens / inputTokens) * 100).toFixed(1));
}

export interface AgUiSteerAppliedEvent extends AgUiEventBase<'steer_applied'> {
  steerIds: number[];
  instructions: string[];
  injectedAt?: string;
}

export interface BusboxAgentInterruptItem {
  kind: 'approval' | 'client_tool';
  toolCallId: string;
  requestId?: string;
  approvalRequestId?: string;
  approvalId?: string;
}

export interface AgUiRunFinishedEvent extends AgUiEventBase<'run_finished'> {
  status: AgentRunStatus;
  totalSteps: number;
  creditsUsed?: number;
  traceId: string;
  usage?: AgentRunFiveDimUsage;
  cacheHitRatePct?: number;
  chargedMicro?: number;
  interrupt?: {
    kind: 'approval' | 'client_tool';
    runVersion?: number;
    items: BusboxAgentInterruptItem[];
  };
}

export interface AgUiRunErrorEvent extends AgUiEventBase<'run_error'> {
  code: string;
  message: string;
  retryable: boolean;
}

export type AgUiEvent =
  | AgUiTextDeltaEvent
  | AgUiToolCallStartEvent
  | AgUiToolCallResultEvent
  | AgUiApprovalCardEvent
  | AgUiClientToolRequestEvent
  | AgUiStateDeltaEvent
  | AgUiDataChangedEvent
  | AgUiSteerAppliedEvent
  | AgUiRunFinishedEvent
  | AgUiRunErrorEvent;

export const AGUI_EVENT_TYPES: readonly AgUiEventType[] = [
  'text_delta',
  'tool_call_start',
  'tool_call_result',
  'approval_card',
  'client_tool_request',
  'state_delta',
  'data_changed',
  'steer_applied',
  'run_finished',
  'run_error',
] as const;

export function isAgUiEventType(raw: string): raw is AgUiEventType {
  return (AGUI_EVENT_TYPES as readonly string[]).includes(raw);
}

/**
 * Normalizes heterogeneous `diffSummary` shapes (array, key-value map, or string) into typed `ApprovalDiffChange[]`.
 */
export function normalizeApprovalDiffSummary(
  raw: AgUiApprovalCardEvent['diffSummary'] | undefined,
): ApprovalDiffChange[] {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return raw.map((item, idx) => {
      if (item && typeof item === 'object') {
        const rec = item as Partial<ApprovalDiffChange> & Record<string, unknown>;
        return {
          label: typeof rec.label === 'string' && rec.label.trim()
            ? rec.label
            : typeof rec.field === 'string'
              ? rec.field
              : `field_${idx + 1}`,
          field: typeof rec.field === 'string' ? rec.field : undefined,
          from: rec.from !== undefined && rec.from !== null ? String(rec.from) : undefined,
          to: rec.to !== undefined && rec.to !== null ? String(rec.to) : '',
          isUnchanged: Boolean(rec.isUnchanged),
        };
      }
      return { label: `change_${idx + 1}`, to: String(item) };
    });
  }
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    return trimmed ? [{ label: 'summary', to: trimmed }] : [];
  }
  if (typeof raw === 'object') {
    return Object.entries(raw).map(([key, value]) => {
      if (value && typeof value === 'object' && ('from' in value || 'to' in value)) {
        const pair = value as { from?: unknown; to?: unknown };
        return {
          label: key,
          field: key,
          from: pair.from !== undefined && pair.from !== null ? String(pair.from) : undefined,
          to: pair.to !== undefined && pair.to !== null ? String(pair.to) : '',
        };
      }
      return {
        label: key,
        field: key,
        to: typeof value === 'string' ? value : JSON.stringify(value),
      };
    });
  }
  return [];
}

// ── 4. Session Files (`@busbox-agent/plugin-session-files`) & Knowledge (`@busbox-agent/plugin-knowledge`) ─

export interface SessionFileRecord {
  id: string;
  sessionId: string;
  filename: string;
  mimeType: string;
  byteSize: number;
  sha256: string;
  currentRevisionNo: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface SessionFileRevisionRecord {
  id: string;
  fileId?: string;
  revisionNo: number;
  sha256: string;
  byteSize?: number;
  summary?: string | null;
  createdAt?: string;
}

export interface SessionFileUploadResult {
  file: SessionFileRecord;
  revision: SessionFileRevisionRecord;
}

export interface SessionFileRollbackResult {
  file: SessionFileRecord;
  revision: SessionFileRevisionRecord;
  rolledBackToRevisionId?: string;
  rolledBackToRevisionNo: number;
}

export interface KnowledgeCitationSummary {
  citationId: string;
  documentId?: string;
  title: string;
  sourceUri?: string;
  locator: string;
  excerpt: string;
  excerptHash?: string;
  score?: number;
}

export interface KnowledgeVerifiedCitation extends KnowledgeCitationSummary {
  verified?: boolean;
}

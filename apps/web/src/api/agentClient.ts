import {
  BusboxApiError,
  type ApiEnvelope,
  type ApiProblem,
  type TrackRef,
} from '@hbads-busbox/api-client';
import { fileToBase64 } from '../domain/dataIoHelpers';
import { readCsrfCookie } from './cookies';
import {
  computeCacheHitRatePct,
  isAgUiEventType,
  type AgentRunFiveDimUsage,
  type AgentRunRecord,
  type AgentRunStatus,
  type AgentSessionExportResult,
  type AgentSessionKind,
  type AgentSessionListResponse,
  type AgentSessionRecord,
  type AgUiApprovalCardEvent,
  type AgUiEvent,
  type BusboxAgentInterruptItem,
  type CancelAgentRunResponse,
  type CreateAgentSessionInput,
  type KnowledgeVerifiedCitation,
  type PageContextPayload,
  type SessionFileRollbackResult,
  type SessionFileUploadResult,
  type StartAgentRunInput,
  type StartAgentRunResponse,
  type SubmitClientToolResultInput,
  type SubmitClientToolResultResponse,
  type UpdateAgentSessionInput,
} from './agentTypes';
import type {
  AgentApprovalTicket,
  ApprovalTicketStatus,
  ApprovalTicketView,
  DecideApprovalResult,
  GovernanceDecideApprovalResult,
  GovernanceReprepareApprovalResult,
  ReprepareApprovalResult,
  ScanOcrMode,
} from './m8Types';
import type {
  DataImportDataset,
  ImportCommitReceipt,
  ImportPreviewResponse,
  StagedUploadResult,
} from './types';

export type SandboxJobKind = 'table' | 'document';
export type SandboxJobStatus = 'queued' | 'running' | 'completed' | 'failed' | 'timed_out';

export interface SandboxLowConfidenceItem {
  id: string;
  pageNo?: number;
  rowIndex?: number;
  columnKey?: string;
  field?: string;
  value: string;
  confidence: number;
  lowConfidence: boolean;
  source?: string;
  reason?: string;
}

export interface SandboxDiagnosticItem {
  sheet?: string;
  rowIndex?: number;
  row?: number;
  columnKey?: string;
  column?: string;
  pageNo?: number;
  severity?: string;
  code?: string;
  message: string;
  confidence?: number;
  lowConfidence?: boolean;
}

export interface DocumentExtractItem {
  id: string;
  pageNo: number;
  rowIndex?: number;
  source: 'native_text' | 'local_ocr' | 'manual_review';
  rawText: string;
  confidence: number;
  lowConfidence: boolean;
  reason?: string | null;
}

export interface SandboxExtractJobRecord {
  id?: string;
  jobId?: string;
  tenantId?: string;
  jobKind: SandboxJobKind;
  sourceStagedResourceId?: string;
  sourceFileName?: string;
  stagedResourceId?: string;
  extractedItems?: DocumentExtractItem[];
  requiresHumanReview?: boolean;
  visionStatus?: string;
  visionSource?: 'simulated' | 'managed';
  visionPagesSent?: number;
  visionPages?: Array<{
    pageNo: number;
    status: 'queued' | 'not_sent' | 'sending' | 'unknown' | 'confirmed' | 'unused';
    recognition: 'unknown' | 'succeeded' | 'failed';
    sent: boolean | null;
    reason?: string | null;
    agreesWithLocal?: boolean | null;
    businessKey?: string;
    receiptId?: string | null;
  }>;
  pendingVisionPages?: number[];
  vlmPagesUsed?: number;
  vlmCreditsCharged?: number;
  externalEgressUsed?: boolean | null;
  outputStagedResourceId?: string | null;
  outputCasSha256?: string | null;
  fileName?: string;
  fileSha256?: string;
  scanOcrMode?: ScanOcrMode | (string & {});
  status: SandboxJobStatus;
  lowConfidenceCount?: number;
  lowConfidenceItems?: SandboxLowConfidenceItem[];
  result?: Record<string, unknown>;
  resultJson?: Record<string, unknown>;
  diagnostics?: SandboxDiagnosticItem[];
  diagnosticsJson?: SandboxDiagnosticItem[];
  creditsUsed?: number;
  errorMessage?: string | null;
  rev?: number;
  createdAt?: string;
  updatedAt?: string;
  finishedAt?: string | null;
}

export interface SandboxExtractTableInput {
  stagedResourceId: string;
  dataset?: DataImportDataset;
  sheetName?: string;
  headerRowHint?: number;
}

export interface SandboxExtractDocumentInput {
  stagedResourceId: string;
  dataset?: DataImportDataset;
  scanOcrMode?: ScanOcrMode;
  promptHint?: string;
  maxPages?: number;
}

export interface AgentDataImportPreviewInput {
  dataset: DataImportDataset;
  datasets?: DataImportDataset[];
  stagedResourceId: string;
  track: TrackRef;
  sheetName?: string;
  sheetNames?: string[];
  columnMapping?: Record<string, string>;
  defaultCrs?: 'GCJ02' | 'WGS84' | 'BD09' | string;
}

export interface AgentDataImportCommitInput {
  dataset: DataImportDataset;
  datasets?: DataImportDataset[];
  previewId: string;
  importDigest: string;
  fileSha256?: string;
  baseRev: number;
  track: TrackRef;
}

export interface WorkspaceRequiredOption {
  id: string;
  name: string;
  effectiveDate?: string;
  status?: string;
  rev?: number;
}

export interface WorkspaceRequiredGuidance {
  operation?: string;
  action?: string;
  message: string;
  availableWorkspaces: WorkspaceRequiredOption[];
  canCreateWorkspace: boolean;
  requiredPermission: string;
}

export interface AgentDecideApprovalInput {
  decision: 'approve' | 'deny' | 'reject';
  baseRev?: number;
  domainDigest?: string;
  /** Alias supported for backward compatibility; always serialized as `domainDigest`. */
  expectedDomainDigest?: string;
  reason?: string;
}

export type AgentDecideApprovalResult = Partial<DecideApprovalResult> &
  Partial<GovernanceDecideApprovalResult> & {
    approval?: AgentApprovalTicket | ApprovalTicketView;
    item?: ApprovalTicketView | AgentApprovalTicket;
  };

export interface AgentReprepareApprovalInput {
  baseRev?: number;
  targetBaseRev?: number;
  targetTrack?: TrackRef;
  body?: Record<string, unknown>;
  reason?: string;
}

export type AgentReprepareApprovalResult = Partial<ReprepareApprovalResult> &
  Partial<GovernanceReprepareApprovalResult> & {
    previousApproval?: AgentApprovalTicket | ApprovalTicketView;
    newApproval?: AgentApprovalTicket | ApprovalTicketView;
    item?: ApprovalTicketView | AgentApprovalTicket;
  };

export function normalizeApprovalStatus(raw: string | undefined): ApprovalTicketStatus {
  switch (raw) {
    case 'pending':
    case 'pending_external_ciba':
    case 'approved':
    case 'consumed':
    case 'rejected':
    case 'expired':
    case 'invalidated':
      return raw;
    case 'denied':
      return 'rejected';
    default:
      return 'pending';
  }
}

export function extractSandboxNormalizedStagedId(job: SandboxExtractJobRecord): string | undefined {
  const result = (job.result ?? job.resultJson ?? {}) as Record<string, unknown>;
  const candidates = [
    job.outputStagedResourceId,
    result.outputStagedResourceId,
    result.normalizedStagedResourceId,
    result.stagedResourceId,
    job.stagedResourceId,
  ];
  for (const candidate of candidates) {
    if (typeof candidate === 'string' && candidate.trim().length > 0) {
      return candidate.trim();
    }
  }
  return job.stagedResourceId;
}

export function extractSandboxLowConfidenceItems(
  job: SandboxExtractJobRecord,
): SandboxLowConfidenceItem[] {
  const items: SandboxLowConfidenceItem[] = [];
  const seen = new Set<string>();

  const pushEntry = (raw: unknown, idx: number, prefix: string) => {
    if (!raw || typeof raw !== 'object') return;
    const rec = raw as Record<string, unknown>;
    const confidence =
      typeof rec.confidence === 'number' && Number.isFinite(rec.confidence)
        ? rec.confidence
        : rec.lowConfidence === true
          ? 0.5
          : 1;
    const isLow = rec.lowConfidence === true || confidence < 0.85;
    if (!isLow) return;

    const pageNo =
      typeof rec.pageNo === 'number'
        ? rec.pageNo
        : typeof rec.page === 'number'
          ? rec.page
          : undefined;
    const rowIndex =
      typeof rec.rowIndex === 'number'
        ? rec.rowIndex
        : typeof rec.row === 'number'
          ? rec.row
          : undefined;
    const columnKey =
      typeof rec.columnKey === 'string'
        ? rec.columnKey
        : typeof rec.column === 'string'
          ? rec.column
          : undefined;
    const field =
      typeof rec.field === 'string'
        ? rec.field
        : typeof rec.label === 'string'
          ? rec.label
          : columnKey;
    const value =
      typeof rec.value === 'string'
        ? rec.value
        : typeof rec.rawText === 'string'
          ? rec.rawText
          : typeof rec.text === 'string'
            ? rec.text
          : typeof rec.message === 'string'
            ? rec.message
            : '';
    const reason = typeof rec.reason === 'string' ? rec.reason : undefined;
    const id =
      typeof rec.id === 'string' && rec.id.trim()
        ? rec.id.trim()
        : `${prefix}_${pageNo ?? ''}_${rowIndex ?? ''}_${field ?? idx}`;
    if (seen.has(id)) return;
    seen.add(id);
    items.push({
      id,
      pageNo,
      rowIndex,
      columnKey,
      field,
      value,
      confidence,
      lowConfidence: true,
      source: typeof rec.source === 'string' ? rec.source : undefined,
      reason,
    });
  };

  if (Array.isArray(job.extractedItems)) {
    job.extractedItems.forEach((entry, idx) => pushEntry(entry, idx, 'document'));
  }
  if (Array.isArray(job.lowConfidenceItems)) {
    job.lowConfidenceItems.forEach((entry, idx) => pushEntry(entry, idx, 'top'));
  }

  const result = (job.result ?? job.resultJson ?? {}) as Record<string, unknown>;
  for (const key of ['lowConfidenceItems', 'extractedFields', 'fields', 'items', 'blocks', 'pages'] as const) {
    const arr = result[key];
    if (Array.isArray(arr)) {
      arr.forEach((entry, idx) => pushEntry(entry, idx, key));
    }
  }

  const diagnostics = job.diagnostics ?? job.diagnosticsJson ?? [];
  if (Array.isArray(diagnostics)) {
    diagnostics.forEach((entry, idx) => pushEntry(entry, idx, 'diag'));
  }

  return items;
}

export function extractWorkspaceRequiredGuidance(source: unknown): WorkspaceRequiredGuidance | null {
  if (!source) return null;

  let code = '';
  let message = '';
  let details: Record<string, unknown> | undefined;

  if (source instanceof BusboxApiError) {
    code = (source.problem.code || '').toUpperCase();
    message = source.problem.message || '';
    if (source.problem.details && typeof source.problem.details === 'object') {
      details = source.problem.details as Record<string, unknown>;
    }
    if (
      code !== 'WORKSPACE_REQUIRED_FOR_BATCH' &&
      code !== 'FORCE_WORKSPACE_REQUIRED' &&
      !(source.status === 409 && details?.requiresWorkspace === true)
    ) {
      return null;
    }
  } else if (typeof source === 'object') {
    const rec = source as Record<string, unknown>;
    code = typeof rec.code === 'string' ? rec.code.toUpperCase() : '';
    message = typeof rec.message === 'string' ? rec.message : '';
    const nested =
      rec.details && typeof rec.details === 'object'
        ? (rec.details as Record<string, unknown>)
        : rec;
    details = nested;
    if (
      code !== 'WORKSPACE_REQUIRED_FOR_BATCH' &&
      code !== 'FORCE_WORKSPACE_REQUIRED' &&
      nested.requiresWorkspace !== true
    ) {
      return null;
    }
  } else {
    return null;
  }

  const rawWorkspaces = Array.isArray(details?.availableWorkspaces)
    ? details.availableWorkspaces
    : [];
  const availableWorkspaces: WorkspaceRequiredOption[] = [];
  for (const item of rawWorkspaces) {
    if (!item || typeof item !== 'object') continue;
    const ws = item as Record<string, unknown>;
    const id = typeof ws.id === 'string' ? ws.id : '';
    if (!id) continue;
    availableWorkspaces.push({
      id,
      name:
        typeof ws.name === 'string' && ws.name.trim()
          ? ws.name.trim()
          : typeof ws.title === 'string' && ws.title.trim()
            ? ws.title.trim()
            : id,
      effectiveDate: typeof ws.effectiveDate === 'string' ? ws.effectiveDate : undefined,
      status: typeof ws.status === 'string' ? ws.status : undefined,
      rev: typeof ws.rev === 'number' ? ws.rev : undefined,
    });
  }

  const createGuidance =
    details?.createGuidance && typeof details.createGuidance === 'object'
      ? (details.createGuidance as Record<string, unknown>)
      : undefined;

  return {
    operation: typeof details?.operation === 'string' ? details.operation : undefined,
    action: typeof details?.action === 'string' ? details.action : undefined,
    message,
    availableWorkspaces,
    canCreateWorkspace:
      typeof details?.canCreateWorkspace === 'boolean' ? details.canCreateWorkspace : true,
    requiredPermission:
      typeof createGuidance?.requiredPermission === 'string'
        ? createGuidance.requiredPermission
        : 'busbox.workspace.write',
  };
}

export type AgentBackendProtocolMode = 'native' | 'busbox-agent' | 'auto';

export interface AgentApiClientOptions {
  baseUrl?: string;
  /** Agent backend wire protocol mode (`'native'` default for direct mocks; `defaultAgentClient` uses `'auto'`). */
  protocolMode?: AgentBackendProtocolMode;
  fetchImpl?: typeof fetch;
  getCsrfToken?: () => string | undefined;
  generateIdempotencyKey?: () => string;
  maxReconnectAttempts?: number;
  reconnectDelayMs?: number;
}

export interface RawSseFrame {
  id?: string;
  event?: string;
  data: string;
  retryMs?: number;
}

export interface StreamRunEventsOptions {
  sessionId?: string;
  lastEventId?: string;
  initialHighestSeq?: number;
  signal?: AbortSignal;
  maxReconnectAttempts?: number;
  reconnectDelayMs?: number;
  onEvent: (event: AgUiEvent, meta: { lastEventId?: string; rawFrame: RawSseFrame }) => void;
  onReconnect?: (info: { attempt: number; lastEventId?: string; reason: string }) => void;
}

export interface StreamRunEventsResult {
  lastEventId?: string;
  highestSeq: number;
  reconnectCount: number;
  terminatedByEvent: boolean;
  aborted: boolean;
  lastRunFinishedStatus?: AgentRunStatus;
}

function defaultUuid(): string {
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  const hex = () => Math.floor(Math.random() * 0x10000).toString(16).padStart(4, '0');
  return `${hex()}${hex()}-${hex()}-4${hex().slice(1)}-8${hex().slice(1)}-${hex()}${hex()}${hex()}`;
}

function parseNumericSeq(raw: string | undefined): number | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const parsed = Number.parseInt(trimmed, 10);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0) {
    return Promise.resolve();
  }
  return new Promise(resolve => {
    if (signal?.aborted) {
      resolve();
      return;
    }
    const timer = globalThis.setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      globalThis.clearTimeout(timer);
      resolve();
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

/**
 * Incremental WHATWG-compliant SSE frame parser supporting arbitrary UTF-8 chunk boundaries,
 * CRLF/LF line endings, multi-line `data:` concatenation, `id:`, `event:`, `retry:`, and comments.
 */
export function createSseFrameParser(onFrame: (frame: RawSseFrame) => void): {
  push: (chunk: string) => void;
  flush: () => void;
} {
  let buffer = '';
  let currentId: string | undefined;
  let currentEvent: string | undefined;
  let currentRetry: number | undefined;
  let dataLines: string[] = [];

  const dispatchFrame = () => {
    if (dataLines.length === 0 && currentId === undefined && currentEvent === undefined) {
      currentRetry = undefined;
      return;
    }
    if (dataLines.length > 0) {
      onFrame({
        id: currentId,
        event: currentEvent,
        data: dataLines.join('\n'),
        retryMs: currentRetry,
      });
    }
    currentEvent = undefined;
    currentRetry = undefined;
    dataLines = [];
  };

  const processLine = (rawLine: string) => {
    const line = rawLine.endsWith('\r') ? rawLine.slice(0, -1) : rawLine;
    if (line === '') {
      dispatchFrame();
      return;
    }
    if (line.startsWith(':')) {
      return;
    }
    const colonIdx = line.indexOf(':');
    const field = colonIdx === -1 ? line : line.slice(0, colonIdx);
    let value = colonIdx === -1 ? '' : line.slice(colonIdx + 1);
    if (value.startsWith(' ')) {
      value = value.slice(1);
    }
    switch (field) {
      case 'event':
        currentEvent = value;
        break;
      case 'data':
        dataLines.push(value);
        break;
      case 'id':
        if (!value.includes('\0')) {
          currentId = value;
        }
        break;
      case 'retry': {
        const parsed = Number.parseInt(value, 10);
        if (Number.isFinite(parsed) && parsed >= 0) {
          currentRetry = parsed;
        }
        break;
      }
      default:
        break;
    }
  };

  return {
    push(chunk: string) {
      if (!chunk) return;
      buffer += chunk;
      let newlineIdx = buffer.indexOf('\n');
      while (newlineIdx !== -1) {
        const line = buffer.slice(0, newlineIdx);
        buffer = buffer.slice(newlineIdx + 1);
        processLine(line);
        newlineIdx = buffer.indexOf('\n');
      }
    },
    flush() {
      if (buffer.length > 0) {
        processLine(buffer);
        buffer = '';
      }
      dispatchFrame();
    },
  };
}

/**
 * Parses a raw SSE frame into a strongly-typed AG-UI event (`AgUiEvent`), accepting event names
 * either in the SSE `event:` header or inside the JSON payload's `type` / `event` property.
 */
export function parseAgUiSseFrame(frame: RawSseFrame): AgUiEvent | null {
  const trimmedData = frame.data.trim();
  if (!trimmedData) return null;

  let parsed: Record<string, unknown>;
  try {
    const rawJson = JSON.parse(trimmedData) as unknown;
    if (!rawJson || typeof rawJson !== 'object' || Array.isArray(rawJson)) {
      return null;
    }
    parsed = rawJson as Record<string, unknown>;
  } catch {
    return null;
  }

  const candidateType =
    (typeof frame.event === 'string' && isAgUiEventType(frame.event) ? frame.event : undefined) ??
    (typeof parsed.type === 'string' && isAgUiEventType(parsed.type) ? parsed.type : undefined) ??
    (typeof parsed.event === 'string' && isAgUiEventType(parsed.event) ? parsed.event : undefined);

  if (!candidateType) {
    return null;
  }

  const seqFromPayload = typeof parsed.seq === 'number' ? parsed.seq : undefined;
  const seqFromId = parseNumericSeq(frame.id);
  const seq = seqFromPayload ?? seqFromId ?? 0;

  return {
    ...parsed,
    type: candidateType,
    seq,
    ...(frame.id !== undefined ? { eventId: frame.id } : {}),
  } as AgUiEvent;
}

function isRetryableHttpStatus(status: number): boolean {
  return status === 408 || status === 502 || status === 503 || status === 504;
}

async function parseProblemOrFallback(res: Response): Promise<ApiProblem> {
  const retryAfter = Number(res.headers.get('retry-after'));
  const delay = Number.isSafeInteger(retryAfter) && retryAfter > 0 ? { retryAfter } : {};
  try {
    const json = (await res.json()) as unknown;
    if (json && typeof json === 'object') {
      const rec = json as Record<string, unknown>;
      if (typeof rec.code === 'string' && typeof rec.message === 'string') {
        return { ...(json as ApiProblem), ...delay };
      }
      if (typeof rec.error === 'string') {
        return {
          code: rec.error,
          ...delay,
          message:
            typeof rec.message === 'string' && rec.message
              ? rec.message
              : typeof rec.error_description === 'string' && rec.error_description
                ? rec.error_description
                : rec.error,
          requestId:
            typeof rec.requestId === 'string'
              ? rec.requestId
              : (res.headers.get('x-request-id') ?? ''),
          traceId:
            typeof rec.traceId === 'string' ? rec.traceId : (res.headers.get('x-trace-id') ?? ''),
        };
      }
    }
  } catch {
    // Non-JSON error body; fall through to synthetic problem.
  }
  return {
    code: `HTTP_${res.status}`,
    message: res.statusText || `Request failed with status ${res.status}`,
    requestId: res.headers.get('x-request-id') ?? '',
    traceId: res.headers.get('x-trace-id') ?? '',
  };
}

function wrapSyntheticEnvelope<TData>(data: TData, res: Response): ApiEnvelope<TData> {
  return {
    data,
    meta: {
      requestId: res.headers.get('x-request-id') ?? '',
      traceId: res.headers.get('x-trace-id') ?? '',
    },
  };
}

function normalizeBusboxAgentSessionRecord(raw: unknown): AgentSessionRecord {
  const rec = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const nowIso = new Date().toISOString();
  return {
    id: typeof rec.id === 'string' ? rec.id : '',
    tenantId: typeof rec.tenantId === 'string' ? rec.tenantId : '',
    ownerSub:
      typeof rec.ownerSub === 'string'
        ? rec.ownerSub
        : typeof rec.subjectId === 'string'
          ? rec.subjectId
          : '',
    title: typeof rec.title === 'string' ? rec.title : '',
    pinned: Boolean(rec.pinned),
    archived: Boolean(rec.archived),
    sessionKind:
      typeof rec.sessionKind === 'string'
        ? rec.sessionKind
        : typeof rec.profileId === 'string'
          ? rec.profileId
          : 'general',
    lastRoute: typeof rec.lastRoute === 'string' ? rec.lastRoute : null,
    rev: typeof rec.rev === 'number' ? rec.rev : 1,
    createdAt: typeof rec.createdAt === 'string' ? rec.createdAt : nowIso,
    updatedAt: typeof rec.updatedAt === 'string' ? rec.updatedAt : nowIso,
  };
}

function toBusboxAgentPageContext(pc: PageContextPayload): Record<string, unknown> {
  const filters: Record<string, unknown> = {
    trackKind: pc.track.kind,
    ...(pc.track.kind === 'workspace' ? { trackWorkspaceId: pc.track.workspaceId } : {}),
    ...(pc.studioTemplateId ? { studioTemplateId: pc.studioTemplateId } : {}),
    ...(pc.studioNodeId ? { studioNodeId: pc.studioNodeId } : {}),
    ...(pc.toolsetHint ? { toolsetHint: pc.toolsetHint } : {}),
  };
  return {
    path: pc.route,
    filters,
    selection: (pc.selectedEntityIds ?? []).map(id => ({ id })),
  };
}

function tryParseJsonPreview(text: string): unknown {
  const trimmed = text.trim();
  if (!trimmed || (!trimmed.startsWith('{') && !trimmed.startsWith('['))) {
    return trimmed ? trimmed.slice(0, 400) : undefined;
  }
  try {
    return JSON.parse(trimmed) as unknown;
  } catch {
    return trimmed.slice(0, 400);
  }
}

function formatBusboxAgentEventsMarkdown(
  sessionId: string,
  events: ReadonlyArray<{ seq?: number; eventType?: string; payload?: Record<string, unknown> }>,
): string {
  const lines: string[] = [`# Busbox Agent Session Export (${sessionId})`, ''];
  let currentAssistant = '';
  const flushAssistant = () => {
    if (currentAssistant.trim()) {
      lines.push(currentAssistant.trim(), '');
      currentAssistant = '';
    }
  };

  for (const ev of events) {
    const kind = ev.eventType ?? '';
    const payload = ev.payload ?? {};
    if (kind === 'TEXT_MESSAGE_CONTENT' && typeof payload.delta === 'string') {
      currentAssistant += payload.delta;
    } else if (kind === 'TOOL_CALL_START') {
      flushAssistant();
      const name = typeof payload.toolCallName === 'string' ? payload.toolCallName : 'tool';
      lines.push(`- Tool Call: \`${name}\``);
    } else if (kind === 'RUN_FINISHED') {
      flushAssistant();
      lines.push('');
    }
  }
  flushAssistant();
  return lines.join('\n');
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

/** 只取带有效账本记录的金额。无回执时不能把预占、估算或占位值当成零扣费。 */
function receiptCharge(billing: unknown): number | undefined {
  if (!isPlainRecord(billing) || typeof billing.ledgerEntryId !== 'string' || !billing.ledgerEntryId.trim()) return;
  const amount = billing.chargedMicro;
  return typeof amount === 'number' && Number.isSafeInteger(amount) && amount >= 0 ? amount : undefined;
}

function normalizeBusboxClientToolName(rawName: string): string {
  switch (rawName.trim()) {
    case 'navigate':
    case 'ui.navigate':
      return 'ui.navigate';
    case 'map_focus_stop':
    case 'map.focusStop':
      return 'map.focusStop';
    case 'studio_highlight_node':
    case 'studio.highlightNode':
      return 'studio.highlightNode';
    case 'canvas_inspect_bounds':
    case 'canvas.inspect_bounds':
      return 'canvas.inspect_bounds';
    case 'canvas_patch_preview':
    case 'canvas.patch_preview':
      return 'canvas.patch_preview';
    default:
      return rawName.trim() || 'client_tool';
  }
}

function normalizeBusboxTrackRef(raw: unknown): TrackRef {
  if (
    isPlainRecord(raw) &&
    raw.kind === 'workspace' &&
    typeof raw.workspaceId === 'string' &&
    raw.workspaceId.trim()
  ) {
    return { kind: 'workspace', workspaceId: raw.workspaceId.trim() };
  }
  return { kind: 'live' };
}

function formatDiffFieldValue(val: unknown): string {
  if (val === undefined || val === null) return '';
  return typeof val === 'string' ? val : JSON.stringify(val);
}

/**
 * 从工具返回预览荷载中推导逻辑工具名（断点续跑 SSE #2 未重发 TOOL_CALL_START 时复用）。
 */
export function inferLogicalToolNameFromPreview(dataPreview: unknown): string {
  if (
    isPlainRecord(dataPreview) &&
    dataPreview.kind === 'session_file_revision_committed'
  ) {
    return 'session_file_commit_revision';
  }
  return '';
}

function isLocalAgentApprovalPayload(
  val: Record<string, unknown>,
  opName: string | undefined,
): boolean {
  const hasExternalApproval =
    isPlainRecord(val.externalApproval) &&
    typeof val.externalApproval.approvalId === 'string' &&
    val.externalApproval.approvalId.trim().length > 0;
  if (hasExternalApproval) return false;
  if (val.approvalChannel === 'local_agent') return true;
  return (
    (typeof val.requestId === 'string' && val.requestId.trim().startsWith('req_')) ||
    opName === 'session_file_commit_revision'
  );
}

function normalizeBusboxDiffSummary(
  rawDiff: Record<string, unknown>,
  fallbackSummary: string,
): AgUiApprovalCardEvent['diffSummary'] {
  const rawList = Array.isArray(rawDiff.fieldChanges)
    ? rawDiff.fieldChanges
    : Array.isArray(rawDiff.changes)
      ? rawDiff.changes
      : Array.isArray(rawDiff.differences)
        ? rawDiff.differences
        : null;
  if (rawList) {
    return rawList.filter(isPlainRecord).map(entry => {
      const fromVal = entry.from !== undefined ? entry.from : entry.before;
      const toVal = entry.to !== undefined ? entry.to : entry.after;
      return {
        label:
          typeof entry.label === 'string' && entry.label.trim()
            ? entry.label.trim()
            : typeof entry.field === 'string' && entry.field.trim()
              ? entry.field.trim()
              : 'field',
        ...(typeof entry.field === 'string' && entry.field.trim()
          ? { field: entry.field.trim() }
          : {}),
        ...(fromVal !== undefined
          ? { from: fromVal === null ? null : formatDiffFieldValue(fromVal) }
          : {}),
        to: formatDiffFieldValue(toVal),
      };
    });
  }
  if (typeof rawDiff.summary === 'string' && rawDiff.summary.trim()) {
    return rawDiff.summary.trim();
  }
  return Object.keys(rawDiff).length > 0 ? rawDiff : fallbackSummary;
}

function splitQualifiedToolName(raw: string): { opName?: string; action?: string } {
  const trimmed = raw.trim();
  if (!trimmed) return {};
  const parts = trimmed.split('.').filter(Boolean);
  if (parts.length >= 2 && parts[0] === 'hbads-busbox') {
    return { opName: parts[1], ...(parts[2] ? { action: parts[2] } : {}) };
  }
  if (parts.length >= 2) {
    return { opName: parts[0], action: parts[1] };
  }
  return { opName: trimmed };
}

// AG-UI 1.0 wraps these fields in result. The pilot also writes flat event
// records. Keep the same precedence for live SSE and persisted replay.
function finishedFields(frame: Record<string, unknown>) {
  const result = isPlainRecord(frame.result) ? frame.result : {};
  const field = (name: string) => Object.hasOwn(frame, name) ? frame[name] : result[name];
  const usage = field('usage');
  const outcome = field('outcome');
  return {
    usage: isPlainRecord(usage) ? usage : {},
    billing: field('billing'),
    outcome: isPlainRecord(outcome) ? outcome : {},
  };
}

function createBusboxAgentFrameTranslator(fallbackRunId: string): {
  translate: (frame: RawSseFrame, fallbackSeq: number) => AgUiEvent | null;
} {
  let activeRunId = fallbackRunId;
  const toolStartById = new Map<string, { name: string; startedAt: number; argsText: string }>();
  const approvalCardsByKey = new Map<string, AgUiApprovalCardEvent>();
  const toolCallToApprovalId = new Map<string, string>();

  return {
    translate(frame: RawSseFrame, fallbackSeq: number): AgUiEvent | null {
      const trimmedData = frame.data.trim();
      if (!trimmedData) return null;
      let parsed: Record<string, unknown>;
      try {
        const raw = JSON.parse(trimmedData) as unknown;
        if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
        parsed = raw as Record<string, unknown>;
      } catch {
        return null;
      }

      const rawType =
        (typeof frame.event === 'string' && frame.event.trim()) ||
        (typeof parsed.type === 'string' && parsed.type.trim()) ||
        '';
      if (!rawType) return null;

      if (typeof parsed.runId === 'string' && parsed.runId.trim()) {
        activeRunId = parsed.runId.trim();
      }
      const seq = fallbackSeq;

      switch (rawType) {
        case 'RUN_STARTED':
        case 'TEXT_MESSAGE_START':
        case 'TEXT_MESSAGE_END':
        case 'TOOL_CALL_END':
          return null;

        case 'TEXT_MESSAGE_CONTENT': {
          const delta = typeof parsed.delta === 'string' ? parsed.delta : '';
          return delta
            ? {
                type: 'text_delta',
                runId: activeRunId,
                seq,
                delta,
              }
            : null;
        }

        case 'TOOL_CALL_START': {
          const toolCallId =
            typeof parsed.toolCallId === 'string' ? parsed.toolCallId : `tc-${seq}`;
          const toolName =
            typeof parsed.toolCallName === 'string' ? parsed.toolCallName : toolCallId;
          toolStartById.set(toolCallId, {
            name: toolName,
            startedAt: Date.now(),
            argsText: '',
          });
          return {
            type: 'tool_call_start',
            runId: activeRunId,
            seq,
            toolCallId,
            toolName,
            riskLevel: 'L0',
            summary: toolName,
          };
        }

        case 'TOOL_CALL_ARGS': {
          const toolCallId = typeof parsed.toolCallId === 'string' ? parsed.toolCallId : '';
          const delta = typeof parsed.delta === 'string' ? parsed.delta : '';
          const prev = toolStartById.get(toolCallId);
          if (prev && delta) {
            prev.argsText += delta;
          }
          return null;
        }

        case 'TOOL_CALL_RESULT': {
          const toolCallId =
            typeof parsed.toolCallId === 'string' ? parsed.toolCallId : `tc-${seq}`;
          const startMeta = toolStartById.get(toolCallId);
          const durationMs = startMeta ? Math.max(0, Date.now() - startMeta.startedAt) : 0;
          const isError = parsed.isError === true;
          const content = typeof parsed.content === 'string' ? parsed.content : '';
          const dataPreview = tryParseJsonPreview(content);
          let resolvedSummary =
            startMeta?.name ?? inferLogicalToolNameFromPreview(dataPreview);
          if (startMeta?.name === 'busbox_tool_execute' && startMeta.argsText.trim()) {
            try {
              const parsedArgs = JSON.parse(startMeta.argsText) as Record<string, unknown>;
              if (typeof parsedArgs.toolName === 'string' && parsedArgs.toolName.trim()) {
                resolvedSummary = parsedArgs.toolName.trim();
              }
            } catch {
              // 忽略半截 JSON 参数解析失败
            }
          }
          return {
            type: 'tool_call_result',
            runId: activeRunId,
            seq,
            toolCallId,
            ok: !isError,
            durationMs,
            summary: resolvedSummary,
            dataPreview,
            ...(isError ? { errorMessage: content || '工具调用失败' } : {}),
          };
        }

        case 'CUSTOM': {
          const customName = typeof parsed.name === 'string' ? parsed.name : '';
          const val =
            parsed.value && typeof parsed.value === 'object'
              ? (parsed.value as Record<string, unknown>)
              : {};
          if (customName === 'ui_action' && val.action === 'navigate') {
            const path = typeof val.path === 'string' ? val.path : '/';
            const toolCallId =
              typeof val.toolCallId === 'string' ? val.toolCallId : `nav-${seq}`;
            return {
              type: 'client_tool_request',
              runId: activeRunId,
              seq,
              callId: toolCallId,
              name: 'ui.navigate',
              args: { route: path, path, query: val.query, label: path },
            };
          }
          if (customName === 'client_tool_requested') {
            const rawToolName =
              typeof val.toolName === 'string'
                ? val.toolName
                : typeof val.name === 'string'
                  ? val.name
                  : '';
            const canonicalName = normalizeBusboxClientToolName(rawToolName);
            const rawArgs = isPlainRecord(val.args) ? val.args : {};
            const toolCallId =
              typeof val.toolCallId === 'string' && val.toolCallId.trim()
                ? val.toolCallId.trim()
                : `ct-${seq}`;
            if (canonicalName === 'ui.navigate') {
              const path =
                typeof rawArgs.path === 'string'
                  ? rawArgs.path
                  : typeof rawArgs.route === 'string'
                    ? rawArgs.route
                    : typeof rawArgs.routeId === 'string'
                      ? rawArgs.routeId
                      : '/';
              return {
                type: 'client_tool_request',
                runId: activeRunId,
                seq,
                callId: toolCallId,
                name: 'ui.navigate',
                args: {
                  ...rawArgs,
                  route: path,
                  path,
                  label:
                    typeof rawArgs.label === 'string' && rawArgs.label.trim()
                      ? rawArgs.label.trim()
                      : typeof val.title === 'string' && val.title.trim()
                        ? val.title.trim()
                        : path,
                },
              };
            }
            return {
              type: 'client_tool_request',
              runId: activeRunId,
              seq,
              callId: toolCallId,
              name: canonicalName,
              args: rawArgs,
            };
          }
          if (customName === 'approval_requested') {
            const ext = isPlainRecord(val.externalApproval) ? val.externalApproval : {};
            const merged: Record<string, unknown> = { ...val, ...ext };
            const approvalId =
              (typeof merged.approvalId === 'string' && merged.approvalId.trim()) ||
              (typeof val.requestId === 'string' && val.requestId.trim()) ||
              (typeof val.authReqId === 'string' && val.authReqId.trim()) ||
              `appr-${seq}`;
            const requestId =
              typeof val.requestId === 'string' && val.requestId.trim()
                ? val.requestId.trim()
                : approvalId;
            const toolCallId =
              typeof val.toolCallId === 'string' && val.toolCallId.trim()
                ? val.toolCallId.trim()
                : undefined;
            const diffRaw = isPlainRecord(ext.diffPreview)
              ? ext.diffPreview
              : isPlainRecord(val.diffPreview)
                ? val.diffPreview
                : {};
            const fallbackSummary =
              (typeof diffRaw.summary === 'string' && diffRaw.summary.trim()) ||
              (typeof val.summary === 'string' && val.summary.trim()) ||
              (typeof merged.message === 'string' && merged.message.trim()) ||
              approvalId;
            const qualifiedParts = splitQualifiedToolName(
              typeof merged.opName === 'string'
                ? merged.opName
                : typeof val.toolName === 'string'
                  ? val.toolName
                  : typeof val.action === 'string'
                    ? val.action
                    : '',
            );
            const opName =
              (typeof merged.opName === 'string' && merged.opName.trim()) ||
              qualifiedParts.opName;
            const actionName =
              typeof ext.action === 'string' && ext.action.trim()
                ? ext.action.trim()
                : typeof val.action === 'string' && !val.action.includes('.')
                  ? val.action.trim()
                  : qualifiedParts.action;
            const riskRaw = String(merged.riskLevel ?? 'L1').toUpperCase();
            const riskLevel: 'L1' | 'L2' = riskRaw === 'L2' ? 'L2' : 'L1';
            const ticketRev =
              typeof merged.approvalRev === 'number'
                ? merged.approvalRev
                : typeof merged.ticketRev === 'number'
                  ? merged.ticketRev
                  : undefined;
            const domainDigest =
              (typeof merged.domainDigest === 'string' && merged.domainDigest.trim()) ||
              (typeof diffRaw.planHash === 'string' && diffRaw.planHash.trim()) ||
              (typeof val.detailsHash === 'string' && val.detailsHash.trim()) ||
              '';
            const isLocalAgentApproval = isLocalAgentApprovalPayload(val, opName);
            const cardEvent: AgUiApprovalCardEvent = {
              type: 'approval_card',
              runId: activeRunId,
              seq,
              approvalId,
              requestId,
              ...(toolCallId ? { toolCallId } : {}),
              ...(isLocalAgentApproval ? { isLocalAgentApproval: true } : {}),
              ...(opName ? { opName } : {}),
              ...(actionName ? { action: actionName } : {}),
              title: fallbackSummary,
              riskLevel,
              mode:
                merged.mode === 'external_ciba_rar' ? 'external_ciba_rar' : 'busbox_native',
              targetTrack: normalizeBusboxTrackRef(merged.targetTrack ?? merged.track),
              targetId:
                (typeof merged.targetEntityId === 'string' && merged.targetEntityId.trim()) ||
                (typeof merged.targetId === 'string' && merged.targetId.trim()) ||
                approvalId,
              ...(typeof merged.targetType === 'string' && merged.targetType.trim()
                ? { targetType: merged.targetType.trim() }
                : {}),
              ...(typeof merged.targetLabel === 'string' && merged.targetLabel.trim()
                ? { targetLabel: merged.targetLabel.trim() }
                : {}),
              baseRev: Number(merged.baseRev ?? 0) || 0,
              ...(ticketRev !== undefined ? { ticketRev } : {}),
              domainDigest,
              diffSummary: normalizeBusboxDiffSummary(diffRaw, fallbackSummary),
              ...(Array.isArray(merged.checks)
                ? { checks: merged.checks as AgUiApprovalCardEvent['checks'] }
                : {}),
              requiresAal2: merged.requiresAal2 === true,
              status: normalizeApprovalStatus(
                typeof merged.status === 'string' ? merged.status : 'pending',
              ),
              ...(typeof merged.expiresAt === 'string' ? { expiresAt: merged.expiresAt } : {}),
              ...(typeof merged.previewUrl === 'string' ? { previewUrl: merged.previewUrl } : {}),
              ...(typeof merged.reviewUrl === 'string' ? { reviewUrl: merged.reviewUrl } : {}),
            };
            approvalCardsByKey.set(approvalId, cardEvent);
            approvalCardsByKey.set(requestId, cardEvent);
            if (toolCallId) {
              toolCallToApprovalId.set(toolCallId, approvalId);
            }
            return cardEvent;
          }
          if (customName === 'approval_resolved') {
            const toolCallKey =
              typeof val.toolCallId === 'string' ? toolCallToApprovalId.get(val.toolCallId) : undefined;
            const lookupKey =
              (typeof val.approvalId === 'string' && val.approvalId.trim()) ||
              (typeof val.requestId === 'string' && val.requestId.trim()) ||
              toolCallKey ||
              (typeof val.approvalGrantId === 'string' && val.approvalGrantId.trim()) ||
              '';
            const prev = lookupKey ? approvalCardsByKey.get(lookupKey) : undefined;
            if (prev) {
              const nextStatus = normalizeApprovalStatus(
                typeof val.status === 'string' ? val.status : 'approved',
              );
              const updated: AgUiApprovalCardEvent = {
                ...prev,
                seq,
                status: nextStatus,
              };
              approvalCardsByKey.set(prev.approvalId, updated);
              return updated;
            }
            return null;
          }
          if (customName === 'plugin:busbox-studio:state_delta' || customName === 'state_delta') {
            const highlightNodeIds = Array.isArray(val.highlightNodeIds)
              ? val.highlightNodeIds.filter((id): id is string => typeof id === 'string' && Boolean(id.trim()))
              : undefined;
            return {
              type: 'state_delta',
              runId: activeRunId,
              seq,
              target:
                typeof val.target === 'string' && val.target.trim()
                  ? val.target.trim()
                  : 'studio',
              baseRev: Number(val.baseRev ?? 0) || 0,
              patch: Array.isArray(val.patch) ? val.patch : [],
              ...(highlightNodeIds && highlightNodeIds.length > 0 ? { highlightNodeIds } : {}),
            };
          }
          if (customName === 'plugin:busbox-console:data_changed' || customName === 'data_changed') {
            return {
              type: 'data_changed',
              runId: activeRunId,
              seq,
              track: normalizeBusboxTrackRef(val.track),
              domains: Array.isArray(val.domains)
                ? val.domains.filter((d): d is string => typeof d === 'string' && Boolean(d.trim()))
                : [],
              entityIds: Array.isArray(val.entityIds)
                ? val.entityIds.filter((id): id is string => typeof id === 'string' && Boolean(id.trim()))
                : [],
            };
          }
          if (customName === 'steer_applied') {
            return {
              type: 'steer_applied',
              runId: activeRunId,
              seq,
              steerIds: Array.isArray(val.steerIds)
                ? val.steerIds.map(n => Number(n)).filter(n => Number.isFinite(n))
                : [],
              instructions: Array.isArray(val.instructions)
                ? val.instructions.filter((s): s is string => typeof s === 'string' && Boolean(s.trim()))
                : [],
              ...(typeof val.injectedAt === 'string' ? { injectedAt: val.injectedAt } : {}),
            };
          }
          return null;
        }

        case 'RUN_FINISHED': {
          const { usage: rawUsage, billing, outcome } = finishedFields(parsed);
          const inputTokens = Math.max(0, Math.trunc(Number(rawUsage.inputTokens ?? 0) || 0));
          const outputTokens = Math.max(0, Math.trunc(Number(rawUsage.outputTokens ?? 0) || 0));
          const cacheReadTokens = Math.max(
            0,
            Math.trunc(Number(rawUsage.cacheReadTokens ?? 0) || 0),
          );
          const cacheWriteTokens = Math.max(
            0,
            Math.trunc(Number(rawUsage.cacheWriteTokens ?? 0) || 0),
          );
          const reasoningTokens = Math.max(
            0,
            Math.trunc(Number(rawUsage.reasoningTokens ?? 0) || 0),
          );
          const usage: AgentRunFiveDimUsage = {
            inputTokens,
            outputTokens,
            cacheReadTokens,
            cacheWriteTokens,
            reasoningTokens,
          };
          const llmSteps = Array.isArray(rawUsage.llmSteps) ? rawUsage.llmSteps : [];
          const cacheHitRatePct = computeCacheHitRatePct(cacheReadTokens, inputTokens);
          const rawInterrupts = Array.isArray(outcome.interrupts) ? outcome.interrupts : [];
          const interruptItems: BusboxAgentInterruptItem[] = rawInterrupts
            .filter(isPlainRecord)
            .map(item => {
              const ext = isPlainRecord(item.externalApproval) ? item.externalApproval : {};
              const approvalId =
                (typeof ext.approvalId === 'string' && ext.approvalId.trim()) ||
                (typeof item.approvalRequestId === 'string' && item.approvalRequestId.trim()) ||
                undefined;
              return {
                kind: item.kind === 'client_tool' ? ('client_tool' as const) : ('approval' as const),
                toolCallId: typeof item.toolCallId === 'string' ? item.toolCallId : '',
                ...(typeof item.requestId === 'string' ? { requestId: item.requestId } : {}),
                ...(typeof item.approvalRequestId === 'string'
                  ? { approvalRequestId: item.approvalRequestId }
                  : {}),
                ...(approvalId ? { approvalId } : {}),
              };
            })
            .filter(item => Boolean(item.toolCallId));

          const isInterrupt = outcome.type === 'interrupt';
          const chargedMicro = isInterrupt ? undefined : receiptCharge(billing);
          const hasApprovalInterrupt = interruptItems.some(i => i.kind === 'approval');
          const status: AgentRunStatus = isInterrupt
            ? hasApprovalInterrupt || interruptItems.length === 0
              ? 'waiting_approval'
              : 'waiting_client'
            : 'completed';

          return {
            type: 'run_finished',
            runId: activeRunId,
            seq,
            status,
            totalSteps: Math.max(1, llmSteps.length),
            creditsUsed: chargedMicro === undefined ? undefined : chargedMicro / 1_000_000,
            traceId: activeRunId,
            usage,
            cacheHitRatePct,
            chargedMicro,
            ...(isInterrupt
              ? {
                  interrupt: {
                    kind:
                      hasApprovalInterrupt || interruptItems.length === 0
                        ? ('approval' as const)
                        : ('client_tool' as const),
                    ...(typeof outcome.runVersion === 'number'
                      ? { runVersion: outcome.runVersion }
                      : {}),
                    items: interruptItems,
                  },
                }
              : {}),
          };
        }

        case 'RUN_ERROR':
          return {
            type: 'run_error',
            runId: activeRunId,
            seq,
            code: typeof parsed.code === 'string' ? parsed.code : 'AGENT_RUN_ERROR',
            message: typeof parsed.message === 'string' ? parsed.message : 'Agent run failed',
            retryable: Boolean(parsed.retryable),
          };

        default:
          return null;
      }
    },
  };
}

/**
 * Same-origin BFF Agent API & AG-UI SSE Client.
 *
 * Security invariants:
 * - Always sends `credentials: 'include'` (HttpOnly `bb_sid` cookie);
 * - Attaches `X-BB-CSRF` header on all non-GET mutations from the `bb_csrf` cookie;
 * - Zero JWT storage or `Authorization: Bearer` headers in browser code;
 * - Tracks SSE `id:` and sends `Last-Event-ID` on reconnect while deduplicating processed `seq`.
 */
export class AgentApiClient {
  private readonly baseUrl: string;
  private readonly configuredProtocolMode: AgentBackendProtocolMode;
  private detectedProtocolMode?: 'native' | 'busbox-agent';
  private readonly runSessionIds = new Map<string, string>();
  private readonly interruptedRunsByRunId = new Map<
    string,
    {
      sessionId: string;
      runVersion?: number;
      items: BusboxAgentInterruptItem[];
      lastEventId?: string;
      highestSeq?: number;
    }
  >();
  private readonly approvalIdToInterruptedRunId = new Map<string, string>();
  private readonly localApprovalGrants = new Map<
    string,
    { approvalGrantId?: string; approverSubjectId?: string; requestId: string }
  >();
  private readonly collectedClientToolResults = new Map<
    string,
    Map<string, SubmitClientToolResultInput>
  >();
  private readonly customFetch?: typeof fetch;
  private readonly getCsrfToken: () => string | undefined;
  private readonly generateIdempotencyKey: () => string;
  private readonly defaultMaxReconnects: number;
  private readonly defaultReconnectDelayMs: number;

  constructor(options: AgentApiClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? '').replace(/\/+$/, '');
    this.configuredProtocolMode = options.protocolMode ?? 'native';
    if (this.configuredProtocolMode === 'native' || this.configuredProtocolMode === 'busbox-agent') {
      this.detectedProtocolMode = this.configuredProtocolMode;
    }
    this.customFetch = options.fetchImpl;
    this.getCsrfToken = options.getCsrfToken ?? (() => readCsrfCookie());
    this.generateIdempotencyKey = options.generateIdempotencyKey ?? defaultUuid;
    this.defaultMaxReconnects = options.maxReconnectAttempts ?? 3;
    this.defaultReconnectDelayMs = options.reconnectDelayMs ?? 250;
  }

  resetSession(): void {
    this.runSessionIds.clear();
    this.interruptedRunsByRunId.clear();
    this.approvalIdToInterruptedRunId.clear();
    this.localApprovalGrants.clear();
    this.collectedClientToolResults.clear();
    this.detectedProtocolMode = undefined;
  }

  private getFetch(): typeof fetch {
    return this.customFetch ?? globalThis.fetch.bind(globalThis);
  }

  private recordProtocolHint(res: Response, body?: unknown): void {
    if (this.configuredProtocolMode !== 'auto') return;
    const hdr = res.headers.get('x-bb-agent-backend')?.trim().toLowerCase();
    if (hdr === 'busbox-agent' || hdr === 'native') {
      this.detectedProtocolMode = hdr;
      return;
    }
    if (body && typeof body === 'object' && !Array.isArray(body)) {
      const rec = body as Record<string, unknown>;
      if (
        !('data' in rec) &&
        ('sessions' in rec || 'sessionId' in rec || 'session' in rec || 'profile' in rec)
      ) {
        this.detectedProtocolMode = 'busbox-agent';
      } else if ('data' in rec) {
        this.detectedProtocolMode = 'native';
      }
    }
  }

  async resolveProtocolMode(): Promise<'native' | 'busbox-agent'> {
    if (this.configuredProtocolMode !== 'auto') {
      return this.configuredProtocolMode;
    }
    if (this.detectedProtocolMode) {
      return this.detectedProtocolMode;
    }
    try {
      const res = await this.getFetch()(`${this.baseUrl}/api/v2/agent/profile`, {
        method: 'GET',
        credentials: 'include',
        headers: this.buildHeaders('GET'),
      });
      const hdr = res.headers.get('x-bb-agent-backend')?.trim().toLowerCase();
      if (hdr === 'busbox-agent' || hdr === 'native') {
        this.detectedProtocolMode = hdr;
        return hdr;
      }
      if (res.ok) {
        const json = (await res.json().catch(() => null)) as Record<string, unknown> | null;
        if (json && typeof json === 'object' && 'profile' in json) {
          this.detectedProtocolMode = 'busbox-agent';
          return 'busbox-agent';
        }
      }
    } catch {
      // Fallback safely to native mode if probe fails.
    }
    this.detectedProtocolMode = 'native';
    return 'native';
  }

  private buildHeaders(
    method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
    options?: {
      hasBody?: boolean;
      idempotencyKey?: string;
      accept?: string;
      extraHeaders?: Record<string, string>;
    },
  ): Record<string, string> {
    const headers: Record<string, string> = {
      Accept: options?.accept ?? 'application/json',
      ...(options?.extraHeaders ?? {}),
    };
    if (method !== 'GET') {
      if (options?.hasBody) {
        headers['Content-Type'] = 'application/json';
      }
      const csrf = this.getCsrfToken();
      if (csrf) {
        headers['X-BB-CSRF'] = csrf;
      }
    }
    if (options?.idempotencyKey) {
      headers['Idempotency-Key'] = options.idempotencyKey;
    }
    return headers;
  }

  private async requestRaw(
    method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
    path: string,
    options?: {
      query?: Record<string, string | number | boolean | undefined>;
      body?: Record<string, unknown>;
      idempotencyKey?: string;
      signal?: AbortSignal;
    },
  ): Promise<{ res: Response; json: unknown }> {
    const qs = new URLSearchParams();
    if (options?.query) {
      for (const [k, v] of Object.entries(options.query)) {
        if (v !== undefined && v !== '') {
          qs.set(k, String(v));
        }
      }
    }
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    const hasBody = method !== 'GET' && options?.body !== undefined;
    const res = await this.getFetch()(`${this.baseUrl}${path}${suffix}`, {
      method,
      credentials: 'include',
      headers: this.buildHeaders(method, {
        hasBody,
        idempotencyKey: options?.idempotencyKey,
      }),
      body: hasBody ? JSON.stringify(options?.body) : undefined,
      signal: options?.signal,
    });
    if (!res.ok) {
      this.recordProtocolHint(res);
      throw new BusboxApiError(res.status, await parseProblemOrFallback(res));
    }
    const json = (await res.json()) as unknown;
    this.recordProtocolHint(res, json);
    return { res, json };
  }

  private async requestJson<TData>(
    method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
    path: string,
    options?: {
      query?: Record<string, string | number | boolean | undefined>;
      body?: Record<string, unknown>;
      idempotencyKey?: string;
      signal?: AbortSignal;
    },
  ): Promise<ApiEnvelope<TData>> {
    const { json } = await this.requestRaw(method, path, options);
    return json as ApiEnvelope<TData>;
  }

  // ── Session CRUD (`/api/v2/agent/sessions`) ──────────────────────────────

  async listSessions(
    params?: {
      archived?: boolean;
      q?: string;
      sessionKind?: AgentSessionKind;
      limit?: number;
      cursor?: string;
    },
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<AgentSessionListResponse>> {
    const { res, json } = await this.requestRaw('GET', '/api/v2/agent/sessions', {
      query: {
        archived: params?.archived,
        q: params?.q?.trim() || undefined,
        sessionKind: params?.sessionKind,
        limit: params?.limit,
        cursor: params?.cursor,
      },
      signal,
    });
    const rec = json as Record<string, unknown>;
    if (rec && 'sessions' in rec && !('data' in rec)) {
      const items = Array.isArray(rec.sessions)
        ? rec.sessions.map(normalizeBusboxAgentSessionRecord)
        : [];
      return wrapSyntheticEnvelope({ items, totalCount: items.length, nextCursor: null }, res);
    }
    return json as ApiEnvelope<AgentSessionListResponse>;
  }

  async createSession(
    input: CreateAgentSessionInput = {},
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<AgentSessionRecord>> {
    const { res, json } = await this.requestRaw('POST', '/api/v2/agent/sessions', {
      body: {
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.sessionKind !== undefined ? { sessionKind: input.sessionKind } : {}),
        ...(input.lastRoute !== undefined ? { lastRoute: input.lastRoute } : {}),
      },
      idempotencyKey: this.generateIdempotencyKey(),
      signal,
    });
    const rec = json as Record<string, unknown>;
    if (rec && ('session' in rec || 'sessionId' in rec) && !('data' in rec)) {
      return wrapSyntheticEnvelope(
        normalizeBusboxAgentSessionRecord(rec.session ?? { id: rec.sessionId }),
        res,
      );
    }
    return json as ApiEnvelope<AgentSessionRecord>;
  }

  private cacheRunsFromBusboxSession(rec: Record<string, unknown>, fallbackSessionId?: string): void {
    const sess = rec.session && typeof rec.session === 'object' ? (rec.session as Record<string, unknown>) : undefined;
    const sid = typeof sess?.id === 'string' && sess.id ? sess.id : fallbackSessionId;
    if (!sid || !Array.isArray(rec.runs)) return;
    for (const r of rec.runs) {
      if (r && typeof r === 'object') {
        const rr = r as Record<string, unknown>;
        const rid = typeof rr.runId === 'string' ? rr.runId : typeof rr.id === 'string' ? rr.id : '';
        if (rid) {
          this.runSessionIds.set(rid, sid);
        }
      }
    }
  }

  private async resolveBusboxSessionIdForRun(
    runId: string,
    explicitSessionId?: string,
    signal?: AbortSignal,
  ): Promise<string | undefined> {
    if (explicitSessionId) {
      this.runSessionIds.set(runId, explicitSessionId);
      return explicitSessionId;
    }
    const cached = this.runSessionIds.get(runId);
    if (cached) return cached;

    const listRes = await this.listSessions({ limit: 50 }, signal);
    for (const sess of listRes.data.items) {
      await this.getSession(sess.id, signal);
      const found = this.runSessionIds.get(runId);
      if (found) return found;
    }
    return undefined;
  }

  async getSession(
    sessionId: string,
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<AgentSessionRecord>> {
    const { res, json } = await this.requestRaw(
      'GET',
      `/api/v2/agent/sessions/${encodeURIComponent(sessionId)}`,
      { signal },
    );
    const rec = json as Record<string, unknown>;
    if (rec && 'session' in rec && !('data' in rec)) {
      this.cacheRunsFromBusboxSession(rec, sessionId);
      return wrapSyntheticEnvelope(normalizeBusboxAgentSessionRecord(rec.session), res);
    }
    return json as ApiEnvelope<AgentSessionRecord>;
  }

  async updateSession(
    sessionId: string,
    input: UpdateAgentSessionInput,
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<AgentSessionRecord>> {
    const mode = await this.resolveProtocolMode();
    const isBusboxAgent = mode === 'busbox-agent';
    const body = isBusboxAgent
      ? {
          ...(input.title !== undefined ? { title: input.title } : {}),
          ...(input.pinned !== undefined ? { pinned: input.pinned } : {}),
          ...(input.archived !== undefined ? { archived: input.archived } : {}),
        }
      : {
          ...(input.baseRev !== undefined ? { baseRev: input.baseRev } : {}),
          ...(input.title !== undefined ? { title: input.title } : {}),
          ...(input.pinned !== undefined ? { pinned: input.pinned } : {}),
          ...(input.archived !== undefined ? { archived: input.archived } : {}),
          ...(input.lastRoute !== undefined ? { lastRoute: input.lastRoute } : {}),
        };
    if (isBusboxAgent && Object.keys(body).length === 0) {
      return this.getSession(sessionId, signal);
    }
    const { res, json } = await this.requestRaw(
      'PATCH',
      `/api/v2/agent/sessions/${encodeURIComponent(sessionId)}`,
      { body, signal },
    );
    const rec = json as Record<string, unknown>;
    if (rec && 'session' in rec && !('data' in rec)) {
      return wrapSyntheticEnvelope(normalizeBusboxAgentSessionRecord(rec.session), res);
    }
    return json as ApiEnvelope<AgentSessionRecord>;
  }

  async deleteSession(
    sessionId: string,
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<{ deleted: boolean; id: string }>> {
    const { res, json } = await this.requestRaw(
      'DELETE',
      `/api/v2/agent/sessions/${encodeURIComponent(sessionId)}`,
      { signal },
    );
    const rec = json as Record<string, unknown>;
    if (rec && !('data' in rec)) {
      return wrapSyntheticEnvelope(
        {
          deleted: rec.deleted !== false,
          id: typeof rec.sessionId === 'string' ? rec.sessionId : sessionId,
        },
        res,
      );
    }
    return json as ApiEnvelope<{ deleted: boolean; id: string }>;
  }

  async exportSessionMarkdown(
    sessionId: string,
    signal?: AbortSignal,
  ): Promise<AgentSessionExportResult> {
    const mode = await this.resolveProtocolMode();
    if (mode === 'busbox-agent') {
      const { json } = await this.requestRaw(
        'GET',
        `/api/v2/agent/sessions/${encodeURIComponent(sessionId)}/events`,
        { signal },
      );
      const rec = json as { events?: Array<{ seq?: number; eventType?: string; payload?: Record<string, unknown> }> };
      return {
        sessionId,
        filename: `busbox-agent-${sessionId}.md`,
        markdown: formatBusboxAgentEventsMarkdown(sessionId, rec.events ?? []),
      };
    }

    const res = await this.getFetch()(
      `${this.baseUrl}/api/v2/agent/sessions/${encodeURIComponent(sessionId)}/export?format=markdown`,
      {
        method: 'GET',
        credentials: 'include',
        headers: this.buildHeaders('GET', { accept: 'text/markdown, application/json' }),
        signal,
      },
    );
    if (!res.ok) {
      throw new BusboxApiError(res.status, await parseProblemOrFallback(res));
    }
    const contentType = res.headers.get('content-type') ?? '';
    if (contentType.includes('application/json')) {
      const env = (await res.json()) as ApiEnvelope<Partial<AgentSessionExportResult>>;
      return {
        sessionId,
        filename: env.data.filename ?? `busbox-agent-${sessionId}.md`,
        markdown: env.data.markdown ?? '',
      };
    }
    const markdown = await res.text();
    const disposition = res.headers.get('content-disposition') ?? '';
    const match = /filename="?([^";]+)"?/i.exec(disposition);
    return {
      sessionId,
      filename: match?.[1] ?? `busbox-agent-${sessionId}.md`,
      markdown,
    };
  }

  // ── Run Lifecycle & Client-Tool Callbacks (`/api/v2/agent/runs`) ─────────

  async startRun(
    input: StartAgentRunInput,
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<StartAgentRunResponse>> {
    const idempotencyKey = input.idempotencyKey ?? this.generateIdempotencyKey();
    const mode = await this.resolveProtocolMode();
    if (mode === 'busbox-agent') {
      const { res, json } = await this.requestRaw(
        'POST',
        `/api/v2/agent/sessions/${encodeURIComponent(input.sessionId)}/runs`,
        {
          body: {
            prompt: input.prompt,
            ...(input.pageContext?.route ? { route: input.pageContext.route } : {}),
            ...(input.pageContext
              ? { pageContext: toBusboxAgentPageContext(input.pageContext) }
              : {}),
            ...(input.extensionInputs ? { extensionInputs: input.extensionInputs } : {}),
          },
          idempotencyKey,
          signal,
        },
      );
      const rec = json as Record<string, unknown>;
      const runId = typeof rec.runId === 'string' ? rec.runId : '';
      const sessionId =
        typeof rec.sessionId === 'string' && rec.sessionId ? rec.sessionId : input.sessionId;
      if (runId) {
        this.runSessionIds.set(runId, sessionId);
      }
      return wrapSyntheticEnvelope<StartAgentRunResponse>(
        {
          runId,
          sessionId,
          status:
            rec.status === 'queued' || rec.status === 'running' ? rec.status : 'running',
          activeProfile:
            typeof rec.route === 'string' && rec.route
              ? rec.route
              : typeof rec.role === 'string'
                ? rec.role
                : undefined,
          traceId:
            typeof rec.traceId === 'string'
              ? rec.traceId
              : (res.headers.get('x-trace-id') ?? undefined),
        },
        res,
      );
    }

    return this.requestJson<StartAgentRunResponse>('POST', '/api/v2/agent/runs', {
      body: {
        sessionId: input.sessionId,
        prompt: input.prompt,
        ...(input.pageContext !== undefined ? { pageContext: input.pageContext } : {}),
        ...(input.attachments && input.attachments.length > 0
          ? { attachments: input.attachments }
          : {}),
        ...(input.maxSteps !== undefined ? { maxSteps: input.maxSteps } : {}),
      },
      idempotencyKey,
      signal,
    });
  }

  async getRun(
    runId: string,
    signal?: AbortSignal,
    sessionId?: string,
  ): Promise<ApiEnvelope<AgentRunRecord>> {
    const mode = await this.resolveProtocolMode();
    if (mode === 'busbox-agent') {
      const { res, json } = await this.requestRaw(
        'GET', `/api/v2/agent/runs/${encodeURIComponent(runId)}`, { signal },
      );
      const run = isPlainRecord(json) ? json.run : undefined;
      if (!isPlainRecord(run) || run.id !== runId || typeof run.sessionId !== 'string' ||
          !run.sessionId || (sessionId && sessionId !== run.sessionId)) {
        throw new Error('助手运行记录不匹配');
      }
      const terminal = run.status === 'completed' || run.status === 'failed' || run.status === 'cancelled';
      const chargedMicro = terminal ? receiptCharge(run.billing) : undefined;
      this.runSessionIds.set(runId, run.sessionId);
      return wrapSyntheticEnvelope<AgentRunRecord>({
        id: runId,
        sessionId: run.sessionId,
        tenantId: typeof run.tenantId === 'string' ? run.tenantId : '',
        initiatorSub: typeof run.subjectId === 'string' ? run.subjectId : '',
        actSub: null,
        status: (run.status === 'interrupted' ? 'waiting_approval' : run.status) as AgentRunStatus,
        pageContext: { route: typeof run.route === 'string' ? run.route : '/overview', track: { kind: 'live' } },
        activeProfile: typeof run.route === 'string' ? run.route : 'general',
        stepCount: 0,
        maxSteps: 8,
        creditsUsed: chargedMicro === undefined ? undefined : chargedMicro / 1_000_000,
        chargedMicro,
        traceId: typeof run.traceId === 'string' ? run.traceId : runId,
        pendingApprovalId: null,
        createdAt: typeof run.createdAt === 'string' ? run.createdAt : '',
        finishedAt: typeof run.endedAt === 'string' ? run.endedAt : null,
      }, res);
    }
    return this.requestJson<AgentRunRecord>(
      'GET',
      `/api/v2/agent/runs/${encodeURIComponent(runId)}`,
      { signal },
    );
  }

  async cancelRun(
    runId: string,
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<CancelAgentRunResponse>> {
    const { res, json } = await this.requestRaw(
      'POST',
      `/api/v2/agent/runs/${encodeURIComponent(runId)}/cancel`,
      {
        body: {},
        idempotencyKey: this.generateIdempotencyKey(),
        signal,
      },
    );
    const rec = json as Record<string, unknown>;
    if (rec && !('data' in rec)) {
      return wrapSyntheticEnvelope(
        {
          runId: typeof rec.runId === 'string' ? rec.runId : runId,
          status: (typeof rec.status === 'string' ? rec.status : 'cancelled') as CancelAgentRunResponse['status'],
          cancelled: rec.ok === true || rec.cancelled === true,
        },
        res,
      );
    }
    return json as ApiEnvelope<CancelAgentRunResponse>;
  }

  async steerRun(
    runId: string,
    instruction: string,
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<{ ok: boolean; steerId?: number; runId: string; sessionId?: string }>> {
    const { res, json } = await this.requestRaw(
      'POST',
      `/api/v2/agent/runs/${encodeURIComponent(runId)}/steer`,
      {
        body: { instruction },
        idempotencyKey: this.generateIdempotencyKey(),
        signal,
      },
    );
    const rec = json as Record<string, unknown>;
    if (rec && !('data' in rec)) {
      return wrapSyntheticEnvelope(
        {
          ok: rec.ok !== false,
          ...(typeof rec.steerId === 'number' ? { steerId: rec.steerId } : {}),
          runId: typeof rec.runId === 'string' ? rec.runId : runId,
          ...(typeof rec.sessionId === 'string' ? { sessionId: rec.sessionId } : {}),
        },
        res,
      );
    }
    return json as ApiEnvelope<{ ok: boolean; steerId?: number; runId: string; sessionId?: string }>;
  }

  hasPendingClientToolInterrupt(runId: string): boolean {
    const entry = this.interruptedRunsByRunId.get(runId);
    return Boolean(entry?.items.some(item => item.kind === 'client_tool'));
  }

  hasPendingApprovalInterrupt(approvalId: string, runId?: string): boolean {
    const targetRunId = runId ?? this.approvalIdToInterruptedRunId.get(approvalId);
    if (!targetRunId) return false;
    const entry = this.interruptedRunsByRunId.get(targetRunId);
    if (!entry) return false;
    return entry.items.some(
      item =>
        item.kind === 'approval' &&
        (item.approvalId === approvalId ||
          item.approvalRequestId === approvalId ||
          item.requestId === approvalId),
    );
  }

  async resumeInterruptedClientTools(
    runId: string,
    signal?: AbortSignal,
  ): Promise<{ runId: string; sessionId: string } | null> {
    const entry = this.interruptedRunsByRunId.get(runId);
    if (!entry) return null;
    const clientItems = entry.items.filter(item => item.kind === 'client_tool');
    if (clientItems.length === 0) return null;
    const sessionId =
      entry.sessionId || (await this.resolveBusboxSessionIdForRun(runId, undefined, signal));
    if (!sessionId) return null;

    const outcomes = this.collectedClientToolResults.get(runId);
    const results = clientItems.map(item => {
      const submitted = outcomes?.get(item.toolCallId);
      const ok = submitted ? submitted.ok : true;
      const content =
        submitted?.errorMessage ??
        (submitted?.output !== undefined
          ? typeof submitted.output === 'string'
            ? submitted.output
            : JSON.stringify(submitted.output)
          : undefined);
      return {
        kind: 'client_tool' as const,
        toolCallId: item.toolCallId,
        ...(item.requestId ? { requestId: item.requestId } : {}),
        status: (ok ? 'applied' : 'failed') as 'applied' | 'failed',
        ...(content !== undefined ? { content } : {}),
        ...(submitted?.output !== undefined ? { data: submitted.output } : {}),
      };
    });

    this.interruptedRunsByRunId.delete(runId);
    this.collectedClientToolResults.delete(runId);

    const { json } = await this.requestRaw(
      'POST',
      `/api/v2/agent/sessions/${encodeURIComponent(sessionId)}/runs`,
      {
        body: {
          resume: {
            runId,
            ...(entry.runVersion !== undefined ? { expectedVersion: entry.runVersion } : {}),
            results,
          },
        },
        idempotencyKey: this.generateIdempotencyKey(),
        signal,
      },
    );
    const rec = json as Record<string, unknown>;
    return {
      runId: typeof rec.runId === 'string' ? rec.runId : runId,
      sessionId: typeof rec.sessionId === 'string' ? rec.sessionId : sessionId,
    };
  }

  private async recoverInterruptedRunFromServer(
    approvalId: string,
    options?: { runId?: string; sessionId?: string; signal?: AbortSignal },
  ): Promise<{
    runId: string;
    sessionId: string;
    runVersion?: number;
    items: BusboxAgentInterruptItem[];
    lastEventId?: string;
    highestSeq?: number;
  } | null> {
    const mode = await this.resolveProtocolMode();
    if (mode !== 'busbox-agent') return null;
    const runId = options?.runId ?? this.approvalIdToInterruptedRunId.get(approvalId);
    if (!runId) return null;

    let sessionId = options?.sessionId ?? this.runSessionIds.get(runId);
    let runVersion: number | undefined;
    try {
      const { json } = await this.requestRaw('GET', `/api/v2/agent/runs/${encodeURIComponent(runId)}`, {
        signal: options?.signal,
      });
      const rec = json as { run?: { sessionId?: string; version?: number; status?: string } };
      if (rec?.run) {
        if (!sessionId && typeof rec.run.sessionId === 'string') {
          sessionId = rec.run.sessionId;
        }
        if (typeof rec.run.version === 'number') {
          runVersion = rec.run.version;
        }
        if (rec.run.status && rec.run.status !== 'interrupted') {
          return null;
        }
      }
    } catch {
      // Fall back to session events query if run metadata lookup fails.
    }

    if (!sessionId) return null;
    try {
      const { json } = await this.requestRaw(
        'GET',
        `/api/v2/agent/sessions/${encodeURIComponent(sessionId)}/events?runId=${encodeURIComponent(runId)}&limit=500`,
        { signal: options?.signal },
      );
      const eventsRec = json as {
        events?: Array<{ seq?: number; eventType?: string; payload?: Record<string, unknown> }>;
      };
      const events = Array.isArray(eventsRec?.events) ? eventsRec.events : [];
      const highestSeq = events.reduce((max, ev) => (typeof ev.seq === 'number' && ev.seq > max ? ev.seq : max), -1);
      const finishedInterrupt = [...events].reverse().find(ev => ev.eventType === 'RUN_FINISHED');
      if (!finishedInterrupt?.payload) return null;
      const { outcome } = finishedFields(finishedInterrupt.payload);
      if (outcome.type !== 'interrupt') return null;
      const rawInterrupts = Array.isArray(outcome?.interrupts) ? outcome.interrupts : [];
      const items: BusboxAgentInterruptItem[] = rawInterrupts
        .filter(isPlainRecord)
        .map(item => {
          const ext = isPlainRecord(item.externalApproval) ? item.externalApproval : {};
          const itemApprovalId =
            (typeof ext.approvalId === 'string' && ext.approvalId.trim()) ||
            (typeof item.approvalRequestId === 'string' && item.approvalRequestId.trim()) ||
            undefined;
          return {
            kind: item.kind === 'client_tool' ? ('client_tool' as const) : ('approval' as const),
            toolCallId: typeof item.toolCallId === 'string' ? item.toolCallId : '',
            ...(typeof item.requestId === 'string' ? { requestId: item.requestId } : {}),
            ...(typeof item.approvalRequestId === 'string'
              ? { approvalRequestId: item.approvalRequestId }
              : {}),
            ...(itemApprovalId ? { approvalId: itemApprovalId } : {}),
          };
        })
        .filter(item => Boolean(item.toolCallId));
      if (items.length === 0) return null;
      return {
        runId,
        sessionId,
        runVersion: typeof outcome?.runVersion === 'number' ? outcome.runVersion : runVersion,
        items,
        ...(highestSeq >= 0 ? { lastEventId: String(highestSeq), highestSeq } : {}),
      };
    } catch {
      return null;
    }
  }

  async resumeInterruptedApproval(
    approvalId: string,
    decision: 'approve' | 'deny',
    options?: { runId?: string; sessionId?: string; reason?: string; signal?: AbortSignal },
  ): Promise<{ runId: string; sessionId: string; lastEventId?: string; highestSeq?: number } | null> {
    let targetRunId = options?.runId ?? this.approvalIdToInterruptedRunId.get(approvalId);
    let entry = targetRunId ? this.interruptedRunsByRunId.get(targetRunId) : undefined;
    if (!targetRunId || !entry) {
      const recovered = await this.recoverInterruptedRunFromServer(approvalId, {
        runId: targetRunId,
        sessionId: options?.sessionId,
        signal: options?.signal,
      });
      if (!recovered) return null;
      targetRunId = recovered.runId;
      entry = {
        sessionId: recovered.sessionId,
        ...(recovered.runVersion !== undefined ? { runVersion: recovered.runVersion } : {}),
        items: recovered.items,
        ...(recovered.lastEventId !== undefined ? { lastEventId: recovered.lastEventId } : {}),
        ...(recovered.highestSeq !== undefined ? { highestSeq: recovered.highestSeq } : {}),
      };
    }

    const approvalItems = entry.items.filter(item => item.kind === 'approval');
    const matchedItem =
      approvalItems.find(
        item =>
          item.approvalId === approvalId ||
          item.approvalRequestId === approvalId ||
          item.requestId === approvalId,
      ) ?? (approvalItems.length === 1 ? approvalItems[0] : undefined);
    if (!matchedItem) return null;

    const sessionId =
      options?.sessionId ||
      entry.sessionId ||
      (await this.resolveBusboxSessionIdForRun(targetRunId, undefined, options?.signal));
    if (!sessionId) return null;

    this.interruptedRunsByRunId.delete(targetRunId);
    for (const item of approvalItems) {
      for (const k of [item.approvalId, item.approvalRequestId, item.requestId]) {
        if (k) this.approvalIdToInterruptedRunId.delete(k);
      }
    }
    this.approvalIdToInterruptedRunId.delete(approvalId);

    const { json } = await this.requestRaw(
      'POST',
      `/api/v2/agent/sessions/${encodeURIComponent(sessionId)}/runs`,
      {
        body: {
          resume: {
            runId: targetRunId,
            ...(entry.runVersion !== undefined ? { expectedVersion: entry.runVersion } : {}),
            results: [
              {
                kind: 'approval',
                toolCallId: matchedItem.toolCallId,
                ...(matchedItem.requestId ? { requestId: matchedItem.requestId } : {}),
                decision,
                ...(() => {
                  const localGrant =
                    this.localApprovalGrants.get(approvalId) ??
                    (matchedItem.requestId
                      ? this.localApprovalGrants.get(matchedItem.requestId)
                      : undefined);
                  if (localGrant) {
                    return {
                      ...(localGrant.approvalGrantId
                        ? { approvalGrantId: localGrant.approvalGrantId }
                        : {}),
                      ...(localGrant.approverSubjectId
                        ? { approvedBy: localGrant.approverSubjectId }
                        : {}),
                    };
                  }
                  return decision === 'approve' ? { externalApprovalId: approvalId } : {};
                })(),
                ...(options?.reason ? { reason: options.reason } : {}),
              },
            ],
          },
        },
        idempotencyKey: this.generateIdempotencyKey(),
        signal: options?.signal,
      },
    );
    const rec = json as Record<string, unknown>;
    return {
      runId: typeof rec.runId === 'string' ? rec.runId : targetRunId,
      sessionId: typeof rec.sessionId === 'string' ? rec.sessionId : sessionId,
      ...(entry.lastEventId !== undefined ? { lastEventId: entry.lastEventId } : {}),
      ...(entry.highestSeq !== undefined ? { highestSeq: entry.highestSeq } : {}),
    };
  }

  async submitClientToolResult(
    runId: string,
    callId: string,
    input: SubmitClientToolResultInput,
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<SubmitClientToolResultResponse>> {
    const mode = await this.resolveProtocolMode();
    let perRun = this.collectedClientToolResults.get(runId);
    if (!perRun) {
      perRun = new Map();
      this.collectedClientToolResults.set(runId, perRun);
    }
    perRun.set(callId, input);

    if (mode === 'busbox-agent') {
      const content =
        input.errorMessage ??
        (input.output !== undefined
          ? typeof input.output === 'string'
            ? input.output
            : JSON.stringify(input.output)
          : undefined);
      const { res, json } = await this.requestRaw(
        'POST',
        `/api/v2/agent/runs/${encodeURIComponent(runId)}/client-tools/${encodeURIComponent(callId)}`,
        {
          body: {
            status: input.ok ? 'applied' : 'failed',
            ...(content !== undefined ? { content } : {}),
            ...(input.output !== undefined ? { data: input.output } : {}),
          },
          idempotencyKey: this.generateIdempotencyKey(),
          signal,
        },
      );
      const rec = json as Record<string, unknown>;
      if (rec && !('data' in rec)) {
        return wrapSyntheticEnvelope(
          {
            runId: typeof rec.runId === 'string' ? rec.runId : runId,
            callId: typeof rec.toolCallId === 'string' ? rec.toolCallId : callId,
            accepted: rec.ok !== false,
          },
          res,
        );
      }
      return json as ApiEnvelope<SubmitClientToolResultResponse>;
    }

    return this.requestJson<SubmitClientToolResultResponse>(
      'POST',
      `/api/v2/agent/runs/${encodeURIComponent(runId)}/client-tools/${encodeURIComponent(callId)}`,
      {
        body: {
          ok: input.ok,
          ...(input.output !== undefined ? { output: input.output } : {}),
          ...(input.errorMessage !== undefined ? { errorMessage: input.errorMessage } : {}),
        },
        idempotencyKey: this.generateIdempotencyKey(),
        signal,
      },
    );
  }

  // ── Session Files (`plugin-session-files`), Knowledge & Local Approvals ────

  async uploadSessionFile(
    sessionId: string,
    file: File,
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<SessionFileUploadResult>> {
    const form = new FormData();
    form.append('file', file, file.name);
    const res = await this.getFetch()(
      `${this.baseUrl}/api/v2/agent/sessions/${encodeURIComponent(sessionId)}/files`,
      {
        method: 'POST',
        credentials: 'include',
        headers: this.buildHeaders('POST', { hasBody: false }),
        body: form,
        signal,
      },
    );
    if (!res.ok) {
      throw new BusboxApiError(res.status, await parseProblemOrFallback(res));
    }
    const json = (await res.json()) as SessionFileUploadResult | ApiEnvelope<SessionFileUploadResult>;
    if (json && typeof json === 'object' && 'data' in json && json.data) {
      return json as ApiEnvelope<SessionFileUploadResult>;
    }
    return wrapSyntheticEnvelope(json as SessionFileUploadResult, res);
  }

  getSessionFileDownloadUrl(sessionId: string, fileId: string, revisionNo?: number): string {
    const base = `${this.baseUrl}/api/v2/agent/sessions/${encodeURIComponent(sessionId)}/files/${encodeURIComponent(fileId)}/download`;
    return revisionNo !== undefined ? `${base}?revisionNo=${encodeURIComponent(String(revisionNo))}` : base;
  }

  async rollbackSessionFile(
    sessionId: string,
    fileId: string,
    targetRevisionNo: number,
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<SessionFileRollbackResult>> {
    const { res, json } = await this.requestRaw(
      'POST',
      `/api/v2/agent/sessions/${encodeURIComponent(sessionId)}/files/${encodeURIComponent(fileId)}/rollback`,
      {
        body: { targetRevisionNo },
        idempotencyKey: this.generateIdempotencyKey(),
        signal,
      },
    );
    return wrapSyntheticEnvelope(json as SessionFileRollbackResult, res);
  }

  async verifyKnowledgeCitation(
    citationId: string,
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<{ citation: KnowledgeVerifiedCitation }>> {
    const { res, json } = await this.requestRaw(
      'GET',
      `/api/v2/agent/knowledge/citations/${encodeURIComponent(citationId)}`,
      { signal },
    );
    return wrapSyntheticEnvelope(json as { citation: KnowledgeVerifiedCitation }, res);
  }

  async decideLocalRunApproval(
    runId: string,
    requestId: string,
    decision: 'approve' | 'deny',
    options?: {
      sessionId?: string;
      toolCallId?: string;
      reason?: string;
      resume?: boolean;
      signal?: AbortSignal;
    },
  ): Promise<{
    ok: boolean;
    decision: 'approve' | 'deny';
    approvalGrantId?: string;
    approverSubjectId?: string;
  }> {
    const { json } = await this.requestRaw(
      'POST',
      `/api/v2/agent/runs/${encodeURIComponent(runId)}/approvals/${encodeURIComponent(requestId)}/decision`,
      {
        body: {
          decision,
          ...(options?.reason ? { reason: options.reason } : {}),
        },
        idempotencyKey: this.generateIdempotencyKey(),
        signal: options?.signal,
      },
    );
    const rec = json as {
      ok?: boolean;
      approvalGrantId?: string;
      approverSubjectId?: string;
    };
    const grant = {
      requestId,
      ...(typeof rec?.approvalGrantId === 'string'
        ? { approvalGrantId: rec.approvalGrantId }
        : {}),
      ...(typeof rec?.approverSubjectId === 'string'
        ? { approverSubjectId: rec.approverSubjectId }
        : {}),
    };
    this.localApprovalGrants.set(requestId, grant);
    if (options?.resume !== false && options?.sessionId && options?.toolCallId) {
      await this.requestRaw(
        'POST',
        `/api/v2/agent/sessions/${encodeURIComponent(options.sessionId)}/runs`,
        {
          body: {
            deferredMode: 'interrupt',
            resume: {
              runId,
              results: [
                {
                  kind: 'approval',
                  toolCallId: options.toolCallId,
                  requestId,
                  decision,
                  ...(grant.approvalGrantId ? { approvalGrantId: grant.approvalGrantId } : {}),
                  ...(grant.approverSubjectId ? { approvedBy: grant.approverSubjectId } : {}),
                  ...(options.reason ? { reason: options.reason } : {}),
                },
              ],
            },
          },
          idempotencyKey: this.generateIdempotencyKey(),
          signal: options?.signal,
        },
      );
    }
    return {
      ok: rec?.ok !== false,
      decision,
      ...(grant.approvalGrantId ? { approvalGrantId: grant.approvalGrantId } : {}),
      ...(grant.approverSubjectId ? { approverSubjectId: grant.approverSubjectId } : {}),
    };
  }

  // ── Inline M8 Approval Helpers (aligned with bb-api `ApprovalBroker`) ────

  decideApproval(
    approvalId: string,
    input: AgentDecideApprovalInput,
    idempotencyKey?: string,
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<AgentDecideApprovalResult>> {
    const domainDigest = input.domainDigest ?? input.expectedDomainDigest;
    const normalizedDecision = input.decision === 'reject' ? 'deny' : input.decision;
    return this.requestJson<AgentDecideApprovalResult>(
      'POST',
      `/api/v2/governance/approvals/${encodeURIComponent(approvalId)}/decision`,
      {
        body: {
          decision: normalizedDecision,
          ...(input.baseRev !== undefined ? { baseRev: input.baseRev } : {}),
          ...(domainDigest !== undefined ? { domainDigest } : {}),
          ...(input.reason !== undefined ? { reason: input.reason } : {}),
        },
        idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
        signal,
      },
    );
  }

  async reprepareApproval(
    approvalId: string,
    input: AgentReprepareApprovalInput = {},
    idempotencyKey?: string,
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<AgentReprepareApprovalResult>> {
    const res = await this.requestJson<AgentReprepareApprovalResult>(
      'POST',
      `/api/v2/governance/approvals/${encodeURIComponent(approvalId)}/reprepare`,
      {
        body: {
          ...(input.baseRev !== undefined ? { baseRev: input.baseRev } : {}),
          ...(input.targetBaseRev !== undefined ? { targetBaseRev: input.targetBaseRev } : {}),
          ...(input.targetTrack !== undefined ? { targetTrack: input.targetTrack } : {}),
          ...(input.body !== undefined ? { body: input.body } : {}),
          ...(input.reason !== undefined ? { reason: input.reason } : {}),
        },
        idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
        signal,
      },
    );
    const nextItem = res.data?.item ?? res.data?.newApproval;
    const inheritedRunId = nextItem?.runId ?? this.approvalIdToInterruptedRunId.get(approvalId);
    if (nextItem?.id && inheritedRunId) {
      this.approvalIdToInterruptedRunId.set(nextItem.id, inheritedRunId);
    }
    return res;
  }

  // ── #13 `m1_sandbox_extract` & Staging / DataIO Pipeline Helpers ─────────

  async uploadStagingFile(
    file: File,
    options?: { expectedSha256?: string; signal?: AbortSignal },
  ): Promise<ApiEnvelope<StagedUploadResult>> {
    const contentBase64 = await fileToBase64(file);
    return this.requestJson<StagedUploadResult>('POST', '/api/v2/uploads/staging', {
      body: {
        fileName: file.name,
        mimeType: file.type || undefined,
        contentBase64,
        ...(options?.expectedSha256 ? { expectedSha256: options.expectedSha256 } : {}),
      },
      signal: options?.signal,
    });
  }

  extractTable(
    input: SandboxExtractTableInput,
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<SandboxExtractJobRecord>> {
    return this.requestJson<SandboxExtractJobRecord>('POST', '/api/v2/sandbox/extract-table', {
      body: {
        stagedResourceId: input.stagedResourceId,
        ...(input.dataset !== undefined ? { dataset: input.dataset } : {}),
        ...(input.sheetName ? { sheetName: input.sheetName } : {}),
        ...(input.headerRowHint !== undefined ? { headerRowHint: input.headerRowHint } : {}),
      },
      idempotencyKey: this.generateIdempotencyKey(),
      signal,
    });
  }

  extractDocument(
    input: SandboxExtractDocumentInput,
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<SandboxExtractJobRecord>> {
    return this.requestJson<SandboxExtractJobRecord>('POST', '/api/v2/sandbox/extract-document', {
      body: {
        stagedResourceId: input.stagedResourceId,
        ...(input.dataset !== undefined ? { dataset: input.dataset } : {}),
        ...(input.scanOcrMode !== undefined ? { scanOcrMode: input.scanOcrMode } : {}),
        ...(input.promptHint ? { promptHint: input.promptHint } : {}),
        ...(input.maxPages !== undefined ? { maxPages: input.maxPages } : {}),
      },
      idempotencyKey: this.generateIdempotencyKey(),
      signal,
    });
  }

  getSandboxJob(
    jobId: string,
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<SandboxExtractJobRecord>> {
    return this.requestJson<SandboxExtractJobRecord>(
      'GET',
      `/api/v2/sandbox/jobs/${encodeURIComponent(jobId)}`,
      { signal },
    );
  }

  previewDataImport(
    input: AgentDataImportPreviewInput,
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<ImportPreviewResponse>> {
    return this.requestJson<ImportPreviewResponse>('POST', '/api/v2/data-io/import/preview', {
      body: {
        dataset: input.dataset,
        ...(input.datasets && input.datasets.length > 0 ? { datasets: input.datasets } : {}),
        stagedResourceId: input.stagedResourceId,
        track: input.track,
        ...(input.sheetName ? { sheetName: input.sheetName } : {}),
        ...(input.sheetNames && input.sheetNames.length > 0
          ? { sheetNames: input.sheetNames }
          : {}),
        ...(input.columnMapping ? { columnMapping: input.columnMapping } : {}),
        ...(input.defaultCrs ? { defaultCrs: input.defaultCrs } : {}),
      },
      signal,
    });
  }

  commitDataImport(
    input: AgentDataImportCommitInput,
    idempotencyKey?: string,
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<ImportCommitReceipt>> {
    return this.requestJson<ImportCommitReceipt>('POST', '/api/v2/data-io/import/commit', {
      body: {
        dataset: input.dataset,
        ...(input.datasets && input.datasets.length > 0 ? { datasets: input.datasets } : {}),
        previewId: input.previewId,
        importDigest: input.importDigest,
        ...(input.fileSha256 ? { fileSha256: input.fileSha256 } : {}),
        baseRev: input.baseRev,
        track: input.track,
      },
      idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
      signal,
    });
  }

  // ── AG-UI ReadableStream SSE Client with `Last-Event-ID` Resume ──────────

  async streamRunEvents(
    runId: string,
    options: StreamRunEventsOptions,
  ): Promise<StreamRunEventsResult> {
    const maxReconnects = options.maxReconnectAttempts ?? this.defaultMaxReconnects;
    let delayMs = options.reconnectDelayMs ?? this.defaultReconnectDelayMs;
    let lastEventId = options.lastEventId;
    let highestSeq =
      options.initialHighestSeq ??
      parseNumericSeq(options.lastEventId) ??
      -1;
    let reconnectCount = 0;
    let terminatedByEvent = false;
    let lastRunFinishedStatus: AgentRunStatus | undefined;
    const seenEventIds = new Set<string>();
    if (lastEventId) {
      seenEventIds.add(lastEventId);
    }

    const mode = await this.resolveProtocolMode();
    const knownSessionId =
      mode === 'busbox-agent'
        ? await this.resolveBusboxSessionIdForRun(runId, options.sessionId, options.signal)
        : options.sessionId;
    const endpoint =
      mode === 'busbox-agent' && knownSessionId
        ? `${this.baseUrl}/api/v2/agent/sessions/${encodeURIComponent(knownSessionId)}/runs/${encodeURIComponent(runId)}/stream`
        : `${this.baseUrl}/api/v2/agent/runs/${encodeURIComponent(runId)}/events`;
    const busboxTranslator =
      mode === 'busbox-agent' ? createBusboxAgentFrameTranslator(runId) : null;

    while (!terminatedByEvent && !options.signal?.aborted) {
      const extraHeaders: Record<string, string> = {};
      if (lastEventId !== undefined && lastEventId !== '') {
        extraHeaders['Last-Event-ID'] = lastEventId;
      }

      let res: Response;
      try {
        res = await this.getFetch()(endpoint, {
          method: 'GET',
          credentials: 'include',
          headers: this.buildHeaders('GET', {
            accept: 'text/event-stream',
            extraHeaders,
          }),
          signal: options.signal,
        });
      } catch (err) {
        if (options.signal?.aborted) {
          return {
            lastEventId,
            highestSeq,
            reconnectCount,
            terminatedByEvent: false,
            aborted: true,
          };
        }
        if (reconnectCount >= maxReconnects) {
          throw err;
        }
        reconnectCount += 1;
        options.onReconnect?.({
          attempt: reconnectCount,
          lastEventId,
          reason: err instanceof Error ? err.message : 'network_error',
        });
        await sleep(delayMs, options.signal);
        continue;
      }

      if (!res.ok) {
        const problem = await parseProblemOrFallback(res);
        if (isRetryableHttpStatus(res.status) && reconnectCount < maxReconnects) {
          reconnectCount += 1;
          options.onReconnect?.({
            attempt: reconnectCount,
            lastEventId,
            reason: `http_${res.status}`,
          });
          await sleep(delayMs, options.signal);
          continue;
        }
        throw new BusboxApiError(res.status, problem);
      }

      const parser = createSseFrameParser(frame => {
        if (frame.retryMs !== undefined) {
          delayMs = frame.retryMs;
        }
        const frameSeq = parseNumericSeq(frame.id) ?? 0;
        const event = busboxTranslator
          ? busboxTranslator.translate(frame, frameSeq)
          : parseAgUiSseFrame(frame);
        if (!event) {
          if (frameSeq > highestSeq) {
            highestSeq = frameSeq;
          }
          if (frame.id !== undefined && frame.id !== '') {
            lastEventId = frame.id;
            seenEventIds.add(frame.id);
          }
          return;
        }

        const effectiveEventId = frame.id ?? (event.seq > 0 ? String(event.seq) : undefined);

        // Strict sequence & event-id deduplication across reconnect replays:
        if (typeof event.seq === 'number' && event.seq > 0 && event.seq <= highestSeq) {
          return;
        }
        if (
          typeof event.seq === 'number' &&
          event.seq === 0 &&
          effectiveEventId &&
          seenEventIds.has(effectiveEventId)
        ) {
          return;
        }

        if (typeof event.seq === 'number' && event.seq > highestSeq) {
          highestSeq = event.seq;
        }
        if (effectiveEventId) {
          lastEventId = effectiveEventId;
          seenEventIds.add(effectiveEventId);
        }

        if (event.type === 'approval_card') {
          this.approvalIdToInterruptedRunId.set(event.approvalId, event.runId);
          if (event.requestId) {
            this.approvalIdToInterruptedRunId.set(event.requestId, event.runId);
          }
        }
        if (event.type === 'run_finished' && event.interrupt) {
          this.interruptedRunsByRunId.set(event.runId, {
            sessionId: knownSessionId ?? '',
            ...(event.interrupt.runVersion !== undefined
              ? { runVersion: event.interrupt.runVersion }
              : {}),
            items: event.interrupt.items,
            ...(lastEventId !== undefined ? { lastEventId } : {}),
            ...(highestSeq >= 0 ? { highestSeq } : {}),
          });
          for (const item of event.interrupt.items) {
            if (item.kind === 'approval') {
              for (const k of [item.approvalId, item.approvalRequestId, item.requestId]) {
                if (k) this.approvalIdToInterruptedRunId.set(k, event.runId);
              }
            }
          }
        }

        options.onEvent(event, { lastEventId, rawFrame: frame });

        if (event.type === 'run_finished') {
          terminatedByEvent = true;
          lastRunFinishedStatus = event.status;
        } else if (event.type === 'run_error' && !event.retryable) {
          terminatedByEvent = true;
        }
      });

      try {
        if (res.body && typeof res.body.getReader === 'function') {
          const reader = res.body.getReader();
          const decoder = new TextDecoder('utf-8');
          try {
            while (!terminatedByEvent && !options.signal?.aborted) {
              const { value, done } = await reader.read();
              if (done) {
                const tail = decoder.decode();
                if (tail) parser.push(tail);
                break;
              }
              if (value) {
                parser.push(decoder.decode(value, { stream: true }));
              }
            }
          } finally {
            try {
              reader.releaseLock();
            } catch {
              // Ignore releaseLock errors on cancelled readers.
            }
          }
        } else {
          const text = await res.text();
          parser.push(text);
        }
        parser.flush();
      } catch (err) {
        if (options.signal?.aborted) {
          return {
            lastEventId,
            highestSeq,
            reconnectCount,
            terminatedByEvent,
            aborted: true,
          };
        }
        if (reconnectCount >= maxReconnects) {
          throw err;
        }
        reconnectCount += 1;
        options.onReconnect?.({
          attempt: reconnectCount,
          lastEventId,
          reason: err instanceof Error ? err.message : 'stream_interrupted',
        });
        await sleep(delayMs, options.signal);
        continue;
      }

      if (terminatedByEvent || options.signal?.aborted) {
        break;
      }

      if (reconnectCount >= maxReconnects) {
        break;
      }
      reconnectCount += 1;
      options.onReconnect?.({
        attempt: reconnectCount,
        lastEventId,
        reason: 'eof_before_terminal_event',
      });
      await sleep(delayMs, options.signal);
    }

    return {
      lastEventId,
      highestSeq,
      reconnectCount,
      terminatedByEvent,
      aborted: Boolean(options.signal?.aborted),
      ...(lastRunFinishedStatus ? { lastRunFinishedStatus } : {}),
    };
  }
}

export const defaultAgentClient = new AgentApiClient({ protocolMode: 'auto' });

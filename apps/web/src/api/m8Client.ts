import {
  BusboxApiError,
  type ApiEnvelope,
  type ApiProblem,
  type AuthorizationDetailsTemplate,
  type TrackRef,
} from '@hbads-busbox/api-client';
import { readCsrfCookie } from './cookies';
import type { IdentityAgentsResponse, IdentityEntitlementsResponse } from './m7Types';
import type {
  AgentTenantPolicyView,
  ApprovalDetailResponse,
  ApprovalReadonlyPreviewResponse,
  ApprovalTicketListFilter,
  ApprovalTicketListResponse,
  EvalRunListResponse,
  GovernanceDecideApprovalInput,
  GovernanceDecideApprovalResult,
  GovernanceReprepareApprovalInput,
  GovernanceReprepareApprovalResult,
  McpExtractedApproval,
  McpJsonRpcRequest,
  McpJsonRpcResponse,
  McpSandboxCallResult,
  OAuthProtectedResourceMetadata,
  UpdateAgentPolicyInput,
} from './m8Types';

export interface M8GovernanceClientOptions {
  baseUrl?: string;
  fetchImpl?: typeof fetch;
  getCsrfToken?: () => string | undefined;
  generateIdempotencyKey?: () => string;
}

export interface McpJsonRpcCallOptions {
  anonymous?: boolean;
  sandboxClientId?: string;
  /** Optional ephemeral in-memory Bearer token pasted by admin for live MCP testing; never persisted. */
  bearerToken?: string;
  signal?: AbortSignal;
}

function defaultUuid(): string {
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  const hex = () => Math.floor(Math.random() * 0x10000).toString(16).padStart(4, '0');
  return `${hex()}${hex()}-${hex()}-4${hex().slice(1)}-8${hex().slice(1)}-${hex()}${hex()}${hex()}`;
}

async function parseProblemOrFallback(res: Response): Promise<ApiProblem> {
  try {
    const json = (await res.json()) as unknown;
    if (json && typeof json === 'object' && 'code' in json && 'message' in json) {
      return json as ApiProblem;
    }
  } catch {
    // Fall back to synthetic ApiProblem below.
  }
  return {
    code: `HTTP_${res.status}`,
    message: res.statusText || `Request failed with status ${res.status}`,
    requestId: res.headers.get('x-request-id') ?? '',
    traceId: res.headers.get('x-trace-id') ?? '',
  };
}

function parseTrackRef(raw: unknown): TrackRef | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const rec = raw as Record<string, unknown>;
  if (rec.kind === 'live') return { kind: 'live' };
  if (rec.kind === 'workspace' && typeof rec.workspaceId === 'string' && rec.workspaceId.trim()) {
    return { kind: 'workspace', workspaceId: rec.workspaceId.trim() };
  }
  return undefined;
}

function tryExtractApprovalFromObject(raw: unknown): McpExtractedApproval | null {
  if (!raw || typeof raw !== 'object') return null;
  const rec = raw as Record<string, unknown>;
  const code = typeof rec.code === 'string' ? rec.code.toUpperCase() : '';
  const approvalId =
    typeof rec.approvalId === 'string' && rec.approvalId.trim()
      ? rec.approvalId.trim()
      : typeof rec.approval_id === 'string' && rec.approval_id.trim()
        ? rec.approval_id.trim()
        : '';

  if (approvalId && (code === 'APPROVAL_REQUIRED' || typeof rec.domainDigest === 'string' || typeof rec.domain_digest === 'string')) {
    return {
      approvalId,
      riskLevel:
        typeof rec.riskLevel === 'string'
          ? rec.riskLevel
          : typeof rec.risk_level === 'string'
            ? rec.risk_level
            : undefined,
      mode:
        typeof rec.mode === 'string'
          ? rec.mode
          : typeof rec.approvalMode === 'string'
            ? rec.approvalMode
            : undefined,
      domainDigest:
        typeof rec.domainDigest === 'string'
          ? rec.domainDigest
          : typeof rec.domain_digest === 'string'
            ? rec.domain_digest
            : undefined,
      baseRev: typeof rec.baseRev === 'number' ? rec.baseRev : undefined,
      targetTrack: parseTrackRef(rec.targetTrack),
      previewUrl: typeof rec.previewUrl === 'string' ? rec.previewUrl : undefined,
      reviewUrl: typeof rec.reviewUrl === 'string' ? rec.reviewUrl : undefined,
      authorizationDetailsTemplate:
        rec.authorizationDetailsTemplate && typeof rec.authorizationDetailsTemplate === 'object'
          ? (rec.authorizationDetailsTemplate as AuthorizationDetailsTemplate)
          : undefined,
    };
  }
  return null;
}

/**
 * Extracts `APPROVAL_REQUIRED` metadata from any Streamable HTTP MCP JSON-RPC 2.0 response shape:
 * - top-level HTTP 202 JSON (`{ code: 'APPROVAL_REQUIRED', approvalId, ... }`),
 * - JSON-RPC `result` or `result.structuredContent` / `result.approval`,
 * - JSON-RPC `result.content[*].text` JSON payload,
 * - JSON-RPC `error.data` payload.
 */
export function extractMcpApprovalRequired(raw: unknown): McpExtractedApproval | null {
  if (!raw || typeof raw !== 'object') return null;
  const direct = tryExtractApprovalFromObject(raw);
  if (direct) return direct;

  const root = raw as Record<string, unknown>;

  if (root.error && typeof root.error === 'object') {
    const errObj = root.error as Record<string, unknown>;
    const fromErrData = tryExtractApprovalFromObject(errObj.data);
    if (fromErrData) return fromErrData;
  }

  if (root.result && typeof root.result === 'object') {
    const resObj = root.result as Record<string, unknown>;
    const fromRes =
      tryExtractApprovalFromObject(resObj) ??
      tryExtractApprovalFromObject(resObj.structuredContent) ??
      tryExtractApprovalFromObject(resObj.approval) ??
      tryExtractApprovalFromObject(resObj.data);
    if (fromRes) return fromRes;

    if (Array.isArray(resObj.content)) {
      for (const item of resObj.content) {
        if (item && typeof item === 'object' && typeof (item as Record<string, unknown>).text === 'string') {
          const text = ((item as Record<string, unknown>).text as string).trim();
          if (text.startsWith('{')) {
            try {
              const parsed = JSON.parse(text) as unknown;
              const fromText = tryExtractApprovalFromObject(parsed);
              if (fromText) return fromText;
            } catch {
              // Non-JSON text block; ignore.
            }
          }
        }
      }
    }
  }

  return null;
}

function parseSseSingleJsonPayload(text: string): Record<string, unknown> {
  const lines = text.split(/\r?\n/);
  const dataLines: string[] = [];
  for (const line of lines) {
    if (line.startsWith('data:')) {
      const value = line.slice(5).trim();
      if (value) dataLines.push(value);
    }
  }
  const candidate = dataLines.length > 0 ? dataLines[dataLines.length - 1] : text.trim();
  if (!candidate) return {};
  try {
    const parsed = JSON.parse(candidate) as unknown;
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : { value: parsed };
  } catch {
    return { rawText: text };
  }
}

/**
 * Production M8 Agent Governance & Read-Only External MCP API Client.
 *
 * Security invariants:
 * - Strictly same-origin BFF cookies (`credentials: 'include'`) + `X-BB-CSRF` on mutations;
 * - Zero local MCP client secret CRUD or browser JWT storage;
 * - Supports anonymous MCP discovery (`initialize`, `tools/list`) and same-origin console sandbox
 *   `tools/call` against live `POST /mcp`.
 */
export class M8GovernanceClient {
  private readonly baseUrl: string;
  private readonly customFetch?: typeof fetch;
  private readonly getCsrfToken: () => string | undefined;
  private readonly generateIdempotencyKey: () => string;

  constructor(options: M8GovernanceClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? '').replace(/\/+$/, '');
    this.customFetch = options.fetchImpl;
    this.getCsrfToken = options.getCsrfToken ?? (() => readCsrfCookie());
    this.generateIdempotencyKey = options.generateIdempotencyKey ?? defaultUuid;
  }

  private getFetch(): typeof fetch {
    return this.customFetch ?? globalThis.fetch.bind(globalThis);
  }

  private buildBffHeaders(
    method: 'GET' | 'POST' | 'PATCH',
    options?: { hasBody?: boolean; idempotencyKey?: string },
  ): Record<string, string> {
    const headers: Record<string, string> = {
      Accept: 'application/json',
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

  private async requestEnvelope<TData>(
    method: 'GET' | 'POST' | 'PATCH',
    path: string,
    options?: {
      query?: Record<string, string | number | boolean | undefined>;
      body?: Record<string, unknown>;
      idempotencyKey?: string;
      signal?: AbortSignal;
    },
  ): Promise<ApiEnvelope<TData>> {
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
      headers: this.buildBffHeaders(method, {
        hasBody,
        idempotencyKey: options?.idempotencyKey,
      }),
      body: hasBody ? JSON.stringify(options?.body) : undefined,
      signal: options?.signal,
    });
    if (!res.ok) {
      throw new BusboxApiError(res.status, await parseProblemOrFallback(res));
    }
    return (await res.json()) as ApiEnvelope<TData>;
  }

  // ── 1. Approval Center (`#36 m8_governance` + Read-Only Preview) ─────────

  listApprovals(
    filter: ApprovalTicketListFilter = {},
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<ApprovalTicketListResponse>> {
    return this.requestEnvelope<ApprovalTicketListResponse>('GET', '/api/v2/governance/approvals', {
      query: {
        status: filter.status && filter.status !== 'all' ? filter.status : undefined,
        riskLevel: filter.riskLevel && filter.riskLevel !== 'all' ? filter.riskLevel : undefined,
        approvalMode:
          filter.approvalMode && filter.approvalMode !== 'all' ? filter.approvalMode : undefined,
        sourceChannel:
          filter.sourceChannel && filter.sourceChannel !== 'all' ? filter.sourceChannel : undefined,
        requestedBySub: filter.requestedBySub?.trim() || undefined,
        actSub: filter.actSub?.trim() || undefined,
        opName: filter.opName?.trim() || undefined,
        workspaceId: filter.workspaceId?.trim() || undefined,
        runId: filter.runId?.trim() || undefined,
        q: filter.q?.trim() || undefined,
        limit: filter.limit,
        offset: filter.offset,
      },
      signal,
    });
  }

  getApproval(
    approvalId: string,
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<ApprovalDetailResponse>> {
    return this.requestEnvelope<ApprovalDetailResponse>(
      'GET',
      `/api/v2/governance/approvals/${encodeURIComponent(approvalId)}`,
      { signal },
    );
  }

  getApprovalPreview(
    approvalId: string,
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<ApprovalReadonlyPreviewResponse>> {
    return this.requestEnvelope<ApprovalReadonlyPreviewResponse>(
      'GET',
      `/api/v2/approvals/${encodeURIComponent(approvalId)}/preview`,
      { signal },
    );
  }

  decideApproval(
    approvalId: string,
    input: GovernanceDecideApprovalInput,
    idempotencyKey?: string,
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<GovernanceDecideApprovalResult>> {
    return this.requestEnvelope<GovernanceDecideApprovalResult>(
      'POST',
      `/api/v2/governance/approvals/${encodeURIComponent(approvalId)}/decision`,
      {
        body: {
          decision: input.decision,
          ...(input.reason !== undefined ? { reason: input.reason } : {}),
          ...(input.baseRev !== undefined ? { baseRev: input.baseRev } : {}),
          ...(input.domainDigest !== undefined ? { domainDigest: input.domainDigest } : {}),
        },
        idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
        signal,
      },
    );
  }

  reprepareApproval(
    approvalId: string,
    input: GovernanceReprepareApprovalInput = {},
    idempotencyKey?: string,
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<GovernanceReprepareApprovalResult>> {
    return this.requestEnvelope<GovernanceReprepareApprovalResult>(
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
  }

  // ── 2. RunGate Tenant Policy (`agent_tenant_policies`) ───────────────────

  getPolicy(signal?: AbortSignal): Promise<ApiEnvelope<AgentTenantPolicyView>> {
    return this.requestEnvelope<AgentTenantPolicyView>('GET', '/api/v2/governance/policy', {
      signal,
    });
  }

  updatePolicy(
    input: UpdateAgentPolicyInput,
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<AgentTenantPolicyView>> {
    return this.requestEnvelope<AgentTenantPolicyView>('PATCH', '/api/v2/governance/policy', {
      body: {
        baseRev: input.baseRev,
        ...(input.allowL1WorkspaceAuto !== undefined
          ? { allowL1WorkspaceAuto: input.allowL1WorkspaceAuto }
          : {}),
        ...(input.concurrencySoftLimit !== undefined
          ? { concurrencySoftLimit: input.concurrencySoftLimit }
          : {}),
        ...(input.credits24hSoftLimit !== undefined
          ? { credits24hSoftLimit: input.credits24hSoftLimit }
          : {}),
        ...(input.scanOcrMode !== undefined ? { scanOcrMode: input.scanOcrMode } : {}),
      },
      signal,
    });
  }

  // ── 3. Offline Evaluation Runs (`eval_runs`) ─────────────────────────────

  listEvalRuns(
    filter: { suiteVersion?: string; modelId?: string; limit?: number; offset?: number } = {},
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<EvalRunListResponse>> {
    return this.requestEnvelope<EvalRunListResponse>('GET', '/api/v2/governance/evals', {
      query: {
        suiteVersion: filter.suiteVersion?.trim() || undefined,
        modelId: filter.modelId?.trim() || undefined,
        limit: filter.limit,
        offset: filter.offset,
      },
      signal,
    });
  }

  // ── 4. Strictly Read-Only Identity Projections & RFC 9728 Metadata ───────

  listTenantAgents(signal?: AbortSignal): Promise<ApiEnvelope<IdentityAgentsResponse>> {
    return this.requestEnvelope<IdentityAgentsResponse>('GET', '/api/v2/identity/agents', {
      signal,
    });
  }

  getIdentityEntitlements(signal?: AbortSignal): Promise<ApiEnvelope<IdentityEntitlementsResponse>> {
    return this.requestEnvelope<IdentityEntitlementsResponse>(
      'GET',
      '/api/v2/identity/entitlements',
      { signal },
    );
  }

  async getOAuthProtectedResourceMetadata(
    signal?: AbortSignal,
  ): Promise<OAuthProtectedResourceMetadata> {
    const res = await this.getFetch()(`${this.baseUrl}/.well-known/oauth-protected-resource`, {
      method: 'GET',
      credentials: 'omit',
      headers: { Accept: 'application/json' },
      signal,
    });
    if (!res.ok) {
      throw new BusboxApiError(res.status, await parseProblemOrFallback(res));
    }
    const json = (await res.json()) as Record<string, unknown>;
    if (json.data && typeof json.data === 'object' && 'resource' in (json.data as object)) {
      return json.data as OAuthProtectedResourceMetadata;
    }
    return json as OAuthProtectedResourceMetadata;
  }

  // ── 5. Live Streamable HTTP JSON-RPC 2.0 MCP Sandbox (`POST /mcp`) ───────

  async callMcpJsonRpc<TResult = Record<string, unknown>>(
    request: McpJsonRpcRequest,
    options: McpJsonRpcCallOptions = {},
  ): Promise<McpSandboxCallResult<TResult>> {
    const isAnonymous = Boolean(options.anonymous);
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
    };

    if (!isAnonymous) {
      const csrf = this.getCsrfToken();
      if (csrf) {
        headers['X-BB-CSRF'] = csrf;
      }
      headers['X-BB-MCP-Sandbox-Client'] =
        options.sandboxClientId?.trim() || 'console-mcp-sandbox';
      const token = options.bearerToken?.trim();
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
    }

    const res = await this.getFetch()(`${this.baseUrl}/mcp`, {
      method: 'POST',
      credentials: isAnonymous ? 'omit' : 'include',
      headers,
      body: JSON.stringify(request),
      signal: options.signal,
    });

    const contentType = (res.headers.get('content-type') ?? '').toLowerCase();
    let parsed: Record<string, unknown>;
    if (contentType.includes('text/event-stream')) {
      parsed = parseSseSingleJsonPayload(await res.text());
    } else {
      const text = await res.text();
      if (!text.trim()) {
        parsed = {};
      } else {
        try {
          const json = JSON.parse(text) as unknown;
          parsed =
            json && typeof json === 'object' && !Array.isArray(json)
              ? (json as Record<string, unknown>)
              : { value: json };
        } catch {
          parsed = { rawText: text };
        }
      }
    }

    const approvalRequired = extractMcpApprovalRequired(parsed);
    const rpcResp = parsed as unknown as McpJsonRpcResponse<TResult>;
    const rpcErrorMsg =
      rpcResp.error && typeof rpcResp.error.message === 'string'
        ? rpcResp.error.message
        : undefined;
    const toolError = (rpcResp.result as { structuredContent?: { message?: unknown } } | undefined)
      ?.structuredContent?.message;
    const resultIsError = Boolean(
      rpcResp.result &&
        typeof rpcResp.result === 'object' &&
        (rpcResp.result as Record<string, unknown>).isError === true,
    );
    const isError =
      (!res.ok && res.status !== 202) || Boolean(rpcResp.error) || resultIsError;

    const fallbackMsg =
      typeof parsed.message === 'string'
        ? parsed.message
        : !res.ok && res.status !== 202
          ? `HTTP ${res.status} ${res.statusText}`.trim()
          : undefined;

    return {
      httpStatus: res.status,
      raw: parsed as unknown as McpJsonRpcResponse<TResult>,
      approvalRequired,
      isError,
      errorMessage: rpcErrorMsg ?? (resultIsError && typeof toolError === 'string' ? toolError : fallbackMsg),
    };
  }

  mcpInitialize(signal?: AbortSignal): Promise<McpSandboxCallResult> {
    return this.callMcpJsonRpc(
      {
        jsonrpc: '2.0',
        id: `init-${Date.now()}`,
        method: 'initialize',
        params: {
          protocolVersion: '2025-03-26',
          capabilities: {},
          clientInfo: { name: 'busbox-console-sandbox', version: '1.0.0' },
        },
      },
      { anonymous: true, signal },
    );
  }

  mcpListTools(signal?: AbortSignal): Promise<McpSandboxCallResult> {
    return this.callMcpJsonRpc(
      {
        jsonrpc: '2.0',
        id: `tools-${Date.now()}`,
        method: 'tools/list',
        params: {},
      },
      { anonymous: true, signal },
    );
  }

  mcpCallTool(
    toolName: string,
    args: Record<string, unknown>,
    options: Omit<McpJsonRpcCallOptions, 'anonymous'> = {},
  ): Promise<McpSandboxCallResult> {
    return this.callMcpJsonRpc(
      {
        jsonrpc: '2.0',
        id: `call-${toolName}-${Date.now()}`,
        method: 'tools/call',
        params: {
          name: toolName,
          arguments: args,
        },
      },
      { ...options, anonymous: false },
    );
  }
}

export const defaultM8Client = new M8GovernanceClient();

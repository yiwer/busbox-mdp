import { create } from 'zustand';
import type { QueryClient } from '@tanstack/react-query';
import type { ChatToolCallItem } from '@astryxdesign/core/Chat';
import type { TrackRef } from '@hbads-busbox/api-client';
import {
  extractWorkspaceRequiredGuidance,
  normalizeApprovalStatus,
  type AgentApiClient,
  type SandboxExtractJobRecord,
  type SandboxLowConfidenceItem,
  type StreamRunEventsResult,
  type WorkspaceRequiredGuidance,
} from '../api/agentClient';
import {
  normalizeApprovalDiffSummary,
  type AgentRunFiveDimUsage,
  type AgUiApprovalCardEvent,
  type AgUiClientToolRequestEvent,
  type AgUiEvent,
  type AgUiStateDeltaEvent,
} from '../api/agentTypes';
import type {
  ApprovalCheckItem,
  ApprovalDiffChange,
  ApprovalMode,
  ApprovalRiskLevel,
  ApprovalTicketStatus,
} from '../api/m8Types';
import type {
  DataImportDataset,
  ImportCommitReceipt,
  ImportPreviewResponse,
  StagedUploadResult,
} from '../api/types';
import { invalidateFromAgentDataChanged } from './invalidation';
import { businessQueryKey } from './queryKeys';
import { useStopMapStore } from './stopMapStore';

export type CollabPanelTabKey = 'overview' | 'trace' | 'caps' | 'changes';

export interface AssistantToolCallRecord extends ChatToolCallItem {
  toolCallId: string;
  riskLevel: string;
  durationMs?: number;
  ok?: boolean;
  summary: string;
  dataPreview?: unknown;
  traceId?: string;
}

export interface AssistantStateDeltaRecord {
  seq: number;
  target: string;
  baseRev: number;
  opCount: number;
  paths: string[];
}

export type AttachmentPipelineStage =
  | 'uploading'
  | 'extracting'
  | 'extracted'
  | 'previewing'
  | 'previewed'
  | 'committing'
  | 'committed'
  | 'error';

export interface AttachmentPipelineState {
  fileName: string;
  sizeBytes: number;
  kind: 'table' | 'document';
  dataset: DataImportDataset;
  targetTrack: TrackRef;
  stage: AttachmentPipelineStage;
  staged?: StagedUploadResult;
  sandboxJob?: SandboxExtractJobRecord;
  normalizedStagedResourceId?: string;
  lowConfidenceItems: SandboxLowConfidenceItem[];
  lowConfidenceConfirmed: boolean;
  preview?: ImportPreviewResponse;
  commitReceipt?: ImportCommitReceipt;
  workspaceRequired?: WorkspaceRequiredGuidance;
  errorMessage?: string;
}

export interface AssistantApprovalCardRecord {
  approvalId: string;
  requestId?: string;
  toolCallId?: string;
  isLocalAgentApproval?: boolean;
  runId?: string;
  title: string;
  opName?: string;
  action?: string;
  riskLevel: ApprovalRiskLevel;
  mode: ApprovalMode;
  /** Locked at preparation time — NEVER mutates when the user switches the page track. */
  targetTrack: TrackRef;
  targetTrackLabel?: string;
  targetId: string;
  targetType?: string;
  targetLabel?: string;
  baseRev: number;
  ticketRev?: number;
  domainDigest: string;
  changes: ApprovalDiffChange[];
  checks: ApprovalCheckItem[];
  confirmLabel?: string;
  requiresAal2: boolean;
  status: ApprovalTicketStatus;
  isProcessing?: boolean;
  invalidationReason?: string | null;
  previewUrl?: string;
  reviewUrl?: string;
  expiresAt?: string;
}

export interface AssistantNavCardRecord {
  callId: string;
  label: string;
  to: string;
  search?: Record<string, string>;
  description?: string;
}

export interface AssistantTurnAttachment {
  fileName: string;
  sizeBytes: number;
  kind: 'table' | 'document';
  stagedResourceId?: string;
  sessionFileId?: string;
}

export type AssistantTurnStatus =
  | 'streaming'
  | 'waiting_approval'
  | 'waiting_client'
  | 'completed'
  | 'failed'
  | 'cancelled';

export interface AssistantSteerRecord {
  steerIds: number[];
  instructions: string[];
  injectedAt?: string;
}

export interface AssistantTurnRecord {
  id: string;
  runId?: string;
  createdAt: string;
  userText: string;
  attachment?: AssistantTurnAttachment;
  markdown: string;
  toolCalls: AssistantToolCallRecord[];
  stateDeltas?: AssistantStateDeltaRecord[];
  steers?: AssistantSteerRecord[];
  approvalCards: AssistantApprovalCardRecord[];
  navCards: AssistantNavCardRecord[];
  pipeline?: AttachmentPipelineState;
  workspaceRequired?: WorkspaceRequiredGuidance;
  status: AssistantTurnStatus;
  errorCode?: string;
  errorMessage?: string;
  creditsUsed?: number;
  chargedMicro?: number;
  cacheHitRatePct?: number;
  usage?: AgentRunFiveDimUsage;
  totalSteps?: number;
  traceId?: string;
}

export interface AssistantCommittedChange {
  id: string;
  approvalId?: string;
  title: string;
  detail: string;
  targetTrack: TrackRef;
  targetId?: string;
  actSub: string;
  committedAt: string;
}

export interface AssistantStepUpPrompt {
  approvalId: string;
  authorizeUrl: string;
  message: string;
}

export interface AssistantStreamHostCallbacks {
  queryClient?: QueryClient;
  tenantId?: string;
  onStateDelta?: (event: AgUiStateDeltaEvent) => void;
  onClientToolRequest?: (
    event: AgUiClientToolRequestEvent,
  ) => Promise<{ ok: boolean; output?: Record<string, unknown>; errorMessage?: string }> | void;
}

export interface AssistantStoreState {
  ownerKey: string | null;
  generation: number;
  activeSessionId: string | null;
  lastNonAssistantRoute: string;
  draft: string;
  includePageContext: boolean;
  selectedEntityIds: string[];
  activeRunId: string | null;
  activeRunSessionId: string | null;
  activeRunTurnId: string | null;
  activeProfileId: string | null;
  isStreaming: boolean;
  lastEventId: string | null;
  highestSeq: number;
  reconnectCount: number;
  lastTraceId: string | null;
  collabTab: CollabPanelTabKey;
  stepUpPrompt: AssistantStepUpPrompt | null;
  turnsBySession: Record<string, AssistantTurnRecord[]>;
  committedChangesBySession: Record<string, AssistantCommittedChange[]>;
  setActiveSessionId: (sessionId: string | null) => void;
  setLastNonAssistantRoute: (route: string) => void;
  setDraft: (draft: string) => void;
  setIncludePageContext: (include: boolean) => void;
  setSelectedEntityIds: (entityIds: string[]) => void;
  setCollabTab: (tab: CollabPanelTabKey) => void;
  setActiveProfileId: (profileId: string | null) => void;
  setStepUpPrompt: (prompt: AssistantStepUpPrompt | null) => void;
  recordReconnect: (attempt: number, lastEventId?: string) => void;
  beginTurn: (input: {
    sessionId: string;
    turnId: string;
    runId?: string;
    userText: string;
    attachment?: AssistantTurnAttachment;
    pipeline?: AttachmentPipelineState;
  }) => void;
  bindTurnRunId: (
    sessionId: string,
    turnId: string,
    runId: string,
    traceId?: string,
    activeProfile?: string,
  ) => void;
  applyAgUiEvent: (sessionId: string, turnId: string, event: AgUiEvent, lastEventId?: string) => void;
  updateTurnPipeline: (
    sessionId: string,
    turnId: string,
    patch:
      | Partial<AttachmentPipelineState>
      | ((prev: AttachmentPipelineState | undefined) => AttachmentPipelineState | undefined),
  ) => void;
  setTurnWorkspaceRequired: (
    sessionId: string,
    turnId: string,
    guidance: WorkspaceRequiredGuidance | undefined,
  ) => void;
  updateApprovalCard: (
    sessionId: string,
    approvalId: string,
    patch: Partial<AssistantApprovalCardRecord>,
  ) => void;
  appendApprovalCard: (
    sessionId: string,
    turnId: string,
    card: AssistantApprovalCardRecord,
  ) => void;
  recordCommittedChange: (sessionId: string, change: AssistantCommittedChange) => void;
  finishTurn: (
    sessionId: string,
    turnId: string,
    status: AssistantTurnStatus,
    errorMessage?: string,
  ) => void;
  hydrateSessionTurns: (sessionId: string, turns: AssistantTurnRecord[]) => void;
  clearSessionTurns: (sessionId: string) => void;
  reset: () => void;
}

function buildApprovalCardFromEvent(event: AgUiApprovalCardEvent): AssistantApprovalCardRecord {
  const defaultTitle = event.opName
    ? `${event.riskLevel} · ${event.opName}${event.action ? `.${event.action}` : ''}`
    : `${event.riskLevel} · ${event.approvalId}`;
  return {
    approvalId: event.approvalId,
    ...(event.requestId ? { requestId: event.requestId } : {}),
    ...(event.toolCallId ? { toolCallId: event.toolCallId } : {}),
    ...(event.isLocalAgentApproval ? { isLocalAgentApproval: true } : {}),
    runId: event.runId,
    title: event.title ?? defaultTitle,
    opName: event.opName,
    action: event.action,
    riskLevel: event.riskLevel,
    mode: event.mode ?? 'busbox_native',
    targetTrack:
      event.targetTrack.kind === 'workspace'
        ? { kind: 'workspace', workspaceId: event.targetTrack.workspaceId }
        : { kind: 'live' },
    targetId: event.targetId,
    targetType: event.targetType,
    targetLabel: event.targetLabel,
    baseRev: event.baseRev,
    ticketRev: typeof event.ticketRev === 'number' ? event.ticketRev : undefined,
    domainDigest: event.domainDigest,
    changes: normalizeApprovalDiffSummary(event.diffSummary),
    checks: event.checks ?? [],
    confirmLabel: event.confirmLabel,
    requiresAal2: event.requiresAal2,
    status: normalizeApprovalStatus(event.status),
    expiresAt: event.expiresAt,
    previewUrl: event.previewUrl,
    reviewUrl: event.reviewUrl,
  };
}

function extractNavCardFromClientTool(
  callId: string,
  args: Record<string, unknown>,
): AssistantNavCardRecord | null {
  const rawRoute =
    typeof args.route === 'string'
      ? args.route
      : typeof args.path === 'string'
        ? args.path
        : typeof args.to === 'string'
          ? args.to
          : '';
  const to = rawRoute.trim();
  if (!to) return null;

  const label =
    typeof args.label === 'string' && args.label.trim()
      ? args.label.trim()
      : typeof args.title === 'string' && args.title.trim()
        ? args.title.trim()
        : to;

  const description =
    typeof args.description === 'string' && args.description.trim()
      ? args.description.trim()
      : undefined;

  let search: Record<string, string> | undefined;
  if (args.search && typeof args.search === 'object' && !Array.isArray(args.search)) {
    const entries: Record<string, string> = {};
    for (const [k, v] of Object.entries(args.search as Record<string, unknown>)) {
      if (v !== undefined && v !== null) {
        entries[k] = String(v);
      }
    }
    if (Object.keys(entries).length > 0) {
      search = entries;
    }
  }

  return { callId, label, to, search, description };
}

const INITIAL_STATE = {
  ownerKey: null as string | null,
  generation: 0,
  activeSessionId: null as string | null,
  lastNonAssistantRoute: '/overview',
  draft: '',
  includePageContext: true,
  selectedEntityIds: [] as string[],
  activeRunId: null as string | null,
  activeRunSessionId: null as string | null,
  activeRunTurnId: null as string | null,
  activeProfileId: null as string | null,
  isStreaming: false,
  lastEventId: null as string | null,
  highestSeq: -1,
  reconnectCount: 0,
  lastTraceId: null as string | null,
  collabTab: 'overview' as CollabPanelTabKey,
  stepUpPrompt: null as AssistantStepUpPrompt | null,
  turnsBySession: {} as Record<string, AssistantTurnRecord[]>,
  committedChangesBySession: {} as Record<string, AssistantCommittedChange[]>,
};

// ── Shared SSE Stream Coordinator (survives Drawer <-> /assistant switches) ──

let sharedStreamController: AbortController | null = null;
let sharedStreamRunId: string | null = null;
let sharedStreamHost: AssistantStreamHostCallbacks = {};

export function updateSharedStreamHost(callbacks: Partial<AssistantStreamHostCallbacks>): void {
  sharedStreamHost = {
    ...sharedStreamHost,
    ...callbacks,
  };
}

export function isSharedStreamRunningForRun(runId: string): boolean {
  return sharedStreamRunId === runId && sharedStreamController !== null && !sharedStreamController.signal.aborted;
}

export function abortSharedRunStreamLocally(): void {
  sharedStreamController?.abort();
  sharedStreamController = null;
  sharedStreamRunId = null;
}

export async function startSharedRunStream(options: {
  agentClient: AgentApiClient;
  sessionId: string;
  turnId: string;
  runId: string;
  lastEventId?: string;
  initialHighestSeq?: number;
  host?: AssistantStreamHostCallbacks;
}): Promise<StreamRunEventsResult> {
  if (options.host) {
    updateSharedStreamHost(options.host);
  }

  // Never open duplicate SSE connections for the same in-flight run.
  if (isSharedStreamRunningForRun(options.runId)) {
    const st = useAssistantStore.getState();
    return {
      lastEventId: st.lastEventId ?? options.lastEventId,
      highestSeq: st.highestSeq,
      reconnectCount: st.reconnectCount,
      terminatedByEvent: false,
      aborted: false,
    };
  }

  abortSharedRunStreamLocally();
  const controller = new AbortController();
  sharedStreamController = controller;
  sharedStreamRunId = options.runId;

  const store = useAssistantStore.getState();
  let activeRunId = options.runId;
  let nextLastEventId = options.lastEventId;
  let nextHighestSeq = options.initialHighestSeq;
  let finalResult: StreamRunEventsResult = {
    lastEventId: nextLastEventId,
    highestSeq: nextHighestSeq ?? -1,
    reconnectCount: 0,
    terminatedByEvent: false,
    aborted: false,
  };

  while (!controller.signal.aborted) {
    const inFlightClientTools: Array<Promise<unknown>> = [];
    const result = await options.agentClient.streamRunEvents(activeRunId, {
      sessionId: options.sessionId,
      lastEventId: nextLastEventId,
      initialHighestSeq: nextHighestSeq,
      signal: controller.signal,
      onReconnect: info => {
        if (controller.signal.aborted) return;
        useAssistantStore.getState().recordReconnect(info.attempt, info.lastEventId);
      },
      onEvent: (event, meta) => {
        if (controller.signal.aborted) return;
        useAssistantStore
          .getState()
          .applyAgUiEvent(options.sessionId, options.turnId, event, meta.lastEventId);

        if (event.type === 'run_finished' || (event.type === 'run_error' && !event.retryable)) {
          const { queryClient, tenantId } = sharedStreamHost;
          if (queryClient && tenantId) {
            void queryClient.invalidateQueries({
              queryKey: businessQueryKey(tenantId, { kind: 'live' }, 'identity', { view: 'entitlements' }),
            });
          }
        } else if (event.type === 'data_changed') {
          const { queryClient, tenantId } = sharedStreamHost;
          if (queryClient && tenantId) {
            void invalidateFromAgentDataChanged(queryClient, tenantId, event);
          }
        } else if (event.type === 'state_delta') {
          sharedStreamHost.onStateDelta?.(event);
        } else if (event.type === 'client_tool_request') {
          if (event.name === 'map.focusStop') {
            const stopId =
              typeof event.args.stopId === 'string' && event.args.stopId.trim()
                ? event.args.stopId.trim()
                : typeof event.args.id === 'string' && event.args.id.trim()
                  ? event.args.id.trim()
                  : '';
            if (stopId) {
              useStopMapStore.getState().requestFocusStop({
                stopId,
                ...(typeof event.args.lat === 'number' ? { lat: event.args.lat } : {}),
                ...(typeof event.args.lng === 'number' ? { lng: event.args.lng } : {}),
                ...(typeof event.args.zoom === 'number' ? { zoom: event.args.zoom } : {}),
              });
            }
          }

          if (event.name === 'ui.navigate') {
            inFlightClientTools.push(
              options.agentClient
                .submitClientToolResult(activeRunId, event.callId, {
                  ok: true,
                  output: {
                    presentedAsCard: true,
                    autoNavigated: false,
                    route: event.args.route ?? event.args.path ?? event.args.to ?? '',
                  },
                })
                .catch(() => {
                  // Non-fatal callback error.
                }),
            );
          } else if (sharedStreamHost.onClientToolRequest) {
            inFlightClientTools.push(
              Promise.resolve(sharedStreamHost.onClientToolRequest(event))
                .then(res => {
                  const payload = res ?? { ok: true, output: {} };
                  return options.agentClient.submitClientToolResult(
                    activeRunId,
                    event.callId,
                    payload,
                  );
                })
                .catch(err => {
                  return options.agentClient
                    .submitClientToolResult(activeRunId, event.callId, {
                      ok: false,
                      errorMessage: err instanceof Error ? err.message : 'client_tool_failed',
                    })
                    .catch(() => undefined);
                }),
            );
          } else {
            // Structured ack for non-navigation client tool requests when no page hook is mounted
            inFlightClientTools.push(
              options.agentClient
                .submitClientToolResult(activeRunId, event.callId, {
                  ok: true,
                  output: { acknowledged: true, tool: event.name },
                })
                .catch(() => {
                  // Ignore callback failures on detached views.
                }),
            );
          }
        }
      },
    });
    finalResult = result;
    if (controller.signal.aborted) break;

    if (
      result.lastRunFinishedStatus === 'waiting_client' &&
      !result.aborted &&
      !controller.signal.aborted &&
      options.agentClient.hasPendingClientToolInterrupt(activeRunId)
    ) {
      await Promise.allSettled(inFlightClientTools);
      if (controller.signal.aborted) break;
      const resumed = await options.agentClient.resumeInterruptedClientTools(
        activeRunId,
        controller.signal,
      );
      if (resumed && !controller.signal.aborted) {
        activeRunId = resumed.runId;
        sharedStreamRunId = activeRunId;
        nextLastEventId = result.lastEventId;
        nextHighestSeq = result.highestSeq >= 0 ? result.highestSeq : undefined;
        useAssistantStore
          .getState()
          .bindTurnRunId(options.sessionId, options.turnId, activeRunId);
        continue;
      }
      store.finishTurn(options.sessionId, options.turnId, 'completed');
    } else if (result.lastRunFinishedStatus === 'waiting_client') {
      store.finishTurn(options.sessionId, options.turnId, 'completed');
    }
    break;
  }

  if (sharedStreamController === controller) {
    sharedStreamController = null;
    sharedStreamRunId = null;
  }

  if (!finalResult.terminatedByEvent && !finalResult.aborted) {
    const currentTurns = useAssistantStore.getState().turnsBySession[options.sessionId] ?? [];
    const target = currentTurns.find(t => t.id === options.turnId);
    if (target && (target.status === 'streaming' || target.status === 'waiting_client')) {
      store.finishTurn(options.sessionId, options.turnId, 'completed');
    }
  }

  return finalResult;
}

export async function stopSharedRunStream(
  agentClient: AgentApiClient,
  cancelNotice: string,
): Promise<void> {
  const state = useAssistantStore.getState();
  const runId = state.activeRunId;
  const sessionId = state.activeRunSessionId ?? state.activeSessionId;
  const turnId = state.activeRunTurnId;

  abortSharedRunStreamLocally();

  if (runId) {
    try {
      await agentClient.cancelRun(runId);
    } catch {
      // Best-effort cancellation; local UI already transitions cleanly.
    }
  }

  if (sessionId && state.generation === useAssistantStore.getState().generation) {
    const turns = useAssistantStore.getState().turnsBySession[sessionId] ?? [];
    const targetTurn = turnId ? turns.find(t => t.id === turnId) : turns.at(-1);
    if (targetTurn && (targetTurn.status === 'streaming' || targetTurn.status === 'waiting_client')) {
      useAssistantStore.getState().finishTurn(sessionId, targetTurn.id, 'cancelled', cancelNotice);
    } else {
      useAssistantStore.setState({
        isStreaming: false,
        activeRunId: null,
        activeRunSessionId: null,
        activeRunTurnId: null,
      });
    }
  }
}

export const useAssistantStore = create<AssistantStoreState>(set => ({
  ...INITIAL_STATE,

  setActiveSessionId: sessionId => set({ activeSessionId: sessionId }),
  setLastNonAssistantRoute: route => {
    const trimmed = route.trim();
    if (trimmed && !trimmed.startsWith('/assistant')) {
      set({ lastNonAssistantRoute: trimmed });
    }
  },
  setDraft: draft => set({ draft }),
  setIncludePageContext: include => set({ includePageContext: include }),
  setSelectedEntityIds: entityIds => set({ selectedEntityIds: entityIds }),
  setCollabTab: tab => set({ collabTab: tab }),
  setActiveProfileId: profileId => set({ activeProfileId: profileId }),
  setStepUpPrompt: prompt => set({ stepUpPrompt: prompt }),
  recordReconnect: (attempt, lastEventId) =>
    set(state => ({
      reconnectCount: Math.max(state.reconnectCount, attempt),
      ...(lastEventId ? { lastEventId } : {}),
    })),

  beginTurn: ({ sessionId, turnId, runId, userText, attachment, pipeline }) =>
    set(state => {
      const prevTurns = state.turnsBySession[sessionId] ?? [];
      const nextTurn: AssistantTurnRecord = {
        id: turnId,
        runId,
        createdAt: new Date().toISOString(),
        userText,
        attachment,
        markdown: '',
        toolCalls: [],
        stateDeltas: [],
        approvalCards: [],
        navCards: [],
        ...(pipeline ? { pipeline } : {}),
        status: 'streaming',
      };
      return {
        activeSessionId: sessionId,
        activeRunId: runId ?? state.activeRunId,
        activeRunSessionId: sessionId,
        activeRunTurnId: turnId,
        isStreaming: true,
        highestSeq: -1,
        lastEventId: null,
        reconnectCount: 0,
        turnsBySession: {
          ...state.turnsBySession,
          [sessionId]: [...prevTurns, nextTurn],
        },
      };
    }),

  bindTurnRunId: (sessionId, turnId, runId, traceId, activeProfile) =>
    set(state => {
      const prevTurns = state.turnsBySession[sessionId] ?? [];
      return {
        activeRunId: runId,
        activeRunSessionId: sessionId,
        activeRunTurnId: turnId,
        lastTraceId: traceId ?? state.lastTraceId,
        activeProfileId: activeProfile ?? state.activeProfileId,
        turnsBySession: {
          ...state.turnsBySession,
          [sessionId]: prevTurns.map(turn =>
            turn.id === turnId
              ? { ...turn, runId, ...(traceId ? { traceId } : {}) }
              : turn,
          ),
        },
      };
    }),

  applyAgUiEvent: (sessionId, turnId, event, lastEventId) =>
    set(state => {
      const prevTurns = state.turnsBySession[sessionId] ?? [];
      let nextStreaming = state.isStreaming;
      let nextActiveRunId = state.activeRunId;
      let nextActiveRunSessionId = state.activeRunSessionId;
      let nextActiveRunTurnId = state.activeRunTurnId;
      let nextTraceId = state.lastTraceId;
      const nextHighestSeq =
        typeof event.seq === 'number' && event.seq > state.highestSeq
          ? event.seq
          : state.highestSeq;

      const updatedTurns: AssistantTurnRecord[] = prevTurns.map((turn): AssistantTurnRecord => {
        if (turn.id !== turnId) return turn;
        switch (event.type) {
          case 'text_delta':
            return {
              ...turn,
              markdown: `${turn.markdown}${event.delta}`,
            };

          case 'tool_call_start': {
            const exists = turn.toolCalls.some(c => c.toolCallId === event.toolCallId);
            if (exists) return turn;
            const nextCall: AssistantToolCallRecord = {
              key: event.toolCallId,
              toolCallId: event.toolCallId,
              name: event.toolName,
              status: 'running',
              target: event.target ?? event.summary,
              node: event.node ?? event.riskLevel,
              riskLevel: event.riskLevel,
              summary: event.summary,
              traceId: turn.traceId ?? state.lastTraceId ?? undefined,
            };
            return {
              ...turn,
              toolCalls: [...turn.toolCalls, nextCall],
            };
          }

          case 'tool_call_result': {
            const matched = turn.toolCalls.some(c => c.toolCallId === event.toolCallId);
            const durationText = `${Math.max(0, Math.round(event.durationMs))}ms`;
            const nextCalls = matched
              ? turn.toolCalls.map(c =>
                  c.toolCallId === event.toolCallId
                    ? {
                        ...c,
                        status: (event.ok ? 'complete' : 'error') as 'complete' | 'error',
                        duration: durationText,
                        durationMs: event.durationMs,
                        ok: event.ok,
                        target: event.summary || c.target,
                        summary: event.summary || c.summary,
                        dataPreview: event.dataPreview,
                        errorMessage: event.errorMessage,
                      }
                    : c,
                )
              : [
                  ...turn.toolCalls,
                  {
                    key: event.toolCallId,
                    toolCallId: event.toolCallId,
                    name: event.toolCallId,
                    status: (event.ok ? 'complete' : 'error') as 'complete' | 'error',
                    duration: durationText,
                    durationMs: event.durationMs,
                    ok: event.ok,
                    target: event.summary,
                    riskLevel: 'L0',
                    summary: event.summary,
                    dataPreview: event.dataPreview,
                    errorMessage: event.errorMessage,
                    traceId: turn.traceId ?? state.lastTraceId ?? undefined,
                  },
                ];

            const wsGuidance = !event.ok
              ? extractWorkspaceRequiredGuidance(event.dataPreview) ??
                extractWorkspaceRequiredGuidance({
                  code:
                    (event as { errorCode?: string }).errorCode ||
                    event.summary ||
                    (event.errorMessage?.includes('WORKSPACE_REQUIRED_FOR_BATCH')
                      ? 'WORKSPACE_REQUIRED_FOR_BATCH'
                      : ''),
                  message: event.errorMessage ?? '',
                  details:
                    event.dataPreview && typeof event.dataPreview === 'object'
                      ? event.dataPreview
                      : undefined,
                })
              : null;

            return {
              ...turn,
              toolCalls: nextCalls,
              ...(wsGuidance ? { workspaceRequired: wsGuidance } : {}),
            };
          }

          case 'approval_card': {
            const card = buildApprovalCardFromEvent(event);
            const exists = turn.approvalCards.some(c => c.approvalId === card.approvalId);
            const nextCards = exists
              ? turn.approvalCards.map(c =>
                  c.approvalId === card.approvalId ? { ...c, ...card } : c,
                )
              : [...turn.approvalCards, card];
            return {
              ...turn,
              status: card.status === 'pending' ? 'waiting_approval' : turn.status,
              approvalCards: nextCards,
            };
          }

          case 'client_tool_request': {
            if (event.name === 'ui.navigate') {
              const navCard = extractNavCardFromClientTool(event.callId, event.args);
              if (navCard && !turn.navCards.some(n => n.callId === navCard.callId)) {
                return {
                  ...turn,
                  navCards: [...turn.navCards, navCard],
                };
              }
            }
            return {
              ...turn,
              status: 'waiting_client',
            };
          }

          case 'state_delta': {
            const prevDeltas = turn.stateDeltas ?? [];
            const nextDelta: AssistantStateDeltaRecord = {
              seq: event.seq,
              target: event.target,
              baseRev: event.baseRev,
              opCount: Array.isArray(event.patch) ? event.patch.length : 0,
              paths: Array.isArray(event.patch)
                ? event.patch.map(p => p.path).slice(0, 6)
                : [],
            };
            return {
              ...turn,
              stateDeltas: [...prevDeltas, nextDelta],
            };
          }

          case 'data_changed':
            return turn;

          case 'steer_applied': {
            const prevSteers = turn.steers ?? [];
            return {
              ...turn,
              steers: [
                ...prevSteers,
                {
                  steerIds: event.steerIds,
                  instructions: event.instructions,
                  ...(event.injectedAt ? { injectedAt: event.injectedAt } : {}),
                },
              ],
            };
          }

          case 'run_finished': {
            const isWaitingClient = event.status === 'waiting_client';
            nextStreaming = isWaitingClient;
            nextActiveRunId = isWaitingClient ? state.activeRunId : null;
            nextActiveRunSessionId = isWaitingClient ? state.activeRunSessionId : null;
            nextActiveRunTurnId = isWaitingClient ? state.activeRunTurnId : null;
            nextTraceId = event.traceId || nextTraceId;
            const mappedStatus: AssistantTurnStatus =
              event.status === 'cancelled'
                ? 'cancelled'
                : event.status === 'failed'
                  ? 'failed'
                  : event.status === 'waiting_approval'
                    ? 'waiting_approval'
                    : event.status === 'waiting_client'
                      ? 'waiting_client'
                      : 'completed';
            return {
              ...turn,
              status: mappedStatus,
              totalSteps: event.totalSteps,
              creditsUsed: event.creditsUsed,
              ...(event.chargedMicro !== undefined ? { chargedMicro: event.chargedMicro } : {}),
              ...(event.cacheHitRatePct !== undefined
                ? { cacheHitRatePct: event.cacheHitRatePct }
                : {}),
              ...(event.usage ? { usage: event.usage } : {}),
              traceId: event.traceId,
            };
          }

          case 'run_error': {
            if (!event.retryable) {
              nextStreaming = false;
              nextActiveRunId = null;
              nextActiveRunSessionId = null;
              nextActiveRunTurnId = null;
            }
            const wsGuidance = extractWorkspaceRequiredGuidance({
              code: event.code,
              message: event.message,
            });
            return {
              ...turn,
              status: event.retryable ? turn.status : event.code === 'cancelled' ? 'cancelled' : 'failed',
              errorCode: event.code,
              errorMessage: `${event.code}: ${event.message}`,
              ...(wsGuidance ? { workspaceRequired: wsGuidance } : {}),
            };
          }
        }
      });

      return {
        isStreaming: nextStreaming,
        activeRunId: nextActiveRunId,
        activeRunSessionId: nextActiveRunSessionId,
        activeRunTurnId: nextActiveRunTurnId,
        lastEventId: lastEventId ?? state.lastEventId,
        highestSeq: nextHighestSeq,
        lastTraceId: nextTraceId,
        turnsBySession: {
          ...state.turnsBySession,
          [sessionId]: updatedTurns,
        },
      };
    }),

  updateTurnPipeline: (sessionId, turnId, patch) =>
    set(state => {
      const prevTurns = state.turnsBySession[sessionId] ?? [];
      return {
        turnsBySession: {
          ...state.turnsBySession,
          [sessionId]: prevTurns.map(turn => {
            if (turn.id !== turnId) return turn;
            const nextPipeline =
              typeof patch === 'function'
                ? patch(turn.pipeline)
                : turn.pipeline
                  ? { ...turn.pipeline, ...patch }
                  : undefined;
            return {
              ...turn,
              pipeline: nextPipeline,
            };
          }),
        },
      };
    }),

  setTurnWorkspaceRequired: (sessionId, turnId, guidance) =>
    set(state => {
      const prevTurns = state.turnsBySession[sessionId] ?? [];
      return {
        turnsBySession: {
          ...state.turnsBySession,
          [sessionId]: prevTurns.map(turn =>
            turn.id === turnId
              ? {
                  ...turn,
                  workspaceRequired: guidance,
                }
              : turn,
          ),
        },
      };
    }),

  updateApprovalCard: (sessionId, approvalId, patch) =>
    set(state => {
      const prevTurns = state.turnsBySession[sessionId] ?? [];
      return {
        turnsBySession: {
          ...state.turnsBySession,
          [sessionId]: prevTurns.map(turn => ({
            ...turn,
            approvalCards: turn.approvalCards.map(card =>
              card.approvalId === approvalId ? { ...card, ...patch } : card,
            ),
          })),
        },
      };
    }),

  appendApprovalCard: (sessionId, turnId, card) =>
    set(state => {
      const prevTurns = state.turnsBySession[sessionId] ?? [];
      return {
        turnsBySession: {
          ...state.turnsBySession,
          [sessionId]: prevTurns.map(turn =>
            turn.id === turnId
              ? {
                  ...turn,
                  approvalCards: [...turn.approvalCards, card],
                }
              : turn,
          ),
        },
      };
    }),

  recordCommittedChange: (sessionId, change) =>
    set(state => {
      const prev = state.committedChangesBySession[sessionId] ?? [];
      if (prev.some(item => item.id === change.id)) {
        return state;
      }
      return {
        committedChangesBySession: {
          ...state.committedChangesBySession,
          [sessionId]: [change, ...prev],
        },
      };
    }),

  finishTurn: (sessionId, turnId, status, errorMessage) =>
    set(state => {
      const prevTurns = state.turnsBySession[sessionId] ?? [];
      return {
        isStreaming: false,
        activeRunId: null,
        activeRunSessionId: null,
        activeRunTurnId: null,
        turnsBySession: {
          ...state.turnsBySession,
          [sessionId]: prevTurns.map(turn =>
            turn.id === turnId
              ? {
                  ...turn,
                  status,
                  ...(errorMessage !== undefined ? { errorMessage } : {}),
                }
              : turn,
          ),
        },
      };
    }),

  hydrateSessionTurns: (sessionId, turns) =>
    set(state => {
      const existing = state.turnsBySession[sessionId];
      if (existing && existing.length > 0) {
        return state;
      }
      return {
        turnsBySession: {
          ...state.turnsBySession,
          [sessionId]: turns,
        },
      };
    }),

  clearSessionTurns: sessionId =>
    set(state => ({
      turnsBySession: {
        ...state.turnsBySession,
        [sessionId]: [],
      },
      committedChangesBySession: {
        ...state.committedChangesBySession,
        [sessionId]: [],
      },
    })),

  reset: () => {
    abortSharedRunStreamLocally();
    sharedStreamHost = {};
    set(state => ({ ...INITIAL_STATE, generation: state.generation + 1 }));
  },
}));

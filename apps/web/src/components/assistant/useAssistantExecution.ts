import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { BusboxApiError, type ToolsetId, type TrackRef } from '@hbads-busbox/api-client';
import { agentRestriction } from '../../domain/agentRestriction';
import { assistantOwnerKey, canUseAssistant } from '../../domain/assistantAccess';
import {
  AgentApiClient,
  defaultAgentClient,
  extractSandboxLowConfidenceItems,
  extractSandboxNormalizedStagedId,
  extractWorkspaceRequiredGuidance,
  normalizeApprovalStatus,
  type SandboxExtractJobRecord,
} from '../../api/agentClient';
import {
  normalizeApprovalDiffSummary,
  type AgUiClientToolRequestEvent,
  type AgUiStateDeltaEvent,
  type PageContextPayload,
} from '../../api/agentTypes';
import { useApiClient, useSession } from '../../api/ApiContext';
import { formatApiProblemMessage, isStepUpRequiredError } from '../../api/errors';
import { isAal2Session } from '../../domain/workspaceHelpers';
import {
  buildToolsetProfile,
  resolveToolsetForRoute,
  type ApprovalDiffChange,
} from '../../api/m8Types';
import type { DataImportDataset, WorkspaceSummary } from '../../api/types';
import type { AppLocale } from '../../i18n/locale';
import { getMessages } from '../../i18n/messages';
import { invalidateFromDataChanged, recheckUnauthorizedSession } from '../../state/invalidation';
import {
  AUTH_ME_QUERY_KEY,
  businessQueryKey,
  domainQueryPrefix,
  targetIdToTrack,
} from '../../state/queryKeys';
import {
  startSharedRunStream,
  stopSharedRunStream,
  updateSharedStreamHost,
  useAssistantStore,
  type AssistantApprovalCardRecord,
} from '../../state/assistantStore';
import type { ComposerAttachment } from './BusboxChatComposer';

export const LOCAL_FALLBACK_SESSION_ID = 'assistant-session-local';

function makeLocalId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function inferDatasetFromContext(text: string, fileName?: string): DataImportDataset {
  const combined = `${text} ${fileName ?? ''}`.toLowerCase();
  if (/排线|排位|placement|board_placement/.test(combined)) return 'placements';
  if (/走向|站序|pattern|route_stop/.test(combined)) return 'patterns';
  if (/线路|班线|line/.test(combined)) return 'lines';
  return 'stops';
}

function isRealSandboxJob(raw: unknown): raw is SandboxExtractJobRecord {
  if (!raw || typeof raw !== 'object') return false;
  const rec = raw as Record<string, unknown>;
  return (
    (typeof rec.id === 'string' && rec.id.length > 0) ||
    (typeof rec.jobId === 'string' && rec.jobId.length > 0) ||
    typeof rec.status === 'string'
  );
}

function sleepMs(ms: number): Promise<void> {
  return new Promise(resolve => {
    globalThis.setTimeout(resolve, ms);
  });
}

function isValidToolsetId(raw: string | null | undefined): raw is ToolsetId {
  return (
    raw === 'M1_MASTER_AND_WORKSPACE' ||
    raw === 'M2_M4_SIGNAGE_AND_PRODUCTION' ||
    raw === 'M3_DESIGN_STUDIO' ||
    raw === 'M7_M8_GOVERNANCE_AND_AUDIT'
  );
}

export interface UseAssistantExecutionOptions {
  locale: AppLocale;
  pathname: string;
  track: string;
  workspaceDisplayName?: string;
  selectedEntityIds?: string[];
  agentClient?: AgentApiClient;
  sessionKind: 'drawer' | 'general';
  onTrackChange?: (nextTrack: string) => void;
  onStateDelta?: (event: AgUiStateDeltaEvent) => void;
  onClientToolRequest?: (
    event: AgUiClientToolRequestEvent,
  ) => Promise<{ ok: boolean; output?: Record<string, unknown>; errorMessage?: string }> | void;
}

// The execution component unmounts on revocation. Clear its shared stream and
// cached receipts here so restoring access cannot revive a previous session.
export function useAssistantOwner(agentClient = defaultAgentClient): string | null {
  const { session } = useSession();
  const ownerKey = canUseAssistant(session) ? assistantOwnerKey(session) : null;
  useLayoutEffect(() => {
    const previous = useAssistantStore.getState();
    if (previous.ownerKey === ownerKey) return;
    if (previous.ownerKey !== null) {
      previous.reset();
      agentClient.resetSession();
    }
    if (ownerKey !== null) useAssistantStore.setState({ ownerKey });
  }, [ownerKey, agentClient]);
  return ownerKey;
}

export function useAssistantExecution({
  locale,
  pathname,
  track,
  workspaceDisplayName,
  selectedEntityIds,
  agentClient = defaultAgentClient,
  sessionKind,
  onTrackChange,
  onStateDelta,
  onClientToolRequest,
}: UseAssistantExecutionOptions) {
  const api = useApiClient();
  const { session } = useSession();
  const queryClient = useQueryClient();
  const msg = getMessages(locale).assistant;

  // 抽屉与全屏工作台共享会话。身份或授权变化后先清掉旧流、回执和暂存审批。
  const ownerKey = assistantOwnerKey(session);
  const switching = useAssistantStore(s => s.ownerKey !== null && s.ownerKey !== ownerKey);
  const [uploadingFileName, setUploadingFileName] = useState<string | null>(null);
  const [checkingStepUp, setCheckingStepUp] = useState(false);

  const activeSessionId = useAssistantStore(s => switching ? null : s.activeSessionId);
  const lastNonAssistantRoute = useAssistantStore(s => s.lastNonAssistantRoute);
  const draft = useAssistantStore(s => switching ? '' : s.draft);
  const includePageContext = useAssistantStore(s => s.includePageContext);
  const storeSelectedEntityIds = useAssistantStore(s => s.selectedEntityIds);
  const activeRunId = useAssistantStore(s => s.activeRunId);
  const activeProfileId = useAssistantStore(s => s.activeProfileId);
  const isStreaming = useAssistantStore(s => s.isStreaming);
  const reconnectCount = useAssistantStore(s => s.reconnectCount);
  const lastTraceId = useAssistantStore(s => s.lastTraceId);
  const collabTab = useAssistantStore(s => s.collabTab);
  const stepUpPrompt = useAssistantStore(s => s.stepUpPrompt);
  const turnsBySession = useAssistantStore(s => s.turnsBySession);
  const committedChangesBySession = useAssistantStore(s => s.committedChangesBySession);

  const setActiveSessionId = useAssistantStore(s => s.setActiveSessionId);
  const setLastNonAssistantRoute = useAssistantStore(s => s.setLastNonAssistantRoute);
  const setDraft = useAssistantStore(s => s.setDraft);
  const setIncludePageContext = useAssistantStore(s => s.setIncludePageContext);
  const setCollabTab = useAssistantStore(s => s.setCollabTab);
  const setStepUpPrompt = useAssistantStore(s => s.setStepUpPrompt);
  const beginTurn = useAssistantStore(s => s.beginTurn);
  const bindTurnRunId = useAssistantStore(s => s.bindTurnRunId);
  const updateTurnPipeline = useAssistantStore(s => s.updateTurnPipeline);
  const setTurnWorkspaceRequired = useAssistantStore(s => s.setTurnWorkspaceRequired);
  const updateApprovalCard = useAssistantStore(s => s.updateApprovalCard);
  const appendApprovalCard = useAssistantStore(s => s.appendApprovalCard);
  const recordCommittedChange = useAssistantStore(s => s.recordCommittedChange);
  const finishTurn = useAssistantStore(s => s.finishTurn);

  useEffect(() => {
    updateSharedStreamHost({
      queryClient,
      tenantId: session.tenantId,
      onStateDelta,
      onClientToolRequest,
    });
  }, [queryClient, session.tenantId, ownerKey, onStateDelta, onClientToolRequest]);

  useEffect(() => {
    if (pathname && !pathname.startsWith('/assistant')) {
      setLastNonAssistantRoute(pathname);
    }
  }, [pathname, setLastNonAssistantRoute]);

  const workspacesQuery = useQuery<WorkspaceSummary[]>({
    queryKey: businessQueryKey(session.tenantId, { kind: 'live' }, 'workspaces', { status: 'active' }),
    queryFn: async ({ signal }) => {
      try {
        const res = await api.listWorkspaces({ status: 'active' }, signal);
        return (res.data.items ?? []).filter(w => !w.status || w.status === 'active');
      } catch {
        return [];
      }
    },
    staleTime: 60_000,
    retry: false,
  });

  const activeWorkspaces = useMemo(() => workspacesQuery.data ?? [], [workspacesQuery.data]);
  const currentTrackRef = useMemo(() => targetIdToTrack(track), [track]);
  const effectiveSelectedIds = selectedEntityIds ?? storeSelectedEntityIds;
  const effectiveRoute = includePageContext ? pathname : '/assistant';

  const toolsetProfile = useMemo(() => {
    const resolvedId: ToolsetId = pathname.startsWith('/assistant')
      ? lastNonAssistantRoute && !lastNonAssistantRoute.startsWith('/assistant')
        ? resolveToolsetForRoute(lastNonAssistantRoute)
        : isValidToolsetId(activeProfileId)
          ? activeProfileId
          : resolveToolsetForRoute('/assistant')
      : resolveToolsetForRoute(effectiveRoute);
    return buildToolsetProfile(resolvedId, session.permissions, locale);
  }, [pathname, lastNonAssistantRoute, activeProfileId, effectiveRoute, session.permissions, locale]);

  const currentTrackLabel = useMemo(() => {
    if (currentTrackRef.kind === 'workspace') {
      const matched = activeWorkspaces.find(w => w.id === currentTrackRef.workspaceId);
      const label =
        workspaceDisplayName || matched?.name || matched?.title || currentTrackRef.workspaceId;
      return msg.trackLabelWorkspace(label);
    }
    return msg.trackLabelLive;
  }, [currentTrackRef, workspaceDisplayName, activeWorkspaces, msg]);

  const sessionKey = activeSessionId ?? LOCAL_FALLBACK_SESSION_ID;
  const turns = useMemo(() => switching ? [] : turnsBySession[sessionKey] ?? [], [turnsBySession, sessionKey, switching]);
  // 仅汇总当前会话已确认的本地业务用量。个人扣费由逐轮 GTA 回执展示。
  const totalCreditsUsed = useMemo(() => {
    if (!turns.length) return null;
    let total = 0;
    for (const turn of turns) {
      const used = turn.creditsUsed;
      if (turn.chargedMicro !== undefined || turn.usage || turn.status !== 'completed'
        || typeof used !== 'number' || !Number.isSafeInteger(used) || used < 0) return null;
      total += used;
    }
    return Number.isSafeInteger(total) ? total : null;
  }, [turns]);
  const committedChanges = useMemo(
    () => committedChangesBySession[sessionKey] ?? [],
    [committedChangesBySession, sessionKey],
  );

  const allToolCalls = useMemo(() => turns.flatMap(t => t.toolCalls), [turns]);

  const pendingApprovalsCount = useMemo(
    () =>
      turns.reduce(
        (acc, t) =>
          acc +
          t.approvalCards.filter(
            c => c.status === 'pending' || c.status === 'pending_external_ciba',
          ).length,
        0,
      ),
    [turns],
  );

  const approvedApprovalsCount = useMemo(
    () =>
      turns.reduce(
        (acc, t) =>
          acc +
          t.approvalCards.filter(c => c.status === 'approved' || c.status === 'consumed').length,
        0,
      ),
    [turns],
  );

  const hasAgentUsePermission = canUseAssistant(session);
  const accessNotice = session.permissions.includes('busbox.agent.use')
    ? getMessages(locale).m3.studio.agentAccessMissingEntTitle
    : msg.noPermissionNotice;
  const hasWorkspaceWritePermission = session.permissions.includes('busbox.workspace.write');

  const pollSandboxIfNeeded = useCallback(
    async (job: SandboxExtractJobRecord): Promise<SandboxExtractJobRecord> => {
      let current = job;
      const jobId = current.id || current.jobId;
      let attempts = 0;
      while (
        jobId &&
        (current.status === 'queued' || current.status === 'running') &&
        attempts < 6
      ) {
        attempts += 1;
        await sleepMs(150);
        const next = await agentClient.getSandboxJob(jobId);
        if (isRealSandboxJob(next.data)) {
          current = next.data;
        } else {
          break;
        }
      }
      return current;
    },
    [agentClient],
  );

  const runSandboxExtraction = useCallback(
    async (
      stagedResourceId: string,
      kind: 'table' | 'document',
      dataset: DataImportDataset,
    ): Promise<SandboxExtractJobRecord | null> => {
      try {
        const res =
          kind === 'table'
            ? await agentClient.extractTable({ stagedResourceId, dataset })
            : await agentClient.extractDocument({ stagedResourceId, dataset });
        if (!isRealSandboxJob(res.data)) {
          return null;
        }
        return await pollSandboxIfNeeded(res.data);
      } catch {
        return null;
      }
    },
    [agentClient, pollSandboxIfNeeded],
  );

  const handleStopRun = useCallback(async () => {
    await stopSharedRunStream(agentClient, msg.runCancelledNotice);
  }, [agentClient, msg.runCancelledNotice]);

  const handleSteerRun = useCallback(
    async (instruction: string) => {
      const clean = instruction.trim();
      const targetRunId = useAssistantStore.getState().activeRunId;
      if (!clean) return;
      if (!targetRunId) {
        throw new Error('当前运行尚未就绪，请稍候重试纠偏');
      }
      await agentClient.steerRun(targetRunId, clean);
    },
    [agentClient],
  );

  const resumeApprovalTurnStream = useCallback(
    async (card: AssistantApprovalCardRecord, decision: 'approve' | 'deny') => {
      const state = useAssistantStore.getState();
      const targetTurn = (state.turnsBySession[sessionKey] ?? []).find(t =>
        t.approvalCards.some(c => c.approvalId === card.approvalId),
      );
      const resumed = await agentClient.resumeInterruptedApproval(card.approvalId, decision, {
        runId: card.runId ?? targetTurn?.runId,
        sessionId: sessionKey,
      });
      if (!resumed || !targetTurn || state.generation !== useAssistantStore.getState().generation) {
        return;
      }
      const resumeState = useAssistantStore.getState();
      useAssistantStore.setState(prev => ({
        isStreaming: true,
        activeRunId: resumed.runId,
        activeRunSessionId: resumed.sessionId,
        activeRunTurnId: targetTurn.id,
        turnsBySession: {
          ...prev.turnsBySession,
          [sessionKey]: (prev.turnsBySession[sessionKey] ?? []).map(t =>
            t.id === targetTurn.id ? { ...t, status: 'streaming' as const, runId: resumed.runId } : t,
          ),
        },
      }));
      await startSharedRunStream({
        agentClient,
        sessionId: resumed.sessionId,
        turnId: targetTurn.id,
        runId: resumed.runId,
        lastEventId: resumeState.lastEventId ?? undefined,
        initialHighestSeq: resumeState.highestSeq >= 0 ? resumeState.highestSeq : undefined,
        host: {
          queryClient,
          tenantId: session.tenantId,
          onStateDelta,
          onClientToolRequest,
        },
      });
    },
    [agentClient, onClientToolRequest, onStateDelta, queryClient, session.tenantId, sessionKey],
  );

  const handleSubmit = useCallback(
    async (text: string, attachment?: ComposerAttachment) => {
      const clean = text.trim();
      if (!clean && !attachment) return;

      const turnId = makeLocalId('turn');
      const generation = useAssistantStore.getState().generation;
      const isStale = () => generation !== useAssistantStore.getState().generation;
      let targetSessionId = useAssistantStore.getState().activeSessionId;

      if (!hasAgentUsePermission) {
        const fallbackId = targetSessionId ?? LOCAL_FALLBACK_SESSION_ID;
        beginTurn({ sessionId: fallbackId, turnId, userText: clean });
        finishTurn(fallbackId, turnId, 'failed', accessNotice);
        return;
      }

      const inferredDataset = inferDatasetFromContext(clean, attachment?.filename);
      const preferredTrack: TrackRef =
        currentTrackRef.kind === 'workspace'
          ? currentTrackRef
          : activeWorkspaces.length > 0
            ? { kind: 'workspace', workspaceId: activeWorkspaces[0].id }
            : { kind: 'live' };

      let stagedAttachmentRef:
        | {
            stagedResourceId: string;
            fileName: string;
            mimeType?: string;
            sizeBytes?: number;
            fileSha256?: string;
            kind: 'table' | 'document';
          }
        | undefined;

      let uploadedSessionFileId: string | undefined;

      try {
        if (!targetSessionId) {
          const created = await agentClient.createSession({
            title: clean.slice(0, 48) || attachment?.filename || msg.workspace.newSessionDefaultTitle,
            sessionKind,
            lastRoute: pathname,
          });
          if (isStale()) return;
          targetSessionId = created.data.id;
          setActiveSessionId(targetSessionId);
          void queryClient.invalidateQueries({
            queryKey: domainQueryPrefix(session.tenantId, { kind: 'live' }, 'agent_sessions'),
          });
        }

        beginTurn({
          sessionId: targetSessionId,
          turnId,
          userText: clean,
          attachment: attachment
            ? {
                fileName: attachment.filename,
                sizeBytes: attachment.size,
                kind: attachment.kind,
              }
            : undefined,
          pipeline: attachment
            ? {
                fileName: attachment.filename,
                sizeBytes: attachment.size,
                kind: attachment.kind,
                dataset: inferredDataset,
                targetTrack: preferredTrack,
                stage: 'uploading',
                lowConfidenceItems: [],
                lowConfidenceConfirmed: false,
              }
            : undefined,
        });

        if (attachment?.file) {
          setUploadingFileName(attachment.filename);
          const protocolMode =
            typeof agentClient.resolveProtocolMode === 'function'
              ? await agentClient.resolveProtocolMode()
              : 'native';

          if (
            protocolMode === 'busbox-agent' &&
            typeof agentClient.uploadSessionFile === 'function'
          ) {
            const uploaded = await agentClient.uploadSessionFile(
              targetSessionId,
              attachment.file,
            );
            setUploadingFileName(null);
            uploadedSessionFileId = uploaded.data.file.id;
            useAssistantStore.setState(prev => ({
              turnsBySession: {
                ...prev.turnsBySession,
                [targetSessionId!]: (prev.turnsBySession[targetSessionId!] ?? []).map(t =>
                  t.id === turnId && t.attachment
                    ? { ...t, attachment: { ...t.attachment, sessionFileId: uploadedSessionFileId } }
                    : t,
                ),
              },
            }));
            updateTurnPipeline(targetSessionId, turnId, () => undefined);
          } else {
            const staged = await api.uploadStagingFile(attachment.file);
            setUploadingFileName(null);

            stagedAttachmentRef = {
              stagedResourceId: staged.data.stagedResourceId,
              fileName: staged.data.fileName || attachment.filename,
              mimeType: staged.data.mimeType || attachment.file.type || undefined,
              sizeBytes: staged.data.byteSize ?? attachment.size,
              fileSha256: staged.data.sha256,
              kind: attachment.kind,
            };

            updateTurnPipeline(targetSessionId, turnId, {
              stage: 'extracting',
              staged: staged.data,
              normalizedStagedResourceId: attachment.kind === 'table' ? staged.data.stagedResourceId : undefined,
            });

            const sandboxJob = await runSandboxExtraction(
              staged.data.stagedResourceId,
              attachment.kind,
              inferredDataset,
            );

            if (sandboxJob) {
              const normalizedId = attachment.kind === 'table' ? extractSandboxNormalizedStagedId(sandboxJob) : undefined;
              const lowItems = extractSandboxLowConfidenceItems(sandboxJob);
              updateTurnPipeline(targetSessionId, turnId, {
                stage:
                  sandboxJob.status === 'failed' || sandboxJob.status === 'timed_out'
                    ? 'error'
                    : 'extracted',
                sandboxJob,
                normalizedStagedResourceId: normalizedId,
                lowConfidenceItems: lowItems,
                lowConfidenceConfirmed: attachment.kind === 'table' && lowItems.length === 0,
                errorMessage: sandboxJob.errorMessage ?? undefined,
              });
            } else {
              updateTurnPipeline(targetSessionId, turnId, {
                stage: attachment.kind === 'table' ? 'extracted' : 'error',
                normalizedStagedResourceId: attachment.kind === 'table' ? staged.data.stagedResourceId : undefined,
                lowConfidenceItems: [],
                lowConfidenceConfirmed: attachment.kind === 'table',
              });
            }
          }
        }

        if (isStale()) return;
        const pageContext: PageContextPayload | undefined = includePageContext
          ? {
              route: pathname,
              track: currentTrackRef,
              selectedEntityIds: effectiveSelectedIds,
              toolsetHint: toolsetProfile.id,
            }
          : undefined;

        const effectivePrompt =
          clean ||
          (uploadedSessionFileId && attachment
            ? `请检查并清洗会话附件 ${attachment.filename} (fileId=${uploadedSessionFileId})`
            : '');

        const started = await agentClient.startRun({
          sessionId: targetSessionId,
          prompt: effectivePrompt,
          pageContext,
          attachments: stagedAttachmentRef ? [stagedAttachmentRef] : undefined,
          ...(uploadedSessionFileId
            ? { extensionInputs: { 'session-files': { fileIds: [uploadedSessionFileId] } } }
            : {}),
        });

        if (isStale()) return;
        bindTurnRunId(
          targetSessionId,
          turnId,
          started.data.runId,
          started.data.traceId,
          started.data.activeProfile,
        );

        await startSharedRunStream({
          agentClient,
          sessionId: targetSessionId,
          turnId,
          runId: started.data.runId,
          host: {
            queryClient,
            tenantId: session.tenantId,
            onStateDelta,
            onClientToolRequest,
          },
        });
      } catch (err) {
        if (isStale()) return;
        setUploadingFileName(null);
        const errSessionId = targetSessionId ?? LOCAL_FALLBACK_SESSION_ID;
        const existingTurns = useAssistantStore.getState().turnsBySession[errSessionId] ?? [];
        if (!existingTurns.some(t => t.id === turnId)) {
          beginTurn({ sessionId: errSessionId, turnId, userText: clean });
        }
        const wsGuidance = extractWorkspaceRequiredGuidance(err);
        if (wsGuidance) {
          setTurnWorkspaceRequired(errSessionId, turnId, wsGuidance);
        }
        const reason = err instanceof BusboxApiError
          ? agentRestriction(err.problem.code, locale, err.status, err.problem.retryAfter)
          : undefined;
        const message = reason ?? (err instanceof Error ? err.message : String(err));
        finishTurn(errSessionId, turnId, 'failed', `${msg.runErrorPrefix}: ${message}`);
      } finally {
        setUploadingFileName(null);
      }
    },
    [
      hasAgentUsePermission,
      accessNotice,
      locale,
      beginTurn,
      finishTurn,
      msg,
      currentTrackRef,
      activeWorkspaces,
      agentClient,
      sessionKind,
      pathname,
      setActiveSessionId,
      queryClient,
      session.tenantId,
      api,
      updateTurnPipeline,
      runSandboxExtraction,
      includePageContext,
      effectiveSelectedIds,
      toolsetProfile.id,
      bindTurnRunId,
      onStateDelta,
      onClientToolRequest,
      setTurnWorkspaceRequired,
    ],
  );

  const handlePipelineDatasetChange = useCallback(
    (turnId: string, dataset: DataImportDataset) => {
      updateTurnPipeline(sessionKey, turnId, {
        dataset,
        preview: undefined,
        commitReceipt: undefined,
        errorMessage: undefined,
      });
    },
    [sessionKey, updateTurnPipeline],
  );

  const handlePipelineTrackChange = useCallback(
    (turnId: string, nextTrackId: string) => {
      const nextTrack = targetIdToTrack(nextTrackId);
      updateTurnPipeline(sessionKey, turnId, {
        targetTrack: nextTrack,
        preview: undefined,
        commitReceipt: undefined,
        workspaceRequired: undefined,
        errorMessage: undefined,
      });
    },
    [sessionKey, updateTurnPipeline],
  );

  const handlePipelineLowConfidenceConfirm = useCallback(
    (turnId: string, confirmed: boolean) => {
      updateTurnPipeline(sessionKey, turnId, {
        lowConfidenceConfirmed: confirmed,
      });
    },
    [sessionKey, updateTurnPipeline],
  );

  const handleRunPipelinePreview = useCallback(
    async (
      turnId: string,
      overrides?: { dataset?: DataImportDataset; track?: TrackRef; stagedResourceId?: string },
    ) => {
      const currentTurns = useAssistantStore.getState().turnsBySession[sessionKey] ?? [];
      const turn = currentTurns.find(t => t.id === turnId);
      const pipeline = turn?.pipeline;
      if (!pipeline) return;

      const stagedId =
        overrides?.stagedResourceId ??
        pipeline.normalizedStagedResourceId ??
        pipeline.staged?.stagedResourceId;
      if (!stagedId) return;

      const dataset = overrides?.dataset ?? pipeline.dataset;
      const targetTrack = overrides?.track ?? pipeline.targetTrack;
      if (targetTrack.kind !== 'workspace'
        || (pipeline.kind === 'document' && stagedId !== pipeline.normalizedStagedResourceId)) return;

      updateTurnPipeline(sessionKey, turnId, {
        stage: 'previewing',
        dataset,
        targetTrack,
        errorMessage: undefined,
        workspaceRequired: undefined,
      });

      try {
        const res = await agentClient.previewDataImport({
          dataset,
          stagedResourceId: stagedId,
          track: targetTrack,
        });
        updateTurnPipeline(sessionKey, turnId, {
          stage: 'previewed',
          preview: res.data,
          commitReceipt: undefined,
          errorMessage: undefined,
        });
      } catch (err) {
        const wsGuidance = extractWorkspaceRequiredGuidance(err);
        if (wsGuidance) {
          setTurnWorkspaceRequired(sessionKey, turnId, wsGuidance);
        }
        const formatted = formatApiProblemMessage(err, locale);
        updateTurnPipeline(sessionKey, turnId, {
          stage: 'error',
          workspaceRequired: wsGuidance ?? undefined,
          errorMessage: formatted.description,
        });
      }
    },
    [sessionKey, updateTurnPipeline, agentClient, setTurnWorkspaceRequired, locale],
  );

  const handleReplacePipelineFile = useCallback(
    async (turnId: string, file: File) => {
      const currentTurns = useAssistantStore.getState().turnsBySession[sessionKey] ?? [];
      const turn = currentTurns.find(t => t.id === turnId);
      const pipeline = turn?.pipeline;
      if (!pipeline) return;

      if (pipeline.kind === 'document') {
        if (!/\.(csv|tsv|xlsx)$/i.test(file.name)) {
          updateTurnPipeline(sessionKey, turnId, { errorMessage: msg.pipeline.reviewNotice });
          return;
        }
        // A notice is evidence only. DataIO consumes a separate, human-corrected table.
        updateTurnPipeline(sessionKey, turnId, {
          stage: 'uploading', normalizedStagedResourceId: undefined, preview: undefined,
          commitReceipt: undefined, lowConfidenceConfirmed: false, errorMessage: undefined,
        });
        try {
          const { data } = await api.uploadStagingFile(file);
          updateTurnPipeline(sessionKey, turnId, {
            stage: 'extracted', staged: data, normalizedStagedResourceId: data.stagedResourceId,
          });
        } catch (err) {
          updateTurnPipeline(sessionKey, turnId, {
            stage: 'error', errorMessage: formatApiProblemMessage(err, locale).description,
          });
        }
        return;
      }

      updateTurnPipeline(sessionKey, turnId, {
        fileName: file.name,
        sizeBytes: file.size,
        stage: 'uploading',
        preview: undefined,
        commitReceipt: undefined,
        errorMessage: undefined,
        workspaceRequired: undefined,
      });

      try {
        const staged = await api.uploadStagingFile(file);
        updateTurnPipeline(sessionKey, turnId, {
          stage: 'extracting',
          staged: staged.data,
          normalizedStagedResourceId: staged.data.stagedResourceId,
        });

        const sandboxJob = await runSandboxExtraction(
          staged.data.stagedResourceId,
          pipeline.kind,
          pipeline.dataset,
        );
        const effectiveStagedId = sandboxJob
          ? extractSandboxNormalizedStagedId(sandboxJob)
          : staged.data.stagedResourceId;
        const lowItems = sandboxJob ? extractSandboxLowConfidenceItems(sandboxJob) : [];

        updateTurnPipeline(sessionKey, turnId, {
          stage: 'extracted',
          sandboxJob: sandboxJob ?? undefined,
          normalizedStagedResourceId: effectiveStagedId,
          lowConfidenceItems: lowItems,
          lowConfidenceConfirmed: lowItems.length === 0,
        });

        await handleRunPipelinePreview(turnId, { stagedResourceId: effectiveStagedId });
      } catch (err) {
        const formatted = formatApiProblemMessage(err, locale);
        updateTurnPipeline(sessionKey, turnId, {
          stage: 'error',
          errorMessage: formatted.description,
        });
      }
    },
    [
      sessionKey,
      updateTurnPipeline,
      api,
      runSandboxExtraction,
      handleRunPipelinePreview,
      msg.pipeline,
      locale,
    ],
  );

  const handleCommitPipelineImport = useCallback(
    async (turnId: string) => {
      const currentTurns = useAssistantStore.getState().turnsBySession[sessionKey] ?? [];
      const turn = currentTurns.find(t => t.id === turnId);
      const pipeline = turn?.pipeline;
      if (!pipeline?.preview) return;

      if (pipeline.targetTrack.kind !== 'workspace'
        || (pipeline.kind === 'document' && !pipeline.normalizedStagedResourceId)) return;
      if ((pipeline.kind === 'document' || pipeline.lowConfidenceItems.length > 0) && !pipeline.lowConfidenceConfirmed) {
        updateTurnPipeline(sessionKey, turnId, {
          errorMessage: msg.pipeline.lowConfidenceBannerDesc,
        });
        return;
      }

      updateTurnPipeline(sessionKey, turnId, {
        stage: 'committing',
        errorMessage: undefined,
        workspaceRequired: undefined,
      });

      try {
        const res = await agentClient.commitDataImport({
          dataset: pipeline.dataset,
          previewId: pipeline.preview.previewId,
          importDigest: pipeline.preview.importDigest,
          fileSha256: pipeline.preview.fileSha256,
          baseRev: pipeline.preview.baseRev,
          track: pipeline.targetTrack,
        }, pipeline.preview.previewId);

        updateTurnPipeline(sessionKey, turnId, {
          stage: 'committed',
          commitReceipt: res.data,
          errorMessage: undefined,
          workspaceRequired: undefined,
        });
        setTurnWorkspaceRequired(sessionKey, turnId, undefined);

        recordCommittedChange(sessionKey, {
          id: `io_${res.data.previewId}`,
          title: `DataIO · ${pipeline.fileName}`,
          detail: msg.pipeline.commitSuccessBody(
            res.data.createdCount,
            res.data.updatedCount,
            res.data.unchangedCount,
          ),
          targetTrack: pipeline.targetTrack,
          actSub: 'busbox-agent',
          committedAt: res.data.committedAt || new Date().toISOString(),
        });

        await invalidateFromDataChanged(queryClient, session.tenantId, res.meta.dataChanged);
      } catch (err) {
        const wsGuidance = extractWorkspaceRequiredGuidance(err);
        if (wsGuidance) {
          setTurnWorkspaceRequired(sessionKey, turnId, wsGuidance);
          updateTurnPipeline(sessionKey, turnId, {
            stage: 'previewed',
            workspaceRequired: wsGuidance,
            errorMessage: wsGuidance.message,
          });
          return;
        }
        const formatted = formatApiProblemMessage(err, locale);
        updateTurnPipeline(sessionKey, turnId, {
          stage: 'error',
          errorMessage: formatted.description,
        });
      }
    },
    [
      sessionKey,
      updateTurnPipeline,
      msg.pipeline,
      agentClient,
      setTurnWorkspaceRequired,
      recordCommittedChange,
      resumeApprovalTurnStream,
      queryClient,
      session.tenantId,
      locale,
    ],
  );

  const handleSelectWorkspaceRecovery = useCallback(
    (turnId: string, workspaceId: string) => {
      const nextTrack: TrackRef = { kind: 'workspace', workspaceId };
      updateTurnPipeline(sessionKey, turnId, {
        targetTrack: nextTrack,
        preview: undefined,
        workspaceRequired: undefined,
        errorMessage: undefined,
      });
      setTurnWorkspaceRequired(sessionKey, turnId, undefined);
      onTrackChange?.(workspaceId);
    },
    [sessionKey, updateTurnPipeline, setTurnWorkspaceRequired, onTrackChange],
  );

  const handleCreateWorkspaceRecovery = useCallback(
    async (turnId: string, input: { name: string; effectiveDate: string }): Promise<string | null> => {
      if (!hasWorkspaceWritePermission) {
        return null;
      }
      const res = await api.createWorkspace({
        name: input.name.trim(),
        effectiveDate: input.effectiveDate.trim(),
      });
      const createdId = res.data.item.id;
      await queryClient.invalidateQueries({
        queryKey: domainQueryPrefix(session.tenantId, { kind: 'live' }, 'workspaces'),
      });
      handleSelectWorkspaceRecovery(turnId, createdId);
      return createdId;
    },
    [
      hasWorkspaceWritePermission,
      api,
      queryClient,
      session.tenantId,
      handleSelectWorkspaceRecovery,
    ],
  );

  const triggerStepUpForApproval = useCallback(
    async (approvalId: string, message: string) => {
      try {
        const stepUp = await api.requestStepUp({
          acrValues: 'aal2',
          returnTo: pathname || '/assistant',
        });
        setStepUpPrompt({
          approvalId,
          authorizeUrl: stepUp.data.authorizeUrl,
          message,
        });
      } catch (stepErr) {
        setStepUpPrompt({
          approvalId,
          authorizeUrl: '',
          message: formatApiProblemMessage(stepErr, locale).description,
        });
      }
    },
    [api, pathname, setStepUpPrompt, locale],
  );

  const handleRecheckStepUp = useCallback(async () => {
    setCheckingStepUp(true);
    try {
      const me = await api.getAuthMe();
      queryClient.setQueryData(AUTH_ME_QUERY_KEY, me.data);
      if (isAal2Session(me.data.acr)) {
        setStepUpPrompt(null);
      }
    } finally {
      setCheckingStepUp(false);
    }
  }, [api, queryClient, setStepUpPrompt]);

  const tryDecideLocalAgentApproval = useCallback(
    async (
      card: AssistantApprovalCardRecord,
      decision: 'approve' | 'deny',
      nextStatus: 'consumed' | 'rejected',
    ): Promise<boolean> => {
      if (
        !card.isLocalAgentApproval ||
        !card.runId ||
        typeof agentClient.decideLocalRunApproval !== 'function'
      ) {
        return false;
      }
      await agentClient.decideLocalRunApproval(
        card.runId,
        card.requestId ?? card.approvalId,
        decision,
        { resume: false },
      );
      updateApprovalCard(sessionKey, card.approvalId, {
        status: nextStatus,
        isProcessing: false,
        ...(nextStatus === 'consumed' ? { invalidationReason: null } : {}),
      });
      await resumeApprovalTurnStream(card, decision);
      return true;
    },
    [agentClient, resumeApprovalTurnStream, sessionKey, updateApprovalCard],
  );

  const handleApproveCard = useCallback(
    async (card: AssistantApprovalCardRecord) => {
      updateApprovalCard(sessionKey, card.approvalId, { isProcessing: true });
      try {
        if (await tryDecideLocalAgentApproval(card, 'approve', 'consumed')) {
          return;
        }
        const res = await agentClient.decideApproval(card.approvalId, {
          decision: 'approve',
          ...(card.ticketRev !== undefined ? { baseRev: card.ticketRev } : {}),
          domainDigest: card.domainDigest,
        });
        const updated = res.data.item ?? res.data.approval;
        const normalizedStatus = normalizeApprovalStatus(updated?.status ?? 'consumed');
        const wasExecuted = Boolean(
          res.data.executed ?? (normalizedStatus === 'consumed' || normalizedStatus === 'approved'),
        );
        updateApprovalCard(sessionKey, card.approvalId, {
          status: normalizedStatus,
          isProcessing: false,
          invalidationReason: updated?.invalidationReason ?? null,
        });
        if (wasExecuted) {
          recordCommittedChange(sessionKey, {
            id: `chg_${card.approvalId}`,
            approvalId: card.approvalId,
            title: card.title,
            detail: `${card.targetId} (v${card.baseRev})`,
            targetTrack: card.targetTrack,
            targetId: card.targetId,
            actSub: updated?.actSub ?? 'busbox-agent',
            committedAt: updated?.decidedAt ?? new Date().toISOString(),
          });
        }
        await invalidateFromDataChanged(queryClient, session.tenantId, res.meta.dataChanged);
        await queryClient.invalidateQueries({
          queryKey: domainQueryPrefix(session.tenantId, { kind: 'live' }, 'agent_approvals'),
        });
        await resumeApprovalTurnStream(card, 'approve');
      } catch (err) {
        const formatted = formatApiProblemMessage(err, locale);
        const upperCode = (formatted.code || '').toUpperCase();
        const invalidatedStatus =
          upperCode === 'APPROVAL_EXPIRED'
            ? ('expired' as const)
            : upperCode === 'APPROVAL_REV_CHANGED' ||
                upperCode === 'APPROVAL_INVALIDATED' ||
                upperCode === 'TARGET_REV_CHANGED'
              ? ('invalidated' as const)
              : undefined;
        updateApprovalCard(sessionKey, card.approvalId, {
          isProcessing: false,
          invalidationReason: formatted.description,
          ...(invalidatedStatus ? { status: invalidatedStatus } : {}),
        });
        recheckUnauthorizedSession(queryClient, err);
        if (isStepUpRequiredError(err)) {
          await triggerStepUpForApproval(card.approvalId, formatted.description);
        }
      }
    },
    [
      sessionKey,
      updateApprovalCard,
      agentClient,
      recordCommittedChange,
      resumeApprovalTurnStream,
      queryClient,
      session.tenantId,
      locale,
      resumeApprovalTurnStream,
      triggerStepUpForApproval,
    ],
  );

  const handleRejectCard = useCallback(
    async (card: AssistantApprovalCardRecord) => {
      updateApprovalCard(sessionKey, card.approvalId, { isProcessing: true });
      try {
        if (await tryDecideLocalAgentApproval(card, 'deny', 'rejected')) {
          return;
        }
        const res = await agentClient.decideApproval(card.approvalId, {
          decision: 'deny',
          ...(card.ticketRev !== undefined ? { baseRev: card.ticketRev } : {}),
          domainDigest: card.domainDigest,
        });
        const updated = res.data.item ?? res.data.approval;
        updateApprovalCard(sessionKey, card.approvalId, {
          status: normalizeApprovalStatus(updated?.status ?? 'rejected'),
          isProcessing: false,
        });
        await queryClient.invalidateQueries({
          queryKey: domainQueryPrefix(session.tenantId, { kind: 'live' }, 'agent_approvals'),
        });
        await resumeApprovalTurnStream(card, 'deny');
      } catch (err) {
        const formatted = formatApiProblemMessage(err, locale);
        const upperCode = (formatted.code || '').toUpperCase();
        const invalidatedStatus =
          upperCode === 'APPROVAL_EXPIRED'
            ? ('expired' as const)
            : upperCode === 'APPROVAL_REV_CHANGED' ||
                upperCode === 'APPROVAL_INVALIDATED' ||
                upperCode === 'TARGET_REV_CHANGED'
              ? ('invalidated' as const)
              : undefined;
        updateApprovalCard(sessionKey, card.approvalId, {
          isProcessing: false,
          invalidationReason: formatted.description,
          ...(invalidatedStatus ? { status: invalidatedStatus } : {}),
        });
        recheckUnauthorizedSession(queryClient, err);
        if (isStepUpRequiredError(err)) {
          await triggerStepUpForApproval(card.approvalId, formatted.description);
        }
      }
    },
    [
      sessionKey,
      updateApprovalCard,
      agentClient,
      queryClient,
      session.tenantId,
      locale,
      resumeApprovalTurnStream,
      triggerStepUpForApproval,
    ],
  );

  const handleReprepareCard = useCallback(
    async (turnId: string, card: AssistantApprovalCardRecord) => {
      updateApprovalCard(sessionKey, card.approvalId, { isProcessing: true });
      try {
        const res = await agentClient.reprepareApproval(card.approvalId, {
          ...(card.ticketRev !== undefined ? { baseRev: card.ticketRev } : {}),
          targetTrack: currentTrackRef,
        });
        if (res.data.previousApproval) {
          updateApprovalCard(sessionKey, card.approvalId, {
            status: normalizeApprovalStatus(res.data.previousApproval.status),
            isProcessing: false,
          });
        } else {
          updateApprovalCard(sessionKey, card.approvalId, {
            status: 'invalidated',
            isProcessing: false,
          });
        }
        const nextRaw = res.data.item ?? res.data.newApproval;
        if (nextRaw) {
          const rec = nextRaw as unknown as Record<string, unknown>;
          const diffChanges: ApprovalDiffChange[] = Array.isArray(rec.diffSummary)
            ? normalizeApprovalDiffSummary(rec.diffSummary as ApprovalDiffChange[])
            : rec.diffPreview && typeof rec.diffPreview === 'object'
              ? normalizeApprovalDiffSummary(rec.diffPreview as Record<string, unknown>)
              : card.changes;
          const nextTargetTrack: TrackRef =
            nextRaw.targetTrack?.kind === 'workspace'
              ? { kind: 'workspace', workspaceId: nextRaw.targetTrack.workspaceId }
              : { kind: 'live' };
          const nextBaseRev =
            typeof rec.baseRev === 'number' ? rec.baseRev : card.baseRev;
          const nextTicketRev =
            typeof rec.rev === 'number' ? rec.rev : undefined;
          const nextTargetId =
            typeof rec.targetId === 'string'
              ? rec.targetId
              : typeof rec.targetEntityId === 'string'
                ? rec.targetEntityId
                : card.targetId;
          const nextMode =
            rec.mode === 'external_ciba_rar' || rec.approvalMode === 'external_ciba_rar'
              ? 'external_ciba_rar'
              : 'busbox_native';
          appendApprovalCard(sessionKey, turnId, {
            approvalId: nextRaw.id,
            runId: nextRaw.runId ?? card.runId,
            title:
              typeof rec.title === 'string' && rec.title.trim()
                ? rec.title
                : card.title,
            opName: nextRaw.opName ?? card.opName,
            action: nextRaw.action ?? card.action,
            riskLevel: nextRaw.riskLevel ?? card.riskLevel,
            mode: nextMode,
            targetTrack: nextTargetTrack,
            targetId: nextTargetId,
            targetType: typeof rec.targetType === 'string' ? rec.targetType : card.targetType,
            targetLabel: typeof rec.targetLabel === 'string' ? rec.targetLabel : card.targetLabel,
            baseRev: nextBaseRev,
            ticketRev: nextTicketRev,
            domainDigest: nextRaw.domainDigest,
            changes: diffChanges,
            checks: Array.isArray(rec.checks) ? (rec.checks as AssistantApprovalCardRecord['checks']) : [],
            requiresAal2:
              typeof rec.requiresAal2 === 'boolean' ? rec.requiresAal2 : card.requiresAal2,
            status: normalizeApprovalStatus(nextRaw.status),
            expiresAt: nextRaw.expiresAt,
            previewUrl: nextRaw.previewUrl,
            reviewUrl: nextRaw.reviewUrl,
          });
        }
        await queryClient.invalidateQueries({
          queryKey: domainQueryPrefix(session.tenantId, { kind: 'live' }, 'agent_approvals'),
        });
      } catch (err) {
        const formatted = formatApiProblemMessage(err, locale);
        updateApprovalCard(sessionKey, card.approvalId, {
          isProcessing: false,
          invalidationReason: formatted.description,
        });
      }
    },
    [
      sessionKey,
      updateApprovalCard,
      agentClient,
      currentTrackRef,
      appendApprovalCard,
      queryClient,
      session.tenantId,
      locale,
    ],
  );

  return {
    session,
    ownerKey,
    accessNotice,
    sessionKey,
    activeSessionId,
    draft,
    setDraft,
    includePageContext,
    setIncludePageContext,
    activeRunId,
    isStreaming,
    reconnectCount,
    lastTraceId,
    totalCreditsUsed,
    collabTab,
    setCollabTab,
    stepUpPrompt,
    setStepUpPrompt,
    checkingStepUp,
    uploadingFileName,
    activeWorkspaces,
    currentTrackRef,
    currentTrackLabel,
    toolsetProfile,
    turns,
    committedChanges,
    allToolCalls,
    pendingApprovalsCount,
    approvedApprovalsCount,
    hasAgentUsePermission,
    hasWorkspaceWritePermission,
    handleSubmit,
    handleSteerRun,
    handleStopRun,
    handleApproveCard,
    handleRejectCard,
    handleReprepareCard,
    handleRecheckStepUp,
    handlePipelineDatasetChange,
    handlePipelineTrackChange,
    handlePipelineLowConfidenceConfirm,
    handleRunPipelinePreview,
    handleReplacePipelineFile,
    handleCommitPipelineImport,
    handleSelectWorkspaceRecovery,
    handleCreateWorkspaceRecovery,
  };
}

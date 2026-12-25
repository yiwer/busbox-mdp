import { useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useSession } from '../../api/ApiContext';
import { agentRestriction } from '../../domain/agentRestriction';
import { canUseAssistant } from '../../domain/assistantAccess';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import {
  ChatMessage,
  ChatMessageBubble,
  ChatToolCalls,
} from '@astryxdesign/core/Chat';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { Divider } from '@astryxdesign/core/Divider';
import { Icon } from '@astryxdesign/core/Icon';
import { HStack, StackItem, VStack } from '@astryxdesign/core/Layout';
import { Link } from '@astryxdesign/core/Link';
import { List, ListItem } from '@astryxdesign/core/List';
import { Markdown } from '@astryxdesign/core/Markdown';
import { Selector } from '@astryxdesign/core/Selector';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Token } from '@astryxdesign/core/Token';
import {
  ArrowPathIcon,
  ArrowTopRightOnSquareIcon,
  DocumentTextIcon,
  ExclamationTriangleIcon,
  FolderPlusIcon,
  SparklesIcon,
  TableCellsIcon,
} from '@heroicons/react/24/outline';
import type { TrackRef } from '@hbads-busbox/api-client';
import {
  computeCacheHitRatePct,
  type KnowledgeCitationSummary,
  type KnowledgeVerifiedCitation,
} from '../../api/agentTypes';
import { isTrustedUserClick, type TrustedClickEventLike } from '../../api/security';
import {
  AgentApiClient,
  defaultAgentClient,
  inferLogicalToolNameFromPreview,
  type WorkspaceRequiredGuidance,
  type WorkspaceRequiredOption,
} from '../../api/agentClient';
import { formatApiProblemMessage } from '../../api/errors';
import type { DataImportDataset, WorkspaceSummary } from '../../api/types';
import type { AppLocale } from '../../i18n/locale';
import { getMessages } from '../../i18n/messages';
import { trackToTargetId } from '../../state/queryKeys';
import {
  useAssistantStore,
  type AssistantApprovalCardRecord,
  type AssistantStepUpPrompt,
  type AssistantToolCallRecord,
  type AssistantTurnRecord,
  type AttachmentPipelineState,
} from '../../state/assistantStore';
import { TABLE_ACCEPT_ATTR } from './BusboxChatComposer';
import { PreparedActionCard } from './PreparedActionCard';

function defaultEffectiveDateIso(): string {
  const date = new Date(Date.now() + 7 * 24 * 3600_000);
  return date.toISOString().slice(0, 10);
}

class SettlementPending extends Error {}

function turnUsage(turn: AssistantTurnRecord, locale: AppLocale): string | undefined {
  const msg = getMessages(locale).assistant.stream;
  if (turn.status === 'waiting_approval' || turn.status === 'waiting_client') return msg.pendingCharge;
  if (turn.chargedMicro !== undefined) {
    const micro = String(turn.chargedMicro).padStart(7, '0');
    const fraction = micro.slice(-6).replace(/0+$/, '');
    return msg.charged(micro.slice(0, -6) + (fraction ? '.' + fraction : ''));
  }
  if (turn.usage && turn.status === 'completed') return msg.unknownCharge;
  if (turn.creditsUsed !== undefined) return msg.localUsage(turn.creditsUsed);
}

/** 失败或主动取消可能先于后台结算。仅补读本人本轮回执，查询期间及无法核实时明确显示未知。 */
function FinalCharge({ turn, locale, client, sessionId }: {
  turn: AssistantTurnRecord;
  locale: AppLocale;
  client: AgentApiClient;
  sessionId: string;
}) {
  const { session } = useSession();
  const { runId } = turn;
  const query = useQuery({
    queryKey: ['assistant-charge', session.tenantId, session.sub, session.sessionId, sessionId, runId],
    enabled: !!runId && !!sessionId && canUseAssistant(session),
    queryFn: async ({ signal }) => {
      if (!runId || await client.resolveProtocolMode() !== 'busbox-agent') return null;
      const { data } = await client.getRun(runId, signal, sessionId);
      if (data.tenantId !== session.tenantId || data.initiatorSub !== session.sub) return null;
      if (data.chargedMicro === undefined) throw new SettlementPending();
      return data.chargedMicro;
    },
    retry: (attempt, err) => attempt < 2 && err instanceof SettlementPending,
    retryDelay: attempt => 400 * (attempt + 1),
    gcTime: 0,
    staleTime: Infinity,
  });
  const label = typeof query.data === 'number'
    ? turnUsage({ ...turn, chargedMicro: query.data }, locale)
    : getMessages(locale).assistant.stream.unknownCharge;
  return <Text type="supporting" weight="semibold" hasTabularNumbers>{label}</Text>;
}

function pipelineStageBadge(
  stage: AttachmentPipelineState['stage'],
  locale: AppLocale,
): { label: string; color: 'blue' | 'green' | 'red' | 'yellow' | 'gray' } {
  const p = getMessages(locale).assistant.pipeline;
  switch (stage) {
    case 'uploading':
      return { label: p.stageUploading, color: 'blue' };
    case 'extracting':
      return { label: p.stageExtracting, color: 'blue' };
    case 'extracted':
      return { label: p.stageExtracted, color: 'blue' };
    case 'previewing':
      return { label: p.stagePreviewing, color: 'blue' };
    case 'previewed':
      return { label: p.stagePreviewed, color: 'yellow' };
    case 'committing':
      return { label: p.stageCommitting, color: 'blue' };
    case 'committed':
      return { label: p.stageCommitted, color: 'green' };
    case 'error':
      return { label: p.stageError, color: 'red' };
  }
}

function AttachmentPipelineCard({
  locale,
  turnId,
  pipeline,
  activeWorkspaces,
  onDatasetChange,
  onTrackChange,
  onLowConfidenceConfirm,
  onRunPreview,
  onReplaceFile,
  onCommitImport,
}: {
  locale: AppLocale;
  turnId: string;
  pipeline: AttachmentPipelineState;
  activeWorkspaces: readonly WorkspaceSummary[];
  onDatasetChange: (turnId: string, dataset: DataImportDataset) => void;
  onTrackChange: (turnId: string, nextTrackId: string) => void;
  onLowConfidenceConfirm: (turnId: string, confirmed: boolean) => void;
  onRunPreview: (turnId: string) => void;
  onReplaceFile: (turnId: string, file: File) => void;
  onCommitImport: (turnId: string) => void;
}) {
  const msg = getMessages(locale).assistant.pipeline;
  const replaceInputRef = useRef<HTMLInputElement>(null);
  const badge = pipelineStageBadge(pipeline.stage, locale);
  const isBusy =
    pipeline.stage === 'uploading' ||
    pipeline.stage === 'extracting' ||
    pipeline.stage === 'previewing' ||
    pipeline.stage === 'committing';

  const lowConfidenceTotal = Math.max(
    pipeline.lowConfidenceItems.length,
    pipeline.sandboxJob?.lowConfidenceCount ?? 0,
  );
  const isDocument = pipeline.kind === 'document';
  const needsLowConfidenceAck = (isDocument || lowConfidenceTotal > 0) && !pipeline.lowConfidenceConfirmed;
  const reviewedFile = isDocument && pipeline.normalizedStagedResourceId ? pipeline.staged : undefined;
  const uploadLabel = isDocument ? msg.uploadReviewedTable : msg.replaceFileBtn;
  const documentLines = pipeline.sandboxJob?.extractedItems?.filter(
    line => !line.lowConfidence && line.confidence >= 0.85,
  );

  const selectedTrackId = trackToTargetId(pipeline.targetTrack);
  const trackOptions = useMemo(() => {
    const wsOptions = activeWorkspaces.map(w => ({
      value: w.id,
      label: `${w.name || w.title || w.id}${w.effectiveDate ? ` · ${w.effectiveDate}` : ''}`,
    }));
    return wsOptions;
  }, [activeWorkspaces]);
  const activeTarget = trackOptions.some(option => option.value === selectedTrackId);

  const datasetOptions: Array<{ value: DataImportDataset; label: string }> = [
    { value: 'stops', label: msg.datasetStops },
    { value: 'lines', label: msg.datasetLines },
    { value: 'patterns', label: msg.datasetPatterns },
    { value: 'placements', label: msg.datasetPlacements },
  ];

  const preview = pipeline.preview;
  const hasPreviewErrors = Boolean(
    preview && (preview.errorRowCount > 0 || preview.errors.length > 0 || !preview.canCommit),
  );
  const canCommitNow = Boolean(
    preview &&
      preview.canCommit &&
      !hasPreviewErrors &&
      !needsLowConfidenceAck &&
      activeTarget && (!isDocument || reviewedFile) &&
      !pipeline.commitReceipt &&
      !isBusy,
  );
  const canPreviewNow = Boolean(
    activeTarget && (isDocument
      ? reviewedFile && pipeline.targetTrack.kind === 'workspace'
      : pipeline.normalizedStagedResourceId || pipeline.staged?.stagedResourceId) && !isBusy,
  );

  const stageOrder = ['uploading', 'extracting', 'extracted', 'previewing', 'previewed', 'committing', 'committed'];
  const stageIdx = stageOrder.indexOf(pipeline.stage);

  return (
    <Card padding={4}>
      <VStack gap={3} width="100%">
        <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap" width="100%">
          <HStack gap={1.5} vAlign="center" wrap="wrap">
            <Icon
              icon={pipeline.kind === 'table' ? TableCellsIcon : DocumentTextIcon}
              size="sm"
              color="blue"
            />
            <Text type="label" weight="semibold">
              {msg.cardTitle}
            </Text>
            <Text type="code" color="secondary">
              {pipeline.fileName}
            </Text>
          </HStack>
          <Token size="sm" color={badge.color} label={badge.label} />
        </HStack>

        {/* 4-Step Pipeline Progress Tokens */}
        <HStack gap={1.5} wrap="wrap" width="100%">
          <Token
            size="sm"
            color={pipeline.staged ? 'green' : 'blue'}
            label={msg.stepStage}
          />
          <Token
            size="sm"
            color={
              pipeline.sandboxJob || stageIdx >= 2
                ? lowConfidenceTotal > 0
                  ? 'yellow'
                  : 'green'
                : 'gray'
            }
            label={msg.stepSandbox}
          />
          <Token
            size="sm"
            color={
              preview
                ? hasPreviewErrors
                  ? 'red'
                  : 'green'
                : pipeline.stage === 'previewing'
                  ? 'blue'
                  : 'gray'
            }
            label={msg.stepPreview}
          />
          <Token
            size="sm"
            color={pipeline.commitReceipt ? 'green' : 'gray'}
            label={msg.stepCommit}
          />
        </HStack>

        {/* Sandbox Job Details */}
        {pipeline.sandboxJob && (
          <HStack gap={2} vAlign="center" wrap="wrap" width="100%">
            <Text type="supporting" color="secondary">
              {msg.sandboxJobMeta(
                pipeline.sandboxJob.id || pipeline.sandboxJob.jobId || 'job',
                pipeline.sandboxJob.jobKind || pipeline.kind,
              )}
            </Text>
            {pipeline.sandboxJob.scanOcrMode && (
              <Token
                size="sm"
                color="purple"
                label={
                  pipeline.sandboxJob.visionStatus === 'not_executed'
                    ? msg.visionNotExecuted
                    : pipeline.sandboxJob.scanOcrMode === 'offline_ocr_only'
                      ? msg.ocrModeOffline
                      : msg.ocrModeVlm
                }
              />
            )}
          </HStack>
        )}

        {isDocument && pipeline.sandboxJob && (
          <VStack gap={2} width="100%">
            {pipeline.sandboxJob.visionSource && (
              <Text type="supporting">
                {['unknown', 'queued'].includes(pipeline.sandboxJob.visionStatus ?? '') && !pipeline.sandboxJob.vlmPagesUsed
                  ? msg.visionPending(pipeline.sandboxJob.visionSource === 'simulated', pipeline.sandboxJob.visionPagesSent ?? 0)
                  : msg.visionSummary(pipeline.sandboxJob.visionSource === 'simulated',
                    pipeline.sandboxJob.visionPagesSent ?? 0, pipeline.sandboxJob.vlmPagesUsed ?? 0,
                    pipeline.sandboxJob.vlmCreditsCharged ?? 0)}
              </Text>
            )}
            {pipeline.sandboxJob.visionPages?.map(page => (
              <Text key={page.pageNo} type="supporting">
                {msg.visionPage(page.pageNo, page.status, page.recognition === 'succeeded',
                  page.agreesWithLocal === false, page.reason)}
              </Text>
            ))}
            {documentLines?.length ? (
              <List edge="flush" density="compact" hasDividers>
                {documentLines.map(line => (
                  <ListItem
                    key={line.id}
                    label={msg.lowConfidencePageRow(line.pageNo, line.rowIndex, msg.documentSources[line.source])}
                    description={line.rawText}
                  />
                ))}
              </List>
            ) : null}
            {!pipeline.commitReceipt && <Text type="supporting">{msg.reviewNotice}</Text>}
            {reviewedFile && <Text type="code">{reviewedFile.fileName}</Text>}
            {!lowConfidenceTotal && !pipeline.commitReceipt && (
              <CheckboxInput
                size="sm"
                label={msg.reviewNoticeConfirm}
                value={pipeline.lowConfidenceConfirmed}
                onChange={checked => onLowConfidenceConfirm(turnId, checked)}
              />
            )}
          </VStack>
        )}

        {/* Amber <0.85 Low Confidence Manual-Review Guard */}
        {lowConfidenceTotal > 0 && (
          <VStack gap={2} width="100%" className="bb-assistant-lowconf-box">
            <Banner
              status="warning"
              collapsible={false}
              title={msg.lowConfidenceBannerTitle(lowConfidenceTotal)}
              description={msg.lowConfidenceBannerDesc}
            >
              {pipeline.lowConfidenceItems.length > 0 && (
                <List edge="flush" density="compact" hasDividers>
                  {pipeline.lowConfidenceItems.map(item => (
                    <ListItem
                      key={item.id}
                      label={msg.lowConfidencePageRow(item.pageNo, item.rowIndex, item.field ?? msg.documentSources[item.source ?? ''])}
                      description={item.value || msg.reviewReasons[item.reason ?? ''] || item.reason || ''}
                      endContent={
                        <Token
                          size="sm"
                          color="yellow"
                          label={msg.lowConfidenceBadge(Math.round(item.confidence * 100))}
                        />
                      }
                    />
                  ))}
                </List>
              )}
            </Banner>
            <CheckboxInput
              size="sm"
              label={msg.lowConfidenceConfirmLabel}
              value={pipeline.lowConfidenceConfirmed}
              onChange={checked => onLowConfidenceConfirm(turnId, checked)}
            />
          </VStack>
        )}

        {/* Dataset & Target Track Controls */}
        {!pipeline.commitReceipt && (
          <HStack gap={2} vAlign="end" wrap="wrap" width="100%">
            <StackItem size="fill" className="bb-assistant-pipeline-control">
              <Selector
                label={msg.datasetLabel}
                size="sm"
                width="100%"
                value={pipeline.dataset}
                onChange={val => onDatasetChange(turnId, val as DataImportDataset)}
                options={datasetOptions}
                isDisabled={isBusy}
              />
            </StackItem>
            <StackItem size="fill" className="bb-assistant-pipeline-control">
              <Selector
                label={msg.targetTrackLabel}
                size="sm"
                width="100%"
                value={selectedTrackId}
                onChange={val => onTrackChange(turnId, val)}
                options={trackOptions}
                isDisabled={isBusy}
              />
            </StackItem>
          </HStack>
        )}

        {!activeTarget && !pipeline.commitReceipt && (
          <HStack gap={1.5} vAlign="center">
            <Icon icon={ExclamationTriangleIcon} size="sm" color="yellow" />
            <Text type="supporting" color="secondary">
              {msg.liveBatchWarning}
            </Text>
          </HStack>
        )}

        {/* DataIO Preview Summary & Row/Column Error Diagnostics */}
        {preview && (
          <VStack gap={2} width="100%">
            <Divider />
            <Text type="supporting" weight="semibold" hasTabularNumbers>
              {msg.previewSummary(
                preview.totalRowCount,
                preview.validRowCount,
                preview.errorRowCount,
                preview.toCreateCount,
                preview.toUpdateCount,
              )}
            </Text>

            {preview.errors.length > 0 && (
              <Banner
                status="error"
                collapsible={false}
                title={msg.previewErrorsHeading(preview.errors.length)}
              >
                <List edge="flush" density="compact" hasDividers>
                  {preview.errors.map((issue, idx) => (
                    <ListItem
                      key={`${issue.row}-${issue.column}-${issue.code}-${idx}`}
                      label={
                        <HStack gap={1.5} vAlign="center" wrap="wrap">
                          <Text type="code">
                            {msg.previewErrorLocation(issue.row, issue.column)}
                          </Text>
                          <Token size="sm" color="red" label={issue.code} />
                        </HStack>
                      }
                      description={issue.message}
                    />
                  ))}
                </List>
              </Banner>
            )}
          </VStack>
        )}

        {/* Commit Receipt */}
        {pipeline.commitReceipt && (
          <Banner
            status="success"
            collapsible={false}
            title={msg.commitSuccessTitle}
            description={msg.commitSuccessBody(
              pipeline.commitReceipt.createdCount,
              pipeline.commitReceipt.updatedCount,
              pipeline.commitReceipt.unchangedCount,
            )}
          />
        )}

        {/* Pipeline Error */}
        {pipeline.errorMessage && !pipeline.workspaceRequired && (
          <Text type="supporting" className="bb-r13-error-text">
            {pipeline.errorMessage}
          </Text>
        )}

        {/* Pipeline Actions */}
        {!pipeline.commitReceipt && (
          <HStack gap={2} vAlign="center" wrap="wrap" width="100%">
            <input
              ref={replaceInputRef}
              aria-label={uploadLabel}
              className="bb-assistant-hidden-file-input"
              type="file"
              accept={isDocument ? '.csv,.tsv,.xlsx' : TABLE_ACCEPT_ATTR}
              onChange={e => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (file) {
                  onReplaceFile(turnId, file);
                }
              }}
            />
            <Button
              label={preview ? msg.recheckPreviewBtn : msg.runPreviewBtn}
              size="sm"
              variant="secondary"
              isLoading={pipeline.stage === 'previewing'}
              isDisabled={!canPreviewNow}
              icon={<Icon icon={ArrowPathIcon} size="sm" />}
              onClick={() => onRunPreview(turnId)}
            />
            <Button
              label={uploadLabel}
              size="sm"
              variant="ghost"
              isDisabled={isBusy}
              onClick={() => replaceInputRef.current?.click()}
            />
            <Button
              label={msg.commitBtn}
              size="sm"
              variant="primary"
              isLoading={pipeline.stage === 'committing'}
              isDisabled={!canCommitNow}
              onClick={() => onCommitImport(turnId)}
            />
          </HStack>
        )}
      </VStack>
    </Card>
  );
}

function WorkspaceRequiredRecoveryCard({
  locale,
  turnId,
  guidance,
  activeWorkspaces,
  hasWorkspaceWritePermission,
  onSelectWorkspace,
  onCreateWorkspace,
  onOpenWorkspaces,
}: {
  locale: AppLocale;
  turnId: string;
  guidance: WorkspaceRequiredGuidance;
  activeWorkspaces: readonly WorkspaceSummary[];
  hasWorkspaceWritePermission: boolean;
  onSelectWorkspace: (turnId: string, workspaceId: string) => void;
  onCreateWorkspace: (
    turnId: string,
    input: { name: string; effectiveDate: string },
  ) => Promise<string | null>;
  onOpenWorkspaces: () => void;
}) {
  const msg = getMessages(locale).assistant.workspaceRecovery;
  const [wsName, setWsName] = useState(
    locale === 'en-US' ? 'Agent Batch Draft Workspace' : 'Agent 批量调线工作空间',
  );
  const [effectiveDate, setEffectiveDate] = useState(defaultEffectiveDateIso);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const mergedWorkspaces = useMemo<WorkspaceRequiredOption[]>(() => {
    const map = new Map<string, WorkspaceRequiredOption>();
    for (const item of guidance.availableWorkspaces) {
      map.set(item.id, item);
    }
    for (const ws of activeWorkspaces) {
      if (!map.has(ws.id)) {
        map.set(ws.id, {
          id: ws.id,
          name: ws.name || ws.title || ws.id,
          effectiveDate: ws.effectiveDate,
          status: ws.status,
          rev: ws.rev,
        });
      }
    }
    return Array.from(map.values());
  }, [guidance.availableWorkspaces, activeWorkspaces]);

  const canCreate = hasWorkspaceWritePermission && guidance.canCreateWorkspace;

  const handleCreate = async () => {
    if (!canCreate || !wsName.trim() || !effectiveDate.trim()) return;
    setCreating(true);
    setCreateError(null);
    try {
      await onCreateWorkspace(turnId, { name: wsName, effectiveDate });
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : String(err));
    } finally {
      setCreating(false);
    }
  };

  return (
    <Card padding={4}>
      <VStack gap={3} width="100%">
        <Banner
          status="warning"
          collapsible={false}
          title={msg.title}
          description={guidance.message || msg.description}
        />

        {mergedWorkspaces.length > 0 && (
          <VStack gap={1.5} width="100%">
            <Text type="label" weight="semibold">
              {msg.selectExistingHeading}
            </Text>
            <List edge="flush" density="compact" hasDividers>
              {mergedWorkspaces.map(ws => (
                <ListItem
                  key={ws.id}
                  label={ws.name}
                  description={
                    ws.effectiveDate ? `${ws.effectiveDate} · ${ws.id}` : ws.id
                  }
                  endContent={
                    <Button
                      label={msg.selectWorkspaceBtn}
                      size="sm"
                      variant="secondary"
                      onClick={() => onSelectWorkspace(turnId, ws.id)}
                    />
                  }
                />
              ))}
            </List>
          </VStack>
        )}

        <Divider />

        {canCreate ? (
          <VStack gap={2} width="100%">
            <Text type="label" weight="semibold">
              {msg.createSectionHeading}
            </Text>
            <HStack gap={2} vAlign="end" wrap="wrap" width="100%">
              <StackItem size="fill" className="bb-assistant-pipeline-control">
                <TextInput
                  label={msg.nameLabel}
                  size="sm"
                  value={wsName}
                  onChange={setWsName}
                  placeholder={msg.namePlaceholder}
                />
              </StackItem>
              <StackItem size="static" className="bb-assistant-date-slot">
                <TextInput
                  label={msg.effectiveDateLabel}
                  size="sm"
                  value={effectiveDate}
                  onChange={setEffectiveDate}
                  placeholder="2026-05-01"
                />
              </StackItem>
            </HStack>
            {createError && (
              <Text type="supporting" className="bb-r13-error-text">
                {createError}
              </Text>
            )}
            <HStack gap={2} wrap="wrap">
              <Button
                label={msg.createAndSelectBtn}
                size="sm"
                variant="primary"
                isLoading={creating}
                isDisabled={!wsName.trim() || !effectiveDate.trim()}
                icon={<Icon icon={FolderPlusIcon} size="sm" />}
                onClick={() => void handleCreate()}
              />
              <Button
                label={msg.openWorkspacesBtn}
                size="sm"
                variant="ghost"
                icon={<Icon icon={ArrowTopRightOnSquareIcon} size="sm" />}
                onClick={onOpenWorkspaces}
              />
            </HStack>
          </VStack>
        ) : (
          <Banner
            status="error"
            collapsible={false}
            title={msg.missingPermissionNotice}
          />
        )}
      </VStack>
    </Card>
  );
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function resolveLogicalToolName(call: AssistantToolCallRecord): string {
  if (call.name === 'busbox_tool_execute' && call.summary && call.summary !== call.name) {
    return call.summary;
  }
  return inferLogicalToolNameFromPreview(call.dataPreview) || call.name;
}

function CodeModeSummaryCard({
  calls,
  locale,
}: {
  calls: readonly AssistantToolCallRecord[];
  locale: AppLocale;
}) {
  const cmCalls = calls.filter(c => resolveLogicalToolName(c) === 'busbox_code_mode');
  if (cmCalls.length === 0) return null;

  const msg = getMessages(locale).assistant;
  const latest = [...cmCalls].reverse().find(c => isPlainRecord(c.dataPreview)) ?? cmCalls[0];
  const preview = isPlainRecord(latest?.dataPreview) ? latest.dataPreview : undefined;

  return (
    <Card elevation="none" padding={3}>
      <VStack gap={1} width="100%" data-testid="code-mode-summary-card">
        <HStack gap={1.5} vAlign="center" wrap="wrap">
          <Token size="sm" color="purple" label={msg.codeModeTitle} />
          <Text type="supporting" color="secondary">
            {msg.codeModeSummary(cmCalls.length)}
          </Text>
        </HStack>
        {preview && (
          <HStack gap={1.5} wrap="wrap">
            {Object.entries(preview)
              .slice(0, 6)
              .map(([key, val]) => (
                <Token
                  key={key}
                  size="sm"
                  color="gray"
                  label={`${key}: ${Array.isArray(val) ? val.length : String(val)}`}
                />
              ))}
          </HStack>
        )}
      </VStack>
    </Card>
  );
}

function SessionFileRevisionCard({
  turn,
  sessionId,
  client,
  locale,
}: {
  turn: AssistantTurnRecord;
  sessionId: string;
  client: AgentApiClient;
  locale: AppLocale;
}) {
  const [rolledRevNo, setRolledRevNo] = useState<number | null>(null);
  const [rollingBack, setRollingBack] = useState(false);
  const [rollbackErr, setRollbackErr] = useState<string | null>(null);

  const fileCalls = turn.toolCalls.filter(c => {
    const ln = resolveLogicalToolName(c);
    return (
      ln === 'session_file_inspect' ||
      ln === 'session_file_stage_transform' ||
      ln === 'session_file_commit_revision'
    );
  });

  let fileId = turn.attachment?.sessionFileId;
  let filename = turn.attachment?.fileName ?? '';
  let revisionNo = 1;
  let stageSummary = '';

  for (const call of fileCalls) {
    if (!isPlainRecord(call.dataPreview)) continue;
    if (isPlainRecord(call.dataPreview.file)) {
      const f = call.dataPreview.file;
      if (typeof f.id === 'string' && f.id) fileId = f.id;
      if (typeof f.filename === 'string' && f.filename) filename = f.filename;
      if (typeof f.currentRevisionNo === 'number') revisionNo = f.currentRevisionNo;
    } else {
      if (typeof call.dataPreview.fileId === 'string' && call.dataPreview.fileId) {
        fileId = call.dataPreview.fileId;
      }
      if (typeof call.dataPreview.filename === 'string' && call.dataPreview.filename) {
        filename = call.dataPreview.filename;
      }
      if (typeof call.dataPreview.revisionNo === 'number') {
        revisionNo = call.dataPreview.revisionNo;
      }
    }
    if (typeof call.dataPreview.summary === 'string' && call.dataPreview.summary) {
      stageSummary = call.dataPreview.summary;
    }
  }

  if (!fileId || !sessionId) return null;

  const effectiveRev = rolledRevNo ?? revisionNo;
  const downloadHref = client.getSessionFileDownloadUrl(sessionId, fileId, effectiveRev);

  const handleRollback = async (event: TrustedClickEventLike) => {
    if (!isTrustedUserClick(event) || rollingBack || effectiveRev <= 1) return;
    setRollingBack(true);
    setRollbackErr(null);
    try {
      const res = await client.rollbackSessionFile(sessionId, fileId, 1);
      setRolledRevNo(res.data.file.currentRevisionNo ?? effectiveRev + 1);
    } catch (err) {
      setRollbackErr(formatApiProblemMessage(err, locale).description);
    } finally {
      setRollingBack(false);
    }
  };

  const msg = getMessages(locale).assistant;
  return (
    <Card elevation="none" padding={3}>
      <VStack gap={1.5} width="100%" data-testid="session-file-revision-card">
        <HStack gap={1.5} vAlign="center" wrap="wrap">
          <Token size="sm" color="blue" label={msg.sessionFileLabel(filename || fileId)} />
          <Token size="sm" color="green" label={`v${effectiveRev}`} />
        </HStack>
        {stageSummary && (
          <Text type="supporting" color="secondary">
            {stageSummary}
          </Text>
        )}
        <HStack gap={2} vAlign="center" wrap="wrap">
          <Link href={downloadHref} target="_blank" rel="noopener noreferrer">
            {msg.sessionFileDownloadCurrent(effectiveRev)}
          </Link>
          {effectiveRev > 1 && (
            <Button
              label={msg.sessionFileRollbackV1Btn}
              size="sm"
              variant="secondary"
              isLoading={rollingBack}
              data-testid={`session-file-rollback-${fileId}`}
              onClick={e => void handleRollback(e)}
            />
          )}
        </HStack>
        {rollbackErr && (
          <Banner status="error" collapsible={false} title={rollbackErr} />
        )}
      </VStack>
    </Card>
  );
}

function KnowledgeCitationsCard({
  calls,
  client,
  locale,
}: {
  calls: readonly AssistantToolCallRecord[];
  client: AgentApiClient;
  locale: AppLocale;
}) {
  const [verifyMap, setVerifyMap] = useState<
    Record<
      string,
      | { status: 'loading' }
      | { status: 'verified'; citation: KnowledgeVerifiedCitation }
      | { status: 'error'; message: string }
    >
  >({});

  const msg = getMessages(locale).assistant;
  const citations: KnowledgeCitationSummary[] = [];
  let modeLabel = '';
  const seenIds = new Set<string>();

  for (const call of calls) {
    const ln = resolveLogicalToolName(call);
    if (ln !== 'knowledge_search' && ln !== 'knowledge_get_citation') continue;
    if (!isPlainRecord(call.dataPreview)) continue;
    const rawMode =
      typeof call.dataPreview.retrievalMode === 'string'
        ? call.dataPreview.retrievalMode
        : typeof call.dataPreview.mode === 'string'
          ? call.dataPreview.mode
          : '';
    if (rawMode === 'hybrid_rrf') modeLabel = msg.knowledgeModeHybridRrf;
    else if (rawMode === 'lexical' && !modeLabel) modeLabel = msg.knowledgeModeLexical;

    const list = Array.isArray(call.dataPreview.citations)
      ? call.dataPreview.citations
      : typeof call.dataPreview.citationId === 'string'
        ? [call.dataPreview]
        : [];
    for (const raw of list) {
      if (!isPlainRecord(raw) || typeof raw.citationId !== 'string' || !raw.citationId.trim()) {
        continue;
      }
      const cid = raw.citationId.trim();
      if (seenIds.has(cid)) continue;
      seenIds.add(cid);
      citations.push({
        citationId: cid,
        ...(typeof raw.documentId === 'string' ? { documentId: raw.documentId } : {}),
        title: typeof raw.title === 'string' && raw.title.trim() ? raw.title.trim() : '企业知识文档',
        ...(typeof raw.sourceUri === 'string' ? { sourceUri: raw.sourceUri } : {}),
        locator: typeof raw.locator === 'string' && raw.locator.trim() ? raw.locator.trim() : '摘录',
        excerpt: typeof raw.excerpt === 'string' ? raw.excerpt : '',
        ...(typeof raw.excerptHash === 'string' ? { excerptHash: raw.excerptHash } : {}),
      });
    }
  }

  if (citations.length === 0) return null;

  const handleVerify = async (citationId: string) => {
    setVerifyMap(prev => ({ ...prev, [citationId]: { status: 'loading' } }));
    try {
      const res = await client.verifyKnowledgeCitation(citationId);
      setVerifyMap(prev => ({
        ...prev,
        [citationId]: { status: 'verified', citation: res.data.citation },
      }));
    } catch (err) {
      setVerifyMap(prev => ({
        ...prev,
        [citationId]: {
          status: 'error',
          message: formatApiProblemMessage(err, locale).description,
        },
      }));
    }
  };

  return (
    <Card elevation="none" padding={3}>
      <VStack gap={2} width="100%" data-testid="knowledge-citation-card">
        <HStack gap={1.5} vAlign="center" wrap="wrap">
          <Token size="sm" color="green" label={msg.knowledgeCitationsHeader(citations.length)} />
          {modeLabel && <Token size="sm" color="blue" label={modeLabel} />}
        </HStack>
        {citations.map(cit => {
          const v = verifyMap[cit.citationId];
          return (
            <VStack key={cit.citationId} gap={1} width="100%">
              <HStack gap={1.5} vAlign="center" wrap="wrap">
                <Text type="label" weight="semibold">
                  {`${cit.title} · ${cit.locator}`}
                </Text>
                <Button
                  label={msg.knowledgeVerifyBtn}
                  size="sm"
                  variant="secondary"
                  isLoading={v?.status === 'loading'}
                  data-testid={`verify-citation-${cit.citationId}`}
                  onClick={() => void handleVerify(cit.citationId)}
                />
              </HStack>
              {cit.excerpt && (
                <Text type="supporting" color="secondary">
                  {cit.excerpt}
                </Text>
              )}
              {v?.status === 'verified' && (
                <Banner
                  status="success"
                  collapsible={false}
                  title={msg.knowledgeVerifiedBannerTitle(v.citation.locator)}
                  description={v.citation.excerpt}
                />
              )}
              {v?.status === 'error' && (
                <Banner
                  status="error"
                  collapsible={false}
                  title={`引用核验被拒：${v.message}`}
                />
              )}
            </VStack>
          );
        })}
      </VStack>
    </Card>
  );
}

export interface AssistantMessageStreamProps {
  locale: AppLocale;
  sessionId?: string;
  agentClient?: AgentApiClient;
  turns: readonly AssistantTurnRecord[];
  currentPageTrack: TrackRef;
  workspaceDisplayName?: string;
  activeWorkspaces: readonly WorkspaceSummary[];
  hasWorkspaceWritePermission: boolean;
  reconnectCount: number;
  stepUpPrompt: AssistantStepUpPrompt | null;
  checkingStepUp: boolean;
  onRecheckStepUp: () => void;
  onDismissStepUp: () => void;
  onApproveCard: (card: AssistantApprovalCardRecord) => void;
  onRejectCard: (card: AssistantApprovalCardRecord) => void;
  onReprepareCard: (turnId: string, card: AssistantApprovalCardRecord) => void;
  onOpenGovernance: (approvalId?: string) => void;
  onNavigatePath: (path: string, search?: Record<string, string>) => void;
  onPipelineDatasetChange: (turnId: string, dataset: DataImportDataset) => void;
  onPipelineTrackChange: (turnId: string, nextTrackId: string) => void;
  onPipelineLowConfidenceConfirm: (turnId: string, confirmed: boolean) => void;
  onRunPipelinePreview: (turnId: string) => void;
  onReplacePipelineFile: (turnId: string, file: File) => void;
  onCommitPipelineImport: (turnId: string) => void;
  onSelectWorkspaceRecovery: (turnId: string, workspaceId: string) => void;
  onCreateWorkspaceRecovery: (
    turnId: string,
    input: { name: string; effectiveDate: string },
  ) => Promise<string | null>;
}

export function AssistantMessageStream({
  locale,
  sessionId,
  agentClient = defaultAgentClient,
  turns,
  currentPageTrack,
  workspaceDisplayName,
  activeWorkspaces,
  hasWorkspaceWritePermission,
  reconnectCount,
  stepUpPrompt,
  checkingStepUp,
  onRecheckStepUp,
  onDismissStepUp,
  onApproveCard,
  onRejectCard,
  onReprepareCard,
  onOpenGovernance,
  onNavigatePath,
  onPipelineDatasetChange,
  onPipelineTrackChange,
  onPipelineLowConfidenceConfirm,
  onRunPipelinePreview,
  onReplacePipelineFile,
  onCommitPipelineImport,
  onSelectWorkspaceRecovery,
  onCreateWorkspaceRecovery,
}: AssistantMessageStreamProps) {
  const msg = getMessages(locale).assistant;
  const storeSessionId = useAssistantStore(s => s.activeSessionId);
  const resolvedSessionId = sessionId ?? storeSessionId ?? '';

  return (
    <>
      {stepUpPrompt && (
        <Banner
          status="warning"
          collapsible={false}
          title={msg.stream.stepUpTitle}
          description={stepUpPrompt.message || msg.stream.stepUpDescription}
        >
          <HStack gap={2} wrap="wrap" vAlign="center">
            {stepUpPrompt.authorizeUrl && (
              <Link href={stepUpPrompt.authorizeUrl} target="_blank" rel="noopener noreferrer">
                {msg.stream.stepUpOpenAuthBtn}
              </Link>
            )}
            <Button
              label={msg.stream.stepUpRecheckBtn}
              size="sm"
              variant="secondary"
              isLoading={checkingStepUp}
              onClick={onRecheckStepUp}
            />
            <Button
              label={msg.stream.stepUpDismissBtn}
              size="sm"
              variant="ghost"
              onClick={onDismissStepUp}
            />
          </HStack>
        </Banner>
      )}

      {turns.map(turn => {
        const wsGuidance = turn.workspaceRequired ?? turn.pipeline?.workspaceRequired;
        const checkReceipt = turn.runId && turn.chargedMicro === undefined &&
          (turn.status === 'failed' || turn.status === 'cancelled');
        const usageLabel = checkReceipt ? undefined : turnUsage(turn, locale);
        const hasApprovalRiskCall =
          turn.approvalCards.length > 0 ||
          turn.toolCalls.some(c => c.riskLevel === 'L1' || c.riskLevel === 'L2');
        const stateDeltas = turn.stateDeltas ?? [];
        const steers = turn.steers ?? [];

        return (
          <VStack key={turn.id} gap={2} width="100%" className="bb-assistant-msg-col">
            <ChatMessage sender="user">
              <ChatMessageBubble>
                {turn.attachment
                  ? `${msg.attachmentPrefix(turn.attachment.fileName)}\n${turn.userText}`
                  : turn.userText}
              </ChatMessageBubble>
            </ChatMessage>

            <ChatMessage sender="assistant">
              <VStack gap={2} width="100%" className="bb-assistant-msg-col">
                {steers.length > 0 && (
                  <HStack gap={1} wrap="wrap" width="100%">
                    {steers.flatMap((st, sIdx) =>
                      st.instructions.map((ins, iIdx) => (
                        <Token
                          key={`steer-${sIdx}-${iIdx}`}
                          size="sm"
                          color="blue"
                          label={msg.stream.steerAppliedBadge(ins)}
                        />
                      )),
                    )}
                  </HStack>
                )}
                {turn.toolCalls.length > 0 && (
                  <VStack gap={1} width="100%">
                    <HStack gap={1.5} vAlign="center" wrap="wrap">
                      <Token
                        size="sm"
                        color={hasApprovalRiskCall ? 'orange' : 'green'}
                        label={
                          hasApprovalRiskCall
                            ? msg.stream.toolCallsApprovalBadge
                            : msg.stream.toolCallsL0Badge
                        }
                      />
                      {reconnectCount > 0 && turn.status === 'streaming' && (
                        <Token
                          size="sm"
                          color="yellow"
                          label={msg.stream.reconnectingBadge(reconnectCount)}
                        />
                      )}
                    </HStack>
                    <ChatToolCalls
                      label={msg.toolCallsGroupLabel(turn.toolCalls.length)}
                      calls={turn.toolCalls}
                    />
                  </VStack>
                )}

                <CodeModeSummaryCard calls={turn.toolCalls} locale={locale} />
                <SessionFileRevisionCard
                  turn={turn}
                  sessionId={resolvedSessionId}
                  client={agentClient}
                  locale={locale}
                />
                <KnowledgeCitationsCard
                  calls={turn.toolCalls}
                  client={agentClient}
                  locale={locale}
                />

                {stateDeltas.length > 0 && (
                  <Card elevation="none" padding={3}>
                    <VStack gap={1} width="100%">
                      <HStack gap={1.5} vAlign="center">
                        <Icon icon={SparklesIcon} size="sm" color="purple" />
                        <Text type="label" weight="semibold">
                          {msg.stream.stateDeltaBadge(stateDeltas.length)}
                        </Text>
                      </HStack>
                      <HStack gap={1} wrap="wrap">
                        {stateDeltas.map(delta => (
                          <Token
                            key={`${delta.seq}-${delta.target}`}
                            size="sm"
                            color="purple"
                            label={msg.stream.stateDeltaDetail(
                              delta.target,
                              delta.baseRev,
                              delta.opCount,
                            )}
                          />
                        ))}
                      </HStack>
                    </VStack>
                  </Card>
                )}

                {turn.pipeline && (
                  <AttachmentPipelineCard
                    locale={locale}
                    turnId={turn.id}
                    pipeline={turn.pipeline}
                    activeWorkspaces={activeWorkspaces}
                    onDatasetChange={onPipelineDatasetChange}
                    onTrackChange={onPipelineTrackChange}
                    onLowConfidenceConfirm={onPipelineLowConfidenceConfirm}
                    onRunPreview={onRunPipelinePreview}
                    onReplaceFile={onReplacePipelineFile}
                    onCommitImport={onCommitPipelineImport}
                  />
                )}

                {wsGuidance && (
                  <WorkspaceRequiredRecoveryCard
                    locale={locale}
                    turnId={turn.id}
                    guidance={wsGuidance}
                    activeWorkspaces={activeWorkspaces}
                    hasWorkspaceWritePermission={hasWorkspaceWritePermission}
                    onSelectWorkspace={onSelectWorkspaceRecovery}
                    onCreateWorkspace={onCreateWorkspaceRecovery}
                    onOpenWorkspaces={() => onNavigatePath('/workspaces')}
                  />
                )}

                {turn.markdown && (
                  <Markdown density="compact" contentWidth="100%">
                    {turn.markdown}
                  </Markdown>
                )}

                {usageLabel && (
                  <Text type="supporting" weight="semibold" hasTabularNumbers>
                    {usageLabel}
                  </Text>
                )}
                {checkReceipt && (
                  <FinalCharge turn={turn} locale={locale} client={agentClient} sessionId={resolvedSessionId} />
                )}
                {turn.usage && (
                  <Text type="supporting" color="secondary" hasTabularNumbers>
                    {msg.stream.usageMetricsSummary({
                      inputTokens: turn.usage.inputTokens,
                      outputTokens: turn.usage.outputTokens,
                      cacheReadTokens: turn.usage.cacheReadTokens,
                      cacheWriteTokens: turn.usage.cacheWriteTokens,
                      reasoningTokens: turn.usage.reasoningTokens,
                      cacheHitRatePct:
                        turn.cacheHitRatePct ??
                        computeCacheHitRatePct(turn.usage.cacheReadTokens, turn.usage.inputTokens),
                    })}
                  </Text>
                )}

                {turn.status === 'streaming' && !turn.markdown && (
                  <Text type="supporting" color="secondary">
                    {msg.streamingLabel}
                  </Text>
                )}

                {turn.errorMessage && !wsGuidance && (
                  <Text type="supporting" className="bb-r13-error-text">
                    {agentRestriction(turn.errorCode, locale) ?? turn.errorMessage}
                  </Text>
                )}

                {turn.approvalCards.map(card => (
                  <PreparedActionCard
                    key={card.approvalId}
                    locale={locale}
                    card={card}
                    currentPageTrack={currentPageTrack}
                    currentPageTrackLabel={workspaceDisplayName}
                    onApprove={onApproveCard}
                    onReject={onRejectCard}
                    onReprepare={target => onReprepareCard(turn.id, target)}
                    onOpenGovernance={onOpenGovernance}
                  />
                ))}

                {turn.navCards.length > 0 && (
                  <VStack gap={1} width="100%">
                    <Text type="supporting" color="secondary">
                      {msg.navCardHint}
                    </Text>
                    <HStack gap={1.5} wrap="wrap">
                      {turn.navCards.map(navCard => (
                        <Button
                          key={navCard.callId}
                          label={navCard.label}
                          size="sm"
                          variant="secondary"
                          icon={<Icon icon={ArrowTopRightOnSquareIcon} size="sm" />}
                          onClick={event => {
                            if (!isTrustedUserClick(event as TrustedClickEventLike)) return;
                            onNavigatePath(navCard.to, navCard.search);
                          }}
                        />
                      ))}
                    </HStack>
                  </VStack>
                )}
              </VStack>
            </ChatMessage>
          </VStack>
        );
      })}
    </>
  );
}

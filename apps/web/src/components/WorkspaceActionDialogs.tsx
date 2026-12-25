import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { Divider } from '@astryxdesign/core/Divider';
import { Grid } from '@astryxdesign/core/Grid';
import { HStack, Layout, LayoutContent, LayoutFooter, VStack } from '@astryxdesign/core/Layout';
import { Link } from '@astryxdesign/core/Link';
import { List, ListItem } from '@astryxdesign/core/List';
import { MetadataList, MetadataListItem } from '@astryxdesign/core/MetadataList';
import { Section } from '@astryxdesign/core/Section';
import { Heading, Text } from '@astryxdesign/core/Text';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Token } from '@astryxdesign/core/Token';
import { useApiClient, useSession } from '../api/ApiContext';
import { formatApiProblemMessage, isStepUpRequiredError, type FormattedProblem } from '../api/errors';
import type {
  DiscardPreviewResponse,
  PublishWorkspaceResult,
  ReschedulePreviewResponse,
  WorkspaceImpactBoardsResponse,
  WorkspaceMergePreview,
  WorkspaceRecord,
} from '../api/types';
import type { AppLocale } from '../i18n/locale';
import { AUTH_ME_QUERY_KEY, businessQueryKey } from '../state/queryKeys';
import { FormField } from './FormField';

/* ── 1. Create Change Workspace Dialog ──────────────────────────────────── */

export function CreateWorkspaceDialog({
  isOpen,
  locale,
  onClose,
  onCreated,
}: {
  isOpen: boolean;
  locale: AppLocale;
  onClose: () => void;
  onCreated: (workspaceId: string) => void;
}) {
  const isEn = locale === 'en-US';
  const api = useApiClient();
  const [name, setName] = useState('');
  const [effectiveDate, setEffectiveDate] = useState('2026-10-01');
  const [sortOrderText, setSortOrderText] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<FormattedProblem | null>(null);

  useEffect(() => {
    if (isOpen) {
      setError(null);
    }
  }, [isOpen]);

  const createMutation = useMutation({
    mutationFn: async () => {
      const parsedOrder = sortOrderText.trim() ? Number(sortOrderText.trim()) : undefined;
      return api.createWorkspace({
        name: name.trim(),
        effectiveDate: effectiveDate.trim(),
        ...(parsedOrder !== undefined && Number.isInteger(parsedOrder) && parsedOrder >= 1
          ? { sortOrder: parsedOrder }
          : {}),
        description: description.trim(),
      });
    },
    onSuccess: res => {
      setName('');
      setSortOrderText('');
      setDescription('');
      setError(null);
      onCreated(res.data.item.id);
      onClose();
    },
    onError: err => {
      setError(formatApiProblemMessage(err, locale));
    },
  });

  const canSubmit = name.trim().length > 0 && /^\d{4}-\d{2}-\d{2}$/.test(effectiveDate.trim());

  return (
    <Dialog
      isOpen={isOpen}
      onOpenChange={open => {
        if (!open) onClose();
      }}
      width={560}
      padding={0}
    >
      <Layout
        height="auto"
        header={
          <DialogHeader
            title={isEn ? 'Create Change Workspace' : '新建变更工作空间'}
            onOpenChange={open => {
              if (!open) onClose();
            }}
          />
        }
        content={
          <LayoutContent padding={5}>
            <VStack gap={3} width="100%">
              {error && (
                <Banner status="error" title={error.title} description={error.description} />
              )}
              <FormField label={isEn ? 'Workspace Name' : '工作空间名称'} required>
                <TextInput
                  label={isEn ? 'Workspace Name' : '工作空间名称'}
                  isLabelHidden
                  size="sm"
                  width="100%"
                  placeholder={isEn ? 'e.g. Autumn Trunk Realignment' : '例如：9月秋季主干线调整'}
                  value={name}
                  onChange={setName}
                />
              </FormField>
              <Grid columns={{ minWidth: 180, max: 2, repeat: 'fit' }} columnGap={3} rowGap={3}>
                <FormField label={isEn ? 'Effective Date (YYYY-MM-DD)' : '计划生效日期'} required>
                  <TextInput
                    label={isEn ? 'Effective Date' : '计划生效日期'}
                    isLabelHidden
                    size="sm"
                    width="100%"
                    placeholder="2026-10-01"
                    value={effectiveDate}
                    onChange={setEffectiveDate}
                  />
                </FormField>
                <FormField label={isEn ? 'Same-Day Sort Order (auto if empty)' : '同日排序序号（留空自动递增）'}>
                  <TextInput
                    label={isEn ? 'Same-Day Sort Order' : '同日排序序号'}
                    isLabelHidden
                    size="sm"
                    width="100%"
                    inputMode="numeric"
                    placeholder={isEn ? 'Auto' : '留空自动分配'}
                    value={sortOrderText}
                    onChange={setSortOrderText}
                  />
                </FormField>
              </Grid>
              <FormField label={isEn ? 'Description' : '调整说明'}>
                <TextArea
                  label={isEn ? 'Description' : '调整说明'}
                  isLabelHidden
                  size="sm"
                  width="100%"
                  rows={3}
                  value={description}
                  onChange={setDescription}
                />
              </FormField>
            </VStack>
          </LayoutContent>
        }
        footer={
          <LayoutFooter padding={3} hasDivider>
            <HStack hAlign="end" gap={2} width="100%">
              <Button label={isEn ? 'Cancel' : '取消'} variant="ghost" size="sm" onClick={onClose} />
              <Button
                label={isEn ? 'Create Workspace' : '创建工作空间'}
                variant="primary"
                size="sm"
                isDisabled={!canSubmit}
                isLoading={createMutation.isPending}
                onClick={() => createMutation.mutate()}
              />
            </HStack>
          </LayoutFooter>
        }
      />
    </Dialog>
  );
}

/* ── 2. Head-of-Queue Publish Dialog (WORKSPACE_ORDER_BLOCKED + /auth/step-up) ── */

export function PublishWorkspaceDialog({
  isOpen,
  workspace,
  preview,
  impact,
  locale,
  onClose,
  onSelectWorkspace,
  onPublished,
}: {
  isOpen: boolean;
  workspace: WorkspaceRecord | null;
  preview: WorkspaceMergePreview | null;
  impact: WorkspaceImpactBoardsResponse | null;
  locale: AppLocale;
  onClose: () => void;
  onSelectWorkspace: (wsId: string) => void;
  onPublished: (result: PublishWorkspaceResult) => void;
}) {
  const isEn = locale === 'en-US';
  const api = useApiClient();
  const queryClient = useQueryClient();
  const { session } = useSession();

  const [stepUpUrl, setStepUpUrl] = useState<string | null>(null);
  const [stepUpRequired, setStepUpRequired] = useState(false);
  const [checkingSession, setCheckingSession] = useState(false);
  const [publishReceipt, setPublishReceipt] = useState<PublishWorkspaceResult | null>(null);
  const [error, setError] = useState<FormattedProblem | null>(null);

  useEffect(() => {
    if (isOpen) {
      setStepUpUrl(null);
      setStepUpRequired(false);
      setPublishReceipt(null);
      setError(null);
    }
  }, [isOpen, workspace?.id]);

  const isQueueHead = preview?.isQueueHead ?? false;
  const previewConflicts = Array.isArray(preview?.conflicts) ? preview.conflicts : [];
  const previewInvariants = Array.isArray(preview?.invariantViolations)
    ? preview.invariantViolations
    : [];
  const previewCandidateRegions = Array.isArray(preview?.candidateRegions)
    ? preview.candidateRegions
    : [];
  const previewDeltas = Array.isArray(preview?.deltas) ? preview.deltas : [];
  const unresolvedCount = previewConflicts.length;
  const invariantCount = previewInvariants.length;
  const pendingProvisionRegions = previewCandidateRegions.filter(
    r => r.status === 'pending_provision',
  );
  const missingMasterWrite = pendingProvisionRegions.some(r => !r.canCurrentPrincipalProvision);

  const stepUpMutation = useMutation({
    mutationFn: async () =>
      api.requestStepUp({
        acrValues: 'aal2',
        returnTo: workspace ? `/workspaces?selectedId=${encodeURIComponent(workspace.id)}` : '/workspaces',
      }),
    onSuccess: res => {
      setError(null);
      setStepUpUrl(res.data.authorizeUrl);
    },
    onError: err => {
      setError(formatApiProblemMessage(err, locale));
    },
  });

  const handleRecheckSession = async () => {
    setCheckingSession(true);
    try {
      const me = await api.getAuthMe();
      queryClient.setQueryData(AUTH_ME_QUERY_KEY, me.data);
      setStepUpRequired(false);
      setStepUpUrl(null);
      setError(null);
    } catch (err) {
      setError(formatApiProblemMessage(err, locale));
    } finally {
      setCheckingSession(false);
    }
  };

  const publishMutation = useMutation({
    mutationFn: async () => {
      if (!workspace || !preview) {
        throw new Error('Workspace preview not loaded');
      }
      return api.publishWorkspace(workspace.id, {
        baseRev: workspace.rev,
        expectedChainRev: preview.chainRev,
        expectedPreviewDigest: preview.previewDigest,
        expectedParentDigest: preview.parentDigest,
      });
    },
    onSuccess: res => {
      setError(null);
      setPublishReceipt(res.data);
      onPublished(res.data);
    },
    onError: err => {
      setStepUpRequired(isStepUpRequiredError(err));
      setError(formatApiProblemMessage(err, locale));
    },
  });

  const canConfirmPublish =
    Boolean(workspace && preview) &&
    isQueueHead &&
    unresolvedCount === 0 &&
    invariantCount === 0 &&
    !missingMasterWrite &&
    session.permissions.includes('busbox.workspace.publish');

  return (
    <Dialog
      isOpen={isOpen && Boolean(workspace)}
      onOpenChange={open => {
        if (!open) onClose();
      }}
      width={680}
      padding={0}
    >
      <Layout
        height="auto"
        header={
          <DialogHeader
            title={
              publishReceipt
                ? isEn
                  ? 'Workspace Published to Live'
                  : '工作空间已原子发布至 Live'
                : isEn
                  ? 'Publish Queue-Head Workspace'
                  : '队首工作空间原子发布确认'
            }
            onOpenChange={open => {
              if (!open) onClose();
            }}
          />
        }
        content={
          <LayoutContent padding={5}>
            <VStack gap={4} width="100%" className="bb-dialog-scroll">
              {publishReceipt ? (
                <>
                  <Banner
                    status="success"
                    title={
                      isEn
                        ? `Published atomically to Live v${publishReceipt.publishedLiveRev}`
                        : `已原子合并发布至 Live 正式库 v${publishReceipt.publishedLiveRev}，空间进入只读终态`
                    }
                    description={
                      !publishReceipt.outboxEventType
                        ? (isEn ? 'Published to Live. The audit record and network change are available.' : '正式库已更新，可查看审计记录和线网变更。')
                        : isEn
                        ? `Outbox event ${publishReceipt.outboxEventType} enqueued for bb-worker impact evaluation.`
                        : `同事务已写入双主体审计与 Outbox 事件 ${publishReceipt.outboxEventType}，后台 bb-worker 将幂等推进下游影响评估。`
                    }
                  />
                  <MetadataList label={{ position: 'start', width: 132 }}>
                    <MetadataListItem label={isEn ? 'Published Live Rev' : '正式库新修订'}>
                      {`v${publishReceipt.publishedLiveRev}`}
                    </MetadataListItem>
                    <MetadataListItem label={isEn ? 'Chain Rev' : '队列链版本'}>
                      {`v${publishReceipt.chainRev}`}
                    </MetadataListItem>
                    {publishReceipt.outboxEventType && (
                      <MetadataListItem label={isEn ? 'Candidate Boards' : '受影响候选牌面'}>
                        {String(publishReceipt.candidateBoardCount)}
                      </MetadataListItem>
                    )}
                    <MetadataListItem label={isEn ? 'Approval Digest' : '冻结摘要'}>
                      {publishReceipt.previewDigest}
                    </MetadataListItem>
                  </MetadataList>
                  {publishReceipt.provisionedRegions.length > 0 && (
                    <Section variant="muted" padding={3} width="100%">
                      <VStack gap={1.5} width="100%">
                        <Text type="label" weight="semibold">
                          {isEn ? 'Provisioned Formal Regions' : '同事务幂等建档正式区划'}
                        </Text>
                        <HStack gap={1.5} wrap="wrap">
                          {publishReceipt.provisionedRegions.map(reg => (
                            <Token
                              key={reg.id}
                              size="sm"
                              color="green"
                              label={`${reg.name}${reg.adcode ? ` (${reg.adcode})` : ''}`}
                            />
                          ))}
                        </HStack>
                      </VStack>
                    </Section>
                  )}
                </>
              ) : (
                <>
                  {error && (
                    <Banner status="error" title={error.title} description={error.description} />
                  )}

                  {!isQueueHead && (
                    <Banner
                      status="error"
                      title={
                        isEn
                          ? 'Queue Order Blocked (WORKSPACE_ORDER_BLOCKED)'
                          : '非队首工作空间不可越序发布（WORKSPACE_ORDER_BLOCKED）'
                      }
                      description={
                        isEn
                          ? 'Publish or discard earlier workspaces in the deterministic (effectiveDate, sortOrder, id) queue first.'
                          : '请先发布或废弃时间轴队首工作空间，方可推进当前空间。'
                      }
                      endContent={
                        preview?.queueHeadWorkspaceId ? (
                          <Button
                            size="sm"
                            variant="secondary"
                            label={isEn ? 'Jump to Queue Head' : '定位队首工作空间'}
                            onClick={() => {
                              onSelectWorkspace(preview.queueHeadWorkspaceId!);
                              onClose();
                            }}
                          />
                        ) : undefined
                      }
                    />
                  )}

                  {(unresolvedCount > 0 || invariantCount > 0) && (
                    <Banner
                      status="error"
                      title={
                        isEn
                          ? `Blocked: ${unresolvedCount} unresolved conflicts, ${invariantCount} invariant errors`
                          : `存在 ${unresolvedCount} 项未裁决冲突与 ${invariantCount} 项跨实体不变量异常`
                      }
                      description={
                        isEn
                          ? 'Resolve all conflicts and cross-entity invariants before publishing.'
                          : '请返回详情面板逐项化解全部三方冲突与跨实体不变量异常后再发布。'
                      }
                    />
                  )}

                  {missingMasterWrite && (
                    <Banner
                      status="warning"
                      title={
                        isEn
                          ? 'Draft candidate regions require busbox.master.write (CANDIDATE_REGION_PERMISSION_REQUIRED)'
                          : '草稿候选新街道需要 busbox.master.write 权限（CANDIDATE_REGION_PERMISSION_REQUIRED）'
                      }
                      description={
                        isEn
                          ? 'Ask a master-data admin to pre-create the missing regions, publish with dual permissions, or clear draft candidate regions.'
                          : '请由具备基础资料写入权的管理员预建档，或由双权主体执行发布，或清理草稿候选区划后重试。'
                      }
                    />
                  )}

                  {stepUpRequired && (
                    <Banner
                      status="warning"
                      title={
                        isEn
                          ? 'The server requires additional verification to publish'
                          : '服务端要求额外验证后再发布'
                      }
                      description={
                        isEn
                          ? 'Complete verification, recheck your session and confirm the operation again.'
                          : '请完成身份验证，重新检测会话后再次确认发布。'
                      }
                      endContent={
                        <HStack gap={2} wrap="wrap">
                          <Button
                            size="sm"
                            variant="primary"
                            label={isEn ? 'Start aal2 Step-Up' : '前往完成 aal2 阶梯认证'}
                            isLoading={stepUpMutation.isPending}
                            onClick={() => stepUpMutation.mutate()}
                          />
                          <Button
                            size="sm"
                            variant="secondary"
                            label={isEn ? 'Recheck Session' : '已完成验证，重新检测会话'}
                            isLoading={checkingSession}
                            onClick={() => void handleRecheckSession()}
                          />
                        </HStack>
                      }
                    />
                  )}

                  {stepUpUrl && stepUpRequired && (
                    <Section variant="muted" padding={3} width="100%">
                      <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2} width="100%">
                        <Text type="supporting">
                          {isEn
                            ? 'Step-up authorization transaction created via /auth/step-up:'
                            : '已通过 BFF /auth/step-up 生成一次性 MFA 阶梯认证链接：'}
                        </Text>
                        <Link href={stepUpUrl} target="_blank" rel="noopener noreferrer">
                          {isEn ? 'Open Identity Provider for MFA' : '打开认证中心完成 MFA'}
                        </Link>
                      </HStack>
                    </Section>
                  )}

                  {workspace && preview && (
                    <MetadataList label={{ position: 'start', width: 132 }}>
                      <MetadataListItem label={isEn ? 'Workspace' : '发布目标'}>
                        {`${workspace.name} (${workspace.effectiveDate} · #${workspace.sortOrder})`}
                      </MetadataListItem>
                      <MetadataListItem label={isEn ? 'Session ACR' : '当前认证等级'}>
                        {session.acr || 'aal1'}
                      </MetadataListItem>
                      <MetadataListItem label={isEn ? 'Chain / Live Rev' : '队列链 / Live 版本'}>
                        {`chain v${preview.chainRev} · Live v${preview.liveRev}`}
                      </MetadataListItem>
                      <MetadataListItem label={isEn ? 'Approval Digest' : '冻结审批摘要'}>
                        {preview.previewDigest}
                      </MetadataListItem>
                      <MetadataListItem label={isEn ? 'Net Deltas' : '净增量原子数'}>
                        {String(previewDeltas.length)}
                      </MetadataListItem>
                      {impact && (
                        <MetadataListItem label={isEn ? 'Impacted Boards' : '视觉变化站牌数'}>
                          {String(impact.impactedBoardCount)}
                        </MetadataListItem>
                      )}
                    </MetadataList>
                  )}
                </>
              )}
            </VStack>
          </LayoutContent>
        }
        footer={
          <LayoutFooter padding={3} hasDivider>
            <HStack hAlign="end" gap={2} width="100%">
              {publishReceipt ? (
                <Button
                  label={isEn ? 'Done & Close' : '完成并关闭'}
                  variant="primary"
                  size="sm"
                  onClick={onClose}
                />
              ) : (
                <>
                  <Button
                    label={isEn ? 'Cancel' : '取消'}
                    variant="ghost"
                    size="sm"
                    onClick={onClose}
                  />
                  <Button
                    label={isEn ? 'Confirm Atomic Publish to Live' : '确认原子发布至 Live'}
                    variant="primary"
                    size="sm"
                    isDisabled={!canConfirmPublish}
                    isLoading={publishMutation.isPending}
                    onClick={() => publishMutation.mutate()}
                  />
                </>
              )}
            </HStack>
          </LayoutFooter>
        }
      />
    </Dialog>
  );
}

/* ── 3. Discard Preview & Confirm Dialog ────────────────────────────────── */

export function DiscardWorkspaceDialog({
  isOpen,
  workspace,
  locale,
  onClose,
  onDiscarded,
}: {
  isOpen: boolean;
  workspace: WorkspaceRecord | null;
  locale: AppLocale;
  onClose: () => void;
  onDiscarded: () => void;
}) {
  const isEn = locale === 'en-US';
  const api = useApiClient();
  const queryClient = useQueryClient();
  const { session } = useSession();

  const [reason, setReason] = useState('');
  const [stepUpUrl, setStepUpUrl] = useState<string | null>(null);
  const [stepUpRequired, setStepUpRequired] = useState(false);
  const [error, setError] = useState<FormattedProblem | null>(null);

  useEffect(() => {
    if (isOpen) {
      setReason('');
      setStepUpUrl(null);
      setStepUpRequired(false);
      setError(null);
    }
  }, [isOpen, workspace?.id]);

  const previewQuery = useQuery<DiscardPreviewResponse>({
    queryKey: businessQueryKey(session.tenantId, { kind: 'live' }, 'workspaces', {
      kind: 'discard_preview',
      workspaceId: workspace?.id ?? '',
    }),
    enabled: isOpen && Boolean(workspace?.id),
    queryFn: async ({ signal }) => (await api.getWorkspaceDiscardPreview(workspace!.id, signal)).data,
    retry: false,
  });

  const stepUpMutation = useMutation({
    mutationFn: async () =>
      api.requestStepUp({
        acrValues: 'aal2',
        returnTo: workspace ? `/workspaces?selectedId=${encodeURIComponent(workspace.id)}` : '/workspaces',
      }),
    onSuccess: res => setStepUpUrl(res.data.authorizeUrl),
    onError: err => setError(formatApiProblemMessage(err, locale)),
  });

  const discardMutation = useMutation({
    mutationFn: async () => {
      if (!workspace || !previewQuery.data) {
        throw new Error('Discard preview unavailable');
      }
      return api.discardWorkspace(workspace.id, {
        baseRev: workspace.rev,
        expectedChainRev: previewQuery.data.chainRev,
        reason: reason.trim(),
      });
    },
    onSuccess: () => {
      setError(null);
      onDiscarded();
      onClose();
    },
    onError: err => {
      setStepUpRequired(isStepUpRequiredError(err));
      setError(formatApiProblemMessage(err, locale));
    },
  });

  const data = previewQuery.data;

  return (
    <Dialog
      isOpen={isOpen && Boolean(workspace)}
      onOpenChange={open => {
        if (!open) onClose();
      }}
      width={680}
      padding={0}
    >
      <Layout
        height="auto"
        header={
          <DialogHeader
            title={isEn ? 'Discard Workspace — Impact Preview' : '废弃变更工作空间 · 影响预览与确认'}
            onOpenChange={open => {
              if (!open) onClose();
            }}
          />
        }
        content={
          <LayoutContent padding={5}>
            <VStack gap={4} width="100%" className="bb-dialog-scroll">
              {error && (
                <Banner status="error" title={error.title} description={error.description} />
              )}

              {stepUpRequired && (
                <Banner
                  status="warning"
                  title={
                    isEn
                      ? `Discard requires aal2 step-up authentication (current: ${session.acr || 'aal1'})`
                      : `废弃工作空间需 aal2 阶梯认证（当前：${session.acr || 'aal1'}）`
                  }
                  endContent={
                    <HStack gap={2}>
                      <Button
                        size="sm"
                        variant="primary"
                        label={isEn ? 'Start aal2 Step-Up' : '发起 aal2 阶梯认证'}
                        isLoading={stepUpMutation.isPending}
                        onClick={() => stepUpMutation.mutate()}
                      />
                      <Button
                        size="sm"
                        variant="secondary"
                        label={isEn ? 'Recheck Session' : '重新检测会话'}
                        onClick={async () => {
                          try {
                            const me = await api.getAuthMe();
                            queryClient.setQueryData(AUTH_ME_QUERY_KEY, me.data);
                            setStepUpRequired(false);
                            setStepUpUrl(null);
                            setError(null);
                          } catch (err) {
                            setError(formatApiProblemMessage(err, locale));
                          }
                        }}
                      />
                    </HStack>
                  }
                />
              )}

              {stepUpUrl && stepUpRequired && (
                <Link href={stepUpUrl} target="_blank" rel="noopener noreferrer">
                  {isEn ? 'Open MFA Step-Up Page' : '打开认证中心完成 MFA'}
                </Link>
              )}

              {previewQuery.isLoading ? (
                <Text type="supporting" color="secondary">
                  {isEn ? 'Computing discard cascade impact…' : '正在计算废弃级联影响与下游重算预览…'}
                </Text>
              ) : previewQuery.isError ? (
                <Banner
                  status="error"
                  title={formatApiProblemMessage(previewQuery.error, locale).title}
                  description={formatApiProblemMessage(previewQuery.error, locale).description}
                />
              ) : data ? (
                <>
                  <Banner
                    status="warning"
                    title={
                      isEn
                        ? 'Discarding transitions this workspace to read-only archived state'
                        : '废弃后本空间将永久转为只读 discarded 终态，仅作废对应目标版本制作需求'
                    }
                  />

                  <Grid columns={{ minWidth: 140, max: 3, repeat: 'fit' }} columnGap={3} rowGap={3}>
                    <Section variant="muted" padding={3}>
                      <VStack gap={1}>
                        <Text type="supporting" color="secondary">
                          {isEn ? 'Downstream Workspaces' : '下游受影响活跃空间'}
                        </Text>
                        <Heading level={3}>{String(data.downstreamWorkspaces.length)}</Heading>
                      </VStack>
                    </Section>
                    <Section variant="muted" padding={3}>
                      <VStack gap={1}>
                        <Text type="supporting" color="secondary">
                          {isEn ? 'Affected M4 Intents' : '受影响 M4 待制版意图'}
                        </Text>
                        <Heading level={3}>{String(data.affectedProductionIntents.length)}</Heading>
                      </VStack>
                    </Section>
                    <Section variant="muted" padding={3}>
                      <VStack gap={1}>
                        <Text type="supporting" color="secondary">
                          {isEn ? 'Affected Batches / Drops' : '受影响批次 / 放弃候选区划'}
                        </Text>
                        <Heading level={3}>
                          {`${data.affectedBatches.length} / ${data.candidateRegionsToDrop.length}`}
                        </Heading>
                      </VStack>
                    </Section>
                  </Grid>

                  {data.downstreamWorkspaces.length > 0 && (
                    <List
                      edge="flush"
                      hasDividers
                      header={
                        <Text type="label" weight="semibold">
                          {isEn ? 'Downstream Baseline Recomputation' : '下游活跃空间父基线重算预览'}
                        </Text>
                      }
                    >
                      {data.downstreamWorkspaces.map(dw => (
                        <ListItem
                          key={dw.workspaceId}
                          label={`${dw.name} (${dw.effectiveDate} · #${dw.sortOrder})`}
                          description={
                            isEn
                              ? `Conflicts: ${dw.conflictsBeforeCount} -> ${dw.conflictsAfterCount}`
                              : `基线变动：${dw.parentBaselineChanged ? '是' : '否'} · 冲突数：${dw.conflictsBeforeCount} → ${dw.conflictsAfterCount}`
                          }
                        />
                      ))}
                    </List>
                  )}

                  <FormField label={isEn ? 'Discard Reason' : '废弃原因'}>
                    <TextInput
                      label={isEn ? 'Discard Reason' : '废弃原因'}
                      isLabelHidden
                      size="sm"
                      width="100%"
                      placeholder={isEn ? 'Optional reason for audit trail' : '可选，记入不可变双主体审计'}
                      value={reason}
                      onChange={setReason}
                    />
                  </FormField>
                </>
              ) : null}
            </VStack>
          </LayoutContent>
        }
        footer={
          <LayoutFooter padding={3} hasDivider>
            <HStack hAlign="end" gap={2} width="100%">
              <Button label={isEn ? 'Cancel' : '取消'} variant="ghost" size="sm" onClick={onClose} />
              <Button
                label={isEn ? 'Confirm Discard Workspace' : '确认废弃该工作空间'}
                variant="primary"
                size="sm"
                isDisabled={!data?.canDiscard || !session.permissions.includes('busbox.workspace.publish')}
                isLoading={discardMutation.isPending}
                onClick={() => discardMutation.mutate()}
              />
            </HStack>
          </LayoutFooter>
        }
      />
    </Dialog>
  );
}

/* ── 4. Same-Day Reorder & Cross-Day Reschedule Modal (chainRev CAS) ────── */

export function RescheduleWorkspaceDialog({
  isOpen,
  workspace,
  locale,
  onClose,
  onRescheduled,
}: {
  isOpen: boolean;
  workspace: WorkspaceRecord | null;
  locale: AppLocale;
  onClose: () => void;
  onRescheduled: () => void;
}) {
  const isEn = locale === 'en-US';
  const api = useApiClient();

  const [targetDate, setTargetDate] = useState('');
  const [targetSortOrderText, setTargetSortOrderText] = useState('');
  const [preview, setPreview] = useState<ReschedulePreviewResponse | null>(null);
  const [error, setError] = useState<FormattedProblem | null>(null);

  useEffect(() => {
    if (isOpen && workspace) {
      setTargetDate(workspace.effectiveDate);
      setTargetSortOrderText(String(workspace.sortOrder));
      setPreview(null);
      setError(null);
    }
  }, [isOpen, workspace]);

  const parsedSortOrder = () => {
    const trimmed = targetSortOrderText.trim();
    if (!trimmed) return undefined;
    const n = Number(trimmed);
    return Number.isInteger(n) && n >= 1 ? n : undefined;
  };

  const previewMutation = useMutation({
    mutationFn: async () => {
      if (!workspace) throw new Error('No workspace selected');
      return api.previewWorkspaceReschedule(workspace.id, {
        effectiveDate: targetDate.trim(),
        sortOrder: parsedSortOrder(),
      });
    },
    onSuccess: res => {
      setError(null);
      setPreview(res.data);
    },
    onError: err => {
      setPreview(null);
      setError(formatApiProblemMessage(err, locale));
    },
  });

  const commitMutation = useMutation({
    mutationFn: async () => {
      if (!workspace || !preview) throw new Error('Preview required');
      return api.reorderOrRescheduleWorkspace(workspace.id, {
        baseRev: preview.workspaceRev,
        expectedChainRev: preview.chainRev,
        effectiveDate: targetDate.trim(),
        sortOrder: parsedSortOrder(),
      });
    },
    onSuccess: () => {
      setError(null);
      onRescheduled();
      onClose();
    },
    onError: err => {
      setError(formatApiProblemMessage(err, locale));
    },
  });

  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(targetDate.trim());

  return (
    <Dialog
      isOpen={isOpen && Boolean(workspace)}
      onOpenChange={open => {
        if (!open) onClose();
      }}
      width={760}
      padding={0}
    >
      <Layout
        height="auto"
        header={
          <DialogHeader
            title={
              isEn
                ? 'Same-Day Reorder / Cross-Day Reschedule'
                : '同日调序 / 跨日移期 · 队列链重算预览'
            }
            onOpenChange={open => {
              if (!open) onClose();
            }}
          />
        }
        content={
          <LayoutContent padding={5}>
            <VStack gap={4} width="100%" className="bb-dialog-scroll">
              {error && (
                <Banner status="error" title={error.title} description={error.description} />
              )}

              <Grid columns={{ minWidth: 200, max: 2, repeat: 'fit' }} columnGap={3} rowGap={3}>
                <FormField label={isEn ? 'Target Effective Date' : '目标生效日期'} required>
                  <TextInput
                    label={isEn ? 'Target Effective Date' : '目标生效日期'}
                    isLabelHidden
                    size="sm"
                    width="100%"
                    placeholder="YYYY-MM-DD"
                    value={targetDate}
                    onChange={v => {
                      setTargetDate(v);
                      setPreview(null);
                    }}
                  />
                </FormField>
                <FormField label={isEn ? 'Same-Day Sort Order' : '同日顺序序号（用于同日调序）'}>
                  <TextInput
                    label={isEn ? 'Same-Day Sort Order' : '同日顺序序号'}
                    isLabelHidden
                    size="sm"
                    width="100%"
                    inputMode="numeric"
                    value={targetSortOrderText}
                    onChange={v => {
                      setTargetSortOrderText(v);
                      setPreview(null);
                    }}
                  />
                </FormField>
              </Grid>

              <HStack gap={2} vAlign="center">
                <Button
                  label={isEn ? 'Preview Reorder Impact' : '预演重排影响'}
                  size="sm"
                  variant="secondary"
                  isDisabled={!validDate}
                  isLoading={previewMutation.isPending}
                  onClick={() => previewMutation.mutate()}
                />
                {preview && (
                  <Token
                    size="sm"
                    color="blue"
                    label={`chainRev CAS: v${preview.chainRev}`}
                  />
                )}
              </HStack>

              {preview && (
                <>
                  <Divider />
                  <Grid columns={{ minWidth: 240, max: 2, repeat: 'fit' }} columnGap={3} rowGap={3}>
                    <Section variant="muted" padding={3} width="100%">
                      <VStack gap={1.5} width="100%">
                        <Text type="label" weight="semibold">
                          {isEn ? 'Queue Order Before' : '调整前队列顺序'}
                        </Text>
                        <List edge="flush" hasDividers>
                          {preview.beforeOrder.map(item => (
                            <ListItem
                              key={`before-${item.workspaceId}`}
                              label={`#${item.position} ${item.name}`}
                              description={`${item.effectiveDate} · sort #${item.sortOrder}`}
                            />
                          ))}
                        </List>
                      </VStack>
                    </Section>
                    <Section variant="muted" padding={3} width="100%">
                      <VStack gap={1.5} width="100%">
                        <Text type="label" weight="semibold">
                          {isEn ? 'Queue Order After' : '调整后队列顺序'}
                        </Text>
                        <List edge="flush" hasDividers>
                          {preview.afterOrder.map(item => (
                            <ListItem
                              key={`after-${item.workspaceId}`}
                              label={`#${item.position} ${item.name}`}
                              description={`${item.effectiveDate} · sort #${item.sortOrder}`}
                            />
                          ))}
                        </List>
                      </VStack>
                    </Section>
                  </Grid>

                  {preview.affectedWorkspaces.length > 0 && (
                    <List
                      edge="flush"
                      hasDividers
                      header={
                        <HStack gap={2} vAlign="center">
                          <Text type="label" weight="semibold">
                            {isEn ? 'Affected Downstream Workspaces' : '受影响后续空间基线与冲突变化'}
                          </Text>
                          <Badge label={preview.affectedWorkspaces.length} variant="info" />
                        </HStack>
                      }
                    >
                      {preview.affectedWorkspaces.map(aw => (
                        <ListItem
                          key={aw.workspaceId}
                          label={`${aw.name} (${aw.effectiveDate})`}
                          description={
                            isEn
                              ? `Baseline changed: ${aw.parentBaselineChanged ? 'Yes' : 'No'} · Conflicts: ${aw.conflictsBeforeCount} -> ${aw.conflictsAfterCount}`
                              : `父基线变动：${aw.parentBaselineChanged ? '是' : '否'} · 冲突数：${aw.conflictsBeforeCount} → ${aw.conflictsAfterCount}`
                          }
                        />
                      ))}
                    </List>
                  )}

                  {preview.prebuiltBoardDrift.length > 0 && (
                    <List
                      edge="flush"
                      hasDividers
                      header={
                        <HStack gap={2} vAlign="center">
                          <Text type="label" weight="semibold">
                            {isEn ? 'Prebuilt Board Drift Check' : '已预制站牌指纹漂移检测'}
                          </Text>
                          <Badge label={preview.prebuiltBoardDrift.length} variant="warning" />
                        </HStack>
                      }
                    >
                      {preview.prebuiltBoardDrift.map(bd => (
                        <ListItem
                          key={bd.intentId}
                          label={`${bd.physicalBoardId} (${bd.status})`}
                          description={`${bd.previousRenderHash.slice(0, 12)} → ${(bd.projectedRenderHash ?? 'retired').slice(0, 12)}`}
                          endContent={
                            <Token
                              size="sm"
                              color={bd.drifted ? 'yellow' : 'green'}
                              label={bd.drifted ? (isEn ? 'Drifted' : '需重制') : isEn ? 'Unchanged' : '可沿用'}
                            />
                          }
                        />
                      ))}
                    </List>
                  )}
                </>
              )}
            </VStack>
          </LayoutContent>
        }
        footer={
          <LayoutFooter padding={3} hasDivider>
            <HStack hAlign="end" gap={2} width="100%">
              <Button label={isEn ? 'Cancel' : '取消'} variant="ghost" size="sm" onClick={onClose} />
              <Button
                label={isEn ? 'Commit Reorder / Reschedule' : '确认提交调序移期'}
                variant="primary"
                size="sm"
                isDisabled={!preview}
                isLoading={commitMutation.isPending}
                onClick={() => commitMutation.mutate()}
              />
            </HStack>
          </LayoutFooter>
        }
      />
    </Dialog>
  );
}

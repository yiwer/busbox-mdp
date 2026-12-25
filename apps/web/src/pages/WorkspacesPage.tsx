import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Divider } from '@astryxdesign/core/Divider';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Grid } from '@astryxdesign/core/Grid';
import { Icon } from '@astryxdesign/core/Icon';
import { HStack, Layout, LayoutContent, VStack } from '@astryxdesign/core/Layout';
import { List, ListItem } from '@astryxdesign/core/List';
import { MetadataList, MetadataListItem } from '@astryxdesign/core/MetadataList';
import { Section } from '@astryxdesign/core/Section';
import { StatusDot } from '@astryxdesign/core/StatusDot';
import { Tab, TabList } from '@astryxdesign/core/TabList';
import { Table, pixel, proportional } from '@astryxdesign/core/Table';
import { Heading, Text } from '@astryxdesign/core/Text';
import { Token } from '@astryxdesign/core/Token';
import {
  ArrowPathIcon,
  CalendarDaysIcon,
  CheckCircleIcon,
  ExclamationTriangleIcon,
  PlusIcon,
  Square3Stack3DIcon,
  TrashIcon,
} from '@heroicons/react/24/outline';
import { useApiClient, useSession } from '../api/ApiContext';
import { formatApiProblemMessage, type FormattedProblem } from '../api/errors';
import type {
  DeltaConflictItem,
  DeltaMergeStatusItem,
  ImpactBoardEntry,
  WorkspaceDetailResponse,
  WorkspaceImpactBoardsResponse,
  WorkspaceInvariantViolation,
  WorkspaceListResponse,
  WorkspaceMergePreview,
  WorkspaceRecord,
} from '../api/types';
import {
  BoardLayoutConflictDialog,
  PatternStopsMergeDialog,
  ScalarConflictCard,
  type ResolveConflictSubmitPayload,
} from '../components/ConflictResolverDialogs';
import { FolioPageHeader } from '../components/FolioPrimitives';
import { RemovedVisitReferences, type ReferenceAction } from '../components/RemovedVisitReferences';
import {
  CreateWorkspaceDialog,
  DiscardWorkspaceDialog,
  PublishWorkspaceDialog,
  RescheduleWorkspaceDialog,
} from '../components/WorkspaceActionDialogs';
import {
  classifyDeltaConflict,
  formatAtomKindLabel,
  formatConflictValue,
  formatInvariantCodeLabel,
  sortActiveWorkspaces,
} from '../domain/workspaceHelpers';
import {
  formatAutoMergedFieldSummary,
  formatWorkspaceConflictSummary,
  formatWorkspaceDeltaChanges,
  type FormattedWorkspaceChange,
} from '../domain/workspaceChangeFormat';
import type { AppLocale } from '../i18n/locale';
import type { WorkspaceInspectorTab, WorkspacesSearchParams } from '../router/searchParams';
import { invalidateDomainsAcrossTracks, invalidateM4Domains } from '../state/invalidation';
import { businessQueryKey, domainQueryPrefix } from '../state/queryKeys';

interface DeltaTableRow extends Record<string, unknown> {
  id: string;
  delta: DeltaMergeStatusItem;
  changes: FormattedWorkspaceChange[];
  entityName: string;
}

interface ImpactBoardRow extends Record<string, unknown> {
  id: string;
  board: ImpactBoardEntry;
}

export function WorkspacesPage({
  locale,
  search,
  onUpdateSearch,
  onSwitchTrack,
}: {
  locale: AppLocale;
  search: WorkspacesSearchParams;
  onUpdateSearch: (patch: Partial<WorkspacesSearchParams>) => void;
  onSwitchTrack: (nextTrack: string) => void;
}) {
  const isEn = locale === 'en-US';
  const api = useApiClient();
  const queryClient = useQueryClient();
  const { session } = useSession();

  const canWrite = session.permissions.includes('busbox.workspace.write');
  const joint = useQuery({
    queryKey:['tenant',session.tenantId,session.sub,'joint-access'],
    queryFn:({signal})=>api.hasJointSignage(signal),
    enabled:session.permissions.includes('busbox.sign.read'),retry:false,
  });
  const canReadSign = joint.data === true && !joint.isError;
  const canPublishPerm = session.permissions.includes('busbox.workspace.publish');

  const [showAutoMerged, setShowAutoMerged] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [publishOpen, setPublishOpen] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);
  const [rescheduleOpen, setRescheduleOpen] = useState(false);
  const [patternMergeConflict, setPatternMergeConflict] = useState<DeltaConflictItem | null>(null);
  const [boardLayoutState, setBoardLayoutState] = useState<{
    conflict: DeltaConflictItem | null;
    violation: WorkspaceInvariantViolation | null;
  } | null>(null);
  const [actionError, setActionError] = useState<FormattedProblem | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const listQuery = useQuery<WorkspaceListResponse>({
    queryKey: businessQueryKey(session.tenantId, { kind: 'live' }, 'workspaces', { scope: 'all' }),
    queryFn: async ({ signal }) => (await api.listWorkspaces(undefined, signal)).data,
    retry: false,
  });

  const allItems = useMemo(
    () => (Array.isArray(listQuery.data?.items) ? listQuery.data.items : []),
    [listQuery.data?.items],
  );
  const activeQueue = useMemo(() => sortActiveWorkspaces(allItems), [allItems]);
  const publishedList = useMemo(
    () => allItems.filter(w => w.status === 'published'),
    [allItems],
  );
  const discardedList = useMemo(
    () => allItems.filter(w => w.status === 'discarded'),
    [allItems],
  );

  const selectedSummary = useMemo(() => {
    // A deep link to a workspace must never silently select the head instead.
    const requested = search.selectedId || (search.track === 'live' ? '' : search.track);
    if (requested) return allItems.find(w => w.id === requested) ?? null;
    return activeQueue[0]?.workspace ?? publishedList[0] ?? discardedList[0] ?? null;
  }, [allItems, search.selectedId, search.track, activeQueue, publishedList, discardedList]);

  const selectedId = selectedSummary?.id ?? '';
  const isSelectedActive = Boolean(
    selectedSummary && (!selectedSummary.status || selectedSummary.status === 'active'),
  );

  const detailQuery = useQuery<WorkspaceDetailResponse>({
    queryKey: businessQueryKey(session.tenantId, { kind: 'live' }, 'workspaces', {
      kind: 'detail',
      workspaceId: selectedId,
    }),
    enabled: Boolean(selectedId),
    queryFn: async ({ signal }) => (await api.getWorkspace(selectedId, signal)).data,
    retry: false,
  });

  const mergePreviewQuery = useQuery<WorkspaceMergePreview>({
    queryKey: businessQueryKey(session.tenantId, { kind: 'live' }, 'workspaces', {
      kind: 'merge_preview',
      canReadSign,
      workspaceId: selectedId,
    }),
    enabled: Boolean(selectedId) && isSelectedActive,
    queryFn: async ({ signal }) => (await api.getWorkspaceMergePreview(selectedId, signal)).data,
    retry: false,
  });

  const impactBoardsQuery = useQuery<WorkspaceImpactBoardsResponse>({
    queryKey: businessQueryKey(session.tenantId, { kind: 'live' }, 'workspaces', {
      kind: 'impact_boards',
      workspaceId: selectedId,
    }),
    enabled: canReadSign && Boolean(selectedId) && isSelectedActive,
    queryFn: async ({ signal }) => (await api.getWorkspaceImpactBoards(selectedId, signal)).data,
    retry: false,
  });

  const invalidateDeliveryTargets = () => invalidateM4Domains(queryClient, session.tenantId, {
    queueChanged: true, batchesChanged: true, outputsChanged: true,
  });

  const refreshWorkspaceCaches = async () => {
    await queryClient.invalidateQueries({
      queryKey: domainQueryPrefix(session.tenantId, { kind: 'live' }, 'workspaces'),
    });
  };

  const referenceMutation = useMutation({
    mutationFn: ({ id, action, relationKeys, digest, rev }: {
      id: string;
      action: ReferenceAction;
      relationKeys: string[];
      digest: string;
      rev: number;
    }) => api.remediateWorkspaceReferences(id, action, {
      baseRev: rev, expectedReferenceDigest: digest, relationKeys,
    }),
    onSuccess: async ({ data }) => {
      setPublishOpen(false);
      setActionError(null);
      setActionNotice(isEn
        ? `Review refreshed. ${data.remainingReferenceCount} references left. Check the impact and approve publication separately.`
        : `已刷新预演，剩余 ${data.remainingReferenceCount} 项引用。请核对影响后重新审批发布。`);
      await invalidateDomainsAcrossTracks(queryClient, session.tenantId, [
        'workspaces', 'lines', 'stops', 'sign_layout', 'boards', 'overview',
      ]);
    },
    onError: async err => {
      setActionNotice(null);
      setActionError(formatApiProblemMessage(err, locale));
      await refreshWorkspaceCaches();
    },
  });

  const resolveConflictMutation = useMutation({
    mutationFn: async (payload: ResolveConflictSubmitPayload) => {
      if (!selectedId) throw new Error('No workspace selected');
      return api.resolveWorkspaceConflict(selectedId, payload.deltaId, {
        baseRev: payload.baseRev,
        strategy: payload.strategy,
        resolvedPayload: payload.resolvedPayload,
        fieldResolutions: payload.fieldResolutions,
      });
    },
    onSuccess: async res => {
      setActionError(null);
      setPatternMergeConflict(null);
      setBoardLayoutState(null);
      setActionNotice(
        isEn
          ? `Conflict resolved (${res.data.remainingConflictCount} remaining, digest refreshed)`
          : `冲突项已裁决并刷新净态与审批摘要（剩余 ${res.data.remainingConflictCount} 项冲突）`,
      );
      await refreshWorkspaceCaches();
    },
    onError: err => {
      setActionNotice(null);
      setActionError(formatApiProblemMessage(err, locale));
    },
  });

  const crossBoardRemediationMutation = useMutation({
    mutationFn: async (payload: {
      routeStopId: string;
      keepBoardId: string;
      removeBoardIds: string[];
    }) => {
      const ws = selectedRecord;
      if (!ws) throw new Error('Workspace not loaded');
      const existingDeltas = detailQuery.data?.deltas ?? [];
      return api.updateWorkspaceMeta(ws.id, {
        baseRev: ws.rev,
        deltas: payload.removeBoardIds.map(boardId => {
          const existingDelta = existingDeltas.find(
            d => d.atomKind === 'physical_board' && d.entityId === boardId,
          );
          const rawExistingPayload = (existingDelta?.resolvedPayload ??
            existingDelta?.deltaPayload ??
            null) as Record<string, unknown> | null;
          const existingPlacements = Array.isArray(rawExistingPayload?.placements)
            ? (rawExistingPayload.placements as Array<Record<string, unknown>>)
            : null;
          const filteredPlacements = existingPlacements
            ? existingPlacements
                .filter(p => p.routeStopId !== payload.routeStopId)
                .map((p, idx) => ({ ...p, displayOrder: idx + 1 }))
            : undefined;
          const {
            removeRouteStopId: _dropSingle,
            removeRouteStopIds: _dropMulti,
            keepBoardId: _dropKeep,
            ...preservedMetadata
          } = rawExistingPayload ?? {};
          return {
            atomKind: 'physical_board',
            entityId: boardId,
            op: 'upsert',
            deltaPayload: {
              ...preservedMetadata,
              ...(filteredPlacements !== undefined ? { placements: filteredPlacements } : {}),
              removeRouteStopIds: [payload.routeStopId],
            },
          };
        }),
      });
    },
    onSuccess: async () => {
      setBoardLayoutState(null);
      setActionError(null);
      setActionNotice(
        isEn
          ? 'Cross-board duplicate remediated and workspace re-evaluated'
          : '已提交跨牌重复语义修复，正在刷新净态校验',
      );
      await refreshWorkspaceCaches();
    },
    onError: err => {
      setActionError(formatApiProblemMessage(err, locale));
    },
  });

  const selectedRecord: WorkspaceRecord | null = useMemo(() => {
    if (mergePreviewQuery.data?.workspace) return mergePreviewQuery.data.workspace;
    if (detailQuery.data?.item) return detailQuery.data.item;
    if (!selectedSummary) return null;
    return {
      tenantId: selectedSummary.tenantId ?? session.tenantId,
      id: selectedSummary.id,
      name: selectedSummary.name ?? selectedSummary.title ?? selectedSummary.id,
      effectiveDate: selectedSummary.effectiveDate ?? '',
      sortOrder: selectedSummary.sortOrder ?? 1,
      status: selectedSummary.status ?? 'active',
      description: selectedSummary.description ?? '',
      publishedLiveRev: selectedSummary.publishedLiveRev ?? null,
      publishedAt: selectedSummary.publishedAt ?? null,
      publishedBySub: selectedSummary.publishedBySub ?? null,
      discardedAt: selectedSummary.discardedAt ?? null,
      discardedBySub: selectedSummary.discardedBySub ?? null,
      publishReceiptJson: selectedSummary.publishReceiptJson ?? null,
      discardReceiptJson: selectedSummary.discardReceiptJson ?? null,
      chainRev: selectedSummary.chainRev ?? listQuery.data?.chainRev ?? 0,
      rev: selectedSummary.rev ?? 1,
      createdBySub: selectedSummary.createdBySub ?? '',
      createdAt: selectedSummary.createdAt ?? '',
      updatedAt: selectedSummary.updatedAt ?? '',
    };
  }, [
    mergePreviewQuery.data?.workspace,
    detailQuery.data?.item,
    selectedSummary,
    session.tenantId,
    listQuery.data?.chainRev,
  ]);

  const preview = isSelectedActive ? (mergePreviewQuery.data ?? null) : null;
  const impact = isSelectedActive ? (impactBoardsQuery.data ?? null) : null;
  const deltas = useMemo(
    () => (Array.isArray(preview?.deltas) ? preview.deltas : []),
    [preview?.deltas],
  );
  const conflicts = useMemo(
    () => (Array.isArray(preview?.conflicts) ? preview.conflicts : []),
    [preview?.conflicts],
  );
  const autoMergedFields = useMemo(
    () => (Array.isArray(preview?.autoMergedFields) ? preview.autoMergedFields : []),
    [preview?.autoMergedFields],
  );
  const invariantViolations = useMemo(
    () => (Array.isArray(preview?.invariantViolations) ? preview.invariantViolations : []),
    [preview?.invariantViolations],
  );
  const references = canReadSign && !mergePreviewQuery.isError ? preview?.referencePreview : undefined;
  const otherViolations = references?.items.length
    ? invariantViolations.filter(item => item.code !== 'ORPHAN_ROUTE_STOP_REF')
    : invariantViolations;
  const candidateRegions = useMemo(
    () => (Array.isArray(preview?.candidateRegions) ? preview.candidateRegions : []),
    [preview?.candidateRegions],
  );
  const impactedBoards = useMemo(
    () => (Array.isArray(impact?.impactedBoards) ? impact.impactedBoards : []),
    [impact?.impactedBoards],
  );
  const zeroDiffBoards = useMemo(
    () => (Array.isArray(impact?.zeroDiffBoards) ? impact.zeroDiffBoards : []),
    [impact?.zeroDiffBoards],
  );
  const retiredBoards = useMemo(
    () => (Array.isArray(impact?.retiredBoards) ? impact.retiredBoards : []),
    [impact?.retiredBoards],
  );

  const selectedQueueEntry = activeQueue.find(e => e.workspace.id === selectedId) ?? null;
  const isQueueHead = preview?.isQueueHead ?? selectedQueueEntry?.isQueueHead ?? false;
  const queueHeadWorkspaceId =
    preview?.queueHeadWorkspaceId ?? activeQueue[0]?.workspace.id ?? null;
  const queueHeadSummary = allItems.find(w => w.id === queueHeadWorkspaceId) ?? null;

  const detailDeltaById = useMemo(
    () => new Map((detailQuery.data?.deltas ?? []).map(d => [d.id, d])),
    [detailQuery.data?.deltas],
  );

  const deltaRows: DeltaTableRow[] = useMemo(
    () =>
      deltas.map(delta => {
        const fullDelta = detailDeltaById.get(delta.deltaId);
        const changes = fullDelta
          ? formatWorkspaceDeltaChanges(fullDelta, { locale })
          : [];
        const entityName = changes[0]?.entityName || delta.entityId;
        return { id: delta.deltaId, delta, changes, entityName };
      }),
    [deltas, detailDeltaById, locale],
  );
  const impactRows: ImpactBoardRow[] = useMemo(
    () => impactedBoards.map(board => ({ id: board.physicalBoardId, board })),
    [impactedBoards],
  );

  const liveRev = listQuery.data?.liveRev ?? preview?.liveRev ?? detailQuery.data?.liveRev ?? 0;
  const chainRev = listQuery.data?.chainRev ?? preview?.chainRev ?? detailQuery.data?.chainRev ?? 0;

  return (
    <>
      <Layout
        height="fill"
        header={
          <VStack gap={0} width="100%">
            <FolioPageHeader
              icon={Square3Stack3DIcon}
              tone="purple"
              title={isEn ? 'Change Workspaces' : '变更工作空间工作台'}
              subtitle={
                isEn
                  ? 'Review changes in effective-date order, resolve conflicts before publishing the first workspace.'
                  : '按生效日期管理多期变更，处理合并冲突，再发布队首工作空间。'
              }
              badges={
                <HStack gap={1.5} wrap="wrap">
                  <Token size="sm" color="green" label={`Live v${liveRev}`} />
                  <Token size="sm" color="purple" label={`Chain v${chainRev}`} />
                  <Token
                    size="sm"
                    color="blue"
                    label={
                      isEn
                        ? `${activeQueue.length} active`
                        : `活跃队列 ${activeQueue.length} 期`
                    }
                  />
                </HStack>
              }
              actions={
                <HStack gap={2} vAlign="center" wrap="wrap">
                  <Button
                    label={isEn ? 'Refresh' : '刷新队列'}
                    size="sm"
                    variant="secondary"
                    icon={<Icon icon={ArrowPathIcon} size="sm" />}
                    onClick={() => void refreshWorkspaceCaches()}
                  />
                  {canWrite && (
                    <Button
                      label={isEn ? 'New Workspace' : '新建工作空间'}
                      size="sm"
                      variant="primary"
                      icon={<Icon icon={PlusIcon} size="sm" />}
                      onClick={() => setCreateOpen(true)}
                    />
                  )}
                </HStack>
              }
            />
            <Divider />
          </VStack>
        }
        content={
          <LayoutContent padding={0} isScrollable={false}>
            <VStack gap={0} className="bb-workspaces-split">
              {/* ── Left Panel: Stacked Timeline (Live -> Active Chain -> Read-Only Archives) ── */}
              <VStack gap={0} className="bb-workspaces-timeline">
                <VStack gap={4} padding={4} width="100%" className="bb-stops-ledger-scroll">
                  {/* Live Anchor Node */}
                  <Card variant="green" elevation="none" padding={3} width="100%">
                    <HStack hAlign="between" vAlign="center" gap={2} width="100%">
                      <VStack gap={0.5}>
                        <HStack gap={1.5} vAlign="center">
                          <StatusDot variant="success" label="Live" />
                          <Text type="label" weight="semibold">
                            {isEn ? 'Live Production Truth' : 'Live 正式库（当前生效基线）'}
                          </Text>
                        </HStack>
                        <Text type="supporting" color="secondary" hasTabularNumbers>
                          {`Live v${liveRev} · Chain v${chainRev}`}
                        </Text>
                      </VStack>
                      {search.track !== 'live' && (
                        <Button
                          size="sm"
                          variant="secondary"
                          label={isEn ? 'Switch Live' : '切回 Live'}
                          onClick={() => onSwitchTrack('live')}
                        />
                      )}
                    </HStack>
                  </Card>

                  {/* Active Stacked Queue */}
                  <VStack gap={2} width="100%">
                    <HStack hAlign="between" vAlign="center" width="100%">
                      <Text type="label" weight="semibold">
                        {isEn
                          ? 'Active Stacked Queue (effectiveDate, sortOrder, id)'
                          : '活跃堆叠队列（按日期与同日顺序叠加）'}
                      </Text>
                      <Badge label={activeQueue.length} variant="info" />
                    </HStack>

                    {activeQueue.length === 0 ? (
                      <Section variant="muted" padding={3} width="100%">
                        <Text type="supporting" color="secondary">
                          {isEn ? 'No active workspaces in queue.' : '当前无待生效活跃工作空间。'}
                        </Text>
                      </Section>
                    ) : (
                      <List edge="flush" hasDividers>
                        {activeQueue.map(entry => {
                          const ws = entry.workspace;
                          const wsName = ws.name || ws.title || ws.id;
                          const isSelected = selectedId === ws.id;
                          const isCurrentTrack = search.track === ws.id;
                          return (
                            <ListItem
                              key={ws.id}
                              isSelected={isSelected}
                              onClick={() => onUpdateSearch({ selectedId: ws.id })}
                              label={
                                <VStack gap={1} width="100%">
                                  <HStack gap={1.5} vAlign="center" wrap="wrap">
                                    <Token
                                      size="sm"
                                      color={entry.isQueueHead ? 'green' : 'blue'}
                                      label={
                                        entry.isQueueHead
                                          ? isEn
                                            ? '#1 Head'
                                            : '#1 队首'
                                          : `#${entry.queuePosition}`
                                      }
                                    />
                                    <Token size="sm" color="gray" label={ws.effectiveDate || '—'} />
                                    {entry.sameDayCount > 1 && (
                                      <Token
                                        size="sm"
                                        color="purple"
                                        label={
                                          isEn
                                            ? `Same-day ${entry.sameDayIndex}/${entry.sameDayCount}`
                                            : `同日第 ${entry.sameDayIndex}/${entry.sameDayCount} 目标`
                                        }
                                      />
                                    )}
                                    {isCurrentTrack && (
                                      <Token
                                        size="sm"
                                        color="teal"
                                        label={isEn ? 'Editing' : '当前轨道'}
                                      />
                                    )}
                                  </HStack>
                                  <Text type="body" weight="semibold">
                                    {wsName}
                                  </Text>
                                </VStack>
                              }
                              description={
                                isEn
                                  ? `Delta atoms: ${ws.deltaCount ?? 0} · v${ws.rev ?? 1}`
                                  : `变更原子 ${ws.deltaCount ?? 0} 项 · 修订 v${ws.rev ?? 1}`
                              }
                            />
                          );
                        })}
                      </List>
                    )}
                  </VStack>

                  <Divider />

                  {/* Terminal History: Published */}
                  <VStack gap={2} width="100%">
                    <HStack hAlign="between" vAlign="center" width="100%">
                      <Text type="label" weight="semibold" color="secondary">
                        {isEn ? 'Published History (Read-Only)' : '已发布归档（只读终态）'}
                      </Text>
                      <Badge label={publishedList.length} variant="neutral" />
                    </HStack>
                    {publishedList.length === 0 ? (
                      <Text type="supporting" color="secondary">
                        {isEn ? 'No published archives yet.' : '暂无已发布历史记录。'}
                      </Text>
                    ) : (
                      <List edge="flush" hasDividers>
                        {publishedList.map(ws => (
                          <ListItem
                            key={ws.id}
                            isSelected={selectedId === ws.id}
                            onClick={() => onUpdateSearch({ selectedId: ws.id })}
                            label={ws.name || ws.title || ws.id}
                            description={`${ws.effectiveDate || '—'} · Live v${ws.publishedLiveRev ?? '—'}`}
                            endContent={
                              <Token size="sm" color="green" label={isEn ? 'Published' : '已发布'} />
                            }
                          />
                        ))}
                      </List>
                    )}
                  </VStack>

                  {/* Terminal History: Discarded */}
                  <VStack gap={2} width="100%">
                    <HStack hAlign="between" vAlign="center" width="100%">
                      <Text type="label" weight="semibold" color="secondary">
                        {isEn ? 'Discarded History (Read-Only)' : '已废弃记录（只读终态）'}
                      </Text>
                      <Badge label={discardedList.length} variant="neutral" />
                    </HStack>
                    {discardedList.length === 0 ? (
                      <Text type="supporting" color="secondary">
                        {isEn ? 'No discarded records.' : '暂无已废弃记录。'}
                      </Text>
                    ) : (
                      <List edge="flush" hasDividers>
                        {discardedList.map(ws => (
                          <ListItem
                            key={ws.id}
                            isSelected={selectedId === ws.id}
                            onClick={() => onUpdateSearch({ selectedId: ws.id })}
                            label={ws.name || ws.title || ws.id}
                            description={ws.effectiveDate || '—'}
                            endContent={
                              <Token size="sm" color="gray" label={isEn ? 'Discarded' : '已废弃'} />
                            }
                          />
                        ))}
                      </List>
                    )}
                  </VStack>
                </VStack>
              </VStack>

              {/* ── Right Panel: Workspace Detail Inspector ── */}
              <VStack gap={0} className="bb-workspaces-inspector">
                <VStack gap={4} padding={5} width="100%" className="bb-stops-ledger-scroll">
                  {actionNotice && (
                    <Banner
                      status="success"
                      title={actionNotice}
                      onDismiss={() => setActionNotice(null)}
                    />
                  )}
                  {actionError && (
                    <Banner
                      status="error"
                      title={actionError.title}
                      description={actionError.description}
                      onDismiss={() => setActionError(null)}
                    />
                  )}

                  {!selectedRecord ? (
                    <EmptyState
                      icon={<Icon icon={Square3Stack3DIcon} size="lg" />}
                      title={search.selectedId || search.track !== 'live'
                        ? (isEn ? 'Requested workspace is unavailable' : '指定工作空间不可用，请重新选择')
                        : (isEn ? 'Select or create a workspace' : '请选择或新建变更工作空间')}
                      description={
                        isEn
                          ? 'Choose any active or archived workspace from the left timeline.'
                          : '从左侧时间轴选择任意活跃空间查看三方合并，或点击右上角新建工作空间。'
                      }
                    />
                  ) : selectedRecord.status !== 'active' ? (
                    /* ── Read-Only Terminal Archive View (`published` / `discarded`) ── */
                    <VStack gap={4} width="100%">
                      <HStack gap={2} vAlign="center" wrap="wrap">
                        <Token size="sm" color="gray" label={selectedRecord.effectiveDate || '—'} />
                        <Token
                          size="sm"
                          color={selectedRecord.status === 'published' ? 'green' : 'gray'}
                          label={
                            selectedRecord.status === 'published'
                              ? isEn
                                ? 'Published (Read-Only Terminal)'
                                : '已发布只读终态'
                              : isEn
                                ? 'Discarded (Read-Only Terminal)'
                                : '已废弃只读终态'
                          }
                        />
                      </HStack>
                      <Heading level={2}>{selectedRecord.name}</Heading>
                      {selectedRecord.description && (
                        <Text type="body" color="secondary">
                          {selectedRecord.description}
                        </Text>
                      )}
                      <Banner
                        status={selectedRecord.status === 'published' ? 'success' : 'info'}
                        title={
                          selectedRecord.status === 'published'
                            ? isEn
                              ? `Atomically merged into Live v${selectedRecord.publishedLiveRev ?? '—'} — strictly read-only`
                              : `已原子发布并入 Live 正式库 v${selectedRecord.publishedLiveRev ?? '—'}（终态只读不可变更）`
                            : isEn
                              ? 'Workspace discarded — strictly read-only archive'
                              : '该工作空间已废弃并从活跃队列移除（终态只读不可变更）'
                        }
                      />
                      <MetadataList label={{ position: 'start', width: 132 }}>
                        <MetadataListItem label={isEn ? 'Workspace ID' : '工作空间 ID'}>
                          {selectedRecord.id}
                        </MetadataListItem>
                        <MetadataListItem label={isEn ? 'Effective Date' : '原计划生效日期'}>
                          {`${selectedRecord.effectiveDate} (sort #${selectedRecord.sortOrder})`}
                        </MetadataListItem>
                        {selectedRecord.status === 'published' ? (
                          <>
                            <MetadataListItem label={isEn ? 'Published Live Rev' : '发布后 Live 修订'}>
                              {`v${selectedRecord.publishedLiveRev ?? '—'}`}
                            </MetadataListItem>
                            <MetadataListItem label={isEn ? 'Published By' : '发布人'}>
                              {selectedRecord.publishedBySub || '—'}
                            </MetadataListItem>
                            <MetadataListItem label={isEn ? 'Published At' : '发布时间'}>
                              {selectedRecord.publishedAt || '—'}
                            </MetadataListItem>
                          </>
                        ) : (
                          <>
                            <MetadataListItem label={isEn ? 'Discarded By' : '废弃操作人'}>
                              {selectedRecord.discardedBySub || '—'}
                            </MetadataListItem>
                            <MetadataListItem label={isEn ? 'Discarded At' : '废弃时间'}>
                              {selectedRecord.discardedAt || '—'}
                            </MetadataListItem>
                          </>
                        )}
                        <MetadataListItem label={isEn ? 'Archived Receipt' : '归档回执摘要'}>
                          {formatConflictValue(
                            selectedRecord.status === 'published'
                              ? selectedRecord.publishReceiptJson
                              : selectedRecord.discardReceiptJson,
                          )}
                        </MetadataListItem>
                      </MetadataList>
                    </VStack>
                  ) : (
                    /* ── Active Stacked Workspace Workbench ── */
                    <VStack gap={4} width="100%">
                      {/* Workspace Header & Action Bar */}
                      <HStack hAlign="between" vAlign="start" gap={3} wrap="wrap" width="100%">
                        <VStack gap={1}>
                          <HStack gap={1.5} vAlign="center" wrap="wrap">
                            <Token
                              size="sm"
                              color={isQueueHead ? 'green' : 'blue'}
                              label={
                                isQueueHead
                                  ? isEn
                                    ? 'Queue Head (#1)'
                                    : '队首可执行发布 (#1)'
                                  : isEn
                                    ? `Queue #${selectedQueueEntry?.queuePosition ?? '?'}`
                                    : `队列第 #${selectedQueueEntry?.queuePosition ?? '?'} 位`
                              }
                            />
                            <Token
                              size="sm"
                              color="gray"
                              label={`${selectedRecord.effectiveDate} · sort #${selectedRecord.sortOrder}`}
                            />
                            <Token size="sm" color="purple" label={`rev v${selectedRecord.rev}`} />
                            {preview?.previewDigest && (
                              <Token
                                size="sm"
                                color="teal"
                                label={preview.previewDigest}
                              />
                            )}
                          </HStack>
                          <Heading level={2}>{selectedRecord.name}</Heading>
                          {selectedRecord.description && (
                            <Text type="body" color="secondary">
                              {selectedRecord.description}
                            </Text>
                          )}
                        </VStack>

                        <HStack gap={2} vAlign="center" wrap="wrap">
                          <Button
                            size="sm"
                            variant={search.track === selectedRecord.id ? 'secondary' : 'primary'}
                            label={
                              search.track === selectedRecord.id
                                ? isEn
                                  ? 'Active Track'
                                  : '已切入本空间轨道'
                                : isEn
                                  ? 'Enter Workspace Track'
                                  : '切入本空间编辑'
                            }
                            onClick={() => onSwitchTrack(selectedRecord.id)}
                          />
                          {canPublishPerm && (
                            <Button
                              size="sm"
                              variant="primary"
                              icon={<Icon icon={CheckCircleIcon} size="sm" />}
                              label={isEn ? 'Publish Queue Head' : '队首发布生效'}
                              onClick={() => setPublishOpen(true)}
                            />
                          )}
                          {canWrite && (
                            <Button
                              size="sm"
                              variant="secondary"
                              icon={<Icon icon={CalendarDaysIcon} size="sm" />}
                              label={isEn ? 'Reorder / Reschedule' : '调序 / 移期'}
                              onClick={() => setRescheduleOpen(true)}
                            />
                          )}
                          {canPublishPerm && (
                            <Button
                              size="sm"
                              variant="ghost"
                              icon={<Icon icon={TrashIcon} size="sm" />}
                              label={isEn ? 'Discard Workspace' : '废弃空间'}
                              onClick={() => setDiscardOpen(true)}
                            />
                          )}
                        </HStack>
                      </HStack>

                      {/* Non-Head Queue Order Block Guidance (WORKSPACE_ORDER_BLOCKED) */}
                      {!isQueueHead && (
                        <Banner
                          status="info"
                          title={
                            isEn
                              ? 'Queue-Head Publish Order Guard (WORKSPACE_ORDER_BLOCKED)'
                              : '非队首工作空间受顺序发布护栏约束（WORKSPACE_ORDER_BLOCKED）'
                          }
                          description={
                            isEn
                              ? `Only the earliest active workspace (${queueHeadSummary?.name || queueHeadWorkspaceId || '#1'}) can publish to Live first.`
                              : `当前空间排在队列第 #${selectedQueueEntry?.queuePosition ?? '?'} 位，须先发布或废弃队首工作空间「${queueHeadSummary?.name || queueHeadWorkspaceId || '#1'}」后才可正式发布。`
                          }
                          endContent={
                            queueHeadWorkspaceId ? (
                              <Button
                                size="sm"
                                variant="secondary"
                                label={isEn ? 'Jump to Queue Head' : '定位队首工作空间'}
                                onClick={() => onUpdateSearch({ selectedId: queueHeadWorkspaceId })}
                              />
                            ) : undefined
                          }
                        />
                      )}

                      {/* Auto-Merged Items Indicator */}
                      {autoMergedFields.length > 0 && (
                        <Section variant="muted" padding={3} width="100%">
                          <VStack gap={2} width="100%">
                            <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2} width="100%">
                              <HStack gap={2} vAlign="center" wrap="wrap">
                                <Token
                                  size="sm"
                                  color="green"
                                  label={
                                    isEn
                                      ? `Auto-Merged ${autoMergedFields.length} field(s)`
                                      : `已自动三方无损合入 ${autoMergedFields.length} 项`
                                  }
                                />
                                <Text type="supporting" color="secondary">
                                  {isEn
                                    ? 'Non-overlapping upstream edits were merged losslessly into this workspace.'
                                    : '上游不重叠的字段与走向改动已按 7-原子粒度静默无损合入。'}
                                </Text>
                              </HStack>
                              <Button
                                size="sm"
                                variant="ghost"
                                label={
                                  showAutoMerged
                                    ? isEn
                                      ? 'Hide Details'
                                      : '收起明细'
                                    : isEn
                                      ? 'Inspect Merged'
                                      : '展开复核'
                                }
                                onClick={() => setShowAutoMerged(v => !v)}
                              />
                            </HStack>
                            {showAutoMerged && (
                              <List edge="flush" hasDividers>
                                {autoMergedFields.map((am, idx) => {
                                  const formatted = formatAutoMergedFieldSummary(am, { locale });
                                  return (
                                    <ListItem
                                      key={`${am.deltaId}-${am.field}-${idx}`}
                                      label={formatted.title}
                                      description={formatted.diffText}
                                    />
                                  );
                                })}
                              </List>
                            )}
                          </VStack>
                        </Section>
                      )}

                      {/* Pending Verification Checklist */}
                      <Section variant="section" padding={3} width="100%">
                        <VStack gap={2} width="100%">
                          <Text type="label" weight="semibold">
                            {isEn ? 'Pending Verification Checklist' : '发布前待核实项清单'}
                          </Text>
                          <Grid columns={{ minWidth: 160, max: 4, repeat: 'fit' }} columnGap={2} rowGap={2}>
                            <Token
                              size="sm"
                              color={conflicts.length > 0 ? 'red' : 'green'}
                              label={
                                isEn
                                  ? `Conflicts: ${conflicts.length}`
                                  : `三方冲突：${conflicts.length}`
                              }
                            />
                            <Token
                              size="sm"
                              color={invariantViolations.length > 0 ? 'red' : 'green'}
                              label={
                                isEn
                                  ? `Invariants: ${invariantViolations.length}`
                                  : `不变量异常：${invariantViolations.length}`
                              }
                            />
                            <Token
                              size="sm"
                              color={
                                candidateRegions.some(r => r.status === 'pending_provision')
                                  ? 'yellow'
                                  : 'green'
                              }
                              label={
                                isEn
                                  ? `Candidate Regions: ${candidateRegions.length}`
                                  : `候选新街道：${candidateRegions.length}`
                              }
                            />
                            <Token
                              size="sm"
                              color="blue"
                              label={`${isEn ? 'Session ACR' : '认证等级'} · ${session.acr || '—'}`}
                            />
                          </Grid>
                        </VStack>
                      </Section>

                      {/* 3-Tab Inspector: 7-Atom Net Diff & Invariants / Visual Conflict Resolvers / Impact Boards */}
                      <TabList
                        role="tablist"
                        hasDivider
                        value={search.tab}
                        onChange={val =>
                          onUpdateSearch({ tab: val as WorkspaceInspectorTab })
                        }
                      >
                        <Tab
                          value="diff"
                          panelId="ws-panel-diff"
                          label={
                            isEn
                              ? `7-Atom Diff & Invariants (${deltas.length})`
                              : `净差异与校验 (${deltas.length})`
                          }
                        />
                        <Tab
                          value="conflicts"
                          panelId="ws-panel-conflicts"
                          label={
                            isEn
                              ? `Conflict Resolvers (${conflicts.length})`
                              : `冲突裁决 (${conflicts.length})`
                          }
                        />

                        {canReadSign && <Tab value="impact" panelId="ws-panel-impact" label={isEn?'Board impact':'牌面影响'}/>}
                      </TabList>

                      {/* Tab 1: 7-Atom Net Diff + 5 Cross-Entity Invariants + Candidate Regions */}
                      {search.tab === 'diff' && (
                        <VStack id="ws-panel-diff" role="tabpanel" gap={4} width="100%">
                          {/* 5 Cross-Entity Invariant Findings */}
                          {invariantViolations.length > 0 && (
                            <VStack gap={2} width="100%">
                              <HStack gap={2} vAlign="center">
                                <Icon icon={ExclamationTriangleIcon} size="sm" color="red" />
                                <Heading level={4}>
                                  {isEn
                                    ? 'Cross-Entity Invariant Violations (Blocking)'
                                    : '5 条跨实体不变量异常（阻断发布）'}
                                </Heading>
                                <Badge label={invariantViolations.length} variant="error" />
                              </HStack>
                              {references && references.items.length > 0 && (
                                <RemovedVisitReferences
                                  key={references.digest}
                                  workspaceName={selectedRecord.name ?? selectedId}
                                  preview={references}
                                  locale={locale}
                                  canUnlink={canWrite && false}
                                  canRestore={canWrite && session.permissions.includes('busbox.line.write')}
                                  busy={referenceMutation.isPending || mergePreviewQuery.isFetching}
                                  onConfirm={(action, relationKeys) => preview && referenceMutation.mutate({
                                    action, relationKeys, id: preview.workspace.id, rev: preview.workspace.rev,
                                    digest: references.digest,
                                  })}
                                />
                              )}
                              {otherViolations.length > 0 && <List edge="flush" hasDividers>
                                {otherViolations.map((inv, idx) => (
                                  <ListItem
                                    key={`${inv.code}-${inv.entityId}-${idx}`}
                                    label={
                                      <HStack gap={1.5} vAlign="center" wrap="wrap">
                                        <Token
                                          size="sm"
                                          color="red"
                                          label={formatInvariantCodeLabel(inv.code, locale)}
                                        />
                                        <Text type="body" weight="medium">
                                          {inv.entityId}
                                        </Text>
                                      </HStack>
                                    }
                                    description={
                                      inv.code === 'ORPHAN_ROUTE_STOP_REF' && !canReadSign
                                        ? isEn
                                          ? 'Sign layout read access is required to locate this visit.'
                                          : '需要站牌排线查看权限才能定位这次停靠。'
                                        : inv.message
                                    }
                                    endContent={
                                      inv.code === 'ACCIDENTAL_CROSS_BOARD_DUPLICATE' && canWrite ? (
                                        <Button
                                          size="sm"
                                          variant="primary"
                                          label={isEn ? 'Remediate Cross-Board' : '跨牌语义修复'}
                                          onClick={() =>
                                            setBoardLayoutState({
                                              conflict: null,
                                              violation: inv,
                                            })
                                          }
                                        />
                                      ) : undefined
                                    }
                                  />
                                ))}
                              </List>}
                            </VStack>
                          )}

                          {/* Draft Candidate New Regions */}
                          {candidateRegions.length > 0 && (
                            <VStack gap={2} width="100%">
                              <HStack gap={2} vAlign="center">
                                <Heading level={4}>
                                  {isEn
                                    ? 'Draft Candidate Regions (Split-Permission Provisioning)'
                                    : '草稿候选行政区划（发布期分权建档）'}
                                </Heading>
                                <Badge label={candidateRegions.length} variant="warning" />
                              </HStack>
                              <List edge="flush" hasDividers>
                                {candidateRegions.map(cr => {
                                  const pathText = [
                                    cr.city?.name,
                                    cr.district?.name,
                                    cr.street?.name,
                                  ]
                                    .filter(Boolean)
                                    .join(' / ');
                                  return (
                                    <ListItem
                                      key={cr.key}
                                      label={pathText || cr.key}
                                      description={
                                        cr.status === 'matched_existing'
                                          ? isEn
                                            ? `Matched existing formal region (${cr.stopIds.length} stops)`
                                            : `已命中正式区划目录（关联 ${cr.stopIds.length} 站）`
                                          : cr.canCurrentPrincipalProvision
                                            ? isEn
                                              ? `Pending auto-provision on publish (busbox.master.write granted · ${cr.stopIds.length} stops)`
                                              : `待发布期同事务幂等建档（当前账号持 busbox.master.write · 关联 ${cr.stopIds.length} 站）`
                                            : isEn
                                              ? 'Missing busbox.master.write — pre-create region before publish'
                                              : '当前账号缺少 busbox.master.write，发布前需由基础资料管理员预建档'
                                      }
                                      endContent={
                                        <Token
                                          size="sm"
                                          color={
                                            cr.status === 'matched_existing'
                                              ? 'green'
                                              : cr.canCurrentPrincipalProvision
                                                ? 'blue'
                                                : 'red'
                                          }
                                          label={
                                            cr.status === 'matched_existing'
                                              ? isEn
                                                ? 'Matched'
                                                : '已匹配'
                                              : isEn
                                                ? 'Pending Provision'
                                                : '待建档'
                                          }
                                        />
                                      }
                                    />
                                  );
                                })}
                              </List>
                            </VStack>
                          )}

                          {/* 7-Atom Net Diff Table */}
                          <VStack gap={2} width="100%">
                            <Heading level={4}>
                              {isEn ? '7-Atom Net Delta Summary' : '7-原子净差异明细'}
                            </Heading>
                            {deltaRows.length === 0 ? (
                              <EmptyState
                                icon={<Icon icon={Square3Stack3DIcon} size="md" />}
                                title={isEn ? 'No net deltas in this workspace' : '当前工作空间暂无净增量变更'}
                                description={
                                  isEn
                                    ? 'Switch into this workspace track and edit stops or lines to record deltas.'
                                    : '点击上方「切入本空间编辑」前往站点或线路页面修改，系统将自动记录 7-原子净增量。'
                                }
                              />
                            ) : (
                              <Table<DeltaTableRow>
                                data={deltaRows}
                                idKey="id"
                                density="balanced"
                                columns={[
                                  {
                                    key: 'atom',
                                    header: isEn ? 'Atom Kind' : '原子粒度',
                                    width: proportional(1.2, { minWidth: 130 }),
                                    renderCell: ({ delta }) => (
                                      <Token
                                        size="sm"
                                        color="blue"
                                        label={formatAtomKindLabel(delta.atomKind, locale)}
                                      />
                                    ),
                                  },
                                  {
                                    key: 'entity',
                                    header: isEn ? 'Entity' : '实体标识',
                                    width: proportional(1.2, { minWidth: 140 }),
                                    renderCell: ({ delta, entityName }) => (
                                      <VStack gap={0.5}>
                                        <Text type="body" weight="medium">
                                          {entityName}
                                        </Text>
                                        {entityName !== delta.entityId && (
                                          <Text type="code" color="secondary">
                                            {delta.entityId}
                                          </Text>
                                        )}
                                      </VStack>
                                    ),
                                  },
                                  {
                                    key: 'semanticChanges',
                                    header: isEn ? 'Semantic Change Summary' : '语义变更明细',
                                    width: proportional(2.0, { minWidth: 220 }),
                                    renderCell: ({ changes }) =>
                                      changes.length === 0 ? (
                                        <Text type="supporting" color="secondary">
                                          —
                                        </Text>
                                      ) : (
                                        <VStack gap={1}>
                                          {changes.slice(0, 3).map(ch => (
                                            <VStack key={ch.key} gap={0.5}>
                                              <Text type="supporting" weight="semibold">
                                                {`${ch.fieldLabel}: ${ch.before} → ${ch.after}`}
                                              </Text>
                                              {ch.highlights && ch.highlights.length > 0 && (
                                                <HStack gap={1} wrap="wrap">
                                                  {ch.highlights.slice(0, 4).map((hl, hIdx) => (
                                                    <Token
                                                      key={`${ch.key}-hl-${hIdx}`}
                                                      size="sm"
                                                      color={hl.kind === 'added' ? 'green' : 'red'}
                                                      label={`${hl.kind === 'added' ? '+' : '-'} ${hl.text}`}
                                                    />
                                                  ))}
                                                </HStack>
                                              )}
                                            </VStack>
                                          ))}
                                          {changes.length > 3 && (
                                            <Text type="supporting" color="secondary">
                                              {isEn
                                                ? `+${changes.length - 3} more field(s)`
                                                : `其余 ${changes.length - 3} 项字段变更`}
                                            </Text>
                                          )}
                                        </VStack>
                                      ),
                                  },
                                  {
                                    key: 'op',
                                    header: isEn ? 'Op' : '操作',
                                    width: pixel(88),
                                    renderCell: ({ delta }) => (
                                      <Token
                                        size="sm"
                                        color={delta.op === 'delete' ? 'red' : 'gray'}
                                        label={delta.op}
                                      />
                                    ),
                                  },
                                  {
                                    key: 'status',
                                    header: isEn ? 'Merge Status' : '合入状态',
                                    width: pixel(130),
                                    renderCell: ({ delta }) => (
                                      <Token
                                        size="sm"
                                        color={
                                          delta.mergeStatus === 'conflict'
                                            ? 'red'
                                            : delta.mergeStatus === 'resolved' ||
                                                delta.mergeStatus === 'auto_merged'
                                              ? 'green'
                                              : 'gray'
                                        }
                                        label={
                                          delta.mergeStatus === 'conflict'
                                            ? isEn
                                              ? `Conflict (${delta.conflictCount})`
                                              : `冲突 (${delta.conflictCount})`
                                            : delta.mergeStatus === 'resolved'
                                              ? isEn
                                                ? 'Resolved'
                                                : '已裁决'
                                              : delta.mergeStatus === 'auto_merged'
                                                ? isEn
                                                  ? 'Auto-Merged'
                                                  : '已自动合入'
                                                : isEn
                                                  ? 'Clean'
                                                  : '无冲突'
                                        }
                                      />
                                    ),
                                  },
                                ]}
                              />
                            )}
                          </VStack>
                        </VStack>
                      )}

                      {/* Tab 2: 3 Visual Conflict Resolvers */}
                      {search.tab === 'conflicts' && (
                        <VStack id="ws-panel-conflicts" role="tabpanel" gap={3} width="100%">
                          {conflicts.length === 0 ? (
                            <EmptyState
                              icon={<Icon icon={CheckCircleIcon} size="md" />}
                              title={isEn ? 'All 3-way conflicts resolved' : '无待裁决三方冲突'}
                              description={
                                isEn
                                  ? 'This workspace has zero unresolved merge conflicts.'
                                  : '当前空间所有 7-原子变更均已无损合入或完成冲突裁决。'
                              }
                            />
                          ) : (
                            conflicts.map(conflict => {
                              const kind = classifyDeltaConflict(conflict.atomKind);
                              if (kind === 'scalar') {
                                return (
                                  <ScalarConflictCard
                                    key={conflict.deltaId}
                                    conflict={conflict}
                                    locale={locale}
                                    readOnly={!canWrite}
                                    isPending={resolveConflictMutation.isPending}
                                    onResolve={payload => resolveConflictMutation.mutate(payload)}
                                  />
                                );
                              }
                              if (kind === 'pattern_stops') {
                                const conflictSummary = formatWorkspaceConflictSummary(conflict, {
                                  locale,
                                });
                                return (
                                  <Card
                                    key={conflict.deltaId}
                                    variant="muted"
                                    elevation="none"
                                    padding={4}
                                    width="100%"
                                  >
                                    <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2} width="100%">
                                      <VStack gap={1}>
                                        <HStack gap={1.5} vAlign="center" wrap="wrap">
                                          <Token
                                            size="sm"
                                            color="red"
                                            label={isEn ? 'Stop Sequence Conflict' : '走向站序三方冲突'}
                                          />
                                          <Text type="label" weight="semibold">
                                            {conflict.entityId}
                                          </Text>
                                        </HStack>
                                        <Text type="supporting" weight="medium">
                                          {conflictSummary.headline}
                                        </Text>
                                        <Text type="supporting" color="secondary">
                                          {isEn
                                            ? 'Open visual 3-way sequence merger to overlay edits & reorder stops while preserving routeStopIds.'
                                            : '使用走向站序可视化三方合并器叠加双边增删并微调站序，保留不可变 routeStopId。'}
                                        </Text>
                                      </VStack>
                                      {canWrite && (
                                        <Button
                                          size="sm"
                                          variant="primary"
                                          label={isEn ? 'Open Sequence Merger' : '打开站序三方合并器'}
                                          onClick={() => setPatternMergeConflict(conflict)}
                                        />
                                      )}
                                    </HStack>
                                  </Card>
                                );
                              }
                              const boardConflictSummary = formatWorkspaceConflictSummary(conflict, {
                                locale,
                              });
                              return (
                                <Card
                                  key={conflict.deltaId}
                                  variant="muted"
                                  elevation="none"
                                  padding={4}
                                  width="100%"
                                >
                                  <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2} width="100%">
                                    <VStack gap={1}>
                                      <HStack gap={1.5} vAlign="center" wrap="wrap">
                                        <Token
                                          size="sm"
                                          color="red"
                                          label={isEn ? 'Board Layout Conflict' : '单牌 / 站架语义排线冲突'}
                                        />
                                        <Token
                                          size="sm"
                                          color="purple"
                                          label={formatAtomKindLabel(conflict.atomKind, locale)}
                                        />
                                        <Text type="label" weight="semibold">
                                          {conflict.entityId}
                                        </Text>
                                      </HStack>
                                      <Text type="supporting" weight="medium">
                                        {boardConflictSummary.headline}
                                      </Text>
                                      <Text type="supporting" color="secondary">
                                        {isEn
                                          ? 'Open board layout remediation dialog to reconcile placements, slots, or hidden stops.'
                                          : '打开牌面语义排线裁决器协调排位顺序、去重合并或修复跨牌冲突。'}
                                      </Text>
                                    </VStack>
                                    {canWrite && (
                                      <Button
                                        size="sm"
                                        variant="primary"
                                        label={isEn ? 'Open Board Resolver' : '打开牌面排线裁决器'}
                                        onClick={() =>
                                          setBoardLayoutState({
                                            conflict,
                                            violation: null,
                                          })
                                        }
                                      />
                                    )}
                                  </HStack>
                                </Card>
                              );
                            })
                          )}
                        </VStack>
                      )}

                      {/* Tab 3: Real bb-engine boardRenderHash Visual Impact Boards */}
                      {canReadSign && search.tab === 'impact' && (
                        <VStack id="ws-panel-impact" role="tabpanel" gap={3} width="100%">
                          <Grid columns={{ minWidth: 140, max: 3, repeat: 'fit' }} columnGap={3} rowGap={3}>
                            <Section variant="muted" padding={3}>
                              <VStack gap={0.5}>
                                <Text type="supporting" color="secondary">
                                  {isEn ? 'Visually Impacted Boards' : '指纹变化需重制牌面'}
                                </Text>
                                <Heading level={3}>{String(impact?.impactedBoardCount ?? 0)}</Heading>
                              </VStack>
                            </Section>
                            <Section variant="muted" padding={3}>
                              <VStack gap={0.5}>
                                <Text type="supporting" color="secondary">
                                  {isEn ? 'Zero-Diff Unchanged Boards' : '零视觉变化免重制牌面'}
                                </Text>
                                <Heading level={3}>{String(impact?.zeroDiffBoardCount ?? 0)}</Heading>
                              </VStack>
                            </Section>
                            <Section variant="muted" padding={3}>
                              <VStack gap={0.5}>
                                <Text type="supporting" color="secondary">
                                  {isEn ? 'Retired Boards' : '下线/拆除站牌'}
                                </Text>
                                <Heading level={3}>{String(retiredBoards.length)}</Heading>
                              </VStack>
                            </Section>
                          </Grid>

                          {impactRows.length === 0 ? (
                            <EmptyState
                              icon={<Icon icon={CheckCircleIcon} size="md" />}
                              title={
                                isEn
                                  ? 'Zero visual board impact (boardRenderHash unchanged)'
                                  : '无视觉影响站牌（全部候选牌面 boardRenderHash 一致）'
                              }
                              description={
                                isEn
                                  ? `${zeroDiffBoards.length} candidate board(s) evaluated via bb-engine with identical render hashes.`
                                  : `共通过共享 bb-engine 求值 ${zeroDiffBoards.length} 块候选牌面，未产生需要重印的视觉变化。`
                              }
                            />
                          ) : (
                            <Table<ImpactBoardRow>
                              data={impactRows}
                              idKey="id"
                              density="balanced"
                              columns={[
                                {
                                  key: 'stop',
                                  header: isEn ? 'Stop / Board' : '站点 / 牌面',
                                  width: proportional(1.4, { minWidth: 150 }),
                                  renderCell: ({ board }) => (
                                    <VStack gap={0.5}>
                                      <Text type="body" weight="semibold">
                                        {board.stopName}
                                      </Text>
                                      <Text type="supporting" color="secondary">
                                        {`#${board.boardNum} · ${board.boardKind} (${board.physicalBoardId})`}
                                      </Text>
                                      {session.permissions.includes('busbox.sign.read') && session.permissions.includes('busbox.stop.write') &&
                                        <Button label={isEn?'Open signage':'进入排牌'} onClick={()=>void api.transit<{destination:string}>({
                                          op:'open',origin:'mdp',track:selectedId,stopId:board.stopId,boardId:board.physicalBoardId,lang:locale
                                        }).then(v=>window.location.assign(v.destination)).catch(()=>window.alert(isEn?'Location unavailable':'原轨道已变化或无权访问'))}/>}
                                    </VStack>
                                  ),
                                },
                                {
                                  key: 'beforeHash',
                                  header: isEn ? 'Before boardRenderHash' : '父基线指纹 (Before)',
                                  width: proportional(1.2, { minWidth: 140 }),
                                  renderCell: ({ board }) => (
                                    <Text type="supporting" color="secondary" hasTabularNumbers>
                                      {board.beforeRenderHash
                                        ? `${board.beforeRenderHash.slice(0, 12)}…`
                                        : isEn
                                          ? 'New board'
                                          : '新增牌面'}
                                    </Text>
                                  ),
                                },
                                {
                                  key: 'afterHash',
                                  header: isEn ? 'After boardRenderHash' : '本空间净指纹 (After)',
                                  width: proportional(1.2, { minWidth: 140 }),
                                  renderCell: ({ board }) => (
                                    <Text type="body" weight="medium" hasTabularNumbers>
                                      {`${board.afterRenderHash.slice(0, 12)}…`}
                                    </Text>
                                  ),
                                },
                                {
                                  key: 'reason',
                                  header: isEn ? 'Change Reason' : '判定原因',
                                  width: pixel(148),
                                  renderCell: ({ board }) => (
                                    <Token
                                      size="sm"
                                      color={board.reason === 'new_board' ? 'blue' : 'orange'}
                                      label={
                                        board.reason === 'new_board'
                                          ? isEn
                                            ? 'New Board'
                                            : '新增站牌'
                                          : isEn
                                            ? 'Render Hash Changed'
                                            : '牌面指纹变化'
                                      }
                                    />
                                  ),
                                },
                              ]}
                            />
                          )}
                        </VStack>
                      )}
                    </VStack>
                  )}
                </VStack>
              </VStack>
            </VStack>
          </LayoutContent>
        }
      />

      {/* Visual Conflict Resolver Dialogs */}
      {patternMergeConflict && (
        <PatternStopsMergeDialog
          isOpen
          conflict={patternMergeConflict}
          locale={locale}
          isPending={resolveConflictMutation.isPending}
          onClose={() => setPatternMergeConflict(null)}
          onSubmit={payload => resolveConflictMutation.mutate(payload)}
        />
      )}

      {boardLayoutState && (
        <BoardLayoutConflictDialog
          isOpen
          conflict={boardLayoutState.conflict}
          invariantViolation={boardLayoutState.violation}
          locale={locale}
          isPending={
            resolveConflictMutation.isPending || crossBoardRemediationMutation.isPending
          }
          onClose={() => setBoardLayoutState(null)}
          onSubmitConflict={payload => resolveConflictMutation.mutate(payload)}
          onSubmitCrossBoardRemediation={payload =>
            crossBoardRemediationMutation.mutate(payload)
          }
        />
      )}

      {/* Lifecycle Action Dialogs */}
      {createOpen && (
        <CreateWorkspaceDialog
          isOpen
          locale={locale}
          onClose={() => setCreateOpen(false)}
          onCreated={wsId => {
            onUpdateSearch({ selectedId: wsId, tab: 'diff' });
            void refreshWorkspaceCaches();
          }}
        />
      )}

      {publishOpen && (
        <PublishWorkspaceDialog
          isOpen
          workspace={selectedRecord}
          preview={preview}
          impact={impact}
          locale={locale}
          onClose={() => setPublishOpen(false)}
          onSelectWorkspace={wsId => onUpdateSearch({ selectedId: wsId })}
          onPublished={() => {
            void invalidateDeliveryTargets();
            void refreshWorkspaceCaches();
          }}
        />
      )}

      {discardOpen && (
        <DiscardWorkspaceDialog
          isOpen
          workspace={selectedRecord}
          locale={locale}
          onClose={() => setDiscardOpen(false)}
          onDiscarded={() => {
            void invalidateDeliveryTargets();
            setActionNotice(
              isEn
                ? 'Workspace discarded and transitioned to read-only archived state.'
                : '工作空间已废弃并转为只读终态，下游活跃空间已自动重算。',
            );
            void refreshWorkspaceCaches();
          }}
        />
      )}

      {rescheduleOpen && (
        <RescheduleWorkspaceDialog
          isOpen
          workspace={selectedRecord}
          locale={locale}
          onClose={() => setRescheduleOpen(false)}
          onRescheduled={() => {
            void invalidateDeliveryTargets();
            setActionNotice(
              isEn
                ? 'Workspace order/schedule updated with chainRev CAS and downstream recomputed.'
                : '同日调序 / 跨日移期已按 chainRev 乐观锁提交并重算下游。',
            );
            void refreshWorkspaceCaches();
          }}
        />
      )}
    </>
  );
}

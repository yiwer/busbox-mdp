import { useEffect, useMemo, useState } from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { Divider } from '@astryxdesign/core/Divider';
import { Grid } from '@astryxdesign/core/Grid';
import { Icon } from '@astryxdesign/core/Icon';
import { IconButton } from '@astryxdesign/core/IconButton';
import { HStack, Layout, LayoutContent, LayoutFooter, VStack } from '@astryxdesign/core/Layout';
import { List, ListItem } from '@astryxdesign/core/List';
import { Section } from '@astryxdesign/core/Section';
import { Table, proportional } from '@astryxdesign/core/Table';
import { Heading, Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Token } from '@astryxdesign/core/Token';
import {
  ArrowDownIcon,
  ArrowUpIcon,
  PlusIcon,
  SparklesIcon,
  TrashIcon,
} from '@heroicons/react/24/outline';
import type {
  DeltaConflictItem,
  FieldConflictDiff,
  WorkspaceInvariantViolation,
} from '../api/types';
import {
  computeSmartOverlayPatternStops,
  formatAtomKindLabel,
  formatConflictValue,
  getConflictStopsTriad,
  parseCustomFieldInput,
  renumberPatternStops,
  type PatternStopMergeItem,
} from '../domain/workspaceHelpers';
import {
  formatWorkspaceFieldLabel,
  formatWorkspaceFieldValue,
} from '../domain/workspaceChangeFormat';
import type { AppLocale } from '../i18n/locale';
import { FormField } from './FormField';

export interface ResolveConflictSubmitPayload {
  deltaId: string;
  baseRev: number;
  strategy: 'keep_ours' | 'take_theirs' | 'custom';
  resolvedPayload?: Record<string, unknown>;
  fieldResolutions?: Record<string, unknown>;
}

interface ScalarDiffTableRow extends Record<string, unknown> {
  id: string;
  diff: FieldConflictDiff;
}

/* ── Resolver 1: Scalar Field 3-Column Comparison & Inline Fusion ─────────── */

export function ScalarConflictCard({
  conflict,
  locale,
  readOnly = false,
  isPending = false,
  onResolve,
}: {
  conflict: DeltaConflictItem;
  locale: AppLocale;
  readOnly?: boolean;
  isPending?: boolean;
  onResolve: (payload: ResolveConflictSubmitPayload) => void;
}) {
  const isEn = locale === 'en-US';
  const [editing, setEditing] = useState(false);
  const [draftValues, setDraftValues] = useState<Record<string, string>>({});

  useEffect(() => {
    const initial: Record<string, string> = {};
    for (const f of conflict.fields) {
      initial[f.field] =
        typeof f.ours === 'string'
          ? f.ours
          : f.ours === null || f.ours === undefined
            ? ''
            : formatConflictValue(f.ours);
    }
    setDraftValues(initial);
    setEditing(false);
  }, [conflict.deltaId, conflict.deltaRev, conflict.fields]);

  const rows: ScalarDiffTableRow[] = useMemo(
    () => conflict.fields.map(diff => ({ id: diff.field, diff })),
    [conflict.fields],
  );

  const handleSubmitFused = () => {
    const fieldResolutions: Record<string, unknown> = {};
    for (const f of conflict.fields) {
      const raw = draftValues[f.field] ?? '';
      const template = f.ours ?? f.theirs ?? f.base;
      fieldResolutions[f.field] = parseCustomFieldInput(raw, template);
    }
    onResolve({
      deltaId: conflict.deltaId,
      baseRev: conflict.deltaRev,
      strategy: 'custom',
      fieldResolutions,
    });
  };

  return (
    <Card variant="muted" elevation="none" padding={4} width="100%">
      <VStack gap={3} width="100%">
        <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2} width="100%">
          <HStack gap={2} vAlign="center" wrap="wrap">
            <Token size="sm" color="red" label={isEn ? 'Scalar Conflict' : '标量字段冲突'} />
            <Token size="sm" color="blue" label={formatAtomKindLabel(conflict.atomKind, locale)} />
            <Text type="label" weight="semibold">
              {conflict.entityId}
            </Text>
            <Text type="supporting" color="secondary" hasTabularNumbers>
              {`delta v${conflict.deltaRev}`}
            </Text>
          </HStack>

          {!readOnly && (
            <HStack gap={1.5} vAlign="center" wrap="wrap">
              <Button
                label={isEn ? 'Keep Ours' : '保留本空间'}
                size="sm"
                variant="secondary"
                isLoading={isPending}
                onClick={() =>
                  onResolve({
                    deltaId: conflict.deltaId,
                    baseRev: conflict.deltaRev,
                    strategy: 'keep_ours',
                  })
                }
              />
              <Button
                label={isEn ? 'Take Theirs' : '采用上游'}
                size="sm"
                variant="ghost"
                isLoading={isPending}
                onClick={() =>
                  onResolve({
                    deltaId: conflict.deltaId,
                    baseRev: conflict.deltaRev,
                    strategy: 'take_theirs',
                  })
                }
              />
              <Button
                label={editing ? (isEn ? 'Hide Editor' : '收起融合编辑') : isEn ? 'Fuse Edit' : '融合编辑'}
                size="sm"
                variant={editing ? 'secondary' : 'primary'}
                isDisabled={isPending}
                onClick={() => setEditing(v => !v)}
              />
            </HStack>
          )}
        </HStack>

        <Table<ScalarDiffTableRow>
          data={rows}
          idKey="id"
          density="compact"
          columns={[
            {
              key: 'field',
              header: isEn ? 'Field' : '冲突字段',
              width: proportional(1, { minWidth: 110 }),
              renderCell: ({ diff }) => {
                const label = formatWorkspaceFieldLabel(conflict.atomKind, diff.field, locale);
                return (
                  <VStack gap={0}>
                    <Text type="label" weight="semibold">
                      {label}
                    </Text>
                    {label !== diff.field && (
                      <Text type="code" color="secondary">
                        {diff.field}
                      </Text>
                    )}
                  </VStack>
                );
              },
            },
            {
              key: 'base',
              header: isEn ? 'Base (Parent Snapshot)' : '基线 (Base)',
              width: proportional(1.2, { minWidth: 120 }),
              renderCell: ({ diff }) => (
                <Text type="supporting" color="secondary">
                  {formatWorkspaceFieldValue(conflict.atomKind, diff.field, diff.base, locale)}
                </Text>
              ),
            },
            {
              key: 'ours',
              header: isEn ? 'Ours (Workspace)' : '本空间 (Ours)',
              width: proportional(1.2, { minWidth: 120 }),
              renderCell: ({ diff }) => (
                <Text type="body" weight="medium">
                  {formatWorkspaceFieldValue(conflict.atomKind, diff.field, diff.ours, locale)}
                </Text>
              ),
            },
            {
              key: 'theirs',
              header: isEn ? 'Theirs (Latest Upstream)' : '上游最新 (Theirs)',
              width: proportional(1.2, { minWidth: 120 }),
              renderCell: ({ diff }) => (
                <Text type="body" weight="medium">
                  {formatWorkspaceFieldValue(conflict.atomKind, diff.field, diff.theirs, locale)}
                </Text>
              ),
            },
          ]}
        />

        {editing && !readOnly && (
          <Section variant="section" padding={3} width="100%">
            <VStack gap={3} width="100%">
              <Text type="label" weight="semibold">
                {isEn ? 'Inline Fused Value Editor' : '行内融合值编辑（提交自定义合并结果）'}
              </Text>
              {conflict.fields.map(f => (
                <FormField
                  key={f.field}
                  label={isEn ? `Merged value (${f.field})` : `融合值 (${f.field})`}
                >
                  <HStack gap={2} vAlign="center" wrap="wrap" width="100%">
                    <TextInput
                      label={isEn ? `Merged value (${f.field})` : `融合值 (${f.field})`}
                      isLabelHidden
                      size="sm"
                      width="100%"
                      value={draftValues[f.field] ?? ''}
                      onChange={v =>
                        setDraftValues(prev => ({
                          ...prev,
                          [f.field]: v,
                        }))
                      }
                    />
                    <HStack gap={1}>
                      <Button
                        size="sm"
                        variant="ghost"
                        label={isEn ? 'Use Ours' : '填入本空间'}
                        onClick={() =>
                          setDraftValues(prev => ({
                            ...prev,
                            [f.field]:
                              typeof f.ours === 'string' ? f.ours : formatConflictValue(f.ours),
                          }))
                        }
                      />
                      <Button
                        size="sm"
                        variant="ghost"
                        label={isEn ? 'Use Theirs' : '填入上游'}
                        onClick={() =>
                          setDraftValues(prev => ({
                            ...prev,
                            [f.field]:
                              typeof f.theirs === 'string'
                                ? f.theirs
                                : formatConflictValue(f.theirs),
                          }))
                        }
                      />
                    </HStack>
                  </HStack>
                </FormField>
              ))}
              <HStack hAlign="end" gap={2} width="100%">
                <Button
                  label={isEn ? 'Cancel' : '取消'}
                  size="sm"
                  variant="ghost"
                  onClick={() => setEditing(false)}
                />
                <Button
                  label={isEn ? 'Submit Merged Value' : '提交融合值'}
                  size="sm"
                  variant="primary"
                  isLoading={isPending}
                  onClick={handleSubmitFused}
                />
              </HStack>
            </VStack>
          </Section>
        )}
      </VStack>
    </Card>
  );
}

/* ── Resolver 2: Route-Pattern Stop Sequence Visual 3-Way Merge Dialog ────── */

export function PatternStopsMergeDialog({
  isOpen,
  conflict,
  locale,
  isPending = false,
  onClose,
  onSubmit,
}: {
  isOpen: boolean;
  conflict: DeltaConflictItem | null;
  locale: AppLocale;
  isPending?: boolean;
  onClose: () => void;
  onSubmit: (payload: ResolveConflictSubmitPayload) => void;
}) {
  const isEn = locale === 'en-US';
  const triad = useMemo(
    () => (conflict ? getConflictStopsTriad(conflict) : { base: [], ours: [], theirs: [] }),
    [conflict],
  );

  const [draftStops, setDraftStops] = useState<PatternStopMergeItem[]>([]);

  useEffect(() => {
    if (!conflict) {
      setDraftStops([]);
      return;
    }
    setDraftStops(computeSmartOverlayPatternStops(triad.base, triad.ours, triad.theirs));
  }, [conflict, triad]);

  const draftIds = useMemo(() => new Set(draftStops.map(s => s.routeStopId)), [draftStops]);

  const omittedPool = useMemo(() => {
    const seen = new Set<string>();
    const pool: PatternStopMergeItem[] = [];
    for (const s of [...triad.ours, ...triad.theirs, ...triad.base]) {
      if (!draftIds.has(s.routeStopId) && !seen.has(s.routeStopId)) {
        seen.add(s.routeStopId);
        pool.push(s);
      }
    }
    return pool;
  }, [triad, draftIds]);

  const moveItem = (idx: number, delta: -1 | 1) => {
    const nextIdx = idx + delta;
    if (nextIdx < 0 || nextIdx >= draftStops.length) return;
    const copy = draftStops.slice();
    const [moved] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, moved);
    setDraftStops(renumberPatternStops(copy));
  };

  const removeItem = (idx: number) => {
    const copy = draftStops.slice();
    copy.splice(idx, 1);
    setDraftStops(renumberPatternStops(copy));
  };

  const appendFromPool = (item: PatternStopMergeItem) => {
    setDraftStops(prev => renumberPatternStops([...prev, { ...item }]));
  };

  const handleConfirm = () => {
    if (!conflict) return;
    const normalized = renumberPatternStops(draftStops).map(item => ({
      routeStopId: item.routeStopId,
      stopId: item.stopId,
      ...(item.stopName ? { stopName: item.stopName } : {}),
      seq: item.seq ?? 1,
      pass: item.pass ?? 1,
      extraProperties: item.extraProperties ?? {},
    }));
    onSubmit({
      deltaId: conflict.deltaId,
      baseRev: conflict.deltaRev,
      strategy: 'custom',
      fieldResolutions: {
        stops: normalized,
      },
    });
  };

  const renderColumnList = (title: string, items: PatternStopMergeItem[], tone: 'gray' | 'blue' | 'teal') => (
    <Section variant="muted" padding={3} width="100%">
      <VStack gap={2} width="100%">
        <HStack hAlign="between" vAlign="center" width="100%">
          <Token size="sm" color={tone} label={title} />
          <Badge label={items.length} variant="neutral" />
        </HStack>
        {items.length === 0 ? (
          <Text type="supporting" color="secondary">
            {isEn ? 'Empty sequence' : '空站序'}
          </Text>
        ) : (
          <List edge="flush" hasDividers>
            {items.map((s, idx) => (
              <ListItem
                key={`${title}-${s.routeStopId}-${idx}`}
                label={
                  <HStack gap={1.5} vAlign="center">
                    <Text type="supporting" color="secondary" hasTabularNumbers>
                      {`#${idx + 1}`}
                    </Text>
                    <Text type="body">{s.stopName || s.stopId}</Text>
                  </HStack>
                }
                description={s.routeStopId}
              />
            ))}
          </List>
        )}
      </VStack>
    </Section>
  );

  return (
    <Dialog
      isOpen={isOpen && Boolean(conflict)}
      onOpenChange={open => {
        if (!open) onClose();
      }}
      width={920}
      padding={0}
    >
      <Layout
        height="auto"
        header={
          <DialogHeader
            title={
              isEn
                ? 'Route-Pattern Stop Sequence 3-Way Visual Merge'
                : '走向站序可视化三方合并器'
            }
            onOpenChange={open => {
              if (!open) onClose();
            }}
          />
        }
        content={
          <LayoutContent padding={5}>
            <VStack gap={4} width="100%" className="bb-dialog-scroll">
              <Banner
                status="info"
                title={
                  isEn
                    ? 'Immutable routeStopId values are preserved across overlay & reorder'
                    : '叠加与调序微调全程保留不可变 routeStopId，保护下游站牌排位与隐藏关系'
                }
              />

              {/* Side-by-side 3-way sequences */}
              <Grid columns={{ minWidth: 220, max: 3, repeat: 'fit' }} columnGap={3} rowGap={3}>
                {renderColumnList(isEn ? 'Base Snapshot' : '基线站序 (Base)', triad.base, 'gray')}
                {renderColumnList(isEn ? 'Ours (Workspace)' : '本空间站序 (Ours)', triad.ours, 'blue')}
                {renderColumnList(isEn ? 'Theirs (Upstream)' : '上游最新站序 (Theirs)', triad.theirs, 'teal')}
              </Grid>

              <Divider />

              {/* Quick Merge Strategy Actions */}
              <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2} width="100%">
                <HStack gap={2} vAlign="center">
                  <Heading level={4}>
                    {isEn ? 'Merged Stop Sequence (Fine-Tune Order)' : '最终合并站序（支持叠加与调序微调）'}
                  </Heading>
                  <Badge label={draftStops.length} variant="info" />
                </HStack>
                <HStack gap={1.5} wrap="wrap">
                  <Button
                    size="sm"
                    variant="secondary"
                    label={isEn ? 'Smart 3-Way Overlay' : '一键智能叠加'}
                    icon={<Icon icon={SparklesIcon} size="sm" />}
                    onClick={() =>
                      setDraftStops(
                        computeSmartOverlayPatternStops(triad.base, triad.ours, triad.theirs),
                      )
                    }
                  />
                  <Button
                    size="sm"
                    variant="ghost"
                    label={isEn ? 'Use Ours' : '采用本空间序列'}
                    onClick={() => setDraftStops(renumberPatternStops(triad.ours))}
                  />
                  <Button
                    size="sm"
                    variant="ghost"
                    label={isEn ? 'Use Theirs' : '采用上游序列'}
                    onClick={() => setDraftStops(renumberPatternStops(triad.theirs))}
                  />
                </HStack>
              </HStack>

              <List edge="flush" hasDividers>
                {draftStops.map((item, idx) => (
                  <ListItem
                    key={`${item.routeStopId}-${idx}`}
                    label={
                      <HStack gap={2} vAlign="center" wrap="wrap">
                        <Token size="sm" color="blue" label={`#${idx + 1}`} />
                        <Text type="body" weight="medium">
                          {item.stopName || item.stopId}
                        </Text>
                        {(item.pass ?? 1) > 1 && (
                          <Token size="sm" color="purple" label={`×${item.pass}`} />
                        )}
                      </HStack>
                    }
                    description={`routeStopId: ${item.routeStopId}`}
                    endContent={
                      <HStack gap={0.5} vAlign="center">
                        <IconButton
                          label={isEn ? `Move up ${item.stopName || item.stopId}` : `上移 ${item.stopName || item.stopId}`}
                          size="sm"
                          variant="ghost"
                          isDisabled={idx === 0}
                          icon={<Icon icon={ArrowUpIcon} size="sm" />}
                          onClick={() => moveItem(idx, -1)}
                        />
                        <IconButton
                          label={isEn ? `Move down ${item.stopName || item.stopId}` : `下移 ${item.stopName || item.stopId}`}
                          size="sm"
                          variant="ghost"
                          isDisabled={idx === draftStops.length - 1}
                          icon={<Icon icon={ArrowDownIcon} size="sm" />}
                          onClick={() => moveItem(idx, 1)}
                        />
                        <IconButton
                          label={isEn ? `Remove ${item.stopName || item.stopId}` : `移除 ${item.stopName || item.stopId}`}
                          size="sm"
                          variant="ghost"
                          icon={<Icon icon={TrashIcon} size="sm" />}
                          onClick={() => removeItem(idx)}
                        />
                      </HStack>
                    }
                  />
                ))}
              </List>

              {omittedPool.length > 0 && (
                <Section variant="muted" padding={3} width="100%">
                  <VStack gap={2} width="100%">
                    <Text type="label" weight="semibold">
                      {isEn ? 'Unselected Candidate Stops (Click to Re-Add)' : '未纳入候选停靠（点击补入末尾）'}
                    </Text>
                    <HStack gap={1.5} wrap="wrap">
                      {omittedPool.map(item => (
                        <Button
                          key={item.routeStopId}
                          size="sm"
                          variant="secondary"
                          icon={<Icon icon={PlusIcon} size="sm" />}
                          label={item.stopName || item.stopId}
                          onClick={() => appendFromPool(item)}
                        />
                      ))}
                    </HStack>
                  </VStack>
                </Section>
              )}
            </VStack>
          </LayoutContent>
        }
        footer={
          <LayoutFooter padding={3} hasDivider>
            <HStack hAlign="end" gap={2} width="100%">
              <Button label={isEn ? 'Cancel' : '取消'} variant="ghost" size="sm" onClick={onClose} />
              <Button
                label={isEn ? 'Commit Merged Sequence' : '确认提交合并站序'}
                variant="primary"
                size="sm"
                isDisabled={draftStops.length === 0}
                isLoading={isPending}
                onClick={handleConfirm}
              />
            </HStack>
          </LayoutFooter>
        }
      />
    </Dialog>
  );
}

/* ── Resolver 3: Single-Board / Cross-Board Semantic Layout Remediation ──── */

interface BoardPlacementEntry {
  id: string;
  routeStopId: string;
  boardSlotId?: string | null;
  displayOrder: number;
  intentionalClone?: boolean;
  raw: Record<string, unknown>;
}

function extractPlacements(raw: unknown): BoardPlacementEntry[] {
  const arr = Array.isArray(raw)
    ? raw
    : raw && typeof raw === 'object' && Array.isArray((raw as Record<string, unknown>).placements)
      ? ((raw as Record<string, unknown>).placements as unknown[])
      : [];

  return arr
    .filter((x): x is Record<string, unknown> => Boolean(x) && typeof x === 'object')
    .map((obj, idx) => ({
      id:
        typeof obj.placementId === 'string' && obj.placementId.trim().length > 0
          ? obj.placementId
          : typeof obj.id === 'string' && obj.id.trim().length > 0
            ? obj.id
            : `pl-${idx + 1}`,
      routeStopId: typeof obj.routeStopId === 'string' ? obj.routeStopId : '',
      boardSlotId: typeof obj.boardSlotId === 'string' ? obj.boardSlotId : null,
      displayOrder: typeof obj.displayOrder === 'number' ? obj.displayOrder : idx + 1,
      intentionalClone: Boolean(obj.intentionalClone),
      raw: obj,
    }))
    .filter(p => Boolean(p.routeStopId));
}

function mergeBoardPlacements(
  theirs: readonly BoardPlacementEntry[],
  ours: readonly BoardPlacementEntry[],
): BoardPlacementEntry[] {
  const seen = new Set<string>();
  const out: BoardPlacementEntry[] = [];
  for (const item of [...theirs, ...ours]) {
    const key = `${item.id}:${item.routeStopId}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ ...item, displayOrder: out.length + 1 });
  }
  return out;
}

export function BoardLayoutConflictDialog({
  isOpen,
  conflict,
  invariantViolation = null,
  locale,
  isPending = false,
  onClose,
  onSubmitConflict,
  onSubmitCrossBoardRemediation,
}: {
  isOpen: boolean;
  conflict: DeltaConflictItem | null;
  invariantViolation?: WorkspaceInvariantViolation | null;
  locale: AppLocale;
  isPending?: boolean;
  onClose: () => void;
  onSubmitConflict?: (payload: ResolveConflictSubmitPayload) => void;
  onSubmitCrossBoardRemediation?: (payload: {
    routeStopId: string;
    keepBoardId: string;
    removeBoardIds: string[];
  }) => void;
}) {
  const isEn = locale === 'en-US';
  const isCrossBoardMode = !conflict && Boolean(invariantViolation);

  const placementField = useMemo(
    () =>
      conflict?.fields.find(
        f => f.field === 'placements' || f.field === 'hiddenRouteStopIds' || f.field === '$',
      ) ?? conflict?.fields[0],
    [conflict],
  );

  const baseList = useMemo(() => extractPlacements(placementField?.base), [placementField]);
  const oursList = useMemo(() => extractPlacements(placementField?.ours), [placementField]);
  const theirsList = useMemo(() => extractPlacements(placementField?.theirs), [placementField]);

  const [draftPlacements, setDraftPlacements] = useState<BoardPlacementEntry[]>([]);

  useEffect(() => {
    if (!conflict) {
      setDraftPlacements([]);
      return;
    }
    setDraftPlacements(mergeBoardPlacements(theirsList, oursList));
  }, [conflict, theirsList, oursList]);

  const crossBoardRouteStopId =
    typeof invariantViolation?.details?.routeStopId === 'string'
      ? invariantViolation.details.routeStopId
      : invariantViolation?.entityId ?? '';

  const crossBoardIds = Array.isArray(invariantViolation?.details?.physicalBoardIds)
    ? invariantViolation!.details.physicalBoardIds.filter(
        (b): b is string => typeof b === 'string' && b.trim().length > 0,
      )
    : [];

  const movePlacement = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= draftPlacements.length) return;
    const copy = draftPlacements.slice();
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    setDraftPlacements(copy.map((p, i) => ({ ...p, displayOrder: i + 1 })));
  };

  const removePlacement = (idx: number) => {
    const copy = draftPlacements.slice();
    copy.splice(idx, 1);
    setDraftPlacements(copy.map((p, i) => ({ ...p, displayOrder: i + 1 })));
  };

  const handleConfirmSingleBoard = () => {
    if (!conflict || !onSubmitConflict) return;
    if (draftPlacements.length > 0 || placementField?.field === 'placements') {
      onSubmitConflict({
        deltaId: conflict.deltaId,
        baseRev: conflict.deltaRev,
        strategy: 'custom',
        fieldResolutions: {
          placements: draftPlacements.map((p, i) => ({
            ...p.raw,
            placementId: p.id,
            routeStopId: p.routeStopId,
            ...(p.boardSlotId ? { boardSlotId: p.boardSlotId } : {}),
            displayOrder: i + 1,
          })),
        },
      });
      return;
    }
    onSubmitConflict({
      deltaId: conflict.deltaId,
      baseRev: conflict.deltaRev,
      strategy: 'keep_ours',
    });
  };

  return (
    <Dialog
      isOpen={isOpen && (Boolean(conflict) || Boolean(invariantViolation))}
      onOpenChange={open => {
        if (!open) onClose();
      }}
      width={840}
      padding={0}
    >
      <Layout
        height="auto"
        header={
          <DialogHeader
            title={
              isCrossBoardMode
                ? isEn
                  ? 'Cross-Board Duplicate Semantic Remediation'
                  : '跨牌重复排位语义修复'
                : isEn
                  ? 'Single-Board / Shelf Semantic Layout Resolver'
                  : '单牌 / 站架语义排线冲突裁决器'
            }
            onOpenChange={open => {
              if (!open) onClose();
            }}
          />
        }
        content={
          <LayoutContent padding={5}>
            <VStack gap={4} width="100%" className="bb-dialog-scroll">
              {isCrossBoardMode && invariantViolation ? (
                <>
                  <Banner
                    status="warning"
                    title={
                      isEn
                        ? 'Accidental cross-board duplicate detected after 3-way merge'
                        : '三方合并检测到意外跨牌重复（非显式排期克隆）'
                    }
                    description={invariantViolation.message}
                  />
                  <Text type="body">
                    {isEn
                      ? `Select which single physical board should retain routeStopId ${crossBoardRouteStopId}. Duplicate placements on the other boards will be cleared.`
                      : `请选择唯一保留停靠 ${crossBoardRouteStopId} 的目标物理站牌，系统将自动移出其余站牌上的冲突排位：`}
                  </Text>
                  <List edge="flush" hasDividers>
                    {crossBoardIds.map(boardId => (
                      <ListItem
                        key={boardId}
                        label={isEn ? `Physical Board ${boardId}` : `物理站牌 ${boardId}`}
                        description={
                          isEn
                            ? `Keep on ${boardId} and remove from ${crossBoardIds.filter(b => b !== boardId).join(', ')}`
                            : `仅留在 ${boardId}（移出 ${crossBoardIds.filter(b => b !== boardId).join('、')}）`
                        }
                        endContent={
                          <Button
                            size="sm"
                            variant="primary"
                            isLoading={isPending}
                            label={isEn ? `Keep only on ${boardId}` : `仅保留于 ${boardId}`}
                            onClick={() =>
                              onSubmitCrossBoardRemediation?.({
                                routeStopId: crossBoardRouteStopId,
                                keepBoardId: boardId,
                                removeBoardIds: crossBoardIds.filter(b => b !== boardId),
                              })
                            }
                          />
                        }
                      />
                    ))}
                  </List>
                </>
              ) : conflict ? (
                <>
                  <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2} width="100%">
                    <HStack gap={2} vAlign="center">
                      <Token
                        size="sm"
                        color="purple"
                        label={formatAtomKindLabel(conflict.atomKind, locale)}
                      />
                      <Text type="label" weight="semibold">
                        {conflict.entityId}
                      </Text>
                    </HStack>
                    <HStack gap={1.5} wrap="wrap">
                      <Button
                        size="sm"
                        variant="secondary"
                        label={isEn ? 'Merge & Deduplicate' : '智能去重合并排位'}
                        onClick={() => setDraftPlacements(mergeBoardPlacements(theirsList, oursList))}
                      />
                      <Button
                        size="sm"
                        variant="ghost"
                        label={isEn ? 'Keep Ours Layout' : '保留本空间排线'}
                        isLoading={isPending}
                        onClick={() =>
                          onSubmitConflict?.({
                            deltaId: conflict.deltaId,
                            baseRev: conflict.deltaRev,
                            strategy: 'keep_ours',
                          })
                        }
                      />
                      <Button
                        size="sm"
                        variant="ghost"
                        label={isEn ? 'Take Theirs Layout' : '采用上游排线'}
                        isLoading={isPending}
                        onClick={() =>
                          onSubmitConflict?.({
                            deltaId: conflict.deltaId,
                            baseRev: conflict.deltaRev,
                            strategy: 'take_theirs',
                          })
                        }
                      />
                    </HStack>
                  </HStack>

                  <Grid columns={{ minWidth: 200, max: 3, repeat: 'fit' }} columnGap={3} rowGap={3}>
                    <Section variant="muted" padding={3} width="100%">
                      <VStack gap={1.5} width="100%">
                        <Token size="sm" color="gray" label={isEn ? 'Base' : '基线排位'} />
                        {baseList.length === 0 ? (
                          <Text type="supporting" color="secondary">
                            {formatConflictValue(placementField?.base)}
                          </Text>
                        ) : (
                          baseList.map(p => (
                            <Text key={p.id} type="supporting" color="secondary">
                              {`#${p.displayOrder} ${p.routeStopId}`}
                            </Text>
                          ))
                        )}
                      </VStack>
                    </Section>
                    <Section variant="muted" padding={3} width="100%">
                      <VStack gap={1.5} width="100%">
                        <Token size="sm" color="blue" label={isEn ? 'Ours (Workspace)' : '本空间排位'} />
                        {oursList.length === 0 ? (
                          <Text type="supporting" color="secondary">
                            {formatConflictValue(placementField?.ours)}
                          </Text>
                        ) : (
                          oursList.map(p => (
                            <Text key={p.id} type="supporting">
                              {`#${p.displayOrder} ${p.routeStopId}`}
                            </Text>
                          ))
                        )}
                      </VStack>
                    </Section>
                    <Section variant="muted" padding={3} width="100%">
                      <VStack gap={1.5} width="100%">
                        <Token size="sm" color="teal" label={isEn ? 'Theirs (Upstream)' : '上游排位'} />
                        {theirsList.length === 0 ? (
                          <Text type="supporting" color="secondary">
                            {formatConflictValue(placementField?.theirs)}
                          </Text>
                        ) : (
                          theirsList.map(p => (
                            <Text key={p.id} type="supporting">
                              {`#${p.displayOrder} ${p.routeStopId}`}
                            </Text>
                          ))
                        )}
                      </VStack>
                    </Section>
                  </Grid>

                  {draftPlacements.length > 0 && (
                    <>
                      <Divider />
                      <Heading level={4}>
                        {isEn ? 'Final Board Placement Order' : '最终牌面排位顺序（支持移出与调序）'}
                      </Heading>
                      <List edge="flush" hasDividers>
                        {draftPlacements.map((p, idx) => (
                          <ListItem
                            key={`${p.id}-${idx}`}
                            label={`#${idx + 1} · routeStopId: ${p.routeStopId}`}
                            description={`placementId: ${p.id}${p.boardSlotId ? ` · slot: ${p.boardSlotId}` : ''}`}
                            endContent={
                              <HStack gap={0.5} vAlign="center">
                                <IconButton
                                  label={isEn ? 'Move placement up' : '排位上移'}
                                  size="sm"
                                  variant="ghost"
                                  isDisabled={idx === 0}
                                  icon={<Icon icon={ArrowUpIcon} size="sm" />}
                                  onClick={() => movePlacement(idx, -1)}
                                />
                                <IconButton
                                  label={isEn ? 'Move placement down' : '排位下移'}
                                  size="sm"
                                  variant="ghost"
                                  isDisabled={idx === draftPlacements.length - 1}
                                  icon={<Icon icon={ArrowDownIcon} size="sm" />}
                                  onClick={() => movePlacement(idx, 1)}
                                />
                                <IconButton
                                  label={isEn ? 'Remove placement' : '移除排位'}
                                  size="sm"
                                  variant="ghost"
                                  icon={<Icon icon={TrashIcon} size="sm" />}
                                  onClick={() => removePlacement(idx)}
                                />
                              </HStack>
                            }
                          />
                        ))}
                      </List>
                    </>
                  )}
                </>
              ) : null}
            </VStack>
          </LayoutContent>
        }
        footer={
          <LayoutFooter padding={3} hasDivider>
            <HStack hAlign="end" gap={2} width="100%">
              <Button label={isEn ? 'Close' : '关闭'} variant="ghost" size="sm" onClick={onClose} />
              {!isCrossBoardMode && conflict && (
                <Button
                  label={isEn ? 'Commit Board Remediation' : '确认提交牌面修复'}
                  variant="primary"
                  size="sm"
                  isLoading={isPending}
                  onClick={handleConfirmSingleBoard}
                />
              )}
            </HStack>
          </LayoutFooter>
        }
      />
    </Dialog>
  );
}

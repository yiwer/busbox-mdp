import { useEffect, useMemo, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { HStack, VStack } from '@astryxdesign/core/Layout';
import { Selector } from '@astryxdesign/core/Selector';
import { Table, pixel, proportional } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import { Token } from '@astryxdesign/core/Token';
import type { DataChangedMeta, TrackRef } from '@hbads-busbox/api-client';
import { useApiClient } from '../api/ApiContext';
import { formatApiProblemMessage, type FormattedProblem } from '../api/errors';
import type {
  CodeTableEntry,
  PatternDetailView,
  ReverseSyncCommitResult,
  ReverseSyncPreviewResult,
  ReverseSyncResolutionPayload,
  ReverseSyncRow,
  RouteStopInputPayload,
} from '../api/types';
import { OppositePicker, type OppositeChoice } from './NetworkPicker';
import { formatStopDirectionLabel } from '../domain/stopHelpers';
import type { AppLocale } from '../i18n/locale';

interface SyncRowResolutionDraft {
  action: 'insert' | 'skip';
  targetStopId: string;
  selected?: OppositeChoice;
  insertIndex: string;
}

interface SyncTableRow extends Record<string, unknown> {
  id: string;
  row: ReverseSyncRow;
}

export interface ReverseSyncDialogProps {
  isOpen: boolean;
  onClose: () => void;
  pattern: PatternDetailView;
  pairedPatternName: string;
  preview: ReverseSyncPreviewResult | null;
  pendingInsert: {
    insertAfterSeq: number;
    stops: RouteStopInputPayload[];
  } | null;
  directionMode: string;
  codeTables: readonly CodeTableEntry[];
  track: TrackRef;
  locale: AppLocale;
  onCommitted: (result: ReverseSyncCommitResult, dataChanged?: DataChangedMeta) => void;
}

function formatSyncReason(reason: string | null, isEn: boolean): string {
  switch (reason) {
    case 'MISSING_OPPOSITE_STOP':
      return isEn ? 'Missing <=300m opposite stop' : '缺少 ≤300m 对向站';
    case 'MULTI_ANCHOR_AMBIGUOUS':
      return isEn ? 'Loop multi-anchor ambiguity' : '环线多锚点歧义';
    case 'ASYMMETRIC_ANCHORS':
      return isEn ? 'Asymmetric paired anchors' : '非对称锚点';
    default:
      return reason ?? (isEn ? 'Unresolved' : '待人工确认');
  }
}

function formatAnchorStatusLabel(status: string, isEn: boolean): string {
  switch (status) {
    case 'resolved':
      return isEn ? 'Unique Anchor' : '唯一锚点';
    case 'ambiguous':
      return isEn ? 'Loop Multi-Anchor Ambiguous' : '环线多锚点歧义';
    case 'asymmetric':
      return isEn ? 'Asymmetric Anchors' : '非对称锚点';
    default:
      return status;
  }
}

export function ReverseSyncDialog({
  isOpen,
  onClose,
  pattern,
  pairedPatternName,
  preview,
  pendingInsert,
  directionMode,
  codeTables,
  track,
  locale,
  onCommitted,
}: ReverseSyncDialogProps) {
  const isEn = locale === 'en-US';
  const api = useApiClient();
  const [resolutions, setResolutions] = useState<Record<string, SyncRowResolutionDraft>>({});
  const [error, setError] = useState<FormattedProblem | null>(null);

  useEffect(() => {
    if (!isOpen || !preview) return;
    const init: Record<string, SyncRowResolutionDraft> = {};
    for (const row of preview.rows) {
      init[row.rowKey] = {
        action: 'insert',
        targetStopId: row.targetStopId ?? row.resolvedOppositeStop?.stopId ?? '',
        insertIndex:
          row.insertIndex !== null && row.insertIndex !== undefined
            ? String(row.insertIndex)
            : preview.resolvedAnchor
              ? String(preview.resolvedAnchor.insertIndex)
              : '',
      };
    }
    setResolutions(init);
    setError(null);
  }, [isOpen, preview]);

  const canCommit = useMemo(() => {
    if (!preview || !pendingInsert || preview.rows.length === 0) return false;
    return preview.rows.every(row => {
      const draft = resolutions[row.rowKey];
      if (!draft) return false;
      if (draft.action === 'skip') return true;
      return draft.targetStopId.trim().length > 0 && draft.insertIndex.trim().length > 0;
    });
  }, [preview, pendingInsert, resolutions]);

  const commitMutation = useMutation({
    mutationFn: async () => {
      if (!preview || !pendingInsert) throw new Error('Missing preview');
      const payloadResolutions: ReverseSyncResolutionPayload[] = preview.rows.map(row => {
        const draft = resolutions[row.rowKey];
        if (!draft || draft.action === 'skip') {
          return { rowKey: row.rowKey, action: 'skip' };
        }
        const idxNum = Number(draft.insertIndex);
        const anchors =
          row.candidateAnchors.length > 0 ? row.candidateAnchors : preview.candidateAnchors;
        const matchedAnchor = anchors.find(a => a.insertIndex === idxNum);
        return {
          rowKey: row.rowKey,
          action: 'insert',
          targetStopId: draft.targetStopId,
          insertIndex: Number.isInteger(idxNum) ? idxNum : null,
          insertAfterRouteStopId: matchedAnchor?.insertAfterRouteStopId ?? null,
          insertBeforeRouteStopId: matchedAnchor?.insertBeforeRouteStopId ?? null,
        };
      });

      return api.reverseSyncCommit(pattern.id, {
        track,
        baseRev: preview.sourceRev,
        pairedBaseRev: preview.pairedRev,
        insertAfterSeq: pendingInsert.insertAfterSeq,
        stops: pendingInsert.stops,
        resolutions: payloadResolutions,
      });
    },
    onSuccess: res => {
      setError(null);
      onCommitted(res.data, res.meta.dataChanged);
      onClose();
    },
    onError: err => {
      setError(formatApiProblemMessage(err, locale));
    },
  });

  const tableRows: SyncTableRow[] = (preview?.rows ?? []).map(row => ({
    id: row.rowKey,
    row,
  }));

  return (
    <Dialog
      isOpen={isOpen && Boolean(preview)}
      onOpenChange={open => {
        if (!open) onClose();
      }}
    >
      <VStack gap={4} padding={4} width="100%" className="bb-dialog-scroll">
        <DialogHeader
          title={
            isEn
              ? `Paired Sync: ${pattern.name} ⇄ ${pairedPatternName}`
              : `双走向中段同步预览：${pattern.name} ⇄ ${pairedPatternName}`
          }
          onOpenChange={open => {
            if (!open) onClose();
          }}
        />

        {error && (
          <Banner
            status="error"
            title={error.title}
            description={error.description}
            onDismiss={() => setError(null)}
          />
        )}

        {preview && (
          <>
            <HStack gap={2} vAlign="center" wrap="wrap" width="100%">
              <Token
                size="sm"
                color={preview.anchorStatus === 'resolved' ? 'green' : 'yellow'}
                label={formatAnchorStatusLabel(preview.anchorStatus, isEn)}
              />
              <Token
                size="sm"
                color="gray"
                label={`rev ${preview.sourceRev} / ${preview.pairedRev}`}
              />
              {preview.unresolvedRows.length > 0 && (
                <Token
                  size="sm"
                  color="yellow"
                  label={
                    isEn
                      ? `${preview.unresolvedRows.length} unresolved`
                      : `未自动解析 ${preview.unresolvedRows.length} 行`
                  }
                />
              )}
            </HStack>

            {preview.canAutoCommit ? (
              <Banner
                status="info"
                title={isEn ? 'Unique anchor resolved automatically' : '唯一锚点已自动定位，可原子写入双走向'}
                description={
                  preview.resolvedAnchor
                    ? isEn
                      ? `Target paired position in "${pairedPatternName}": ${preview.resolvedAnchor.label}. Cancel leaves both patterns untouched.`
                      : `配对走向「${pairedPatternName}」自动插入位置：${preview.resolvedAnchor.label}。点击取消不会改动任意走向站序。`
                    : undefined
                }
              />
            ) : (
              <Banner
                status="warning"
                title={
                  isEn
                    ? `${preview.unresolvedRows.length} row(s) unresolved — select target stop/anchor or skip`
                    : `存在 ${preview.unresolvedRows.length} 行未自动解析，请人工选定锚点/站点或选择跳过`
                }
                description={
                  isEn
                    ? 'Cancel keeps both patterns 100% untouched. Confirming commits both patterns atomically with dual-rev conflict check.'
                    : '点击取消后双走向站序均保持完全不变；确认后将基于双走向版本号原子提交。'
                }
              />
            )}

            {preview.candidateAnchors.length > 0 && (
              <VStack gap={1} width="100%">
                <Text type="label" color="secondary">
                  {isEn ? 'Candidate anchors in paired pattern' : '配对走向候选锚点'}
                </Text>
                <HStack gap={1.5} wrap="wrap" width="100%">
                  {preview.candidateAnchors.map(anchor => (
                    <Token
                      key={anchor.insertIndex}
                      size="sm"
                      color={
                        preview.resolvedAnchor?.insertIndex === anchor.insertIndex
                          ? 'green'
                          : 'blue'
                      }
                      label={anchor.label}
                    />
                  ))}
                </HStack>
              </VStack>
            )}

            <Table<SyncTableRow>
              data={tableRows}
              idKey="id"
              density="compact"
              columns={[
                {
                  key: 'source',
                  header: isEn ? 'Inserted Stop' : '新增站点（原始行）',
                  width: proportional(1.4, { minWidth: 140 }),
                  renderCell: ({ row }) => {
                    const dir = formatStopDirectionLabel(
                      row.sourceDirection,
                      directionMode,
                      codeTables,
                      locale,
                    );
                    return (
                      <VStack gap={0.5}>
                        <Text type="body" weight="medium">
                          {dir ? `${row.sourceStopName}（${dir}）` : row.sourceStopName}
                        </Text>
                        <Token
                          size="sm"
                          color={row.status === 'resolved' ? 'green' : 'yellow'}
                          label={
                            row.status === 'resolved'
                              ? isEn
                                ? 'Resolved'
                                : '已自动解析'
                              : formatSyncReason(row.reason, isEn)
                          }
                        />
                      </VStack>
                    );
                  },
                },
                {
                  key: 'resolution',
                  header: isEn ? 'Paired Pattern Resolution' : '配对走向写入决策',
                  width: proportional(2.4, { minWidth: 260 }),
                  renderCell: ({ row }) => {
                    const draft = resolutions[row.rowKey] ?? {
                      action: 'insert' as const,
                      targetStopId: '',
                      insertIndex: '',
                    };
                    const anchors =
                      row.candidateAnchors.length > 0
                        ? row.candidateAnchors
                        : preview.candidateAnchors;
                    const suggested = row.candidateStops.map(stop => ({ ...stop, id: stop.stopId }));
                    const anchorOpts = [
                      { value: '', label: isEn ? 'Select anchor position' : '选择目标锚点位置' },
                      ...anchors.map(a => ({
                        value: String(a.insertIndex),
                        label: a.label,
                      })),
                    ];

                    return (
                      <VStack gap={1.5} width="100%">
                        <Selector
                          label={isEn ? 'Action' : '处理方式'}
                          isLabelHidden
                          size="sm"
                          width="100%"
                          value={draft.action}
                          onChange={val =>
                            setResolutions(prev => ({
                              ...prev,
                              [row.rowKey]: {
                                ...draft,
                                action: val === 'skip' ? 'skip' : 'insert',
                              },
                            }))
                          }
                          options={[
                            {
                              value: 'insert',
                              label: isEn ? 'Insert into paired pattern' : '同步写入配对走向',
                            },
                            {
                              value: 'skip',
                              label: isEn
                                ? 'Skip paired (source only)'
                                : '仅写入当前走向（配对跳过）',
                            },
                          ]}
                        />

                        {draft.action === 'insert' && (
                          <HStack gap={1.5} width="100%" wrap="wrap">
                            <OppositePicker
                              track={track}
                              locale={locale}
                              directionMode={directionMode}
                              codeTables={codeTables}
                              label={isEn ? 'Target opposite stop' : '目标对向站点'}
                              selected={draft.selected ?? suggested.find(item => item.id === draft.targetStopId) ?? null}
                              suggested={suggested}
                              onSelect={selected =>
                                setResolutions(prev => ({
                                  ...prev,
                                  [row.rowKey]: { ...draft, selected, targetStopId: selected.id },
                                }))
                              }
                            />
                            {anchors.length > 0 && (
                              <Selector
                                label={isEn ? 'Target anchor position' : '目标锚点位置'}
                                isLabelHidden
                                size="sm"
                                width="100%"
                                value={draft.insertIndex}
                                onChange={val =>
                                  setResolutions(prev => ({
                                    ...prev,
                                    [row.rowKey]: { ...draft, insertIndex: val },
                                  }))
                                }
                                options={anchorOpts}
                              />
                            )}
                          </HStack>
                        )}
                      </VStack>
                    );
                  },
                },
                {
                  key: 'target',
                  header: isEn ? 'Auto Target' : '自动匹配对向',
                  width: pixel(140),
                  renderCell: ({ row }) => {
                    if (!row.resolvedOppositeStop) {
                      return (
                        <Text type="supporting" color="secondary">
                          {isEn ? 'None (<=300m)' : '无 ≤300m 对向'}
                        </Text>
                      );
                    }
                    const d = formatStopDirectionLabel(
                      row.resolvedOppositeStop.direction,
                      directionMode,
                      codeTables,
                      locale,
                    );
                    return (
                      <Text type="supporting">
                        {`${row.resolvedOppositeStop.name}${d ? `（${d}）` : ''} · ${Math.round(row.resolvedOppositeStop.distanceMeters)}m`}
                      </Text>
                    );
                  },
                },
              ]}
            />
            <HStack hAlign="end" gap={2} width="100%">
              <Button
                label={isEn ? 'Cancel' : '取消'}
                size="sm"
                variant="ghost"
                onClick={onClose}
              />
              <Button
                label={isEn ? 'Commit Both Patterns Atomically' : '确认双走向原子提交'}
                size="sm"
                variant="primary"
                isDisabled={!canCommit}
                isLoading={commitMutation.isPending}
                onClick={() => commitMutation.mutate()}
              />
            </HStack>
          </>
        )}
      </VStack>
    </Dialog>
  );
}

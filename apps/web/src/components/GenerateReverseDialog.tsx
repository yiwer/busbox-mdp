import { useEffect, useMemo, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { Grid } from '@astryxdesign/core/Grid';
import { HStack, VStack } from '@astryxdesign/core/Layout';
import { Selector } from '@astryxdesign/core/Selector';
import { Table, pixel, proportional } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Token } from '@astryxdesign/core/Token';
import type { DataChangedMeta, TrackRef } from '@hbads-busbox/api-client';
import { useApiClient } from '../api/ApiContext';
import { formatApiProblemMessage, type FormattedProblem } from '../api/errors';
import type {
  CodeTableEntry,
  GenerateReverseCommitResult,
  GenerateReversePreviewResult,
  GenerateReverseResolutionPayload,
  GenerateReverseRow,
  PatternDetailView,
} from '../api/types';
import { FormField } from './FormField';
import { OppositePicker, type OppositeChoice } from './NetworkPicker';
import { formatStopDirectionLabel } from '../domain/stopHelpers';
import { buildCodeTableOptions, type AppLocale } from '../i18n/locale';

interface GenRevDecisionDraft {
  action: '' | 'use_original' | 'use_stop' | 'skip';
  targetStopId: string;
  selected?: OppositeChoice;
}

interface GenRevTableRow extends Record<string, unknown> {
  id: string;
  row: GenerateReverseRow;
}

export interface GenerateReverseDialogProps {
  isOpen: boolean;
  onClose: () => void;
  sourcePattern: PatternDetailView;
  preview: GenerateReversePreviewResult | null;
  directionMode: string;
  codeTables: readonly CodeTableEntry[];
  track: TrackRef;
  locale: AppLocale;
  onGenerated: (result: GenerateReverseCommitResult, dataChanged?: DataChangedMeta) => void;
}

export function GenerateReverseDialog({
  isOpen,
  onClose,
  sourcePattern,
  preview,
  directionMode,
  codeTables,
  track,
  locale,
  onGenerated,
}: GenerateReverseDialogProps) {
  const isEn = locale === 'en-US';
  const api = useApiClient();

  const [name, setName] = useState('');
  const [directionKindCode, setDirectionKindCode] = useState('down');
  const [decisions, setDecisions] = useState<Record<string, GenRevDecisionDraft>>({});
  const [error, setError] = useState<FormattedProblem | null>(null);

  useEffect(() => {
    if (!isOpen || !preview) return;
    setName(preview.suggestedName);
    setDirectionKindCode(preview.suggestedDirectionKindCode || 'down');
    const init: Record<string, GenRevDecisionDraft> = {};
    for (const row of preview.rows) {
      if (row.status === 'resolved' && row.targetStopId) {
        init[row.rowKey] = { action: 'use_stop', targetStopId: row.targetStopId };
      } else {
        init[row.rowKey] = { action: '', targetStopId: '' };
      }
    }
    setDecisions(init);
    setError(null);
  }, [isOpen, preview]);

  const directionKindOptions = useMemo(
    () =>
      buildCodeTableOptions(
        codeTables.filter(c => c.category === 'direction_kind'),
        locale,
        { preserveCode: directionKindCode },
      ),
    [codeTables, locale, directionKindCode],
  );

  const canCommit = useMemo(() => {
    if (!preview || !name.trim()) return false;
    return preview.rows.every(row => {
      if (row.status === 'resolved') return true;
      const dec = decisions[row.rowKey];
      if (!dec || !dec.action) return false;
      if (dec.action === 'use_stop') return dec.targetStopId.trim().length > 0;
      return true;
    });
  }, [preview, name, decisions]);

  const commitMutation = useMutation({
    mutationFn: async () => {
      if (!preview) throw new Error('Missing preview');
      const resolutions: GenerateReverseResolutionPayload[] = [];
      for (const row of preview.rows) {
        if (row.status === 'resolved') continue;
        const dec = decisions[row.rowKey];
        if (!dec || !dec.action) continue;
        resolutions.push({
          rowKey: row.rowKey,
          action: dec.action,
          ...(dec.action === 'use_stop' ? { targetStopId: dec.targetStopId } : {}),
        });
      }

      return api.generateReverseCommit(sourcePattern.id, {
        track,
        baseRev: preview.sourceRev,
        name: name.trim(),
        directionKindCode,
        startStopLabel: preview.suggestedStartStopLabel,
        endStopLabel: preview.suggestedEndStopLabel,
        resolutions,
      });
    },
    onSuccess: res => {
      setError(null);
      onGenerated(res.data, res.meta.dataChanged);
      onClose();
    },
    onError: err => {
      setError(formatApiProblemMessage(err, locale));
    },
  });

  const tableRows: GenRevTableRow[] = (preview?.rows ?? []).map(row => ({
    id: row.rowKey,
    row,
  }));

  const resolvedCount = preview ? preview.rows.length - preview.unresolvedRows.length : 0;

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
              ? `Generate Reverse Pattern from "${sourcePattern.name}"`
              : `从「${sourcePattern.name}」一键生成反向走向`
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
            <Grid columns={{ minWidth: 180, max: 2, repeat: 'fit' }} columnGap={3} rowGap={3}>
              <FormField label={isEn ? 'Reverse Pattern Name' : '反向走向名称'} required>
                <TextInput
                  label={isEn ? 'Reverse Pattern Name' : '反向走向名称'}
                  isLabelHidden
                  size="sm"
                  width="100%"
                  value={name}
                  onChange={setName}
                />
              </FormField>
              <FormField label={isEn ? 'Direction Kind' : '反向走向形态'} required>
                <Selector
                  label={isEn ? 'Direction Kind' : '反向走向形态'}
                  isLabelHidden
                  size="sm"
                  width="100%"
                  value={directionKindCode}
                  onChange={setDirectionKindCode}
                  options={directionKindOptions}
                />
              </FormField>
            </Grid>

            <HStack gap={2} vAlign="center" wrap="wrap" width="100%">
              <Token
                size="sm"
                color="green"
                label={isEn ? `Matched ${resolvedCount}` : `自动匹配对向站 ${resolvedCount}`}
              />
              <Token
                size="sm"
                color={preview.unresolvedRows.length > 0 ? 'yellow' : 'gray'}
                label={
                  isEn
                    ? `Unresolved ${preview.unresolvedRows.length}`
                    : `待人工处理 ${preview.unresolvedRows.length}`
                }
              />
            </HStack>

            {preview.unresolvedRows.length > 0 && (
              <Banner
                status="warning"
                title={
                  isEn
                    ? `${preview.unresolvedRows.length} stop(s) lack a <=300m opposite stop`
                    : `有 ${preview.unresolvedRows.length} 个停靠站缺少 ≤300m 对向站`
                }
                description={
                  isEn
                    ? 'Choose keep original, pick a specific stop, or skip for each unresolved row. Cancel leaves all patterns untouched.'
                    : '请为未匹配对向的站点选择「保留原站」「指定对向站点」或「跳过该站」；点击取消不会创建任何新走向。'
                }
              />
            )}

            <Table<GenRevTableRow>
              data={tableRows}
              idKey="id"
              density="compact"
              columns={[
                {
                  key: 'seq',
                  header: '#',
                  width: pixel(56),
                  renderCell: ({ row }) => (
                    <Text type="label" hasTabularNumbers>
                      {row.seq}
                    </Text>
                  ),
                },
                {
                  key: 'source',
                  header: isEn ? 'Source Stop' : '原走向站点',
                  width: proportional(1.4, { minWidth: 140 }),
                  renderCell: ({ row }) => {
                    const dir = formatStopDirectionLabel(
                      row.sourceDirection,
                      directionMode,
                      codeTables,
                      locale,
                    );
                    return (
                      <Text type="body">
                        {dir ? `${row.sourceStopName}（${dir}）` : row.sourceStopName}
                      </Text>
                    );
                  },
                },
                {
                  key: 'target',
                  header: isEn ? 'Reverse Target Stop / Resolution' : '反向目标站 / 缺失处理',
                  width: proportional(2.4, { minWidth: 250 }),
                  renderCell: ({ row }) => {
                    if (row.status === 'resolved' && row.oppositeStop) {
                      const d = formatStopDirectionLabel(
                        row.oppositeStop.direction,
                        directionMode,
                        codeTables,
                        locale,
                      );
                      return (
                        <HStack gap={1.5} vAlign="center" wrap="wrap">
                          <Token
                            size="sm"
                            color="green"
                            label={isEn ? 'Auto Opposite' : '自动匹配'}
                          />
                          <Text type="body">
                            {`${row.oppositeStop.name}${d ? `（${d}）` : ''} · ${Math.round(row.oppositeStop.distanceMeters)}m`}
                          </Text>
                        </HStack>
                      );
                    }

                    const dec = decisions[row.rowKey] ?? { action: '', targetStopId: '' };
                    return (
                      <VStack gap={1.5} width="100%">
                        <Token
                          size="sm"
                          color="yellow"
                          label={isEn ? 'Missing <=300m opposite stop' : '缺少 ≤300m 对向站'}
                        />
                        <Selector
                          label={isEn ? 'Missing opposite resolution' : '缺对向处理'}
                          isLabelHidden
                          size="sm"
                          width="100%"
                          value={dec.action}
                          onChange={val =>
                            setDecisions(prev => ({
                              ...prev,
                              [row.rowKey]: {
                                action: val as GenRevDecisionDraft['action'],
                                targetStopId: val === 'use_stop' ? dec.targetStopId : '',
                              },
                            }))
                          }
                          options={[
                            { value: '', label: isEn ? 'Select resolution...' : '请选择处理方式…' },
                            {
                              value: 'use_original',
                              label: isEn ? 'Keep original stop' : '保留原站',
                            },
                            {
                              value: 'use_stop',
                              label: isEn ? 'Pick specific stop' : '指定对向站点',
                            },
                            { value: 'skip', label: isEn ? 'Skip this stop' : '跳过该站' },
                          ]}
                        />
                        {dec.action === 'use_stop' && (
                          <OppositePicker
                            track={track}
                            locale={locale}
                            directionMode={directionMode}
                            codeTables={codeTables}
                            label={isEn ? 'Target stop' : '指定目标站点'}
                            selected={dec.selected ?? null}
                            onSelect={selected =>
                              setDecisions(prev => ({
                                ...prev,
                                [row.rowKey]: { ...dec, selected, targetStopId: selected.id },
                              }))
                            }
                          />
                        )}
                      </VStack>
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
                label={isEn ? 'Confirm Generate Reverse Pattern' : '确认生成反向走向'}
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

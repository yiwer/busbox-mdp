import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { Grid } from '@astryxdesign/core/Grid';
import { HStack, VStack } from '@astryxdesign/core/Layout';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Selector } from '@astryxdesign/core/Selector';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import type { DataChangedMeta, TrackRef } from '@hbads-busbox/api-client';
import { useApiClient, useSession } from '../api/ApiContext';
import { formatApiProblemMessage, type FormattedProblem } from '../api/errors';
import type {
  CopyDirection,
  LineRecord,
  PasteWriteMode,
  PatternDetailView,
} from '../api/types';
import { SourceLinePicker } from './NetworkPicker';
import { FormField } from './FormField';
import type { AppLocale } from '../i18n/locale';
import { businessQueryKey } from '../state/queryKeys';

export interface CopySegmentDialogProps {
  isOpen: boolean;
  onClose: () => void;
  targetPattern: PatternDetailView;
  targetLine: LineRecord;
  track: TrackRef;
  locale: AppLocale;
  onCopied: (result: {
    copiedCount: number;
    unresolvedCount: number;
    dataChanged?: DataChangedMeta;
  }) => void;
}

export function CopySegmentDialog({
  isOpen,
  onClose,
  targetPattern,
  targetLine,
  track,
  locale,
  onCopied,
}: CopySegmentDialogProps) {
  const isEn = locale === 'en-US';
  const api = useApiClient();
  const { session } = useSession();

  const [sourceLine, setSourceLine] = useState<LineRecord>(targetLine);
  const sourceLineId = sourceLine.id;
  const [sourcePatternId, setSourcePatternId] = useState<string>('');
  const [startSeqText, setStartSeqText] = useState('1');
  const [endSeqText, setEndSeqText] = useState('');
  const [direction, setDirection] = useState<CopyDirection>('forward');
  const [mode, setMode] = useState<PasteWriteMode>('append');
  const [insertAfterSeqText, setInsertAfterSeqText] = useState('1');
  const [fallbackOriginal, setFallbackOriginal] = useState(true);
  const [error, setError] = useState<FormattedProblem | null>(null);

  const patternsQuery = useQuery<PatternDetailView[]>({
    queryKey: businessQueryKey(session.tenantId, track, 'patterns', {
      kind: 'copy-source',
      sub: session.sub,
      permissions: session.permissions,
      lineId: sourceLineId,
    }),
    queryFn: async ({ signal }) => (await api.listLinePatterns(sourceLineId, track, signal)).data.items,
    enabled: isOpen && Boolean(sourceLineId),
    retry: false,
  });

  const sourcePatterns = useMemo(() => patternsQuery.data ?? [], [patternsQuery.data]);

  useEffect(() => {
    if (!isOpen || sourcePatterns.length === 0) return;
    const valid = sourcePatterns.find(p => p.id === sourcePatternId);
    if (!valid) {
      const preferred =
        sourcePatterns.find(p => p.id !== targetPattern.id) ?? sourcePatterns[0];
      setSourcePatternId(preferred.id);
      setStartSeqText('1');
      setEndSeqText(String(Math.max(1, preferred.stops.length)));
    }
  }, [isOpen, sourcePatterns, sourcePatternId, targetPattern.id]);

  const activeSourcePattern = useMemo(
    () => sourcePatterns.find(p => p.id === sourcePatternId) ?? null,
    [sourcePatterns, sourcePatternId],
  );

  const copyMutation = useMutation({
    mutationFn: async () => {
      if (!activeSourcePattern || !patternsQuery.isSuccess) {
        throw new Error(isEn ? 'Select a source pattern.' : '请选择来源走向。');
      }
      const startSeq = Number(startSeqText) || 1;
      const endSeq = Number(endSeqText) || (activeSourcePattern?.stops.length ?? 1);
      const insertAfterSeq = mode === 'insert' ? Number(insertAfterSeqText) : undefined;
      return api.copySegment(targetPattern.id, {
        track,
        baseRev: targetPattern.rev,
        sourcePatternId,
        startSeq,
        endSeq,
        direction,
        mode,
        ...(mode === 'insert' && Number.isInteger(insertAfterSeq) && insertAfterSeq! >= 0
          ? { insertAfterSeq }
          : {}),
        fallbackToOriginalOnMissingOpposite: fallbackOriginal,
      });
    },
    onSuccess: res => {
      setError(null);
      onCopied({
        copiedCount: res.data.copiedCount,
        unresolvedCount: res.data.unresolvedOppositeStops.length,
        dataChanged: res.meta.dataChanged,
      });
      onClose();
    },
    onError: err => {
      setError(formatApiProblemMessage(err, locale));
    },
  });

  return (
    <Dialog
      isOpen={isOpen}
      onOpenChange={open => {
        if (!open) onClose();
      }}
    >
      <VStack gap={4} padding={4} width="100%">
        <DialogHeader
          title={isEn ? 'Cross-Pattern Range Copy' : '从任意线路走向区间复制'}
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

        <Grid columns={{ minWidth: 180, max: 2, repeat: 'fit' }} columnGap={3} rowGap={3}>
          <FormField label={isEn ? 'Source Line' : '来源线路'} required>
            <SourceLinePicker
              locale={locale}
              track={track}
              selected={sourceLine}
              onSelect={line => {
                if (line.id === sourceLineId) return;
                setSourceLine(line);
                setSourcePatternId('');
              }}
            />
          </FormField>

          <FormField label={isEn ? 'Source Pattern' : '来源运行走向'} required>
            <Selector
              label={isEn ? 'Source Pattern' : '来源运行走向'}
              isLabelHidden
              size="sm"
              width="100%"
              value={sourcePatternId}
              onChange={pid => {
                setSourcePatternId(pid);
                const found = sourcePatterns.find(p => p.id === pid);
                if (found) {
                  setStartSeqText('1');
                  setEndSeqText(String(Math.max(1, found.stops.length)));
                }
              }}
              options={sourcePatterns.map(p => ({
                value: p.id,
                label: `${p.name} (${p.stops.length})`,
              }))}
            />
          </FormField>

          <FormField label={isEn ? 'Start Seq' : '起始站序'}>
            <TextInput
              label={isEn ? 'Start Seq' : '起始站序'}
              isLabelHidden
              size="sm"
              width="100%"
              inputMode="numeric"
              value={startSeqText}
              onChange={setStartSeqText}
            />
          </FormField>

          <FormField label={isEn ? 'End Seq' : '截止站序'}>
            <TextInput
              label={isEn ? 'End Seq' : '截止站序'}
              isLabelHidden
              size="sm"
              width="100%"
              inputMode="numeric"
              value={endSeqText}
              onChange={setEndSeqText}
            />
          </FormField>
        </Grid>

        {patternsQuery.isError && (
          <Button
            label={isEn ? 'Retry loading source patterns' : '重试加载来源走向'}
            size="sm" variant="ghost"
            onClick={() => void patternsQuery.refetch()}
          />
        )}
        {activeSourcePattern && patternsQuery.isSuccess && (
          <Text type="supporting" color="secondary">
            {isEn
              ? `Source has ${activeSourcePattern.stops.length} stop(s): ${activeSourcePattern.stops.map(s => `#${s.seq} ${s.stopName}`).slice(0, 6).join(' → ')}`
              : `来源走向共 ${activeSourcePattern.stops.length} 站：${activeSourcePattern.stops.map(s => `#${s.seq} ${s.stopName}`).slice(0, 6).join(' → ')}`}
          </Text>
        )}

        <HStack gap={3} vAlign="center" wrap="wrap" width="100%">
          <SegmentedControl
            label={isEn ? 'Copy direction' : '复制方向'}
            size="sm"
            value={direction}
            onChange={v => setDirection(v as CopyDirection)}
          >
            <SegmentedControlItem value="forward" label={isEn ? 'Forward' : '正向原站'} />
            <SegmentedControlItem value="reverse" label={isEn ? 'Reverse (Opposite)' : '反向对向站'} />
          </SegmentedControl>

          <SegmentedControl
            label={isEn ? 'Insert mode' : '写入方式'}
            size="sm"
            value={mode}
            onChange={v => setMode(v as PasteWriteMode)}
          >
            <SegmentedControlItem value="append" label={isEn ? 'Append' : '追加'} />
            <SegmentedControlItem value="replace" label={isEn ? 'Replace' : '替换'} />
            <SegmentedControlItem value="insert" label={isEn ? 'Insert at #' : '指定位插入'} />
          </SegmentedControl>
        </HStack>

        {mode === 'insert' && (
          <FormField label={isEn ? 'Insert after seq' : '插入在目标站序之后'}>
            <TextInput
              label={isEn ? 'Insert after seq' : '目标插入站序'}
              isLabelHidden
              size="sm"
              width={160}
              inputMode="numeric"
              value={insertAfterSeqText}
              onChange={setInsertAfterSeqText}
            />
          </FormField>
        )}

        {direction === 'reverse' && (
          <CheckboxInput
            label={
              isEn
                ? 'Fallback to original stop when <=300m opposite stop is missing'
                : '缺少 ≤300m 对向站时回退保留原站点'
            }
            size="sm"
            value={fallbackOriginal}
            onChange={checked => setFallbackOriginal(checked === true)}
          />
        )}

        <HStack hAlign="end" gap={2} width="100%">
          <Button label={isEn ? 'Cancel' : '取消'} size="sm" variant="ghost" onClick={onClose} />
          <Button
            label={isEn ? 'Copy Segment' : '执行区间复制'}
            size="sm"
            variant="primary"
            isDisabled={!activeSourcePattern || !patternsQuery.isSuccess || copyMutation.isPending}
            isLoading={copyMutation.isPending}
            onClick={() => copyMutation.mutate()}
          />
        </HStack>
      </VStack>
    </Dialog>
  );
}

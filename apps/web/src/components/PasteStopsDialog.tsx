import { useEffect, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { FileInput } from '@astryxdesign/core/FileInput';
import { Icon } from '@astryxdesign/core/Icon';
import { HStack, VStack } from '@astryxdesign/core/Layout';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Selector } from '@astryxdesign/core/Selector';
import { Table, pixel, proportional } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Token } from '@astryxdesign/core/Token';
import {
  ClipboardDocumentIcon,
  SparklesIcon,
} from '@heroicons/react/24/outline';
import type { DataChangedMeta, TrackRef } from '@hbads-busbox/api-client';
import { useApiClient } from '../api/ApiContext';
import { formatApiProblemMessage, type FormattedProblem } from '../api/errors';
import type {
  CodeTableEntry,
  PastePreviewResult,
  PastePreviewRow,
  PasteWriteMode,
  PatternDetailView,
} from '../api/types';
import { FormField } from './FormField';
import {
  readLocalTextFile,
  readTextFromClipboard,
} from '../domain/lineHelpers';
import { formatStopDirectionLabel } from '../domain/stopHelpers';
import type { AppLocale } from '../i18n/locale';

interface PreviewTableRow extends Record<string, unknown> {
  id: string;
  row: PastePreviewRow;
}

export interface PasteStopsDialogProps {
  isOpen: boolean;
  onClose: () => void;
  pattern: PatternDetailView;
  track: TrackRef;
  directionMode: string;
  codeTables: readonly CodeTableEntry[];
  locale: AppLocale;
  onCommitted: (result: {
    insertedCount: number;
    skippedCount: number;
    dataChanged?: DataChangedMeta;
  }) => void;
}

function formatDetectedLabel(fmt: string, isEn: boolean): string {
  switch (fmt) {
    case 'excel_2col':
      return isEn ? '2-Col TSV/CSV' : '两列站名+方位';
    case 'excel_seq_cols':
      return isEn ? 'Numbered 3/4-Col' : '带序号三/四列';
    case 'single_line_delimited':
      return isEn ? 'Delimited Sequence' : '单行分隔站序';
    case 'newline_names':
      return isEn ? 'Single-Column Names' : '单列站名列表';
    default:
      return fmt;
  }
}

export function PasteStopsDialog({
  isOpen,
  onClose,
  pattern,
  track,
  directionMode,
  codeTables,
  locale,
  onCommitted,
}: PasteStopsDialogProps) {
  const isEn = locale === 'en-US';
  const api = useApiClient();

  const [text, setText] = useState('');
  const [uploadFile, setUploadFile] = useState<File | File[] | null>(null);
  const [mode, setMode] = useState<PasteWriteMode>('append');
  const [insertAfterSeqText, setInsertAfterSeqText] = useState('1');
  const [skipMissing, setSkipMissing] = useState(false);
  const [disambigSelections, setDisambigSelections] = useState<Record<string, string>>({});
  const [preview, setPreview] = useState<PastePreviewResult | null>(null);
  const [error, setError] = useState<FormattedProblem | null>(null);
  const [isPreviewLoading, setIsPreviewLoading] = useState(false);

  // Trigger real backend preview_paste_stops whenever text / mode / insertAfterSeq changes
  useEffect(() => {
    if (!isOpen) return;
    if (!text.trim()) {
      setPreview(null);
      setDisambigSelections({});
      setError(null);
      return;
    }
    const controller = new AbortController();
    setIsPreviewLoading(true);
    const parsedSeq = mode === 'insert' ? Number(insertAfterSeqText) : undefined;
    void api
      .previewPasteStops(
        pattern.id,
        {
          track,
          text,
          mode,
          ...(mode === 'insert' && Number.isInteger(parsedSeq) && parsedSeq! >= 0
            ? { insertAfterSeq: parsedSeq }
            : {}),
        },
        controller.signal,
      )
      .then(res => {
        setPreview(res.data);
        setError(null);
      })
      .catch(err => {
        if ((err as { name?: string })?.name === 'AbortError') return;
        setError(formatApiProblemMessage(err, locale));
      })
      .finally(() => {
        setIsPreviewLoading(false);
      });

    return () => controller.abort();
  }, [isOpen, text, mode, insertAfterSeqText, pattern.id, track, api, locale]);

  const commitMutation = useMutation({
    mutationFn: async () => {
      const parsedSeq = mode === 'insert' ? Number(insertAfterSeqText) : undefined;
      return api.batchPasteStops(pattern.id, {
        track,
        baseRev: pattern.rev,
        text,
        mode,
        ...(mode === 'insert' && Number.isInteger(parsedSeq) && parsedSeq! >= 0
          ? { insertAfterSeq: parsedSeq }
          : {}),
        disambigSelections,
        skipMissing,
      });
    },
    onSuccess: res => {
      setError(null);
      onCommitted({
        insertedCount: res.data.insertedCount,
        skippedCount: res.data.skippedCount,
        dataChanged: res.meta.dataChanged,
      });
      setText('');
      setUploadFile(null);
      setPreview(null);
      setDisambigSelections({});
      setSkipMissing(false);
      onClose();
    },
    onError: err => {
      setError(formatApiProblemMessage(err, locale));
    },
  });

  const handleReadClipboard = async () => {
    const clip = await readTextFromClipboard();
    if (clip !== null && clip.trim().length > 0) {
      setText(clip);
    }
  };

  const handleFileChange = async (files: File | File[] | null) => {
    setUploadFile(files);
    const first = Array.isArray(files) ? files[0] : files;
    if (!first) return;
    try {
      const content = await readLocalTextFile(first);
      setText(content);
    } catch (e) {
      setError(formatApiProblemMessage(e, locale));
    }
  };

  const handleSmartDisambiguate = () => {
    if (!preview) return;
    setDisambigSelections(prev => ({
      ...prev,
      ...preview.smartDisambiguation,
    }));
  };

  const unresolvedAmbiguousCount =
    preview?.rows.filter(r => r.status === 'ambiguous' && !disambigSelections[r.rowKey]).length ??
    0;
  const blockedByMissing = Boolean(preview && preview.missingCount > 0 && !skipMissing);
  const canCommit =
    Boolean(preview) &&
    (preview?.rows.length ?? 0) > 0 &&
    unresolvedAmbiguousCount === 0 &&
    !blockedByMissing &&
    !isPreviewLoading;

  const previewRows: PreviewTableRow[] = (preview?.rows ?? []).map(row => ({
    id: row.rowKey,
    row,
  }));

  const m2RemovedRefs = preview?.removedM2References;

  return (
    <Dialog
      isOpen={isOpen}
      onOpenChange={open => {
        if (!open) onClose();
      }}
    >
      <VStack gap={4} padding={4} width="100%" className="bb-dialog-scroll">
        <DialogHeader
          title={isEn ? 'Batch Paste Route Stops' : '多格式批量粘贴与智能消歧'}
          onOpenChange={open => {
            if (!open) onClose();
          }}
        />

        {error && (
          <Banner
            status="error"
            title={error.title}
            description={
              error.referenceItems && error.referenceItems.length > 0
                ? `${error.description} · ${error.referenceItems.join('；')}`
                : error.description
            }
            onDismiss={() => setError(null)}
          />
        )}

        <HStack gap={2} vAlign="center" hAlign="between" wrap="wrap" width="100%">
          <SegmentedControl
            label={isEn ? 'Write mode' : '写入方式'}
            size="sm"
            value={mode}
            onChange={v => setMode(v as PasteWriteMode)}
          >
            <SegmentedControlItem value="append" label={isEn ? 'Append' : '追加'} />
            <SegmentedControlItem value="replace" label={isEn ? 'Replace' : '替换'} />
            <SegmentedControlItem value="insert" label={isEn ? 'Insert at #' : '指定位插入'} />
          </SegmentedControl>

          <HStack gap={2} vAlign="center">
            <Button
              label={isEn ? 'Read Clipboard' : '读取剪贴板'}
              size="sm"
              variant="secondary"
              icon={<Icon icon={ClipboardDocumentIcon} size="sm" />}
              onClick={() => void handleReadClipboard()}
            />
          </HStack>
        </HStack>

        {mode === 'insert' && (
          <FormField label={isEn ? 'Insert after stop seq (0 = before #1)' : '插入在站序之后（0 表示最前）'}>
            <TextInput
              label={isEn ? 'Insert after seq' : '插入站序位置'}
              isLabelHidden
              size="sm"
              width={160}
              inputMode="numeric"
              value={insertAfterSeqText}
              onChange={setInsertAfterSeqText}
            />
          </FormField>
        )}

        <FormField
          label={isEn ? 'Upload local .csv / .tsv / .txt file' : '上传本地 .csv / .tsv / .txt 文件'}
        >
          <FileInput
            label={isEn ? 'Upload stop sequence file' : '上传站序文本文件'}
            isLabelHidden
            accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values,text/plain"
            value={uploadFile}
            onChange={f => void handleFileChange(f)}
          />
        </FormField>

        <FormField
          label={
            isEn
              ? 'Paste stop sequence (Ctrl+V: 2-col TSV/CSV, numbered 3/4-col, single-col, or arrow/comma delimited)'
              : '粘贴站序文本（Ctrl+V 自动识别：两列、带序号三/四列、单列括号方位、箭头/顿号分隔串）'
          }
        >
          <TextArea
            label={isEn ? 'Paste text' : '粘贴站序内容'}
            isLabelHidden
            rows={4}
            width="100%"
            placeholder={
              isEn
                ? 'Sanyang Plaza\tEast\nNanchan Temple\tEast'
                : '三阳广场\t东\n南禅寺\t东\n或：三阳广场(东) → 南禅寺(东) → 人民医院(东)'
            }
            value={text}
            onChange={setText}
          />
        </FormField>

        {/* Replace mode M2 reference impact warning */}
        {mode === 'replace' && preview && preview.removedRouteStops.length > 0 && (
          <Banner
            status={m2RemovedRefs?.hasBlockingReferences ? 'warning' : 'info'}
            title={
              m2RemovedRefs?.hasBlockingReferences
                ? isEn
                  ? `Replaced route stops have ${m2RemovedRefs.totalReferences} M2 sign reference(s)`
                  : `被替换停靠涉及 M2 站牌引用（共 ${m2RemovedRefs.totalReferences} 处）`
                : isEn
                  ? `Replace will remove ${preview.removedRouteStops.length} existing route stop(s)`
                  : `替换模式将移除原有 ${preview.removedRouteStops.length} 个停靠站`
            }
            description={
              m2RemovedRefs?.hasBlockingReferences
                ? m2RemovedRefs.placements
                    .map(
                      p =>
                        `${p.stopName} #${p.boardNum}${
                          p.slotNum !== null
                            ? isEn
                              ? ` Slot ${p.slotNum}`
                              : ` 槽位 ${p.slotNum}`
                            : ''
                        }`,
                    )
                    .join(isEn ? ', ' : '、')
                : preview.removedRouteStops
                    .map(r => `#${r.seq} ${r.stopName}`)
                    .join(isEn ? ', ' : '、')
            }
          />
        )}

        {/* Green / Yellow / Red 3-State Preview */}
        {preview && (
          <VStack gap={2} width="100%">
            <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap" width="100%">
              <HStack gap={1.5} vAlign="center" wrap="wrap">
                <Token size="sm" color="blue" label={formatDetectedLabel(preview.detectedFormat, isEn)} />
                <Token
                  size="sm"
                  color="green"
                  label={isEn ? `Exact ${preview.exactCount}` : `精确命中 ${preview.exactCount}`}
                />
                <Token
                  size="sm"
                  color="yellow"
                  label={isEn ? `Ambiguous ${preview.ambiguousCount}` : `待消歧 ${preview.ambiguousCount}`}
                />
                <Token
                  size="sm"
                  color="red"
                  label={isEn ? `Missing ${preview.missingCount}` : `未入库 ${preview.missingCount}`}
                />
              </HStack>

              {preview.ambiguousCount > 0 && (
                <Button
                  label={isEn ? 'Smart Directional Disambiguate' : '一键智能顺向消歧'}
                  size="sm"
                  variant="secondary"
                  icon={<Icon icon={SparklesIcon} size="sm" />}
                  onClick={handleSmartDisambiguate}
                />
              )}
            </HStack>

            {preview.missingCount > 0 && (
              <CheckboxInput
                label={
                  isEn
                    ? `Skip ${preview.missingCount} missing stop(s) and commit matched rows`
                    : `跳过未入库行（${preview.missingCount} 行），仅写入已匹配停靠站`
                }
                size="sm"
                value={skipMissing}
                onChange={checked => setSkipMissing(checked === true)}
              />
            )}

            <VStack className="bb-paste-preview-scroll" width="100%">
              <Table<PreviewTableRow>
                data={previewRows}
                idKey="id"
                density="compact"
                columns={[
                  {
                    key: 'line',
                    header: '#',
                    width: pixel(48),
                    renderCell: ({ row }) => (
                      <Text type="supporting" hasTabularNumbers>
                        {row.lineNo}
                      </Text>
                    ),
                  },
                  {
                    key: 'input',
                    header: isEn ? 'Parsed Input' : '识别内容',
                    width: proportional(1.2, { minWidth: 120 }),
                    renderCell: ({ row }) => (
                      <Text type="body">
                        {row.rawName}
                        {row.rawDirection ? `（${row.rawDirection}）` : ''}
                      </Text>
                    ),
                  },
                  {
                    key: 'status',
                    header: isEn ? 'Status' : '预检状态',
                    width: pixel(96),
                    renderCell: ({ row }) => (
                      <Token
                        size="sm"
                        color={
                          row.status === 'exact'
                            ? 'green'
                            : row.status === 'ambiguous'
                              ? 'yellow'
                              : 'red'
                        }
                        label={
                          row.status === 'exact'
                            ? isEn
                              ? 'Exact'
                              : '精确命中'
                            : row.status === 'ambiguous'
                              ? isEn
                                ? 'Disambiguate'
                                : '多方位待选'
                              : isEn
                                ? 'Missing'
                                : '未入库'
                        }
                      />
                    ),
                  },
                  {
                    key: 'resolution',
                    header: isEn ? 'Match / Resolution' : '命中结果 / 消歧选择',
                    width: proportional(1.6, { minWidth: 160 }),
                    renderCell: ({ row }) => {
                      if (row.status === 'ambiguous') {
                        const opts = [
                          { value: '', label: isEn ? 'Choose direction…' : '请选择候选方位…' },
                          ...row.candidates.map(c => {
                            const dirLabel = formatStopDirectionLabel(
                              c.direction,
                              directionMode,
                              codeTables,
                              locale,
                            );
                            return {
                              value: c.stopId,
                              label: isEn ? `${c.name} (${dirLabel})` : `${c.name}（${dirLabel}）`,
                            };
                          }),
                        ];
                        return (
                          <Selector
                            label={isEn ? `Disambiguate ${row.rawName}` : `${row.rawName} 消歧`}
                            isLabelHidden
                            size="sm"
                            width="100%"
                            value={disambigSelections[row.rowKey] ?? ''}
                            onChange={val =>
                              setDisambigSelections(prev => ({ ...prev, [row.rowKey]: val }))
                            }
                            options={opts}
                          />
                        );
                      }
                      return (
                        <Text
                          type="supporting"
                          color={row.status === 'missing' ? 'primary' : 'secondary'}
                        >
                          {row.reason}
                        </Text>
                      );
                    },
                  },
                ]}
              />
            </VStack>
          </VStack>
        )}

        <HStack hAlign="end" gap={2} width="100%">
          <Button label={isEn ? 'Cancel' : '取消'} size="sm" variant="ghost" onClick={onClose} />
          <Button
            label={isEn ? 'Commit Stops' : '确认写入停靠站'}
            size="sm"
            variant="primary"
            isDisabled={!canCommit}
            isLoading={commitMutation.isPending}
            onClick={() => commitMutation.mutate()}
          />
        </HStack>
      </VStack>
    </Dialog>
  );
}

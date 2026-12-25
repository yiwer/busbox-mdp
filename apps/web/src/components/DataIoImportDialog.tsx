import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ImportRegionResult } from '@hbads-busbox/api-client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { Divider } from '@astryxdesign/core/Divider';
import { TextInput } from '@astryxdesign/core/TextInput';
import { FileInput } from '@astryxdesign/core/FileInput';
import { Grid } from '@astryxdesign/core/Grid';
import { HStack, Layout, LayoutContent, LayoutFooter, VStack } from '@astryxdesign/core/Layout';
import { List, ListItem } from '@astryxdesign/core/List';
import { MetadataList, MetadataListItem } from '@astryxdesign/core/MetadataList';
import { Section } from '@astryxdesign/core/Section';
import { Selector } from '@astryxdesign/core/Selector';
import { Table, pixel, proportional } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import { Token } from '@astryxdesign/core/Token';
import { useApiClient, useSession } from '../api/ApiContext';
import { formatApiProblemMessage, type FormattedProblem } from '../api/errors';
import type {
  DataImportDataset,
  ImportCellIssue,
  ImportCommitReceipt,
  ImportPreviewResponse,
  StagedUploadResult,
  WorkspaceSummary,
} from '../api/types';
import {
  MAX_DATAIO_UPLOAD_BYTES,
  MAX_STOP_CSV_BYTES,
  useCsvParts,
  isAllowedImportFileName,
  isXlsxFileName,
} from '../domain/dataIoHelpers';
import type { AppLocale } from '../i18n/locale';
import { invalidateFromDataChanged } from '../state/invalidation';
import { businessQueryKey, targetIdToTrack } from '../state/queryKeys';
import { FormField } from './FormField';

interface ErrorIssueRow extends Record<string, unknown> {
  id: string;
  issue: ImportCellIssue;
}

function regionDescription(result: ImportRegionResult, isEn: boolean) {
  if (result.status === 'pending_provision') return isEn ? 'Pending creation' : '待建档';
  if (result.status === 'matched_existing') return isEn ? 'Matched directory' : '已匹配目录';
  switch (result.reason) {
    case 'NOT_CONFIGURED': return isEn ? 'Service not configured' : '未配置逆地理服务';
    case 'RATE_LIMITED': return isEn ? 'Rate limit reached' : '查询已限流';
    case 'TIMEOUT': return isEn ? 'Query timed out' : '查询超时';
    case 'OUT_OF_COVERAGE': return isEn ? 'Outside coverage' : '超出覆盖范围';
    default: return isEn ? 'Service unavailable' : '服务不可用';
  }
}

interface ImportDialogProps {
  isOpen: boolean;
  dataset: Extract<DataImportDataset, 'stops' | 'lines'>;
  defaultTrack: string;
  locale: AppLocale;
  onClose: () => void;
  onCommitted?: (receipt: ImportCommitReceipt, targetLabel: string) => void;
}

export function DataIoImportDialog(props: ImportDialogProps) {
  const { session } = useSession();
  const scope = JSON.stringify([session.tenantId, session.sub, session.sessionId, props.dataset, props.defaultTrack]);
  return props.isOpen ? <ImportSession key={scope} {...props} /> : null;
}

function ImportSession({ isOpen, dataset, defaultTrack, locale, onClose, onCommitted }: ImportDialogProps) {
  const isEn = locale === 'en-US';
  const api = useApiClient();
  const queryClient = useQueryClient();
  const { session } = useSession();

  const [maintainer, setMaintainer] = useState('');
  const [transferDate, setTransferDate] = useState('');
  const handover = maintainer.trim() || transferDate.trim()
    ? { maintainer: maintainer.trim(), effectiveDate: transferDate.trim() } : undefined;
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [staged, setStaged] = useState<(Pick<StagedUploadResult,
    'stagedResourceId' | 'fileName' | 'sha256' | 'detectedFormat'> & { expiresAt?: string }) | null>(null);
  const [uploadExpired, setUploadExpired] = useState(false);
  const [progress, setProgress] = useState(0);
  const transfer = useRef<AbortController | null>(null);
  const [targetTrackId, setTargetTrackId] = useState<string>(defaultTrack || 'live');
  const [selectedSheet, setSelectedSheet] = useState<string>('all');
  const [defaultCrs, setDefaultCrs] = useState<'GCJ02' | 'WGS84' | 'BD09'>('GCJ02');
  const [preview, setPreview] = useState<ImportPreviewResponse | null>(null);
  const [needsPreview, setNeedsPreview] = useState(false);
  const [sheets, setSheets] = useState<string[]>([]);
  const [commitReceipt, setCommitReceipt] = useState<ImportCommitReceipt | null>(null);
  const stageVersion = useRef(0);
  const previewVersion = useRef(0);
  const [regionPage, setRegionPage] = useState(0);
  const [warningPage, setWarningPage] = useState(0);
  const [part, setPart] = useState(0);
  const pages = preview?.diagnosticPageCount ?? 0;
  const details = useQuery({
    queryKey: ['csv-preview', session.tenantId, session.sub, preview?.previewId, part],
    enabled: isOpen && pages > 0 && !commitReceipt,
    queryFn: ({ signal }) => api.csvDiagnosticPage(preview!.previewId, part, signal),
    retry: false,
    gcTime: 0,
  });
  const [error, setError] = useState<FormattedProblem | null>(null);

  const active = useRef(true);
  useLayoutEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
      stageVersion.current++;
      previewVersion.current++;
      transfer.current?.abort();
    };
  }, []);

  const workspacesQuery = useQuery<WorkspaceSummary[]>({
    queryKey: businessQueryKey(session.tenantId, { kind: 'live' }, 'workspaces', { status: 'active' }),
    enabled: isOpen,
    queryFn: async ({ signal }) => {
      try {
        const res = await api.listWorkspaces({ status: 'active' }, signal);
        return (res.data.items ?? []).filter(w => !w.status || w.status === 'active');
      } catch {
        return [];
      }
    },
    staleTime: 30_000,
    retry: false,
  });

  const activeWorkspaces = useMemo(
    () => workspacesQuery.data ?? [],
    [workspacesQuery.data],
  );

  const trackOptions = useMemo(
    () => [
      { value: 'live', label: isEn ? 'Live records' : 'Live 正式库' },
      ...activeWorkspaces.map(w => ({
        value: w.id,
        label: `${w.name || w.title || w.id}${w.effectiveDate ? ` · ${w.effectiveDate}` : ''}`,
      })),
    ],
    [activeWorkspaces, isEn],
  );

  const targetTrackLabel = useMemo(() => {
    if (targetTrackId === 'live') {
      return isEn ? 'Live records' : 'Live 正式库';
    }
    const found = activeWorkspaces.find(w => w.id === targetTrackId);
    return found?.name || found?.title || targetTrackId;
  }, [targetTrackId, activeWorkspaces, isEn]);

  const stageMutation = useMutation({
    mutationFn: async (file: File) => {
      const controller = new AbortController();
      transfer.current = controller;
      setProgress(0);
      if (dataset === 'stops' && useCsvParts(file)) {
        return api.uploadStopCsv(file, controller.signal, value => {
          if (!controller.signal.aborted) setProgress(value);
        });
      }
      return api.uploadStagingFile(file, { signal: controller.signal });
    },
    onMutate: () => stageVersion.current,
    onSuccess: (res, _file, version) => {
      if (version !== stageVersion.current) return;
      setError(null);
      setStaged(res.data);
      setPreview(null);
      setCommitReceipt(null);
      setSelectedSheet('all');
    },
    onError: (err, _file, version) => {
      if (version !== stageVersion.current) return;
      setStaged(null);
      setPreview(null);
      setError(formatApiProblemMessage(err, locale));
    },
  });

  const previewMutation = useMutation({
    onMutate: () => ++previewVersion.current,
    mutationFn: async () => {
      if (!staged) throw new Error('Please upload a file first');
      const track = targetIdToTrack(targetTrackId);
      return api.previewDataImport({
        dataset,
        stagedResourceId: staged.stagedResourceId,
        track,
        ...(selectedSheet !== 'all' ? { sheetName: selectedSheet } : {}),
        ...(dataset === 'stops' ? { defaultCrs } : {}),
      });
    },
    onSuccess: (res, _args, version) => {
      if (!active.current || version !== previewVersion.current) return;
      setError(null);
      setPart(0);
      setWarningPage(0);
      setRegionPage(0);
      setPreview(res.data);
      setSheets(res.data.sheets);
      setNeedsPreview(false);
      setCommitReceipt(null);
    },
    onError: (err, _args, version) => {
      if (!active.current || version !== previewVersion.current) return;
      setPreview(null);
      setError(formatApiProblemMessage(err, locale));
    },
  });

  const commitMutation = useMutation({
    mutationFn: async ({ plan, track }: {
      plan: ImportPreviewResponse;
      track: ReturnType<typeof targetIdToTrack>;
      label: string;
    }) => {
      return api.commitDataImport({
        dataset,
        previewId: plan.previewId,
        importDigest: plan.importDigest,
        fileSha256: plan.fileSha256,
        ...(handover ? { handover } : {}),
        baseRev: plan.baseRev,
        track,
      }, plan.previewId);
    },
    onSuccess: async (res, { plan, track, label }) => {
      await invalidateFromDataChanged(queryClient, session.tenantId, res.meta.dataChanged);
      if (!active.current) return;
      const receipt = res.data;
      if (receipt.previewId !== plan.previewId || receipt.importDigest !== plan.importDigest ||
          receipt.fileSha256 !== plan.fileSha256 || receipt.dataset !== dataset ||
          receipt.handover?.effectiveDate !== handover?.effectiveDate ||
          receipt.handover?.maintainer !== handover?.maintainer ||
          receipt.track?.kind !== track.kind ||
          (track.kind === 'workspace' && receipt.track.workspaceId !== track.workspaceId)) {
        setPreview(null);
        setError({
          code: 'IMPORT_RECEIPT_MISMATCH',
          title: isEn ? 'Could not confirm this import' : '无法确认此次导入结果',
          description: isEn ? 'Check the target records before retrying.' : '请先核对目标中的记录，再决定是否重新导入。',
        });
        return;
      }
      setError(null);
      setCommitReceipt(receipt);
      onCommitted?.(receipt, label);
    },
    onError: err => {
      if (!active.current) return;
      const problem = formatApiProblemMessage(err, locale);
      if (problem.code === 'IMPORT_PREVIEW_EXPIRED') {
        expirePreview();
        return;
      }
      if (problem.code === 'IMPORT_DIGEST_MISMATCH' || problem.code === 'REVISION_CONFLICT') {
        setPreview(null);
        setNeedsPreview(true);
      }
      setError(problem);
    },
  });
  const committing = commitMutation.isPending;
  const submittedLabel = commitMutation.variables?.label ?? targetTrackLabel;

  function expireUpload() {
    previewVersion.current++;
    setPreview(null);
    setStaged(null);
    setNeedsPreview(false);
    setUploadExpired(true);
    setError({
      code: 'IMPORT_UPLOAD_EXPIRED',
      title: isEn ? 'Staged file expired' : '文件暂存已过期',
      description: isEn ? 'Upload the selected file again before previewing.' : '请恢复上传已选文件，再执行预检。',
    });
  }

  function expirePreview() {
    if (staged?.expiresAt && Date.parse(staged.expiresAt) <= Date.now()) {
      expireUpload();
      return;
    }
    setPreview(null);
    setNeedsPreview(true);
    setError({
      code: 'IMPORT_PREVIEW_EXPIRED',
      title: isEn ? 'Preview expired' : '预检已过期',
      description: isEn ? 'Preview this file again and check the changes before importing.' : '请重新预检当前文件，核对变更后再确认导入。',
    });
  }

  useEffect(() => {
    if (committing || commitReceipt) return;
    const uploadDeadline = staged?.expiresAt ? Date.parse(staged.expiresAt) : Infinity;
    const previewDeadline = preview && !previewMutation.isPending ? Date.parse(preview.expiresAt) : Infinity;
    const deadline = Math.min(uploadDeadline, previewDeadline);
    if (!Number.isFinite(deadline)) return;
    const timer = window.setTimeout(uploadDeadline <= previewDeadline ? expireUpload : expirePreview,
      Math.max(0, deadline - Date.now()));
    return () => window.clearTimeout(timer);
  }, [staged, preview, committing, commitReceipt, previewMutation.isPending, isEn]);

  const handleFileChange = (files: File | File[] | null) => {
    if (committing) return;
    const file = Array.isArray(files) ? (files[0] ?? null) : files;
    stageVersion.current++;
    previewVersion.current++;
    setStaged(null);
    transfer.current?.abort();
    setSelectedFile(file);
    setMaintainer('');
    setTransferDate('');
    setUploadExpired(false);
    setSheets([]);
    setNeedsPreview(false);
    setPreview(null);
    setCommitReceipt(null);
    if (!file) {
      setStaged(null);
      setError(null);
      return;
    }
    if (!isAllowedImportFileName(file.name)) {
      setStaged(null);
      setError({
        code: 'VALIDATION_ERROR',
        title: isEn ? 'Unsupported file format' : '不支持的文件格式',
        description: isEn
          ? 'Please select a UTF-8 .csv, .tsv, or .xlsx workbook.'
          : '仅支持上传 UTF-8 编码的 .csv、.tsv 或 .xlsx 文件。',
      });
      return;
    }
    if (file.size > (dataset === 'stops' && useCsvParts(file) ? MAX_STOP_CSV_BYTES : MAX_DATAIO_UPLOAD_BYTES)) {
      setError({
        code: 'PAYLOAD_TOO_LARGE',
        title: isEn ? 'File too large' : '文件过大',
        description: isEn ? 'Stop CSV up to 64 MiB. Other files up to 16 MiB.' : '站点 CSV 最大 64 MiB，其他文件最大 16 MiB。',
      });
      return;
    }
    setError(null);
    stageMutation.mutate(file);
  };

  const hasErrors = Boolean(
    preview && (preview.errorRowCount > 0 || preview.errors.length > 0 || !preview.canCommit),
  );
  const validTransfer = !handover || Boolean(handover.maintainer && /^\d{4}-\d{2}-\d{2}$/.test(handover.effectiveDate));
  const canCommit = Boolean(validTransfer && preview && !hasErrors && !commitReceipt && !committing && !previewMutation.isPending && !stageMutation.isPending);
  const regions = pages ? details.data?.regions ?? [] : preview?.regionResults ?? [];
  const warnings = pages ? details.data?.warnings ?? [] : preview?.warnings ?? [];
  function showPart(next: number) {
    setPart(next);
    setWarningPage(0);
    setRegionPage(0);
  }
  const pageSize = 15;

  const errorRows: ErrorIssueRow[] = useMemo(
    () =>
      (preview?.errors ?? []).map((issue, idx) => ({
        id: `${issue.file}-${issue.sheet}-${issue.row}-${issue.column}-${idx}`,
        issue,
      })),
    [preview?.errors],
  );

  const showSheetSelector =
    sheets.length > 1 || (staged !== null && isXlsxFileName(staged.fileName));

  return (
    <Dialog
      isOpen={isOpen}
      purpose={committing ? 'required' : 'form'}
      onOpenChange={open => {
        if (!open && !committing) onClose();
      }}
      width={860}
      padding={0}
    >
      <Layout
        height="auto"
        header={
          <DialogHeader
            title={
              dataset === 'stops'
                ? isEn
                  ? 'Import stops'
                  : '站点批量导入'
                : isEn
                  ? 'Import lines and patterns'
                  : '线路批量导入'
            }
            onOpenChange={open => {
              if (!open && !committing) onClose();
            }}
          />
        }
        content={
          <LayoutContent padding={5}>
            <VStack gap={4} width="100%" className="bb-dialog-scroll">
              {error && (
                <Banner
                  status="error"
                  title={error.title}
                  description={error.description}
                  onDismiss={() => setError(null)}
                />
              )}

              {commitReceipt ? (
                /* ── Empirical Commit Receipt View ── */
                <VStack gap={4} width="100%">
                  <Banner
                    status="success"
                    title={
                      isEn
                        ? `Import to ${submittedLabel} completed`
                        : `已完成导入，目标为「${submittedLabel}」`
                    }
                    description={
                      isEn
                        ? `Created ${commitReceipt.createdCount}, updated ${commitReceipt.updatedCount}, unchanged ${commitReceipt.unchangedCount}.`
                        : `新建 ${commitReceipt.createdCount} 条，更新 ${commitReceipt.updatedCount} 条，无变化 ${commitReceipt.unchangedCount} 条。`
                    }
                  />

                  <MetadataList label={{ position: 'start', width: 132 }}>
                    <MetadataListItem label={isEn ? 'Target Track' : '写入目标轨道'}>
                      {submittedLabel}
                    </MetadataListItem>
                    <MetadataListItem label={isEn ? 'Created Count' : '实际新建数'}>
                      {String(commitReceipt.createdCount)}
                    </MetadataListItem>
                    <MetadataListItem label={isEn ? 'Updated Count' : '实际更新数'}>
                      {String(commitReceipt.updatedCount)}
                    </MetadataListItem>
                    <MetadataListItem label={isEn ? 'Source file' : '导入文件'}>
                      {staged?.fileName}
                    </MetadataListItem>
                    {commitReceipt.handover && (
                      <MetadataListItem label={isEn ? 'Handover' : '交接记录'}>
                        {commitReceipt.handover.effectiveDate} · {commitReceipt.handover.maintainer}
                      </MetadataListItem>
                    )}
                    <MetadataListItem label={isEn ? 'Completed at' : '完成时间'}>
                      {new Date(commitReceipt.committedAt).toLocaleString(locale)}
                    </MetadataListItem>
                  </MetadataList>

                  {commitReceipt.createdIds.length > 0 && (
                    <Section variant="muted" padding={3} width="100%">
                      <VStack gap={1.5} width="100%">
                        <HStack gap={2} vAlign="center">
                          <Text type="label" weight="semibold">
                            {isEn ? 'New record IDs' : '新建记录编号'}
                          </Text>
                          <Badge label={commitReceipt.createdIds.length} variant="success" />
                        </HStack>
                        <HStack gap={1.5} wrap="wrap">
                          {commitReceipt.createdIds.slice(0, 20).map(id => (
                            <Token key={id} size="sm" color="green" label={id} />
                          ))}
                        </HStack>
                      </VStack>
                    </Section>
                  )}

                  {commitReceipt.updatedIds.length > 0 && (
                    <Section variant="muted" padding={3} width="100%">
                      <VStack gap={1.5} width="100%">
                        <HStack gap={2} vAlign="center">
                          <Text type="label" weight="semibold">
                            {isEn ? 'Updated record IDs' : '更新记录编号'}
                          </Text>
                          <Badge label={commitReceipt.updatedIds.length} variant="info" />
                        </HStack>
                        <HStack gap={1.5} wrap="wrap">
                          {commitReceipt.updatedIds.slice(0, 20).map(id => (
                            <Token key={id} size="sm" color="blue" label={id} />
                          ))}
                        </HStack>
                      </VStack>
                    </Section>
                  )}
                </VStack>
              ) : (
                <>
                  {preview && (
                    <Section variant="muted" padding={3} width="100%">
                      <VStack gap={2} width="100%">
                        <Text type="label">{isEn ? 'One-time handover only. Leave both blank for regular imports.' : '一次性接管时填写交接信息，日常导入请两项留空。'}</Text>
                        <TextInput label={isEn ? 'New maintainer' : '接管后的维护方'} value={maintainer}
                          isDisabled={committing} onChange={setMaintainer} />
                        <TextInput label={isEn ? 'Handover date (YYYY-MM-DD)' : '交接日期（YYYY-MM-DD）'} value={transferDate}
                          isDisabled={committing} onChange={setTransferDate} />
                      </VStack>
                    </Section>
                  )}
                  {/* Step 1: Private CAS File Staging Upload */}
                  <FileInput
                    label={isEn ? 'Upload UTF-8 CSV / TSV / XLSX File' : '选择导入文件（UTF-8 CSV / TSV / XLSX）'}
                    description={
                      dataset === 'stops'
                        ? isEn
                          ? 'UTF-8 CSV up to 64 MiB, other files up to 16 MiB. Select the same large CSV within one hour to resume.'
                          : '站点 CSV 最大 64 MiB，其他文件最大 16 MiB。大文件中断后，一小时内重选同一文件可续传。'
                        : isEn
                          ? 'Up to 16 MiB. Line and stop details can be on separate sheets. Existing stop sequence IDs are preserved.'
                          : '文件最大 16 MiB。线路和停靠明细可分表填写，已有停靠记录的编号会保留。'
                    }
                    mode="dropzone"
                    accept=".csv,.tsv,.xlsx"
                    maxSize={dataset === 'stops' ? MAX_STOP_CSV_BYTES : MAX_DATAIO_UPLOAD_BYTES}
                    value={selectedFile}
                    isDisabled={committing}
                    onChange={handleFileChange}
                    isLoading={stageMutation.isPending}
                    status={
                      staged
                        ? {
                            type: 'success',
                            message: isEn
                              ? `Upload complete (${staged.detectedFormat.toUpperCase()})`
                              : `上传完成（${staged.detectedFormat.toUpperCase()}）`,
                          }
                        : undefined
                    }
                  />

                  {selectedFile && stageMutation.isPending && (
                    <Text role="status">
                      {isEn ? 'Uploading file…' : '正在上传文件…'}
                      {dataset === 'stops' && useCsvParts(selectedFile) && ` ${progress}%`}
                    </Text>
                  )}
                  {selectedFile && !staged && (stageMutation.isError || uploadExpired) && selectedFile.size <= MAX_STOP_CSV_BYTES && (
                    <Button
                      label={isEn ? 'Retry upload' : '恢复上传'}
                      onClick={() => handleFileChange(selectedFile)}
                    />
                  )}

                  {/* Step 2: Target Track, Sheet & CRS Options */}
                  <Grid columns={{ minWidth: 200, max: 3, repeat: 'fit' }} columnGap={3} rowGap={3}>
                    <FormField label={isEn ? 'Target Track' : '导入目标轨道'} required>
                      <Selector
                        label={isEn ? 'Target Track' : '导入目标轨道'}
                        isLabelHidden
                        size="sm"
                        width="100%"
                        value={targetTrackId}
                        isDisabled={committing}
                        onChange={v => {
                          previewVersion.current++;
                          setTargetTrackId(v || 'live');
                          setPreview(null);
                        }}
                        options={trackOptions}
                      />
                    </FormField>

                    {showSheetSelector && (
                      <FormField label={isEn ? 'Workbook Sheet' : '选择工作表 (XLSX)'}>
                        <Selector
                          label={isEn ? 'Workbook Sheet' : '选择工作表'}
                          isLabelHidden
                          size="sm"
                          width="100%"
                          value={selectedSheet}
                          isDisabled={committing}
                          onChange={v => {
                            previewVersion.current++;
                            setSelectedSheet(v || 'all');
                            setPreview(null);
                          }}
                          options={[
                            { value: 'all', label: isEn ? 'All Sheets' : '全部工作表' },
                          ...sheets.map(s => ({ value: s, label: s })),
                          ]}
                        />
                      </FormField>
                    )}

                    {dataset === 'stops' && (
                      <FormField label={isEn ? 'Default CRS' : '默认坐标系'}>
                        <Selector
                          label={isEn ? 'Default CRS' : '默认坐标系'}
                          isLabelHidden
                          size="sm"
                          width="100%"
                          value={defaultCrs}
                          isDisabled={committing}
                          onChange={v => {
                            previewVersion.current++;
                            setDefaultCrs((v as 'GCJ02' | 'WGS84' | 'BD09') || 'GCJ02');
                            setPreview(null);
                          }}
                          options={[
                            {
                              value: 'GCJ02',
                              label: isEn ? 'GCJ-02 (Amap Standard)' : 'GCJ-02 (高德标准)',
                            },
                            {
                              value: 'WGS84',
                              label: isEn
                                ? 'WGS-84 (Auto-convert to GCJ-02)'
                                : 'WGS-84 (自动转 GCJ-02)',
                            },
                            {
                              value: 'BD09',
                              label: isEn
                                ? 'BD-09 (Auto-convert to GCJ-02)'
                                : 'BD-09 (自动转 GCJ-02)',
                            },
                          ]}
                        />
                      </FormField>
                    )}
                  </Grid>

                  {/* Step 3: Dry-Run Preview Diagnostics */}
                  {previewMutation.isPending && (
                    <Text role="status">{isEn ? 'Checking the file. No changes have been saved.' : '正在预检文件，尚未写入任何记录。'}</Text>
                  )}
                  {preview && (
                    <>
                      <Divider />
                      {hasErrors ? (
                        <Banner
                          status="error"
                          title={
                            isEn
                              ? 'Resolve the issues below before importing'
                              : '预检未通过，暂时无法导入'
                          }
                          description={
                            isEn
                              ? 'Fix every cell error below and re-upload before committing.'
                              : '请按下表提示修正文件，重新上传后再预检。'
                          }
                        />
                      ) : (
                        <Banner
                          status="success"
                          title={
                            isEn
                              ? `Ready to import into ${targetTrackLabel}`
                              : `预检全部通过，可确认导入至「${targetTrackLabel}」`
                          }
                          description={
                            isEn
                              ? `Review the changes and confirm by ${new Date(preview.expiresAt).toLocaleTimeString(locale)}.`
                              : `请核对下方变更，并在 ${new Date(preview.expiresAt).toLocaleTimeString(locale)} 前确认。`
                          }
                        />
                      )}

                      <HStack gap={2} wrap="wrap" vAlign="center">
                        <Token
                          size="sm"
                          color="gray"
                          label={isEn ? `Total ${preview.totalRowCount}` : `总计 ${preview.totalRowCount} 行`}
                        />
                        <Token
                          size="sm"
                          color="green"
                          label={isEn ? `Create ${preview.toCreateCount}` : `新建 ${preview.toCreateCount}`}
                        />
                        <Token
                          size="sm"
                          color="blue"
                          label={isEn ? `Update ${preview.toUpdateCount}` : `更新 ${preview.toUpdateCount}`}
                        />
                        <Token
                          size="sm"
                          color="gray"
                          label={isEn ? `Unchanged ${preview.unchangedCount}` : `无变化 ${preview.unchangedCount}`}
                        />
                        {warnings.length > 0 && (
                          <Token
                            size="sm"
                            color="yellow"
                            label={isEn ? `Warnings ${warnings.length}` : `告警 ${warnings.length}`}
                          />
                        )}
                        {preview.errors.length > 0 && (
                          <Token
                            size="sm"
                            color="red"
                            label={isEn ? `Errors ${preview.errors.length}` : `错误 ${preview.errors.length}`}
                          />
                        )}
                      </HStack>

                      {pages > 0 && (
                        <HStack gap={2} hAlign="end">
                          <Button size="sm" variant="ghost" label={isEn ? 'Previous diagnostics' : '上一段诊断'} isDisabled={!part} onClick={() => showPart(part - 1)} />
                          <Text type="supporting">{isEn ? 'Diagnostic segment' : '分段诊断'} {part + 1} / {pages}</Text>
                          <Button size="sm" variant="ghost" label={isEn ? 'Next diagnostics' : '下一段诊断'} isDisabled={part + 1 >= pages} onClick={() => showPart(part + 1)} />
                          {details.isError && <Button size="sm" label={isEn ? 'Retry loading details' : '重新加载明细'} onClick={() => void details.refetch()} />}
                        </HStack>
                      )}
                      {preview.autoCreatedRegions.length > 0 && (
                        <Text type="supporting" color="secondary">
                          {targetTrackId === 'live'
                            ? isEn ? 'Creating new regions on import requires master data write access.' : '导入正式库时，新增区划需要建档权限。'
                            : isEn ? 'Candidates stay in the workspace. Creating new regions at publication requires master data write access.' : '候选区划仅保存在工作空间，发布时新增区划需要建档权限。'}
                          {!regions.length && preview.autoCreatedRegions.join(isEn ? ', ' : '、')}
                        </Text>
                      )}
                      {regions.length > 0 && (
                        <>
                          <List edge="flush" hasDividers header={
                            <Text type="label" weight="semibold">
                              {isEn ? 'Region results' : '区划识别结果'} · {preview.fileName}
                            </Text>
                          }>
                            {regions.slice(regionPage * pageSize, (regionPage + 1) * pageSize).map(result => {
                              const source = result.source === 'amap_regeo'
                                ? isEn ? 'Amap reverse geocoding' : '高德逆地理'
                                : isEn ? 'File' : '手填区划';
                              return (
                                <ListItem
                                  key={`${result.sheet}-${result.row}`}
                                  label={`${result.sheet} #${result.row} · ${source} · ${regionDescription(result, isEn)}`}
                                  description={result.path ?? (isEn ? 'Check missing regions after import.' : '可继续导入，缺失区划可在台账补齐。')}
                                />
                              );
                            })}
                          </List>
                          {regions.length > pageSize && (
                            <HStack gap={2} hAlign="end">
                              <Button size="sm" variant="ghost" label={isEn ? 'Previous' : '上一页'} isDisabled={!regionPage} onClick={() => setRegionPage(p => p - 1)} />
                              <Text type="supporting">{regionPage + 1} / {Math.ceil(regions.length / pageSize)}</Text>
                              <Button size="sm" variant="ghost" label={isEn ? 'Next' : '下一页'} isDisabled={(regionPage + 1) * pageSize >= regions.length} onClick={() => setRegionPage(p => p + 1)} />
                            </HStack>
                          )}
                        </>
                      )}

                      {/* File / Sheet / Row / Col Error Diagnostic Table */}
                      {errorRows.length > 0 && (
                        <Table<ErrorIssueRow>
                          data={errorRows}
                          idKey="id"
                          density="compact"
                          columns={[
                            {
                              key: 'location',
                              header: isEn ? 'File / Sheet' : '文件 / 工作表',
                              width: proportional(1.2, { minWidth: 130 }),
                              renderCell: ({ issue }) => (
                                <Text type="supporting">
                                  {`${issue.file} · ${issue.sheet}`}
                                </Text>
                              ),
                            },
                            {
                              key: 'rowCol',
                              header: isEn ? 'Row / Col' : '行 / 列',
                              width: pixel(110),
                              renderCell: ({ issue }) => (
                                <Text type="label" hasTabularNumbers>
                                  {isEn
                                    ? `R${issue.row} · ${issue.column}`
                                    : `第 ${issue.row} 行 · ${issue.column}`}
                                </Text>
                              ),
                            },
                            {
                              key: 'code',
                              header: isEn ? 'Code' : '错误码',
                              width: proportional(1, { minWidth: 120 }),
                              renderCell: ({ issue }) => (
                                <Token size="sm" color="red" label={issue.code} />
                              ),
                            },
                            {
                              key: 'message',
                              header: isEn ? 'Message' : '诊断说明',
                              width: proportional(1.6, { minWidth: 160 }),
                              renderCell: ({ issue }) => (
                                <Text type="supporting">
                                  {issue.column === 'direction' && issue.code === 'INVALID_STOP_FIELD'
                                    ? (isEn ? 'Enter a stop code of 1–100 characters.' : '请填写 1 至 100 个字符的站点编码。')
                                    : issue.message}
                                </Text>
                              ),
                            },
                          ]}
                        />
                      )}

                      {warnings.length > pageSize && (
                        <HStack gap={2} hAlign="end">
                          <Button size="sm" variant="ghost" label={isEn ? 'Previous warnings' : '上一页告警'} isDisabled={!warningPage} onClick={() => setWarningPage(p => p - 1)} />
                          <Text type="supporting">{warningPage + 1} / {Math.ceil(warnings.length / pageSize)}</Text>
                          <Button size="sm" variant="ghost" label={isEn ? 'Next warnings' : '下一页告警'} isDisabled={(warningPage + 1) * pageSize >= warnings.length} onClick={() => setWarningPage(p => p + 1)} />
                        </HStack>
                      )}
                      {/* Non-Blocking Warnings */}
                      {warnings.length > 0 && (
                        <List
                          edge="flush"
                          hasDividers
                          header={
                            <Text type="label" weight="semibold">
                              {isEn ? 'Non-Blocking Warnings' : '非阻断告警明细'}
                            </Text>
                          }
                        >
                          {warnings.slice(warningPage * pageSize, (warningPage + 1) * pageSize).map((w, idx) => (
                            <ListItem
                              key={`${w.file}-${w.row}-${w.ruleCode}-${idx}`}
                              label={`${w.sheet} #${w.row} · ${w.column} · ${w.label}`}
                              description={w.message}
                              endContent={<Token size="sm" color="yellow" label={w.ruleCode} />}
                            />
                          ))}
                        </List>
                      )}
                    </>
                  )}
                </>
              )}
            </VStack>
          </LayoutContent>
        }
        footer={
          <LayoutFooter padding={3} hasDivider>
            <HStack hAlign="end" gap={2} width="100%">
              {commitReceipt ? (
                <Button
                  label={isEn ? 'Done & Close' : '完成并关闭'}
                  variant="primary"
                  size="sm"
                  onClick={onClose}
                />
              ) : (
                <>
                  {committing && <Text role="status">{isEn ? `Importing into ${submittedLabel}…` : `正在导入至「${submittedLabel}」…`}</Text>}
                  <Button label={isEn ? 'Cancel' : '取消'} variant="ghost" size="sm" isDisabled={committing} onClick={onClose} />
                  <Button
                    label={needsPreview ? (isEn ? 'Preview again' : '重新预检') : (isEn ? 'Preview' : '执行预检')}
                    variant="secondary"
                    size="sm"
                    isDisabled={!staged || stageMutation.isPending || committing || previewMutation.isPending}
                    isLoading={previewMutation.isPending}
                    onClick={() => {
                      if (staged?.expiresAt && Date.parse(staged.expiresAt) <= Date.now()) {
                        expireUpload();
                        return;
                      }
                      setError(null);
                      setPreview(null);
                      previewMutation.mutate();
                    }}
                  />
                  <Button
                    label={
                      isEn
                        ? `Confirm Import to ${targetTrackLabel}`
                        : `确认导入至 ${targetTrackLabel}`
                    }
                    variant="primary"
                    size="sm"
                    isDisabled={!canCommit}
                    isLoading={commitMutation.isPending}
                    onClick={() => {
                      if (!canCommit || !preview) return;
                      if (Date.parse(preview.expiresAt) <= Date.now() || (staged?.expiresAt && Date.parse(staged.expiresAt) <= Date.now())) {
                        expirePreview();
                        return;
                      }
                      setError(null);
                      commitMutation.mutate({ plan: preview, track: targetIdToTrack(targetTrackId), label: targetTrackLabel });
                    }}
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

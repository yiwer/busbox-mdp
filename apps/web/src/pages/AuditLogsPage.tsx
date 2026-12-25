import { useMemo, useState } from 'react';
import { useInfiniteQuery, useMutation, useQuery } from '@tanstack/react-query';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { Drawer, DrawerHeader } from '@astryxdesign/core/Drawer';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Grid } from '@astryxdesign/core/Grid';
import { useMediaQuery } from '@astryxdesign/core/hooks';
import { Icon } from '@astryxdesign/core/Icon';
import { IconButton } from '@astryxdesign/core/IconButton';
import {
  HStack,
  Layout,
  LayoutContent,
  LayoutHeader,
  VStack,
} from '@astryxdesign/core/Layout';
import { Link } from '@astryxdesign/core/Link';
import { MetadataList, MetadataListItem } from '@astryxdesign/core/MetadataList';
import { ScrollableArea } from '@astryxdesign/core/ScrollableArea';
import { Section } from '@astryxdesign/core/Section';
import { Selector } from '@astryxdesign/core/Selector';
import { Table, pixel, proportional } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Token } from '@astryxdesign/core/Token';
import {
  ArrowDownTrayIcon,
  ArrowPathIcon,
  ClipboardDocumentListIcon,
  EyeIcon,
} from '@heroicons/react/24/outline';
import { useApiClient, useSession } from '../api/ApiContext';
import { formatApiProblemMessage, type FormattedProblem } from '../api/errors';
import type {
  AuditEventRecord,
  AuditLogDetailResponse,
  AuditLogExportResponse,
  AuditLogQueryParams,
  AuditLogQueryResponse,
} from '../api/m7Types';
import {
  ActiveFilterChips,
  FilterPopoverButton,
  FilterSearchInput,
  type ActiveFilterChip,
} from '../components/FilterToolbar';
import { FolioPageHeader } from '../components/FolioPrimitives';
import { FormField } from '../components/FormField';
import {
  formatAuditModuleLabel,
  formatAuditTrackLabel,
} from '../domain/m7Localization';
import type { AppLocale } from '../i18n/locale';
import type {
  AuditLogsSearchParams,
  AuditRiskLevelFilter,
  AuditTrackKindFilter,
} from '../router/searchParams';
import { businessQueryKey } from '../state/queryKeys';

type AuditRow = AuditEventRecord & Record<string, unknown>;

interface NormalizedFieldDiff {
  field: string;
  before?: string;
  after?: string;
  extra?: string;
}

interface AuditFieldDiffRow extends NormalizedFieldDiff, Record<string, unknown> {
  id: string;
  index: number;
}

function formatDiffValue(val: unknown): string {
  if (val === undefined) return '—';
  if (val === null) return 'null';
  if (typeof val === 'string') return val === '' ? '""' : val;
  if (typeof val === 'number' || typeof val === 'boolean') return String(val);
  try {
    return JSON.stringify(val, null, 2);
  } catch {
    return String(val);
  }
}

function normalizeFieldDiffs(raw: unknown): NormalizedFieldDiff[] {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return raw.map((entry, idx) => {
      if (entry && typeof entry === 'object' && !Array.isArray(entry)) {
        const rec = entry as Record<string, unknown>;
        const field = typeof rec.field === 'string' && rec.field ? rec.field : `#${idx + 1}`;
        const hasBefore = 'before' in rec;
        const hasAfter = 'after' in rec;
        const { field: _f, before, after, ...rest } = rec;
        const restKeys = Object.keys(rest);
        return {
          field,
          before: hasBefore ? formatDiffValue(before) : undefined,
          after: hasAfter ? formatDiffValue(after) : undefined,
          extra: restKeys.length > 0 ? formatDiffValue(rest) : undefined,
        };
      }
      return {
        field: `#${idx + 1}`,
        extra: formatDiffValue(entry),
      };
    });
  }
  if (typeof raw === 'object') {
    return Object.entries(raw as Record<string, unknown>).map(([k, v]) => ({
      field: k,
      extra: formatDiffValue(v),
    }));
  }
  return [{ field: 'value', extra: formatDiffValue(raw) }];
}

function triggerCasDownload(url: string, fileName: string) {
  if (typeof document === 'undefined') return;
  if (typeof navigator !== 'undefined' && navigator.userAgent.toLowerCase().includes('jsdom')) {
    return;
  }
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export function AuditLogsPage(props: Parameters<typeof AuditLogsView>[0]) {
  const { session } = useSession();
  // The audit endpoint obtains a fresh decision even for online-only permissions.
  return <AuditLogsView key={JSON.stringify([session.tenantId, session.sub, session.permissions])} {...props} />;
}

function AuditLogsView({
  locale,
  search,
  onUpdateSearch,
}: {
  locale: AppLocale;
  search: AuditLogsSearchParams;
  onUpdateSearch: (patch: Partial<AuditLogsSearchParams>) => void;
}) {
  const isEn = locale === 'en-US';
  const api = useApiClient();
  const { session } = useSession();
  const isCompact = useMediaQuery('(max-width: 767px)');

  const [selectedEvent, setSelectedEvent] = useState<AuditEventRecord | null>(null);
  const [exportReceipt, setExportReceipt] = useState<AuditLogExportResponse | null>(null);
  const [exportError, setExportError] = useState<FormattedProblem | null>(null);

  const filterParams: AuditLogQueryParams = useMemo(() => {
    const out: AuditLogQueryParams = {
      limit: 50,
    };
    if (search.from.trim()) out.from = search.from.trim();
    if (search.to.trim()) out.to = search.to.trim();
    if (search.module.trim()) out.moduleKey = search.module.trim();
    if (search.opName.trim()) out.opName = search.opName.trim();
    if (search.action.trim()) out.action = search.action.trim();
    if (search.riskLevel) out.riskLevel = search.riskLevel;
    if (search.highRiskOnly) out.isHighRisk = true;
    if (search.trackKind) out.trackKind = search.trackKind;
    if (search.actorType === 'agent') out.agentOnly = true;
    if (search.actorSub.trim()) out.actorSub = search.actorSub.trim();
    if (search.actSub.trim()) out.actSub = search.actSub.trim();
    if (search.requestId.trim()) out.requestId = search.requestId.trim();
    if (search.traceId.trim()) out.traceId = search.traceId.trim();
    if (search.targetId.trim()) out.targetId = search.targetId.trim();
    if (search.q.trim()) out.keyword = search.q.trim();
    return out;
  }, [
    search.from,
    search.to,
    search.module,
    search.opName,
    search.action,
    search.riskLevel,
    search.highRiskOnly,
    search.trackKind,
    search.actorType,
    search.actorSub,
    search.actSub,
    search.requestId,
    search.traceId,
    search.targetId,
    search.q,
  ]);

  const auditInfiniteQuery = useInfiniteQuery<AuditLogQueryResponse>({
    gcTime: 0,
    queryKey: businessQueryKey(session.tenantId, { kind: 'live' }, 'audit_logs', {
      sub: session.sub,
      permissions: session.permissions,
      ...filterParams,
      initialCursor: search.cursor || '',
    }),
    initialPageParam: search.cursor || undefined,
    queryFn: async ({ pageParam, signal }) => {
      const cursor = typeof pageParam === 'string' && pageParam ? pageParam : undefined;
      return (await api.queryAuditLogs({ ...filterParams, cursor }, signal)).data;
    },
    getNextPageParam: lastPage => (lastPage.hasMore ? lastPage.nextCursor ?? undefined : undefined),
    retry: false,
  });

  const detailQuery = useQuery<AuditLogDetailResponse>({
    gcTime: 0,
    queryKey: businessQueryKey(session.tenantId, { kind: 'live' }, 'audit_logs', {
      sub: session.sub,
      permissions: session.permissions,
      view: 'detail',
      id: selectedEvent?.id ?? '',
    }),
    enabled: Boolean(selectedEvent?.id),
    queryFn: async ({ signal }) => (await api.getAuditLogDetail(selectedEvent!.id, signal)).data,
    retry: false,
  });

  const exportCsvMutation = useMutation({
    mutationFn: async () => api.exportAuditLogsCsv(filterParams),
    onSuccess: res => {
      setExportError(null);
      setExportReceipt(res.data);
      triggerCasDownload(res.data.downloadUrl, res.data.fileName);
    },
    onError: err => {
      setExportReceipt(null);
      setExportError(formatApiProblemMessage(err, locale));
    },
  });

  const rows = useMemo<AuditRow[]>(() => {
    const pages = auditInfiniteQuery.data?.pages ?? [];
    const seen = new Set<string>();
    const out: AuditRow[] = [];
    for (const page of pages) {
      for (const item of page.items) {
        if (!seen.has(item.id)) {
          seen.add(item.id);
          out.push(item as AuditRow);
        }
      }
    }
    return out;
  }, [auditInfiniteQuery.data?.pages]);

  const totalCount = auditInfiniteQuery.data?.pages[0]?.totalCount ?? rows.length;
  const loadedAgentCount = useMemo(() => rows.filter(r => Boolean(r.actSub)).length, [rows]);
  const loadedHighRiskCount = useMemo(() => rows.filter(r => r.isHighRisk).length, [rows]);

  const moduleOptions = useMemo(
    () => [
      { value: '', label: isEn ? 'All Modules' : '全部模块' },
      { value: 'M1', label: formatAuditModuleLabel('M1', locale) },
      { value: 'M2', label: formatAuditModuleLabel('M2', locale) },
      { value: 'M3', label: formatAuditModuleLabel('M3', locale) },
      { value: 'M4', label: formatAuditModuleLabel('M4', locale) },
      { value: 'M7', label: formatAuditModuleLabel('M7', locale) },
      { value: 'M8', label: formatAuditModuleLabel('M8', locale) },
    ],
    [isEn, locale],
  );

  const riskOptions = useMemo(
    () => [
      { value: '', label: isEn ? 'All Risks' : '全部风险级别' },
      { value: 'L0', label: isEn ? 'L0 Read / Export' : 'L0 查询 / 导出' },
      { value: 'L1', label: isEn ? 'L1 Standard Write' : 'L1 常规写操作' },
      { value: 'L2', label: isEn ? 'L2 High Risk' : 'L2 高危操作' },
    ],
    [isEn],
  );

  const trackOptions = useMemo(
    () => [
      { value: '', label: isEn ? 'All Tracks' : '全部轨道' },
      { value: 'live', label: formatAuditTrackLabel('live', locale) },
      { value: 'workspace', label: formatAuditTrackLabel('workspace', locale) },
      { value: 'global', label: formatAuditTrackLabel('global', locale) },
    ],
    [isEn, locale],
  );

  const advancedFilterCount = useMemo(() => {
    let n = 0;
    if (search.from.trim()) n += 1;
    if (search.to.trim()) n += 1;
    if (search.opName.trim()) n += 1;
    if (search.actorSub.trim()) n += 1;
    if (search.actSub.trim()) n += 1;
    if (search.requestId.trim()) n += 1;
    if (search.traceId.trim()) n += 1;
    if (search.targetId.trim()) n += 1;
    return n;
  }, [
    search.from,
    search.to,
    search.opName,
    search.actorSub,
    search.actSub,
    search.requestId,
    search.traceId,
    search.targetId,
  ]);

  const activeChips = useMemo<ActiveFilterChip[]>(() => {
    const chips: ActiveFilterChip[] = [];
    if (search.q.trim()) {
      chips.push({
        key: 'q',
        group: isEn ? 'Keyword' : '关键词',
        label: search.q.trim(),
        color: 'blue',
        onRemove: () => onUpdateSearch({ q: '', cursor: '' }),
      });
    }
    if (search.module) {
      chips.push({
        key: 'module',
        group: isEn ? 'Module' : '模块',
        label: formatAuditModuleLabel(search.module, locale),
        color: 'blue',
        onRemove: () => onUpdateSearch({ module: '', cursor: '' }),
      });
    }
    if (search.opName) {
      chips.push({
        key: 'opName',
        group: isEn ? 'Operation' : '操作域',
        label: search.opName,
        color: 'teal',
        onRemove: () => onUpdateSearch({ opName: '', cursor: '' }),
      });
    }
    if (search.riskLevel) {
      chips.push({
        key: 'riskLevel',
        group: isEn ? 'Risk' : '风险级别',
        label: search.riskLevel,
        color: search.riskLevel === 'L2' ? 'red' : 'orange',
        onRemove: () => onUpdateSearch({ riskLevel: '', cursor: '' }),
      });
    }
    if (search.highRiskOnly) {
      chips.push({
        key: 'highRiskOnly',
        group: isEn ? 'Risk' : '风险',
        label: isEn ? 'High Risk Only' : '仅高危操作',
        color: 'red',
        onRemove: () => onUpdateSearch({ highRiskOnly: false, cursor: '' }),
      });
    }
    if (search.trackKind) {
      chips.push({
        key: 'trackKind',
        group: isEn ? 'Track' : '轨道',
        label: formatAuditTrackLabel(search.trackKind, locale),
        color: 'purple',
        onRemove: () => onUpdateSearch({ trackKind: '', cursor: '' }),
      });
    }
    if (search.actorType === 'agent') {
      chips.push({
        key: 'agentOnly',
        group: isEn ? 'Subject' : '主体',
        label: isEn ? 'Agent Delegated (act_sub)' : '仅 Agent 委托',
        color: 'purple',
        onRemove: () => onUpdateSearch({ actorType: 'all', cursor: '' }),
      });
    }
    if (search.actorSub) {
      chips.push({
        key: 'actorSub',
        group: 'actor_sub',
        label: search.actorSub,
        color: 'gray',
        onRemove: () => onUpdateSearch({ actorSub: '', cursor: '' }),
      });
    }
    if (search.actSub) {
      chips.push({
        key: 'actSub',
        group: 'act_sub',
        label: search.actSub,
        color: 'purple',
        onRemove: () => onUpdateSearch({ actSub: '', cursor: '' }),
      });
    }
    if (search.requestId) {
      chips.push({
        key: 'requestId',
        group: 'request_id',
        label: search.requestId,
        color: 'gray',
        onRemove: () => onUpdateSearch({ requestId: '', cursor: '' }),
      });
    }
    if (search.traceId) {
      chips.push({
        key: 'traceId',
        group: 'trace_id',
        label: search.traceId,
        color: 'gray',
        onRemove: () => onUpdateSearch({ traceId: '', cursor: '' }),
      });
    }
    if (search.targetId) {
      chips.push({
        key: 'targetId',
        group: 'target_id',
        label: search.targetId,
        color: 'gray',
        onRemove: () => onUpdateSearch({ targetId: '', cursor: '' }),
      });
    }
    if (search.from || search.to) {
      chips.push({
        key: 'timeRange',
        group: isEn ? 'Time Range' : '时间范围',
        label: `${search.from || '…'} ~ ${search.to || '…'}`,
        color: 'gray',
        onRemove: () => onUpdateSearch({ from: '', to: '', cursor: '' }),
      });
    }
    return chips;
  }, [search, isEn, locale, onUpdateSearch]);

  const handleClearAllFilters = () => {
    onUpdateSearch({
      q: '',
      module: '',
      opName: '',
      action: '',
      riskLevel: '',
      highRiskOnly: false,
      trackKind: '',
      actorType: 'all',
      actorSub: '',
      actSub: '',
      from: '',
      to: '',
      requestId: '',
      traceId: '',
      targetId: '',
      cursor: '',
      page: 1,
    });
  };

  const activeDetail = detailQuery.isSuccess ? detailQuery.data.item : null;
  const detailDiffs = useMemo(
    () => normalizeFieldDiffs(activeDetail?.fieldDiffs),
    [activeDetail?.fieldDiffs],
  );

  const queryErrorProblem = auditInfiniteQuery.isError
    ? formatApiProblemMessage(auditInfiniteQuery.error, locale)
    : null;

  if (queryErrorProblem || detailQuery.isError) {
    const problem = queryErrorProblem ?? formatApiProblemMessage(detailQuery.error, locale);
    return <Banner status="error" title={problem.title} description={problem.description}
      endContent={<Button label={isEn ? 'Refresh' : '刷新'} onClick={() => {
        setSelectedEvent(null);
        setExportReceipt(null);
        void auditInfiniteQuery.refetch();
      }} />} />;
  }

  return (
    <>
      <Layout
        height="fill"
        header={
          <FolioPageHeader
            icon={ClipboardDocumentListIcon}
            tone="purple"
            title={isEn ? 'Dual-Subject Audit Logs' : '双主体审计日志'}
            badges={
              <>
                <Token
                  size="sm"
                  label={isEn ? `Total ${totalCount}` : `总计 ${totalCount} 条`}
                />
                <Token
                  size="sm"
                  color="purple"
                  label={isEn ? `Agent ${loadedAgentCount}` : `Agent 委托 ${loadedAgentCount} 条`}
                />
                <Token
                  size="sm"
                  color="red"
                  label={isEn ? `High Risk ${loadedHighRiskCount}` : `高危 ${loadedHighRiskCount} 条`}
                />
              </>
            }
            subtitle={
              isEn
                ? 'Immutable dual-subject accountability (actor_sub + optional act_sub) with structured Before -> After diffs and formula-safe RFC 4180 CSV export.'
                : '不可变双主体操作台账（强制非空 actor_sub + 可选 AI 委托 act_sub），留痕字段级结构化 Diff 并支持防公式注入合规 CSV 导出。'
            }
            actions={
              <HStack gap={2} vAlign="center" wrap="wrap">
                <Button
                  label={isEn ? 'Refresh' : '刷新'}
                  size="sm"
                  variant="ghost"
                  isLoading={auditInfiniteQuery.isFetching}
                  icon={<Icon icon={ArrowPathIcon} size="sm" />}
                  onClick={() => void auditInfiniteQuery.refetch()}
                />
                <Button
                  label={isEn ? 'Export CSV' : '导出合规 CSV'}
                  size="sm"
                  variant="secondary"
                  icon={<Icon icon={ArrowDownTrayIcon} size="sm" />}
                  isLoading={exportCsvMutation.isPending}
                  onClick={() => exportCsvMutation.mutate()}
                />
              </HStack>
            }
          />
        }
        content={
          <LayoutContent padding={0}>
            <ScrollableArea
              label={isEn ? 'Dual-subject audit log ledger' : '双主体审计日志台账'}
              height="100%"
              padding={isCompact ? 4 : 8}
            >
              <VStack gap={4} width="100%">
                {exportReceipt && (
                  <Banner
                    status="success"
                    title={
                      isEn
                        ? `Compliance CSV Exported (${exportReceipt.rowCount} row(s))`
                        : `合规审计 CSV 已生成（共 ${exportReceipt.rowCount} 条）`
                    }
                    description={
                      isEn
                        ? `${exportReceipt.fileName} · SHA-256 ${exportReceipt.sha256.slice(0, 12)}… · Formula-injection neutralized RFC 4180 CSV.`
                        : `${exportReceipt.fileName} · SHA-256 ${exportReceipt.sha256.slice(0, 12)}…（UTF-8 BOM + RFC 4180 防公式注入转义）。`
                    }
                    onDismiss={() => setExportReceipt(null)}
                    endContent={
                      <Link
                        href={exportReceipt.downloadUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {isEn ? 'Download CSV' : '下载 CSV 文件'}
                      </Link>
                    }
                  />
                )}

                {exportError && (
                  <Banner
                    status="error"
                    title={exportError.title}
                    description={exportError.description}
                    onDismiss={() => setExportError(null)}
                  />
                )}



                {/* Filter Bar */}
                <Section variant="muted" padding={3} width="100%">
                  <VStack gap={2} width="100%">
                    <HStack hAlign="between" vAlign="center" wrap="wrap" gap={3} width="100%">
                      <HStack gap={2} vAlign="center" wrap="wrap">
                        <VStack width={240}>
                          <FilterSearchInput
                            label={isEn ? 'Search audit logs' : '搜索审计日志'}
                            placeholder={
                              isEn
                                ? 'Search actor, op, requestId, traceId…'
                                : '搜索操作人、动作、request_id、trace_id…'
                            }
                            value={search.q}
                            onChange={val => onUpdateSearch({ q: val, cursor: '' })}
                          />
                        </VStack>
                        <VStack width={160}>
                          <Selector
                            label={isEn ? 'Module' : '模块'}
                            isLabelHidden
                            size="sm"
                            value={search.module}
                            onChange={val => onUpdateSearch({ module: val ?? '', cursor: '' })}
                            options={moduleOptions}
                          />
                        </VStack>
                        <VStack width={152}>
                          <Selector
                            label={isEn ? 'Risk level' : '风险级别'}
                            isLabelHidden
                            size="sm"
                            value={search.riskLevel}
                            onChange={val =>
                              onUpdateSearch({
                                riskLevel: (val ?? '') as AuditRiskLevelFilter,
                                cursor: '',
                              })
                            }
                            options={riskOptions}
                          />
                        </VStack>
                        <VStack width={152}>
                          <Selector
                            label={isEn ? 'Track' : '轨道'}
                            isLabelHidden
                            size="sm"
                            value={search.trackKind}
                            onChange={val =>
                              onUpdateSearch({
                                trackKind: (val ?? '') as AuditTrackKindFilter,
                                cursor: '',
                              })
                            }
                            options={trackOptions}
                          />
                        </VStack>

                        <FilterPopoverButton
                          locale={locale}
                          activeCount={advancedFilterCount}
                          width={380}
                          onClear={() =>
                            onUpdateSearch({
                              from: '',
                              to: '',
                              opName: '',
                              actorSub: '',
                              actSub: '',
                              requestId: '',
                              traceId: '',
                              targetId: '',
                              cursor: '',
                            })
                          }
                        >
                          {() => (
                            <VStack gap={3} width="100%">
                              <FormField label={isEn ? 'Operation (opName)' : '操作域 (opName)'}>
                                <TextInput
                                  label={isEn ? 'Operation' : '操作域'}
                                  isLabelHidden
                                  size="sm"
                                  width="100%"
                                  placeholder="m7_tenant_config"
                                  value={search.opName}
                                  onChange={val => onUpdateSearch({ opName: val, cursor: '' })}
                                />
                              </FormField>
                              <Grid columns={{ minWidth: 150, max: 2 }} gap={2}>
                                <FormField label={isEn ? 'From (RFC3339)' : '起始时间 (RFC3339)'}>
                                  <TextInput
                                    label={isEn ? 'From timestamp' : '起始时间'}
                                    isLabelHidden
                                    size="sm"
                                    width="100%"
                                    placeholder="2026-01-01T00:00:00Z"
                                    value={search.from}
                                    onChange={val => onUpdateSearch({ from: val, cursor: '' })}
                                  />
                                </FormField>
                                <FormField label={isEn ? 'To (RFC3339)' : '截止时间 (RFC3339)'}>
                                  <TextInput
                                    label={isEn ? 'To timestamp' : '截止时间'}
                                    isLabelHidden
                                    size="sm"
                                    width="100%"
                                    placeholder="2026-12-31T23:59:59Z"
                                    value={search.to}
                                    onChange={val => onUpdateSearch({ to: val, cursor: '' })}
                                  />
                                </FormField>
                              </Grid>
                              <Grid columns={{ minWidth: 150, max: 2 }} gap={2}>
                                <FormField label="actor_sub">
                                  <TextInput
                                    label="actor_sub"
                                    isLabelHidden
                                    size="sm"
                                    width="100%"
                                    value={search.actorSub}
                                    onChange={val => onUpdateSearch({ actorSub: val, cursor: '' })}
                                  />
                                </FormField>
                                <FormField label="act_sub">
                                  <TextInput
                                    label="act_sub"
                                    isLabelHidden
                                    size="sm"
                                    width="100%"
                                    value={search.actSub}
                                    onChange={val => onUpdateSearch({ actSub: val, cursor: '' })}
                                  />
                                </FormField>
                              </Grid>
                              <Grid columns={{ minWidth: 150, max: 2 }} gap={2}>
                                <FormField label="request_id">
                                  <TextInput
                                    label="request_id"
                                    isLabelHidden
                                    size="sm"
                                    width="100%"
                                    value={search.requestId}
                                    onChange={val => onUpdateSearch({ requestId: val, cursor: '' })}
                                  />
                                </FormField>
                                <FormField label="trace_id">
                                  <TextInput
                                    label="trace_id"
                                    isLabelHidden
                                    size="sm"
                                    width="100%"
                                    value={search.traceId}
                                    onChange={val => onUpdateSearch({ traceId: val, cursor: '' })}
                                  />
                                </FormField>
                              </Grid>
                              <FormField label={isEn ? 'Target Entity UUID (targetId)' : '目标实体 UUID (targetId)'}>
                                <TextInput
                                  label="target_id"
                                  isLabelHidden
                                  size="sm"
                                  width="100%"
                                  value={search.targetId}
                                  onChange={val => onUpdateSearch({ targetId: val, cursor: '' })}
                                />
                              </FormField>
                            </VStack>
                          )}
                        </FilterPopoverButton>
                      </HStack>

                      <HStack gap={3} vAlign="center" wrap="wrap">
                        <CheckboxInput
                          size="sm"
                          label={isEn ? 'Agent Delegated Only (act_sub)' : '仅看 Agent 委托 (act_sub)'}
                          value={search.actorType === 'agent'}
                          onChange={checked =>
                            onUpdateSearch({ actorType: checked ? 'agent' : 'all', cursor: '' })
                          }
                        />
                        <CheckboxInput
                          size="sm"
                          label={isEn ? 'High Risk Only' : '仅看高危操作'}
                          value={search.highRiskOnly}
                          onChange={checked => onUpdateSearch({ highRiskOnly: checked, cursor: '' })}
                        />
                      </HStack>
                    </HStack>

                    <ActiveFilterChips
                      locale={locale}
                      chips={activeChips}
                      onClearAll={handleClearAllFilters}
                      summaryText={
                        isEn
                          ? `Showing ${rows.length} / ${totalCount}`
                          : `已加载 ${rows.length} / 共 ${totalCount} 条`
                      }
                    />
                  </VStack>
                </Section>

                {/* Results Table */}
                {auditInfiniteQuery.isLoading ? (
                  <Section variant="muted" padding={5} width="100%">
                    <Text type="supporting" color="secondary">
                      {isEn ? 'Querying immutable audit ledger…' : '正在检索双主体不可变审计台账…'}
                    </Text>
                  </Section>
                ) : rows.length === 0 ? (
                  <Section variant="section" padding={6} width="100%">
                    <EmptyState
                      icon={<Icon icon={ClipboardDocumentListIcon} size="lg" />}
                      title={isEn ? 'No Matching Audit Events' : '没有匹配的审计记录'}
                      description={
                        isEn
                          ? 'Try relaxing module, risk level, track, or subject filters.'
                          : '尝试放宽模块、风险级别、轨道或主体筛选条件。'
                      }
                    />
                  </Section>
                ) : (
                  <VStack gap={3} width="100%">
                    <Table<AuditRow>
                      data={rows}
                      idKey="id"
                      density="balanced"
                      hasHover
                      plugins={{
                        rowInspect: {
                          rowModel: 'flat',
                          transformBodyRow: (props, item) => ({
                            ...props,
                            htmlProps: {
                              ...props.htmlProps,
                              onClick: () => setSelectedEvent(item),
                              style: {
                                ...(props.htmlProps?.style ?? {}),
                                cursor: 'pointer',
                              },
                            },
                          }),
                        },
                      }}
                      columns={[
                        {
                          key: 'createdAt',
                          header: isEn ? 'Timestamp & Request' : '发生时间 / 请求号',
                          width: proportional(1.1, { minWidth: 155 }),
                          renderCell: row => (
                            <VStack gap={0.5}>
                              <Text type="supporting" weight="medium" hasTabularNumbers>
                                {row.createdAt.replace('T', ' ').slice(0, 19)}
                              </Text>
                              <Text type="code" color="secondary" maxLines={1}>
                                {row.requestId}
                              </Text>
                            </VStack>
                          ),
                        },
                        {
                          key: 'actorSub',
                          header: isEn ? 'Dual Subjects (actor / act)' : '双主体（操作人 / 委托）',
                          width: proportional(1.3, { minWidth: 175 }),
                          renderCell: row => (
                            <VStack gap={0.5}>
                              <HStack gap={1} vAlign="center" wrap="wrap">
                                <Text type="body" weight="semibold">
                                  {row.actorSub}
                                </Text>
                                {row.actSub && (
                                  <Token
                                    size="sm"
                                    color="purple"
                                    label={`Agent: ${row.actSub}`}
                                  />
                                )}
                              </HStack>
                              {row.decidedBySub && (
                                <Text type="supporting" color="secondary">
                                  {isEn
                                    ? `Decided by: ${row.decidedBySub}`
                                    : `裁决人：${row.decidedBySub}`}
                                </Text>
                              )}
                            </VStack>
                          ),
                        },
                        {
                          key: 'opName',
                          header: isEn ? 'Module & Operation' : '模块与操作',
                          width: proportional(1.35, { minWidth: 175 }),
                          renderCell: row => (
                            <VStack gap={0.5}>
                              <HStack gap={1} vAlign="center" wrap="wrap">
                                <Token
                                  size="sm"
                                  label={formatAuditModuleLabel(row.moduleKey, locale)}
                                />
                                <Token
                                  size="sm"
                                  color={
                                    row.riskLevel === 'L2' || row.isHighRisk
                                      ? 'red'
                                      : row.riskLevel === 'L1'
                                        ? 'orange'
                                        : 'gray'
                                  }
                                  label={
                                    row.isHighRisk
                                      ? isEn
                                        ? `${row.riskLevel} · High Risk`
                                        : `${row.riskLevel} · 高危`
                                      : row.riskLevel
                                  }
                                />
                              </HStack>
                              <Text type="code" color="secondary">
                                {`${row.opName}.${row.action}`}
                              </Text>
                            </VStack>
                          ),
                        },
                        {
                          key: 'trackKind',
                          header: isEn ? 'Track & Target' : '轨道与目标对象',
                          width: proportional(1.15, { minWidth: 155 }),
                          renderCell: row => (
                            <VStack gap={0.5}>
                              <Token
                                size="sm"
                                color={
                                  row.trackKind === 'workspace'
                                    ? 'blue'
                                    : row.trackKind === 'live'
                                      ? 'green'
                                      : 'gray'
                                }
                                label={formatAuditTrackLabel(row.trackKind, locale)}
                              />
                              <Text type="code" color="secondary" maxLines={1}>
                                {row.targetId || row.workspaceId || '—'}
                              </Text>
                            </VStack>
                          ),
                        },
                        {
                          key: 'id',
                          header: isEn ? 'Inspect' : '详情',
                          width: pixel(76),
                          align: 'end',
                          renderCell: row => (
                            <IconButton
                              label={
                                isEn
                                  ? `Inspect audit event ${row.id}`
                                  : `查看审计详情 ${row.id}`
                              }
                              tooltip={isEn ? 'Inspect Diff & Attribution' : '查看双主体详情与 Diff'}
                              size="sm"
                              variant="ghost"
                              icon={<Icon icon={EyeIcon} size="sm" />}
                              onClick={() => setSelectedEvent(row)}
                            />
                          ),
                        },
                      ]}
                    />

                    {/* Cursor Pagination Footer */}
                    <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2} width="100%">
                      <Text type="supporting" color="secondary" hasTabularNumbers>
                        {isEn
                          ? `Loaded ${rows.length} of ${totalCount} audit event(s)`
                          : `已显示 ${rows.length} / 共 ${totalCount} 条审计记录`}
                      </Text>
                      {auditInfiniteQuery.hasNextPage && (
                        <Button
                          size="sm"
                          variant="secondary"
                          isLoading={auditInfiniteQuery.isFetchingNextPage}
                          label={isEn ? 'Load More' : '加载更多'}
                          onClick={() => void auditInfiniteQuery.fetchNextPage()}
                        />
                      )}
                    </HStack>
                  </VStack>
                )}
              </VStack>
            </ScrollableArea>
          </LayoutContent>
        }
      />

      {/* Detail Drawer: Dual-Subject Attribution + Structured Field Diffs */}
      <Drawer
        isOpen={Boolean(selectedEvent)}
        onOpenChange={open => {
          if (!open) setSelectedEvent(null);
        }}
        label={isEn ? 'Dual-subject audit event details' : '双主体审计事件详情'}
        side="end"
        width={560}
        padding={0}
      >
        {activeDetail && (
          <Layout
            height="fill"
            header={
              <LayoutHeader hasDivider padding={4}>
                <DrawerHeader
                  title={`${activeDetail.opName}.${activeDetail.action}`}
                  onOpenChange={() => setSelectedEvent(null)}
                />
              </LayoutHeader>
            }
            content={
              <LayoutContent padding={5}>
                <VStack gap={4} width="100%">
                  <Section variant="muted" padding={3} width="100%">
                    <HStack gap={1.5} wrap="wrap">
                      <Token
                        size="sm"
                        label={formatAuditModuleLabel(activeDetail.moduleKey, locale)}
                      />
                      <Token
                        size="sm"
                        color={
                          activeDetail.trackKind === 'workspace'
                            ? 'blue'
                            : activeDetail.trackKind === 'live'
                              ? 'green'
                              : 'gray'
                        }
                        label={formatAuditTrackLabel(activeDetail.trackKind, locale)}
                      />
                      <Token
                        size="sm"
                        color={activeDetail.isHighRisk ? 'red' : 'orange'}
                        label={
                          activeDetail.isHighRisk
                            ? isEn
                              ? `${activeDetail.riskLevel} · High Risk`
                              : `${activeDetail.riskLevel} · 高危操作`
                            : activeDetail.riskLevel
                        }
                      />
                      {activeDetail.actSub && (
                        <Token
                          size="sm"
                          color="purple"
                          label={`Agent: ${activeDetail.actSub}`}
                        />
                      )}
                    </HStack>
                  </Section>

                  {/* Dual-Subject & Correlation Envelope */}
                  <Section variant="section" padding={3} width="100%">
                    <VStack gap={2} width="100%">
                      <Text type="label" weight="semibold">
                        {isEn
                          ? 'Dual-Subject Attribution & Trace Envelope'
                          : '双主体归责与全链路追踪信封'}
                      </Text>
                      <MetadataList label={{ position: 'start', width: 124 }}>
                        <MetadataListItem label="actor_sub">
                          {activeDetail.actorSub}
                        </MetadataListItem>
                        <MetadataListItem label="act_sub">
                          {activeDetail.actSub ??
                            (isEn ? 'null (Direct Human)' : 'null（人类直接执行）')}
                        </MetadataListItem>
                        <MetadataListItem label="decided_by_sub">
                          {activeDetail.decidedBySub || '—'}
                        </MetadataListItem>
                        <MetadataListItem label="approval_id">
                          {activeDetail.approvalId || '—'}
                        </MetadataListItem>
                        <MetadataListItem label="workspace_id">
                          {activeDetail.workspaceId || '—'}
                        </MetadataListItem>
                        <MetadataListItem label="target_id">
                          {activeDetail.targetId || '—'}
                        </MetadataListItem>
                        <MetadataListItem label="request_id">
                          {activeDetail.requestId}
                        </MetadataListItem>
                        <MetadataListItem label="trace_id">
                          {activeDetail.traceId}
                        </MetadataListItem>
                        <MetadataListItem label="created_at">
                          {activeDetail.createdAt}
                        </MetadataListItem>
                      </MetadataList>
                    </VStack>
                  </Section>

                  {/* RFC 8693 act_chain_json when present */}
                  {activeDetail.actChainJson != null && (
                    <VStack gap={1.5} width="100%">
                      <Text type="label" weight="semibold">
                        {isEn ? 'Delegation Chain (act_chain_json)' : '代理委托链（act_chain_json）'}
                      </Text>
                      <pre className="bb-m3-code-pre">
                        {JSON.stringify(activeDetail.actChainJson, null, 2)}
                      </pre>
                    </VStack>
                  )}

                  {/* Structured Field Diffs */}
                  <VStack gap={2} width="100%">
                    <Text type="label" weight="semibold">
                      {isEn
                        ? `Structured Field Diffs (${detailDiffs.length})`
                        : `字段级结构化差异（${detailDiffs.length} 项）`}
                    </Text>
                    {detailDiffs.length === 0 ? (
                      <Section variant="muted" padding={3} width="100%">
                        <Text type="supporting" color="secondary">
                          {isEn
                            ? 'No field-level diff entries attached to this event.'
                            : '该审计事件未附带字段级差异明细。'}
                        </Text>
                      </Section>
                    ) : (
                      <Section variant="section" padding={0} width="100%">
                        <Table<AuditFieldDiffRow>
                          data={detailDiffs.map((fd, idx) => ({
                            ...fd,
                            id: `${fd.field}-${idx}`,
                            index: idx + 1,
                          }))}
                          idKey="id"
                          density="compact"
                          dividers="rows"
                          columns={[
                            {
                              key: 'field',
                              header: isEn ? 'Field' : '字段',
                              width: proportional(1.0, { minWidth: 130 }),
                              renderCell: row => (
                                <VStack gap={0.5}>
                                  <Text type="body" weight="semibold">
                                    {row.field}
                                  </Text>
                                  <Text type="code" color="secondary">
                                    {`#${row.index}`}
                                  </Text>
                                </VStack>
                              ),
                            },
                            {
                              key: 'before',
                              header: isEn ? 'Before' : '变更前 (Before)',
                              width: proportional(1.2, { minWidth: 140 }),
                              renderCell: row => (
                                <Text type="code" color="secondary">
                                  {row.before ?? '—'}
                                </Text>
                              ),
                            },
                            {
                              key: 'after',
                              header: isEn ? 'After' : '变更后 (After)',
                              width: proportional(1.4, { minWidth: 160 }),
                              renderCell: row => (
                                <VStack gap={1}>
                                  <Text type="code" weight="semibold">
                                    {row.after ?? '—'}
                                  </Text>
                                  {row.extra && (
                                    <pre className="bb-m3-code-pre">{row.extra}</pre>
                                  )}
                                </VStack>
                              ),
                            },
                          ]}
                        />
                      </Section>
                    )}
                  </VStack>
                </VStack>
              </LayoutContent>
            }
          />
        )}
      </Drawer>
    </>
  );
}

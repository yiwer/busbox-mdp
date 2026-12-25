import { NetworkRules } from '../components/NetworkRules';
import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { Divider } from '@astryxdesign/core/Divider';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Icon } from '@astryxdesign/core/Icon';
import { HStack, Layout, LayoutContent, StackItem, VStack } from '@astryxdesign/core/Layout';
import { List, ListItem } from '@astryxdesign/core/List';
import { MultiSelector } from '@astryxdesign/core/MultiSelector';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Selector } from '@astryxdesign/core/Selector';
import { StatusDot } from '@astryxdesign/core/StatusDot';
import { Table, pixel, proportional } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import { Token } from '@astryxdesign/core/Token';
import {
  ArrowDownTrayIcon,
  ArrowsRightLeftIcon,
  ArrowUpTrayIcon,
  MapIcon,
  PauseCircleIcon,
  PencilSquareIcon,
  PlayCircleIcon,
  PlusIcon,
  TableCellsIcon,
  TrashIcon,
} from '@heroicons/react/24/outline';
import { useApiClient, useSession } from '../api/ApiContext';
import { formatApiProblemMessage, type FormattedProblem } from '../api/errors';
import type {
  BusCompanyRecord,
  CapacityRecalculationReport,
  CodeTableEntry,
  LineDetailItem,
  LineListItem,
  LineListResponse,
  OperatingStatus,
  RegionTreeResponse,
  DisplayRules,
} from '../api/types';
import { DataIoImportDialog } from '../components/DataIoImportDialog';
import {
  ActiveFilterChips,
  FilterPopoverButton,
  FilterSearchInput,
  type ActiveFilterChip,
} from '../components/FilterToolbar';
import { FolioPageHeader } from '../components/FolioPrimitives';
import { FormField } from '../components/FormField';
import { PatternColorDot } from '../components/PatternColorDot';
import { RegionCascaderFilter } from '../components/RegionCascaderFilter';
import { RoutePolylineMap } from '../components/RoutePolylineMap';
import { useDataExport } from '../components/useDataExport';
import { buildLinesExportFilters } from '../domain/dataIoHelpers';
import {
  formatFareSummary,
  resolveLinePatternColors,
} from '../domain/lineHelpers';
import {
  describeRegionSelection,
  indexRegions,
  partitionRegionIdsByLevel,
} from '../domain/regionHierarchy';
import { lookupCodeTableLabel } from '../domain/stopHelpers';
import {
  buildCodeTableOptions,
  getMonolingualLabel,
  type AppLocale,
} from '../i18n/locale';
import {
  joinCsvParam,
  splitCsvParam,
  type LineStatusFilter,
  type LinesSearchParams,
  type LinesViewMode,
} from '../router/searchParams';
import { invalidateFromDataChanged } from '../state/invalidation';
import { businessQueryKey, targetIdToTrack } from '../state/queryKeys';
import { useUiStore } from '../state/uiStore';

interface LineTableRow extends Record<string, unknown> {
  id: string;
  line: LineListItem;
}

function formatCapacityBanner(
  report: CapacityRecalculationReport,
  locale: AppLocale,
): { status: 'warning' | 'info'; title: string; description: string } {
  const isEn = locale === 'en-US';
  if (report.overCapacityBoardCount > 0) {
    const names = report.boards
      .filter(b => b.isOverCapacity)
      .slice(0, 4)
      .map(b => `${b.stopName} #${b.boardNum} (${b.runningPlacementCount}/${b.capacitySlots})`)
      .join(isEn ? ', ' : '、');
    return {
      status: 'warning',
      title: isEn
        ? `Resumed with ${report.overCapacityBoardCount} over-capacity board(s) — M4 lock blocked`
        : `已恢复运营，${report.overCapacityBoardCount} 块站牌超容待整治（阻断制版锁批）`,
      description: isEn
        ? `Operational status preserved. Remediate boards in M2 before locking M4 batches: ${names}`
        : `已保留恢复运营状态，请前往 M2 调整超容牌面后方可制版：${names}`,
    };
  }
  return {
    status: 'info',
    title: isEn
      ? `Resumed — ${report.affectedBoardCount} board(s) re-evaluated within capacity`
      : `已恢复运营，已复算 ${report.affectedBoardCount} 块相关站牌容量（均未超容）`,
    description: '',
  };
}

export function LinesPage(props: {
  locale: AppLocale;
  search: LinesSearchParams;
  onUpdateSearch: (patch: Partial<LinesSearchParams>) => void;
  onOpenNewLine: () => void;
  onOpenEditLine: (lineId: string, patternId?: string) => void;
}) {
  return (
    <NetworkRules source="m1_line" locale={props.locale}>
      {rules => <LinesPageContent {...props} rules={rules} />}
    </NetworkRules>
  );
}

function LinesPageContent({
  rules,
  locale,
  search,
  onUpdateSearch,
  onOpenNewLine,
  onOpenEditLine,
}: Parameters<typeof LinesPage>[0] & { rules: DisplayRules['m1_line'] }) {
  const isEn = locale === 'en-US';
  const api = useApiClient();
  const queryClient = useQueryClient();
  const { session } = useSession();
  const themeMode = useUiStore(s => s.themeMode);

  const trackRef = useMemo(() => targetIdToTrack(search.track), [search.track]);
  const canWrite = session.permissions.includes('busbox.line.write');

  const [pendingDeleteLine, setPendingDeleteLine] = useState<LineListItem | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [actionError, setActionError] = useState<FormattedProblem | null>(null);
  const [actionNotice, setActionNotice] = useState<{
    status: 'info' | 'warning';
    title: string;
    description?: string;
  } | null>(null);
  const [selectedRouteStopId, setSelectedRouteStopId] = useState<string | undefined>(undefined);

  const linesExport = useDataExport({
    locale,
    onSuccess: result => {
      setActionError(null);
      setActionNotice({
        status: 'info',
        title: isEn
          ? `Export ready: ${result.fileName} (${result.rowCount} rows)`
          : `导出已就绪：${result.fileName}（共 ${result.rowCount} 行）`,
        description: isEn
          ? `Presigned CAS download triggered (expires in ${result.expiresInSecs}s).`
          : `已触发临时签名链接下载（有效期 ${result.expiresInSecs} 秒）。`,
      });
    },
    onError: problem => {
      setActionError(problem);
    },
  });

  const cityIds = useMemo(() => splitCsvParam(search.cityIds), [search.cityIds]);
  const districtIds = useMemo(() => splitCsvParam(search.districtIds), [search.districtIds]);
  const streetIds = useMemo(() => splitCsvParam(search.streetIds), [search.streetIds]);
  const selectedRegionIds = useMemo(
    () => [...cityIds, ...districtIds, ...streetIds],
    [cityIds, districtIds, streetIds],
  );
  const companyIds = useMemo(() => splitCsvParam(search.companyIds), [search.companyIds]);
  const lineTypeCodes = useMemo(() => splitCsvParam(search.lineTypeCodes), [search.lineTypeCodes]);
  const fareSystemCodes = useMemo(
    () => splitCsvParam(search.fareSystemCodes),
    [search.fareSystemCodes],
  );

  // Reference metadata (tenant-global Live track)

  const regionsQuery = useQuery<RegionTreeResponse>({
    queryKey: businessQueryKey(session.tenantId, { kind: 'live' }, 'regions', {
      includeDisabled: true,
    }),
    queryFn: async ({ signal }) => (await api.getRegionTree({ includeDisabled: true }, signal)).data,
    staleTime: 60_000,
    retry: false,
  });

  const companiesQuery = useQuery<BusCompanyRecord[]>({
    queryKey: businessQueryKey(session.tenantId, { kind: 'live' }, 'bus_companies', {
      scope: 'all',
    }),
    queryFn: async ({ signal }) => (await api.listCompanies({}, signal)).data.items,
    staleTime: 60_000,
    retry: false,
  });

  const codeTablesQuery = useQuery<CodeTableEntry[]>({
    queryKey: businessQueryKey(session.tenantId, { kind: 'live' }, 'code_tables', {
      scope: 'all',
    }),
    queryFn: async ({ signal }) => (await api.listCodeTables({}, signal)).data.items,
    staleTime: 60_000,
    retry: false,
  });

  const { directionMode } = rules;
  const regions = useMemo(() => regionsQuery.data?.items ?? [], [regionsQuery.data?.items]);
  const companies = useMemo(() => companiesQuery.data ?? [], [companiesQuery.data]);
  const codeTables = useMemo(() => codeTablesQuery.data ?? [], [codeTablesQuery.data]);
  const regionIndex = useMemo(() => indexRegions(regions, locale), [regions, locale]);
  const companyMap = useMemo(() => new Map(companies.map(c => [c.id, c])), [companies]);

  const companyOptions = useMemo(
    () =>
      companies.map(c => ({
        value: c.id,
        label: getMonolingualLabel(c.labels, locale, c.name),
      })),
    [companies, locale],
  );

  const lineTypeOptions = useMemo(
    () =>
      buildCodeTableOptions(
        codeTables.filter(c => c.category === 'line_type'),
        locale,
        { includeDisabled: true },
      ),
    [codeTables, locale],
  );

  const fareSystemOptions = useMemo(
    () =>
      buildCodeTableOptions(
        codeTables.filter(c => c.category === 'fare_system'),
        locale,
        { includeDisabled: true },
      ),
    [codeTables, locale],
  );

  // Track-isolated lines list query
  const listParams = useMemo(
    () => ({
      kind: 'ledger',
      q: search.q,
      cityIds: search.cityIds,
      districtIds: search.districtIds,
      streetIds: search.streetIds,
      companyIds: search.companyIds,
      lineTypeCodes: search.lineTypeCodes,
      fareSystemCodes: search.fareSystemCodes,
      status: search.status,
    }),
    [
      search.q,
      search.cityIds,
      search.districtIds,
      search.streetIds,
      search.companyIds,
      search.lineTypeCodes,
      search.fareSystemCodes,
      search.status,
    ],
  );

  const linesQuery = useQuery<LineListResponse>({
    queryKey: businessQueryKey(session.tenantId, trackRef, 'lines', listParams),
    queryFn: async ({ signal }) => {
      const res = await api.listLines(
        {
          track: trackRef,
          q: search.q || undefined,
          cityIds,
          districtIds,
          streetIds,
          companyIds,
          lineTypeCodes,
          fareSystemCodes,
          status: search.status === 'all' ? undefined : search.status,
          limit: 100,
        },
        signal,
      );
      return res.data;
    },
    retry: false,
  });

  const items = useMemo(() => linesQuery.data?.items ?? [], [linesQuery.data?.items]);
  const totalCount = linesQuery.data?.totalCount ?? items.length;

  const selectedLine = useMemo(() => {
    if (search.selectedId) {
      const found = items.find(l => l.id === search.selectedId);
      if (found) return found;
    }
    return items[0] ?? null;
  }, [items, search.selectedId]);

  // Fetch hydrated detail (stops & coords) for the selected line in Map+Ledger view
  const selectedLineDetailQuery = useQuery<LineDetailItem>({
    queryKey: businessQueryKey(session.tenantId, trackRef, 'lines', {
      kind: 'detail',
      lineId: selectedLine?.id ?? '',
    }),
    queryFn: async ({ signal }) => {
      const res = await api.getLineDetail(selectedLine!.id, trackRef, signal);
      return res.data.item;
    },
    enabled: Boolean(selectedLine?.id) && search.view === 'map',
    retry: false,
  });

  const detailPatterns = useMemo(
    () => selectedLineDetailQuery.data?.patterns ?? [],
    [selectedLineDetailQuery.data?.patterns],
  );
  const patternColorMap = useMemo(
    () => resolveLinePatternColors(detailPatterns),
    [detailPatterns],
  );

  const activePattern = useMemo(() => {
    if (detailPatterns.length === 0) return null;
    if (search.patternId) {
      const hit = detailPatterns.find(p => p.id === search.patternId);
      if (hit) return hit;
    }
    return detailPatterns.find(p => p.isPrimary) ?? detailPatterns[0];
  }, [detailPatterns, search.patternId]);

  // Mutations with selective meta.dataChanged invalidation
  const statusMutation = useMutation({
    mutationFn: async (vars: { line: LineListItem; nextStatus: OperatingStatus }) => {
      return api.setLineStatus(vars.line.id, {
        track: trackRef,
        baseRev: vars.line.rev,
        status: vars.nextStatus,
      });
    },
    onSuccess: async res => {
      setActionError(null);
      await invalidateFromDataChanged(queryClient, session.tenantId, res.meta.dataChanged);
      const cap = res.data.capacityRecalculation;
      if (cap && cap.triggered) {
        setActionNotice(formatCapacityBanner(cap, locale));
      } else {
        setActionNotice({
          status: 'info',
          title:
            res.data.item.status === 'suspended'
              ? isEn
                ? `Suspended line ${res.data.item.name}`
                : `已停运线路「${res.data.item.name}」`
              : isEn
                ? `Resumed line ${res.data.item.name}`
                : `已恢复线路「${res.data.item.name}」运营`,
        });
      }
    },
    onError: err => {
      setActionNotice(null);
      setActionError(formatApiProblemMessage(err, locale));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (line: LineListItem) => {
      return api.deleteLine(line.id, trackRef, line.rev);
    },
    onSuccess: async (res, line) => {
      setPendingDeleteLine(null);
      setActionError(null);
      setActionNotice({
        status: 'info',
        title: isEn ? `Deleted line ${line.name}` : `已删除线路「${line.name}」`,
      });
      if (search.selectedId === line.id) {
        onUpdateSearch({ selectedId: '', patternId: '' });
      }
      await invalidateFromDataChanged(queryClient, session.tenantId, res.meta.dataChanged);
    },
    onError: err => {
      setPendingDeleteLine(null);
      setActionNotice(null);
      setActionError(formatApiProblemMessage(err, locale));
    },
  });

  const handleRegionChange = (nextIds: string[]) => {
    const parted = partitionRegionIdsByLevel(nextIds, regionIndex);
    onUpdateSearch({
      cityIds: joinCsvParam(parted.cityIds),
      districtIds: joinCsvParam(parted.districtIds),
      streetIds: joinCsvParam(parted.streetIds),
    });
  };

  const handleClearAllFilters = () => {
    onUpdateSearch({
      q: '',
      cityIds: '',
      districtIds: '',
      streetIds: '',
      companyIds: '',
      lineTypeCodes: '',
      fareSystemCodes: '',
      status: 'all',
    });
  };

  const regionChips = useMemo(
    () => describeRegionSelection(selectedRegionIds, regionIndex, locale),
    [selectedRegionIds, regionIndex, locale],
  );

  const activeFilterChips = useMemo<ActiveFilterChip[]>(() => {
    const chips: ActiveFilterChip[] = [];
    if (search.q.trim()) {
      chips.push({
        key: 'q',
        group: isEn ? 'Keyword' : '关键词',
        label: search.q.trim(),
        onRemove: () => onUpdateSearch({ q: '' }),
      });
    }
    for (const rc of regionChips) {
      chips.push({
        key: `region-${rc.id}`,
        group: isEn ? 'Region' : '区划',
        label: rc.shortLabel,
        description: rc.fullPath,
        color: 'blue',
        onRemove: () => handleRegionChange(selectedRegionIds.filter(id => id !== rc.id)),
      });
    }
    for (const cid of companyIds) {
      const comp = companyMap.get(cid);
      chips.push({
        key: `comp-${cid}`,
        group: isEn ? 'Company' : '公交公司',
        label: comp ? getMonolingualLabel(comp.labels, locale, comp.name) : cid,
        color: 'teal',
        onRemove: () =>
          onUpdateSearch({ companyIds: joinCsvParam(companyIds.filter(id => id !== cid)) }),
      });
    }
    for (const lt of lineTypeCodes) {
      chips.push({
        key: `lt-${lt}`,
        group: isEn ? 'Line Type' : '线路类型',
        label: lookupCodeTableLabel(codeTables, 'line_type', lt, locale) || lt,
        color: 'purple',
        onRemove: () =>
          onUpdateSearch({ lineTypeCodes: joinCsvParam(lineTypeCodes.filter(c => c !== lt)) }),
      });
    }
    for (const fs of fareSystemCodes) {
      chips.push({
        key: `fs-${fs}`,
        group: isEn ? 'Fare' : '票制',
        label: lookupCodeTableLabel(codeTables, 'fare_system', fs, locale) || fs,
        color: 'orange',
        onRemove: () =>
          onUpdateSearch({
            fareSystemCodes: joinCsvParam(fareSystemCodes.filter(c => c !== fs)),
          }),
      });
    }
    if (search.status !== 'all') {
      chips.push({
        key: 'status',
        group: isEn ? 'Status' : '运营状态',
        label:
          search.status === 'running'
            ? isEn
              ? 'Running'
              : '运营中'
            : isEn
              ? 'Suspended'
              : '已停运',
        color: search.status === 'running' ? 'green' : 'yellow',
        onRemove: () => onUpdateSearch({ status: 'all' }),
      });
    }
    return chips;
  }, [
    search.q,
    search.status,
    regionChips,
    selectedRegionIds,
    companyIds,
    companyMap,
    lineTypeCodes,
    fareSystemCodes,
    codeTables,
    locale,
    isEn,
    onUpdateSearch,
  ]);

  const secondaryFilterCount =
    companyIds.length + lineTypeCodes.length + fareSystemCodes.length;

  const tableRows = useMemo<LineTableRow[]>(
    () => items.map(line => ({ id: line.id, line })),
    [items],
  );

  const renderCompanyLabel = (companyId: string | null) => {
    if (!companyId) return isEn ? 'Unassigned' : '未归属';
    const comp = companyMap.get(companyId);
    return comp ? getMonolingualLabel(comp.labels, locale, comp.name) : companyId;
  };

  const renderLineStatusToken = (status: string) =>
    status === 'suspended' ? (
      <Token size="sm" color="yellow" label={isEn ? 'Suspended' : '已停运'} />
    ) : (
      <Token size="sm" color="green" label={isEn ? 'Running' : '运营中'} />
    );

  const unifiedFilterBar = (
    <VStack gap={2} width="100%">
      <HStack gap={2} vAlign="center" wrap="wrap" width="100%">
        <StackItem size="fill" style={{ minWidth: '14rem', maxWidth: '22rem' }}>
          <FilterSearchInput
            label={isEn ? 'Search lines' : '检索线路名称或内部编号'}
            placeholder={
              isEn ? 'Search line name or manage code (NFKC)…' : '搜索线路名或管理编号（全半角兼容）…'
            }
            value={search.q}
            onChange={q => onUpdateSearch({ q })}
          />
        </StackItem>

        <RegionCascaderFilter
          regions={regions}
          value={selectedRegionIds}
          onChange={handleRegionChange}
          locale={locale}
          label={isEn ? 'Passing Regions' : '经过行政区划'}
          placeholder={isEn ? 'Passing regions' : '经过行政区划'}
        />

        <Selector
          label={isEn ? 'Operating Status' : '运营状态'}
          isLabelHidden
          size="sm"
          width={128}
          value={search.status}
          onChange={val =>
            onUpdateSearch({
              status: val === 'running' || val === 'suspended' ? (val as LineStatusFilter) : 'all',
            })
          }
          options={[
            { value: 'all', label: isEn ? 'All status' : '全部状态' },
            { value: 'running', label: isEn ? 'Running' : '运营中' },
            { value: 'suspended', label: isEn ? 'Suspended' : '已停运' },
          ]}
        />

        <FilterPopoverButton
          locale={locale}
          label={isEn ? 'More Filters' : '属性筛选'}
          title={isEn ? 'Company / Line Type / Fare' : '公交公司 / 线路类型 / 票制'}
          activeCount={secondaryFilterCount}
          onClear={() =>
            onUpdateSearch({ companyIds: '', lineTypeCodes: '', fareSystemCodes: '' })
          }
          width={340}
        >
          {() => (
            <VStack gap={3} width="100%">
              <FormField label={isEn ? 'Bus Company' : '公交公司'}>
                <MultiSelector
                  label={isEn ? 'Bus Company' : '公交公司'}
                  isLabelHidden
                  size="sm"
                  width="100%"
                  hasClear
                  triggerDisplay="labels"
                  placeholder={isEn ? 'All companies' : '全部公交公司'}
                  value={companyIds}
                  onChange={vals => onUpdateSearch({ companyIds: joinCsvParam(vals) })}
                  options={companyOptions}
                />
              </FormField>
              <FormField label={isEn ? 'Line Type' : '线路类型'}>
                <MultiSelector
                  label={isEn ? 'Line Type' : '线路类型'}
                  isLabelHidden
                  size="sm"
                  width="100%"
                  hasClear
                  triggerDisplay="labels"
                  placeholder={isEn ? 'All line types' : '全部线路类型'}
                  value={lineTypeCodes}
                  onChange={vals => onUpdateSearch({ lineTypeCodes: joinCsvParam(vals) })}
                  options={lineTypeOptions}
                />
              </FormField>
              <FormField label={isEn ? 'Fare System' : '票制'}>
                <MultiSelector
                  label={isEn ? 'Fare System' : '票制'}
                  isLabelHidden
                  size="sm"
                  width="100%"
                  hasClear
                  triggerDisplay="labels"
                  placeholder={isEn ? 'All fare systems' : '全部票制'}
                  value={fareSystemCodes}
                  onChange={vals => onUpdateSearch({ fareSystemCodes: joinCsvParam(vals) })}
                  options={fareSystemOptions}
                />
              </FormField>
            </VStack>
          )}
        </FilterPopoverButton>

        <StackItem size="static">
          <SegmentedControl
            label={isEn ? 'View mode' : '视图模式'}
            size="sm"
            value={search.view}
            onChange={val =>
              onUpdateSearch({ view: val === 'table' ? ('table' as LinesViewMode) : 'map' })
            }
          >
            <SegmentedControlItem
              value="map"
              label={isEn ? 'Map' : '地图'}
              icon={<Icon icon={MapIcon} size="sm" />}
            />
            <SegmentedControlItem
              value="table"
              label={isEn ? 'Ledger' : '台账'}
              icon={<Icon icon={TableCellsIcon} size="sm" />}
            />
          </SegmentedControl>
        </StackItem>
      </HStack>

      <ActiveFilterChips
        locale={locale}
        chips={activeFilterChips}
        onClearAll={handleClearAllFilters}
        summaryText={isEn ? `${totalCount} lines` : `共 ${totalCount} 条线路`}
      />
    </VStack>
  );

  const feedbackBanners = (
    <>
      {actionError && (
        <Banner
          status="error"
          title={actionError.title}
          description={
            actionError.referenceItems && actionError.referenceItems.length > 0
              ? `${actionError.description} · ${actionError.referenceItems.join('；')}`
              : actionError.description
          }
          onDismiss={() => setActionError(null)}
        />
      )}
      {actionNotice && (
        <Banner
          status={actionNotice.status}
          title={actionNotice.title}
          description={actionNotice.description}
          onDismiss={() => setActionNotice(null)}
        />
      )}
    </>
  );

  return (
    <Layout
      height="fill"
      header={
        <FolioPageHeader
          icon={ArrowsRightLeftIcon}
          tone="teal"
          title={isEn ? 'Lines & Route Patterns' : '线路与走向管理'}
          subtitle={
            isEn
              ? 'Manage transit lines, 1..N route patterns, structured fares, and operating status.'
              : '地图与台账双形态管理线路多走向、结构化票价及整线/走向二级停运状态。'
          }
          badges={
            <Token
              size="sm"
              color="teal"
              label={isEn ? `${totalCount} lines` : `共 ${totalCount} 条`}
            />
          }
          actions={
            <HStack gap={2} vAlign="center">
              <Button
                label={isEn ? 'Export Summary CSV' : '导出线路汇总 CSV'}
                size="sm"
                variant="secondary"
                icon={<Icon icon={ArrowDownTrayIcon} size="sm" />}
                isLoading={linesExport.isExporting}
                onClick={() =>
                  linesExport.exportData({
                    dataset: 'lines',
                    format: 'csv',
                    track: trackRef,
                    scope: 'summary',
                    filters: buildLinesExportFilters({
                      q: search.q,
                      companyIds,
                      lineTypeCodes,
                      fareSystemCodes,
                      status: search.status,
                      cityIds,
                      districtIds,
                      streetIds,
                    }),
                  })
                }
              />
              {canWrite && (
                <Button
                  label={isEn ? 'Batch Import' : '批量导入'}
                  size="sm"
                  variant="secondary"
                  icon={<Icon icon={ArrowUpTrayIcon} size="sm" />}
                  onClick={() => setImportOpen(true)}
                />
              )}
              {canWrite && (
                <Button
                  label={isEn ? 'New Line' : '新增线路'}
                  size="sm"
                  variant="primary"
                  icon={<Icon icon={PlusIcon} size="sm" />}
                  onClick={onOpenNewLine}
                />
              )}
            </HStack>
          }
          bottom={
            <VStack gap={2} width="100%">
              {unifiedFilterBar}
              {feedbackBanners}
            </VStack>
          }
        />
      }
      content={
        <LayoutContent padding={0}>
          {search.view === 'table' ? (
            <VStack gap={3} padding={4} width="100%" height="100%">
              {items.length === 0 ? (
                <EmptyState
                  icon={<Icon icon={ArrowsRightLeftIcon} size="lg" />}
                  title={isEn ? 'No matching lines' : '暂无符合条件的线路'}
                  description={
                    isEn
                      ? 'Adjust filters or create a new transit line.'
                      : '可调整筛选条件或点击右上角「新增线路」录入。'
                  }
                />
              ) : (
                <Table<LineTableRow>
                  data={tableRows}
                  idKey="id"
                  density="balanced"
                  hasHover
                  columns={[
                    {
                      key: 'name',
                      header: isEn ? 'Line / Code' : '线路 / 管理编号',
                      width: proportional(1.4, { minWidth: 140 }),
                      renderCell: row => (
                        <VStack gap={0.5}>
                          <Text type="label" weight="semibold">
                            {row.line.name}
                          </Text>
                          <Text type="supporting" color="secondary" hasTabularNumbers>
                            {row.line.lineNumber}
                          </Text>
                        </VStack>
                      ),
                    },
                    {
                      key: 'company',
                      header: isEn ? 'Company' : '公交公司',
                      width: proportional(1.2, { minWidth: 120 }),
                      renderCell: row => (
                        <Text type="body" maxLines={1}>
                          {renderCompanyLabel(row.line.companyId)}
                        </Text>
                      ),
                    },
                    {
                      key: 'typeFare',
                      header: isEn ? 'Type & Fare' : '类型与票价',
                      width: proportional(1.6, { minWidth: 150 }),
                      renderCell: row => {
                        const typeLabel = lookupCodeTableLabel(
                          codeTables,
                          'line_type',
                          row.line.lineTypeCode,
                          locale,
                        );
                        const fareSummary = formatFareSummary(
                          row.line.fareSystemCode,
                          row.line.fareMin,
                          row.line.fareMax,
                          codeTables,
                          locale,
                        );
                        return (
                          <VStack gap={0.5}>
                            {typeLabel && <Text type="supporting" color="secondary">{typeLabel}</Text>}
                            <Text type="body">{fareSummary}</Text>
                          </VStack>
                        );
                      },
                    },
                    {
                      key: 'patterns',
                      header: isEn ? 'Patterns' : '运行走向',
                      width: proportional(1.8, { minWidth: 160 }),
                      renderCell: row => (
                        <HStack gap={1} wrap="wrap" vAlign="center">
                          {row.line.patterns.map(pat => (
                            <Token
                              key={pat.id}
                              size="sm"
                              color={pat.effectiveStatus === 'suspended' ? 'yellow' : 'blue'}
                              label={`${pat.name} (${pat.stopCount})`}
                            />
                          ))}
                        </HStack>
                      ),
                    },
                    {
                      key: 'status',
                      header: isEn ? 'Status' : '状态',
                      width: pixel(104),
                      renderCell: row => renderLineStatusToken(row.line.status),
                    },
                    {
                      key: 'actions',
                      header: isEn ? 'Actions' : '操作',
                      width: pixel(330),
                      align: 'end',
                      renderCell: row => {
                        const isSuspended = row.line.status === 'suspended';
                        return (
                          <HStack gap={1} vAlign="center" hAlign="end" wrap="nowrap">
                            <Button
                              label={isEn ? 'Edit' : '编辑'}
                              size="sm"
                              variant="secondary"
                              icon={<Icon icon={PencilSquareIcon} size="sm" />}
                              onClick={() => onOpenEditLine(row.line.id)}
                            />
                            <Button
                              label={isEn ? 'Export Stops' : '导出停靠站'}
                              size="sm"
                              variant="ghost"
                              icon={<Icon icon={ArrowDownTrayIcon} size="sm" />}
                              isDisabled={linesExport.isExporting}
                              onClick={() =>
                                linesExport.exportData({
                                  dataset: 'lines',
                                  format: 'csv',
                                  track: trackRef,
                                  scope: 'pattern_stops',
                                  filters: { lineId: row.line.id },
                                })
                              }
                            />
                            {canWrite && (
                              <Button
                                label={
                                  isSuspended
                                    ? isEn
                                      ? 'Resume'
                                      : '恢复运营'
                                    : isEn
                                      ? 'Suspend'
                                      : '停运'
                                }
                                size="sm"
                                variant="ghost"
                                icon={
                                  <Icon
                                    icon={isSuspended ? PlayCircleIcon : PauseCircleIcon}
                                    size="sm"
                                  />
                                }
                                onClick={() =>
                                  statusMutation.mutate({
                                    line: row.line,
                                    nextStatus: isSuspended ? 'running' : 'suspended',
                                  })
                                }
                              />
                            )}
                            {canWrite && (
                              <Button
                                label={isEn ? 'Delete' : '删除'}
                                size="sm"
                                variant="ghost"
                                icon={<Icon icon={TrashIcon} size="sm" />}
                                onClick={() => setPendingDeleteLine(row.line)}
                              />
                            )}
                          </HStack>
                        );
                      },
                    },
                  ]}
                />
              )}
            </VStack>
          ) : (
            <HStack gap={0} className="bb-stops-split" width="100%" height="100%" vAlign="stretch">
              {/* Left Map Canvas showing active line's active & sibling patterns */}
              <VStack gap={0} className="bb-stops-stage" height="100%">
                <RoutePolylineMap
                  pattern={activePattern}
                  patterns={detailPatterns}
                  directionMode={directionMode}
                  codeTables={codeTables}
                  locale={locale}
                  themeMode={themeMode}
                  selectedRouteStopId={selectedRouteStopId}
                  onSelectRouteStop={setSelectedRouteStopId}
                  onSelectPattern={pid => {
                    setSelectedRouteStopId(undefined);
                    onUpdateSearch({ patternId: pid });
                  }}
                  topStartOverlay={
                    selectedLine ? (
                      <HStack gap={2} vAlign="center" wrap="wrap">
                        <Text type="label" weight="semibold">
                          {selectedLine.name}
                        </Text>
                        {detailPatterns.map(pat => {
                          const isCur = activePattern?.id === pat.id;
                          const color = patternColorMap.get(pat.id) ?? 'var(--color-info)';
                          return (
                            <Button
                              key={pat.id}
                              size="sm"
                              variant={isCur ? 'secondary' : 'ghost'}
                              label={`${pat.name} (${pat.stops.length})`}
                              icon={<PatternColorDot color={color} active={isCur} />}
                              onClick={() => {
                                setSelectedRouteStopId(undefined);
                                onUpdateSearch({ patternId: pat.id });
                              }}
                            />
                          );
                        })}
                      </HStack>
                    ) : undefined
                  }
                />
              </VStack>

              {/* Right Compact Lines Ledger */}
              <VStack gap={0} className="bb-stops-ledger-pane" height="100%">
                <VStack gap={0} className="bb-stops-ledger-scroll" width="100%" style={{ flex: '1 1 auto' }}>
                  {items.length === 0 ? (
                    <VStack padding={6} hAlign="center" width="100%">
                      <EmptyState
                        icon={<Icon icon={ArrowsRightLeftIcon} size="md" />}
                        title={isEn ? 'No matching lines' : '暂无匹配线路'}
                      />
                    </VStack>
                  ) : (
                    <List>
                      {items.map(line => {
                        const isSelected = selectedLine?.id === line.id;
                        const fareText = formatFareSummary(
                          line.fareSystemCode,
                          line.fareMin,
                          line.fareMax,
                          codeTables,
                          locale,
                        );
                        return (
                          <ListItem
                            key={line.id}
                            isSelected={isSelected}
                            label={
                              <HStack gap={1.5} vAlign="center">
                                <StatusDot
                                  variant={line.status === 'suspended' ? 'warning' : 'success'}
                                  label={line.status}
                                />
                                <Text type="body" weight="medium">
                                  {line.name}
                                </Text>
                              </HStack>
                            }
                            description={`${line.lineNumber} · ${renderCompanyLabel(line.companyId)} · ${fareText}`}
                            endContent={
                              <Token
                                size="sm"
                                color="gray"
                                label={
                                  isEn ? `${line.patternCount} pat` : `${line.patternCount} 走向`
                                }
                              />
                            }
                            onClick={() => {
                              setSelectedRouteStopId(undefined);
                              onUpdateSearch({ selectedId: line.id, patternId: '' });
                            }}
                          />
                        );
                      })}
                    </List>
                  )}
                </VStack>

                {selectedLine && (
                  <>
                    <Divider />
                    <VStack gap={2} padding={3} width="100%">
                      <HStack hAlign="between" vAlign="center" gap={2} width="100%">
                        <VStack gap={0.5}>
                          <HStack gap={2} vAlign="center">
                            <Text type="label" weight="semibold">
                              {selectedLine.name}
                            </Text>
                            {renderLineStatusToken(selectedLine.status)}
                          </HStack>
                          <Text type="supporting" color="secondary">
                            {formatFareSummary(
                              selectedLine.fareSystemCode,
                              selectedLine.fareMin,
                              selectedLine.fareMax,
                              codeTables,
                              locale,
                            )}
                            {' · '}
                            {renderCompanyLabel(selectedLine.companyId)}
                          </Text>
                        </VStack>
                      </HStack>

                      <HStack gap={2} vAlign="center" wrap="wrap" width="100%">
                        <Button
                          label={isEn ? 'Edit Line' : '编辑线路与走向'}
                          size="sm"
                          variant="primary"
                          icon={<Icon icon={PencilSquareIcon} size="sm" />}
                          onClick={() => onOpenEditLine(selectedLine.id, activePattern?.id)}
                        />
                        <Button
                          label={isEn ? 'Export Stops' : '导出停靠站'}
                          size="sm"
                          variant="secondary"
                          icon={<Icon icon={ArrowDownTrayIcon} size="sm" />}
                          isDisabled={linesExport.isExporting}
                          onClick={() =>
                            linesExport.exportData({
                              dataset: 'lines',
                              format: 'csv',
                              track: trackRef,
                              scope: 'pattern_stops',
                              filters: activePattern
                                ? { lineId: selectedLine.id, patternId: activePattern.id }
                                : { lineId: selectedLine.id },
                            })
                          }
                        />
                        {canWrite && (
                          <Button
                            label={
                              selectedLine.status === 'suspended'
                                ? isEn
                                  ? 'Resume'
                                  : '恢复运营'
                                : isEn
                                  ? 'Suspend'
                                  : '整线停运'
                            }
                            size="sm"
                            variant="secondary"
                            onClick={() =>
                              statusMutation.mutate({
                                line: selectedLine,
                                nextStatus:
                                  selectedLine.status === 'suspended' ? 'running' : 'suspended',
                              })
                            }
                          />
                        )}
                        {canWrite && (
                          <Button
                            label={isEn ? 'Delete' : '删除'}
                            size="sm"
                            variant="ghost"
                            icon={<Icon icon={TrashIcon} size="sm" />}
                            onClick={() => setPendingDeleteLine(selectedLine)}
                          />
                        )}
                      </HStack>
                    </VStack>
                  </>
                )}
              </VStack>
            </HStack>
          )}

          {/* Delete Line Confirmation Dialog */}
          <Dialog
            isOpen={Boolean(pendingDeleteLine)}
            onOpenChange={open => {
              if (!open) setPendingDeleteLine(null);
            }}
          >
            <VStack gap={4} padding={4} width="100%">
              <DialogHeader
                title={isEn ? 'Delete transit line?' : '确认删除该线路？'}
                onOpenChange={open => {
                  if (!open) setPendingDeleteLine(null);
                }}
              />
              <Text type="body">
                {pendingDeleteLine
                  ? isEn
                    ? `Deleting "${pendingDeleteLine.name}" (${pendingDeleteLine.lineNumber}) will remove all of its route patterns if not referenced by M2 signage.`
                    : `删除线路「${pendingDeleteLine.name}」（${pendingDeleteLine.lineNumber}）前，系统将自动校验 M2 站牌排位引用（LINE_IN_USE）。`
                  : ''}
              </Text>
              <HStack hAlign="end" gap={2} width="100%">
                <Button
                  label={isEn ? 'Cancel' : '取消'}
                  size="sm"
                  variant="ghost"
                  onClick={() => setPendingDeleteLine(null)}
                />
                <Button
                  label={isEn ? 'Confirm Delete' : '确认删除'}
                  size="sm"
                  variant="primary"
                  isLoading={deleteMutation.isPending}
                  onClick={() => {
                    if (pendingDeleteLine) deleteMutation.mutate(pendingDeleteLine);
                  }}
                />
              </HStack>
            </VStack>
          </Dialog>

          {importOpen && (
            <DataIoImportDialog
              isOpen
              dataset="lines"
              defaultTrack={search.track}
              locale={locale}
              onClose={() => setImportOpen(false)}
              onCommitted={result => {
                setActionError(null);
                setActionNotice({
                  status: 'info',
                  title: isEn
                    ? `Import committed: +${result.createdCount} created, ${result.updatedCount} updated`
                    : `批量导入已提交：新建 ${result.createdCount} 条，更新 ${result.updatedCount} 条`,
                  description: isEn
                    ? `Committed ${result.entityIds.length} empirical line/pattern record(s).`
                    : `已写入 ${result.entityIds.length} 条实体记录，台账已自动刷新。`,
                });
              }}
            />
          )}
        </LayoutContent>
      }
    />
  );
}

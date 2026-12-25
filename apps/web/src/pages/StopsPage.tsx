import { NetworkRules } from '../components/NetworkRules';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Divider } from '@astryxdesign/core/Divider';
import { Drawer, DrawerHeader } from '@astryxdesign/core/Drawer';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Icon } from '@astryxdesign/core/Icon';
import { IconButton } from '@astryxdesign/core/IconButton';
import { HStack, Layout, LayoutContent, StackItem, VStack } from '@astryxdesign/core/Layout';
import { List, ListItem } from '@astryxdesign/core/List';
import { MetadataList, MetadataListItem } from '@astryxdesign/core/MetadataList';
import { MoreMenu } from '@astryxdesign/core/MoreMenu';
import { MultiSelector } from '@astryxdesign/core/MultiSelector';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Selector } from '@astryxdesign/core/Selector';
import { StatusDot } from '@astryxdesign/core/StatusDot';
import { Table, pixel, proportional } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Token } from '@astryxdesign/core/Token';
import {
  ArrowDownTrayIcon,
  ArrowUpTrayIcon,
  MagnifyingGlassIcon,
  MapIcon,
  MapPinIcon,
  PencilSquareIcon,
  PlusIcon,
  TableCellsIcon,
  TrashIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import { useApiClient, useSession } from '../api/ApiContext';
import { formatApiProblemMessage, type FormattedProblem } from '../api/errors';
import type {
  CodeTableEntry,
  CustomFieldDefRecord,
  RegionTreeResponse,
  StopDetailResponse,
  StopListItem,
  StopListResponse,
  StopViewportResponse,
  DisplayRules,
  ViewportBounds,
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
import { RegionCascaderFilter } from '../components/RegionCascaderFilter';
import { StopMapCanvas, type FocusCoordCommand } from '../components/StopMapCanvas';
import {
  buildStopPassingPatternsMap,
  StopOverviewCard,
  useTrackLineDetailsIndex,
  type StopOverviewCardStop,
  type StopPassingPattern,
} from '../components/StopOverviewCard';
import { useDataExport } from '../components/useDataExport';
import { buildStopsExportFilters } from '../domain/dataIoHelpers';
import {
  describeRegionSelection,
  formatRegionBreadcrumb,
  indexRegions,
  partitionRegionIdsByLevel,
} from '../domain/regionHierarchy';
import {
  formatStopDirectionLabel,
  isValidGcj02Coord,
  lookupCodeTableLabel,
} from '../domain/stopHelpers';
import { boundsContain, bufferViewportBounds, resolveLodTier } from '../domain/stopMapGeometry';
import {
  buildCodeTableOptions,
  getMonolingualLabel,
  type AppLocale,
} from '../i18n/locale';
import {
  joinCsvParam,
  splitCsvParam,
  type StopStatusFilter,
  type StopsSearchParams,
  type StopsViewMode,
} from '../router/searchParams';
import { invalidateFromDataChanged } from '../state/invalidation';
import { businessQueryKey, targetIdToTrack } from '../state/queryKeys';
import { useStopMapStore } from '../state/stopMapStore';
import { useUiStore } from '../state/uiStore';

const PAGE_SIZE = 15;

interface StopTableRow extends Record<string, unknown> {
  id: string;
  stop: StopListItem;
}

function r13RuleLabel(rule: string, locale: AppLocale): string {
  const isEn = locale === 'en-US';
  switch (rule) {
    case 'any':
      return isEn ? 'Any R13 warning' : '存在 R13 提醒';
    case 'R13_MISSING_COORD':
      return isEn ? 'Missing / invalid coords' : '缺有效坐标';
    case 'R13_MISSING_REGION':
      return isEn ? 'Missing region' : '缺行政区划';
    case 'R13_MISSING_EN_NAME':
      return isEn ? 'Missing English name' : '缺英文名';
    default:
      return rule;
  }
}

function buildBusinessFiltersKey(search: StopsSearchParams): string {
  return JSON.stringify([
    search.track,
    search.q,
    search.cityIds,
    search.districtIds,
    search.streetIds,
    search.status,
    search.roadCodes,
    search.platformTypeCodes,
    search.directions,
    search.r13,
  ]);
}

export function StopsPage(props: {
  locale: AppLocale;
  search: StopsSearchParams;
  onUpdateSearch: (patch: Partial<StopsSearchParams>) => void;
  onOpenNewStop: () => void;
  onOpenEditStop: (stopId: string) => void;
  onOpenLinePattern?: (item: StopPassingPattern) => void;
}) {
  return (
    <NetworkRules source="m1_stop" locale={props.locale}>
      {rules => <StopsPageContent {...props} rules={rules} />}
    </NetworkRules>
  );
}

function StopsPageContent({
  rules,
  locale,
  search,
  onUpdateSearch,
  onOpenNewStop,
  onOpenEditStop,
  onOpenLinePattern,
}: Parameters<typeof StopsPage>[0] & { rules: DisplayRules['m1_stop'] }) {
  const isEn = locale === 'en-US';
  const api = useApiClient();
  const queryClient = useQueryClient();
  const { session } = useSession();
  const themeMode = useUiStore(s => s.themeMode);
  const toggleThemeMode = useUiStore(s => s.toggleThemeMode);

  const camera = useStopMapStore(s => s.camera);
  const setCamera = useStopMapStore(s => s.setCamera);
  const liveBounds = useStopMapStore(s => s.liveBounds);
  const setLiveBounds = useStopMapStore(s => s.setLiveBounds);
  const sdkStatus = useStopMapStore(s => s.sdkStatus);
  const setSdkStatus = useStopMapStore(s => s.setSdkStatus);
  const preViewportSnapshot = useStopMapStore(s => s.preViewportSnapshot);
  const setPreViewportSnapshot = useStopMapStore(s => s.setPreViewportSnapshot);

  const trackRef = useMemo(() => targetIdToTrack(search.track), [search.track]);
  const canWrite = session.permissions.includes('busbox.stop.write');
  const filtersKey = useMemo(() => buildBusinessFiltersKey(search), [search]);

  const [mapZoom, setMapZoom] = useState<number>(camera?.zoom ?? 12);
  const [bufferedBounds, setBufferedBounds] = useState<ViewportBounds | null>(null);
  const [cursorStack, setCursorStack] = useState<string[]>(() =>
    search.page > 1 ? Array.from({ length: search.page }, (_, i) => (i === search.page - 1 ? search.cursor : '')) : [''],
  );
  const [focusCoord, setFocusCoord] = useState<FocusCoordCommand | null>(null);
  const [mapCardStopId, setMapCardStopId] = useState<string | null>(null);
  const [mapSearchExpanded, setMapSearchExpanded] = useState(false);
  const [detailDrawerOpen, setDetailDrawerOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [actionError, setActionError] = useState<FormattedProblem | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const stopsExport = useDataExport({
    locale,
    onSuccess: res => {
      setActionError(null);
      setActionSuccess(
        isEn
          ? `Exported ${res.fileName} (${res.rowCount} rows · authenticated link expires in ${res.expiresInSecs}s)`
          : `已生成并开始下载 ${res.fileName}（共 ${res.rowCount} 条，需登录下载，链接 ${res.expiresInSecs} 秒有效）`,
      );
    },
    onError: problem => {
      setActionSuccess(null);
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
  const roadCodes = useMemo(() => splitCsvParam(search.roadCodes), [search.roadCodes]);
  const platformTypeCodes = useMemo(
    () => splitCsvParam(search.platformTypeCodes),
    [search.platformTypeCodes],
  );
  const directions = useMemo(() => splitCsvParam(search.directions), [search.directions]);

  // Reference metadata queries (tenant-global under Live track)

  const regionsQuery = useQuery<RegionTreeResponse>({
    queryKey: businessQueryKey(session.tenantId, { kind: 'live' }, 'regions', {
      includeDisabled: true,
    }),
    queryFn: async ({ signal }) => {
      const res = await api.getRegionTree({ includeDisabled: true }, signal);
      return res.data;
    },
    staleTime: 60_000,
    retry: false,
  });

  const codeTablesQuery = useQuery<CodeTableEntry[]>({
    queryKey: businessQueryKey(session.tenantId, { kind: 'live' }, 'code_tables', {
      scope: 'all',
    }),
    queryFn: async ({ signal }) => {
      const res = await api.listCodeTables({}, signal);
      return res.data.items;
    },
    staleTime: 60_000,
    retry: false,
  });

  const customFieldsQuery = useQuery<CustomFieldDefRecord[]>({
    queryKey: businessQueryKey(session.tenantId, { kind: 'live' }, 'custom_fields', {
      scope: 'stop',
      includeDisabled: false,
    }),
    queryFn: async ({ signal }) => {
      const res = await api.listCustomFields({ scope: 'stop', includeDisabled: false }, signal);
      return res.data.items.filter(cf => cf.enabled && cf.state === 'active');
    },
    staleTime: 60_000,
    retry: false,
  });

  const { directionMode } = rules;
  const regions = Array.isArray(regionsQuery.data?.items) ? regionsQuery.data.items : [];
  const codeTables = Array.isArray(codeTablesQuery.data) ? codeTablesQuery.data : [];
  const activeCustomFields = Array.isArray(customFieldsQuery.data) ? customFieldsQuery.data : [];
  const regionIndex = useMemo(() => indexRegions(regions, locale), [regions, locale]);

  // Ledger query: ONLY attaches `bbox` when viewport mode ("仅看当前视野") is explicitly ON!
  // Default map panning/zooming NEVER touches this query key or disturbs the ledger list.
  const isViewportScoped = search.viewport && search.view === 'map';
  const activeLedgerBbox = isViewportScoped && liveBounds ? liveBounds : null;

  const ledgerParams = useMemo(
    () => ({
      kind: 'ledger',
      q: search.q,
      cityIds: search.cityIds,
      districtIds: search.districtIds,
      streetIds: search.streetIds,
      status: search.status,
      roadCodes: search.roadCodes,
      platformTypeCodes: search.platformTypeCodes,
      directions: search.directions,
      r13: search.r13,
      cursor: search.cursor,
      limit: PAGE_SIZE,
      bbox: activeLedgerBbox
        ? `${activeLedgerBbox.minLng.toFixed(5)},${activeLedgerBbox.minLat.toFixed(5)},${activeLedgerBbox.maxLng.toFixed(5)},${activeLedgerBbox.maxLat.toFixed(5)}`
        : null,
    }),
    [search, activeLedgerBbox],
  );

  const stopsQuery = useQuery<StopListResponse>({
    queryKey: businessQueryKey(session.tenantId, trackRef, 'stops', ledgerParams),
    queryFn: async ({ signal }) => {
      const res = await api.listStops(
        {
          track: trackRef,
          q: search.q,
          cityIds,
          districtIds,
          streetIds,
          status: search.status === 'all' ? undefined : search.status,
          roadCodes,
          platformTypeCodes,
          directions,
          r13: search.r13 || undefined,
          bbox: activeLedgerBbox,
          cursor: search.cursor || undefined,
          limit: PAGE_SIZE,
        },
        signal,
      );
      return res.data;
    },
    retry: false,
  });

  // Update buffered viewport envelope for point-tier LOD so minor pans reuse MassMarks without refetch
  useEffect(() => {
    if (!liveBounds) return;
    if (resolveLodTier(mapZoom) === 'cluster') {
      setBufferedBounds(liveBounds);
      return;
    }
    setBufferedBounds(prev => {
      if (prev && boundsContain(prev, liveBounds)) {
        return prev;
      }
      return bufferViewportBounds(liveBounds, 0.25);
    });
  }, [liveBounds, mapZoom]);

  const lodTier = resolveLodTier(mapZoom);
  const queryViewportBounds = lodTier === 'cluster' ? liveBounds : (bufferedBounds ?? liveBounds);
  const viewportZoomParam = lodTier === 'cluster' ? Math.floor(mapZoom) : lodTier === 'mass' ? 14 : 16;

  const viewportQuery = useQuery<StopViewportResponse>({
    queryKey: businessQueryKey(session.tenantId, trackRef, 'stops', {
      kind: 'viewport',
      q: search.q,
      cityIds: search.cityIds,
      districtIds: search.districtIds,
      streetIds: search.streetIds,
      status: search.status,
      roadCodes: search.roadCodes,
      platformTypeCodes: search.platformTypeCodes,
      directions: search.directions,
      r13: search.r13,
      lodTier,
      zoom: viewportZoomParam,
      bounds: queryViewportBounds
        ? `${queryViewportBounds.minLng.toFixed(4)},${queryViewportBounds.minLat.toFixed(4)},${queryViewportBounds.maxLng.toFixed(4)},${queryViewportBounds.maxLat.toFixed(4)}`
        : null,
    }),
    enabled: search.view === 'map' && queryViewportBounds !== null,
    queryFn: async ({ signal }) => {
      const res = await api.getStopsViewport(
        {
          track: trackRef,
          q: search.q,
          cityIds,
          districtIds,
          streetIds,
          status: search.status === 'all' ? undefined : search.status,
          roadCodes,
          platformTypeCodes,
          directions,
          r13: search.r13 || undefined,
          bounds: queryViewportBounds!,
          zoom: viewportZoomParam,
        },
        signal,
      );
      return res.data;
    },
    retry: false,
  });

  // Track-scoped lines/patterns index for StopOverviewCard passing-route tags
  const lineDetailsQuery = useTrackLineDetailsIndex({
    trackRef,
    enabled: search.view === 'map',
  });
  const passingPatternsByStop = useMemo(
    () => buildStopPassingPatternsMap(lineDetailsQuery.data ?? []),
    [lineDetailsQuery.data],
  );

  // Detail hydration when map popover opens on a viewport stop not in the current ledger page
  const mapCardDetailQuery = useQuery<StopDetailResponse>({
    queryKey: businessQueryKey(session.tenantId, trackRef, 'stops', {
      kind: 'detail',
      stopId: mapCardStopId ?? '',
    }),
    enabled: Boolean(mapCardStopId),
    staleTime: 30_000,
    retry: false,
    queryFn: async ({ signal }) => {
      const res = await api.getStopDetail(mapCardStopId!, trackRef, signal);
      return res.data;
    },
  });

  // Detail drawer query (`GET /api/v2/stops/{id}`)
  const detailQuery = useQuery<StopDetailResponse>({
    queryKey: businessQueryKey(session.tenantId, trackRef, 'stops', {
      kind: 'detail',
      stopId: search.selectedId,
    }),
    enabled: detailDrawerOpen && Boolean(search.selectedId),
    queryFn: async ({ signal }) => {
      const res = await api.getStopDetail(search.selectedId, trackRef, signal);
      return res.data;
    },
    retry: false,
  });

  const deleteMutation = useMutation({
    mutationFn: async (stop: { id: string; rev: number }) =>
      api.deleteStop(stop.id, trackRef, stop.rev),
    onSuccess: async (res, stop) => {
      setActionError(null);
      setActionSuccess(isEn ? 'Stop deleted' : '站点已删除');
      if (mapCardStopId === stop.id) setMapCardStopId(null);
      if (search.selectedId === stop.id) {
        setDetailDrawerOpen(false);
        onUpdateSearch({ selectedId: '' });
      }
      await invalidateFromDataChanged(queryClient, session.tenantId, res.meta.dataChanged);
    },
    onError: err => {
      setActionSuccess(null);
      setActionError(formatApiProblemMessage(err, locale));
    },
  });

  const items = stopsQuery.data?.items ?? [];
  const totalCount = stopsQuery.data?.totalCount ?? 0;
  const hasMore = stopsQuery.data?.hasMore ?? false;
  const nextCursor = stopsQuery.data?.nextCursor ?? null;

  const selectedStop = useMemo(
    () => items.find(item => item.id === search.selectedId) ?? null,
    [items, search.selectedId],
  );
  const pendingFocusStop = useStopMapStore(state => state.pendingFocusStop);
  const clearPendingFocusStop = useStopMapStore(state => state.clearPendingFocusStop);

  useEffect(() => {
    if (!pendingFocusStop) return;
    const matched = items.find(item => item.id === pendingFocusStop.stopId);
    const lng = pendingFocusStop.lng ?? matched?.lng ?? undefined;
    const lat = pendingFocusStop.lat ?? matched?.lat ?? undefined;
    onUpdateSearch({ selectedId: pendingFocusStop.stopId });
    if (isValidGcj02Coord(lng, lat)) {
      setFocusCoord(prev => ({
        lng: lng!,
        lat: lat!,
        nonce: (prev?.nonce ?? 0) + 1,
        zoom: pendingFocusStop.zoom ?? 16,
      }));
    }
    clearPendingFocusStop();
  }, [clearPendingFocusStop, items, onUpdateSearch, pendingFocusStop]);
  const mapCardData = useMemo<{ stop: StopOverviewCardStop; issueCount: number } | null>(() => {
    if (!mapCardStopId) return null;
    if (mapCardDetailQuery.data?.item && mapCardDetailQuery.data.item.id === mapCardStopId) {
      return {
        stop: mapCardDetailQuery.data.item,
        issueCount: mapCardDetailQuery.data.r13Warnings.length,
      };
    }
    const fromLedger = items.find(s => s.id === mapCardStopId);
    if (fromLedger) {
      return { stop: fromLedger, issueCount: fromLedger.r13Warnings.length };
    }
    const pt = viewportQuery.data?.points.find(p => p.id === mapCardStopId);
    if (!pt) return null;
    return {
      stop: {
        id: pt.id,
        name: pt.name,
        direction: pt.direction,
        lng: pt.lng,
        lat: pt.lat,
        status: pt.status,
        platformTypeCode: pt.platformTypeCode,
        roadCode: pt.roadCode,
        cityId: null,
        districtId: null,
        streetId: null,
        enName: null,
        labels: { 'zh-CN': pt.name },
      },
      issueCount: pt.hasR13Warning ? 1 : 0,
    };
  }, [mapCardStopId, mapCardDetailQuery.data, items, viewportQuery.data?.points]);

  // Filter update helper (resets pagination cleanly)
  const updateFilter = useCallback(
    (patch: Partial<StopsSearchParams>) => {
      setActionError(null);
      setCursorStack(['']);
      onUpdateSearch({ ...patch, page: 1, cursor: '' });
    },
    [onUpdateSearch],
  );

  const exitViewportMode = useCallback(() => {
    const snap = preViewportSnapshot;
    setPreViewportSnapshot(null);
    if (snap && snap.filtersKey === filtersKey) {
      setCursorStack(snap.cursorStack.length > 0 ? snap.cursorStack : ['']);
      onUpdateSearch({
        viewport: false,
        page: snap.page,
        cursor: snap.cursor,
        selectedId: snap.selectedId,
      });
    } else {
      setCursorStack(['']);
      onUpdateSearch({ viewport: false, page: 1, cursor: '' });
    }
  }, [preViewportSnapshot, setPreViewportSnapshot, filtersKey, onUpdateSearch]);

  const exitViewportRef = useRef(exitViewportMode);
  exitViewportRef.current = exitViewportMode;

  const handleViewportChange = useCallback(
    (bounds: ViewportBounds | null, nextZoom: number, status: 'loading' | 'live' | 'unavailable') => {
      setSdkStatus(status);
      setMapZoom(nextZoom);
      setLiveBounds(bounds);
      if (status === 'unavailable' && search.viewport) {
        exitViewportRef.current();
      }
    },
    [setSdkStatus, setLiveBounds, search.viewport],
  );

  const toggleViewportScope = () => {
    if (search.viewport) {
      exitViewportMode();
      return;
    }
    if (!liveBounds) return;
    setPreViewportSnapshot({
      page: search.page,
      cursor: search.cursor,
      cursorStack: [...cursorStack],
      selectedId: search.selectedId,
      filtersKey,
    });
    setCursorStack(['']);
    onUpdateSearch({ viewport: true, page: 1, cursor: '' });
  };

  const handleSwitchView = (nextView: StopsViewMode) => {
    if (nextView === search.view) return;
    setMapCardStopId(null);
    if (nextView === 'table' && search.viewport) {
      const snap = preViewportSnapshot;
      setPreViewportSnapshot(null);
      if (snap && snap.filtersKey === filtersKey) {
        setCursorStack(snap.cursorStack.length > 0 ? snap.cursorStack : ['']);
        onUpdateSearch({
          view: 'table',
          viewport: false,
          page: snap.page,
          cursor: snap.cursor,
          selectedId: snap.selectedId,
        });
        return;
      }
      onUpdateSearch({ view: 'table', viewport: false, page: 1, cursor: '' });
      return;
    }
    onUpdateSearch({ view: nextView });
  };

  const handleSelectStopFromLedger = (stop: StopListItem) => {
    setMapCardStopId(null);
    onUpdateSearch({ selectedId: stop.id });
    if (isValidGcj02Coord(stop.lng, stop.lat)) {
      setFocusCoord(prev => ({
        lng: stop.lng!,
        lat: stop.lat!,
        nonce: (prev?.nonce ?? 0) + 1,
        zoom: 16,
      }));
    }
  };

  const handleSelectStopFromMap = (stopId: string) => {
    setMapCardStopId(stopId);
    onUpdateSearch({ selectedId: stopId });
  };

  const handleNextPage = () => {
    if (!hasMore || !nextCursor) return;
    const nextStack = [...cursorStack.slice(0, search.page), nextCursor];
    setCursorStack(nextStack);
    onUpdateSearch({ page: search.page + 1, cursor: nextCursor });
  };

  const handlePrevPage = () => {
    if (search.page <= 1) return;
    const prevPage = search.page - 1;
    const prevCursor = cursorStack[prevPage - 1] ?? '';
    onUpdateSearch({ page: prevPage, cursor: prevCursor });
  };

  const handleClearAllFilters = () => {
    setCursorStack(['']);
    onUpdateSearch({
      q: '',
      cityIds: '',
      districtIds: '',
      streetIds: '',
      status: 'all',
      roadCodes: '',
      platformTypeCodes: '',
      directions: '',
      r13: '',
      page: 1,
      cursor: '',
    });
  };

  // Code table monolingual options (never expose raw codes in UI labels!)
  const roadOptions = useMemo(
    () =>
      buildCodeTableOptions(
        codeTables.filter(c => c.category === 'road_segment'),
        locale,
      ),
    [codeTables, locale],
  );
  const platformOptions = useMemo(
    () =>
      buildCodeTableOptions(
        codeTables.filter(c => c.category === 'platform_type'),
        locale,
      ),
    [codeTables, locale],
  );
  const directionOptions = useMemo(
    () =>
      buildCodeTableOptions(
        codeTables.filter(c => c.category === 'direction_orientation'),
        locale,
      ),
    [codeTables, locale],
  );

  const selectedRegionChips = useMemo(
    () => describeRegionSelection(selectedRegionIds, regionIndex, locale),
    [selectedRegionIds, regionIndex, locale],
  );

  const secondaryFilterCount =
    roadCodes.length +
    platformTypeCodes.length +
    directions.length +
    (search.r13 ? 1 : 0);

  // Removable active filter chips (preserving direction = "0"!)
  const activeFilterChips: ActiveFilterChip[] = useMemo(() => {
    const chips: ActiveFilterChip[] = [];
    if (search.q.trim()) {
      chips.push({
        key: `q:${search.q}`,
        group: isEn ? 'Keyword' : '关键词',
        label: search.q.trim(),
        onRemove: () => updateFilter({ q: '' }),
      });
    }
    for (const chip of selectedRegionChips) {
      chips.push({
        key: `reg:${chip.id}`,
        group: isEn ? 'Region' : '区划',
        label: chip.shortLabel,
        description: chip.fullPath,
        color: 'blue',
        onRemove: () => {
          const remaining = selectedRegionIds.filter(id => id !== chip.id);
          const part = partitionRegionIdsByLevel(remaining, regionIndex);
          updateFilter({
            cityIds: joinCsvParam(part.cityIds),
            districtIds: joinCsvParam(part.districtIds),
            streetIds: joinCsvParam(part.streetIds),
          });
        },
      });
    }
    if (search.status !== 'all') {
      chips.push({
        key: `status:${search.status}`,
        group: isEn ? 'Status' : '状态',
        label:
          search.status === 'active'
            ? isEn
              ? 'Active'
              : '启用'
            : isEn
              ? 'Disabled'
              : '停用',
        color: search.status === 'active' ? 'green' : 'gray',
        onRemove: () => updateFilter({ status: 'all' }),
      });
    }
    for (const code of roadCodes) {
      chips.push({
        key: `road:${code}`,
        group: isEn ? 'Road' : '路段',
        label: lookupCodeTableLabel(codeTables, 'road_segment', code, locale) || code,
        onRemove: () => updateFilter({ roadCodes: joinCsvParam(roadCodes.filter(c => c !== code)) }),
      });
    }
    for (const code of platformTypeCodes) {
      chips.push({
        key: `platform:${code}`,
        group: isEn ? 'Platform' : '站台',
        label: lookupCodeTableLabel(codeTables, 'platform_type', code, locale) || code,
        color: 'teal',
        onRemove: () =>
          updateFilter({
            platformTypeCodes: joinCsvParam(platformTypeCodes.filter(c => c !== code)),
          }),
      });
    }
    for (const dir of directions) {
      chips.push({
        key: `dir:${dir}`,
        group: directionMode === 'code' ? (isEn ? 'Code' : '编码') : isEn ? 'Direction' : '方位',
        label: formatStopDirectionLabel(dir, directionMode, codeTables, locale),
        color: 'gray',
        onRemove: () =>
          updateFilter({ directions: joinCsvParam(directions.filter(d => d !== dir)) }),
      });
    }
    if (search.r13) {
      chips.push({
        key: `r13:${search.r13}`,
        group: 'R13',
        label: r13RuleLabel(search.r13, locale),
        color: 'yellow',
        onRemove: () => updateFilter({ r13: '' }),
      });
    }
    return chips;
  }, [
    search,
    isEn,
    selectedRegionChips,
    selectedRegionIds,
    regionIndex,
    roadCodes,
    platformTypeCodes,
    directions,
    directionMode,
    codeTables,
    locale,
    updateFilter,
  ]);

  const unifiedFilterBar = (
    <VStack gap={2} paddingInline={4} paddingBlock={3} width="100%">
      <HStack gap={2} vAlign="center" hAlign="between" wrap="wrap" width="100%">
        <HStack gap={2} vAlign="center" wrap="wrap">
          <FilterSearchInput
            label={isEn ? 'Search stops' : '搜索站点'}
            placeholder={isEn ? 'Search name, English name, code…' : '全半角检索站名、英文名、编码…'}
            value={search.q}
            onChange={v => updateFilter({ q: v })}
            width={220}
          />
          <RegionCascaderFilter
            regions={regions}
            value={selectedRegionIds}
            onChange={nextIds => {
              const part = partitionRegionIdsByLevel(nextIds, regionIndex);
              updateFilter({
                cityIds: joinCsvParam(part.cityIds),
                districtIds: joinCsvParam(part.districtIds),
                streetIds: joinCsvParam(part.streetIds),
              });
            }}
            locale={locale}
            placeholder={isEn ? 'City / District / Street' : '市 / 区 / 街道'}
          />
          <Selector
            label={isEn ? 'Status' : '状态'}
            isLabelHidden
            size="sm"
            width={116}
            value={search.status}
            onChange={v => updateFilter({ status: (v as StopStatusFilter) || 'all' })}
            options={[
              { value: 'all', label: isEn ? 'All status' : '全部状态' },
              { value: 'active', label: isEn ? 'Active' : '启用' },
              { value: 'disabled', label: isEn ? 'Disabled' : '停用' },
            ]}
          />
          <FilterPopoverButton
            locale={locale}
            label={isEn ? 'More filters' : '次级筛选'}
            title={isEn ? 'Secondary Stop Filters' : '站点高级筛选'}
            activeCount={secondaryFilterCount}
            alignment="start"
            width={340}
            onClear={() =>
              updateFilter({
                roadCodes: '',
                platformTypeCodes: '',
                directions: '',
                r13: '',
              })
            }
          >
            {() => (
              <VStack gap={3} width="100%">
                <FormField label={isEn ? 'Road segment' : '所属路段'}>
                  <MultiSelector
                    label={isEn ? 'Road segment' : '所属路段'}
                    isLabelHidden
                    size="sm"
                    placeholder={isEn ? 'All roads' : '全部路段'}
                    hasClear
                    triggerDisplay="labels"
                    value={roadCodes}
                    onChange={vals => updateFilter({ roadCodes: joinCsvParam(vals) })}
                    options={roadOptions}
                  />
                </FormField>
                <FormField label={isEn ? 'Platform type' : '站台类型'}>
                  <MultiSelector
                    label={isEn ? 'Platform type' : '站台类型'}
                    isLabelHidden
                    size="sm"
                    placeholder={isEn ? 'All platform types' : '全部站台类型'}
                    hasClear
                    triggerDisplay="labels"
                    value={platformTypeCodes}
                    onChange={vals => updateFilter({ platformTypeCodes: joinCsvParam(vals) })}
                    options={platformOptions}
                  />
                </FormField>
                <FormField
                  label={
                    directionMode === 'code'
                      ? isEn
                        ? 'Stop code (supports "0")'
                        : '站点编码（支持 "0"）'
                      : isEn
                        ? 'Direction'
                        : '方位'
                  }
                >
                  {directionMode === 'code' ? (
                    <TextInput
                      label={isEn ? 'Stop code' : '站点编码'}
                      isLabelHidden
                      size="sm"
                      hasClear
                      placeholder={isEn ? 'e.g. 0, A1' : '例如：0、A1'}
                      value={search.directions}
                      onChange={v => updateFilter({ directions: v })}
                    />
                  ) : (
                    <MultiSelector
                      label={isEn ? 'Direction' : '方位'}
                      isLabelHidden
                      size="sm"
                      placeholder={isEn ? 'All directions' : '全部方位'}
                      hasClear
                      triggerDisplay="labels"
                      value={directions}
                      onChange={vals => updateFilter({ directions: joinCsvParam(vals) })}
                      options={directionOptions}
                    />
                  )}
                </FormField>
                <FormField label={isEn ? 'R13 data quality' : 'R13 数据体检'}>
                  <Selector
                    label={isEn ? 'R13 data quality' : 'R13 数据体检'}
                    isLabelHidden
                    size="sm"
                    hasClear
                    placeholder={isEn ? 'All records' : '全部站点'}
                    value={search.r13 || null}
                    onChange={v => updateFilter({ r13: v ?? '' })}
                    options={[
                      { value: 'any', label: r13RuleLabel('any', locale) },
                      { value: 'R13_MISSING_COORD', label: r13RuleLabel('R13_MISSING_COORD', locale) },
                      { value: 'R13_MISSING_REGION', label: r13RuleLabel('R13_MISSING_REGION', locale) },
                      { value: 'R13_MISSING_EN_NAME', label: r13RuleLabel('R13_MISSING_EN_NAME', locale) },
                    ]}
                  />
                </FormField>
              </VStack>
            )}
          </FilterPopoverButton>
        </HStack>

        <HStack gap={2} vAlign="center">
          <Text type="supporting" color="secondary" hasTabularNumbers>
            {isViewportScoped
              ? isEn
                ? `${totalCount} stops in viewport`
                : `视野内 ${totalCount} 站`
              : isEn
                ? `${totalCount} stops`
                : `共 ${totalCount} 站`}
          </Text>
          {search.view === 'map' && (
            <Button
              size="sm"
              variant={isViewportScoped ? 'secondary' : 'ghost'}
              label={
                isViewportScoped
                  ? isEn
                    ? 'Exit Viewport Scope'
                    : '返回全部匹配站'
                  : isEn
                    ? 'Viewport Only'
                    : '仅看当前视野'
              }
              isDisabled={!isViewportScoped && sdkStatus !== 'live'}
              onClick={toggleViewportScope}
            />
          )}
        </HStack>
      </HStack>

      <ActiveFilterChips
        locale={locale}
        chips={activeFilterChips}
        onClearAll={handleClearAllFilters}
      />

      {actionSuccess && (
        <Banner
          status="success"
          title={actionSuccess}
          onDismiss={() => setActionSuccess(null)}
        />
      )}

      {actionError && (
        <VStack gap={2} width="100%">
          <Banner
            status="error"
            title={actionError.title}
            description={actionError.description}
            onDismiss={() => setActionError(null)}
          />
          {actionError.referenceItems && actionError.referenceItems.length > 0 && (
            <List
              edge="flush"
              hasDividers
              header={
                <Text type="label" weight="semibold">
                  {isEn ? 'Blocking References (STOP_IN_USE)' : '阻断删除的引用清单（STOP_IN_USE）'}
                </Text>
              }
            >
              {actionError.referenceItems.map(ref => (
                <ListItem key={ref} label={ref} />
              ))}
            </List>
          )}
        </VStack>
      )}
    </VStack>
  );

  const paginationBar = (
    <HStack hAlign="between" vAlign="center" paddingInline={4} paddingBlock={2} width="100%">
      <Text type="supporting" color="secondary" hasTabularNumbers>
        {isEn ? `Page ${search.page} · ${totalCount} total` : `第 ${search.page} 页 · 共 ${totalCount} 站`}
      </Text>
      <HStack gap={1.5} vAlign="center">
        <Button
          size="sm"
          variant="secondary"
          label={isEn ? 'Previous' : '上一页'}
          isDisabled={search.page <= 1}
          onClick={handlePrevPage}
        />
        <Button
          size="sm"
          variant="secondary"
          label={isEn ? 'Next' : '下一页'}
          isDisabled={!hasMore || !nextCursor}
          onClick={handleNextPage}
        />
      </HStack>
    </HStack>
  );

  const renderMapQuickCard = () => {
    if (!mapCardData) return null;
    return {
      stopId: mapCardData.stop.id,
      content: (
        <StopOverviewCard
          stop={mapCardData.stop}
          locale={locale}
          directionMode={directionMode}
          codeTables={codeTables}
          regionIndex={regionIndex}
          issueCount={mapCardData.issueCount}
          passingPatterns={passingPatternsByStop.get(mapCardData.stop.id) ?? []}
          isPassingPatternsLoading={lineDetailsQuery.isLoading}
          onClose={() => setMapCardStopId(null)}
          onSelectPattern={item => onOpenLinePattern?.(item)}
          onQuickView={() => {
            setMapCardStopId(null);
            onUpdateSearch({ selectedId: mapCardData.stop.id });
            setDetailDrawerOpen(true);
          }}
          onOpenDetail={onOpenEditStop}
        />
      ),
    };
  };

  const mapSearchCapsule = !mapSearchExpanded ? (
    <HStack gap={1} vAlign="center" paddingBlock={1} paddingInline={1.5} className="bb-map-glass bb-map-pill">
      <Button
        label={
          search.q.trim()
            ? isEn
              ? `Map search: ${search.q.trim()}`
              : `地图搜索：${search.q.trim()}`
            : isEn
              ? 'Map search'
              : '地图搜索'
        }
        variant={search.q.trim() ? 'secondary' : 'ghost'}
        size="sm"
        icon={<Icon icon={MagnifyingGlassIcon} size="sm" />}
        onClick={() => setMapSearchExpanded(true)}
      />
      {search.q.trim() && (
        <IconButton
          label={isEn ? 'Clear map search' : '清空地图搜索'}
          tooltip={isEn ? 'Clear map search' : '清空地图搜索'}
          variant="ghost"
          size="sm"
          icon={<Icon icon={XMarkIcon} size="sm" />}
          onClick={() => updateFilter({ q: '' })}
        />
      )}
    </HStack>
  ) : (
    <HStack
      gap={1}
      vAlign="center"
      paddingBlock={1}
      paddingInline={2}
      className="bb-map-glass bb-map-pill bb-map-search-expanded"
    >
      <StackItem size="fill">
        <TextInput
          type="search"
          size="sm"
          label={isEn ? 'Quick map search' : '地图快捷搜索'}
          isLabelHidden
          width="100%"
          hasClear
          enterKeyHint="search"
          startIcon={MagnifyingGlassIcon}
          placeholder={isEn ? 'Filter map & ledger stops…' : '输入站名筛选地图与台账…'}
          value={search.q}
          onChange={v => updateFilter({ q: v })}
          onKeyDown={e => {
            if (e.key === 'Escape') setMapSearchExpanded(false);
          }}
        />
      </StackItem>
      <IconButton
        label={isEn ? 'Collapse map search' : '收起地图搜索'}
        tooltip={isEn ? 'Collapse map search' : '收起地图搜索'}
        variant="ghost"
        size="sm"
        icon={<Icon icon={XMarkIcon} size="sm" />}
        onClick={() => setMapSearchExpanded(false)}
      />
    </HStack>
  );

  const compactLedgerPane = (
    <VStack gap={0} className="bb-stops-ledger-pane">
      <StackItem size="fill" className="bb-stops-ledger-scroll">
        {stopsQuery.isLoading ? (
          <VStack padding={6} hAlign="center" width="100%">
            <Text type="supporting" color="secondary">
              {isEn ? 'Loading stops…' : '正在加载站点台账…'}
            </Text>
          </VStack>
        ) : stopsQuery.isError ? (
          <VStack padding={4} width="100%">
            <Banner
              status="error"
              title={formatApiProblemMessage(stopsQuery.error, locale).title}
              description={formatApiProblemMessage(stopsQuery.error, locale).description}
            />
          </VStack>
        ) : items.length === 0 ? (
          <VStack padding={6} width="100%">
            <EmptyState
              icon={<Icon icon={MapPinIcon} size="md" />}
              title={
                isViewportScoped
                  ? isEn
                    ? 'No stops in current viewport'
                    : '当前视野内无匹配站点'
                  : isEn
                    ? 'No matching stops'
                    : '暂无匹配站点'
              }
              description={
                isViewportScoped
                  ? isEn
                    ? 'Pan the map or exit viewport mode to see all matching stops.'
                    : '可平移地图或点击「返回全部匹配站」。'
                  : isEn
                    ? 'Adjust filters or create a new stop.'
                    : '请调整筛选条件或点击右上角新建站点。'
              }
            />
          </VStack>
        ) : (
          <List edge="flush" hasDividers>
            {items.map(stop => {
              const dirLabel = formatStopDirectionLabel(
                stop.direction,
                directionMode,
                codeTables,
                locale,
              );
              const regionText = formatRegionBreadcrumb(stop, regionIndex, locale);
              const platformLabel = lookupCodeTableLabel(
                codeTables,
                'platform_type',
                stop.platformTypeCode,
                locale,
              );
              const roadLabel = lookupCodeTableLabel(
                codeTables,
                'road_segment',
                stop.roadCode,
                locale,
              );
              const desc = [
                regionText,
                !isValidGcj02Coord(stop.lng, stop.lat)
                  ? isEn
                    ? 'No coords'
                    : '无有效坐标'
                  : null,
                roadLabel || null,
                platformLabel || null,
              ]
                .filter(Boolean)
                .join(' · ');

              return (
                <ListItem
                  key={stop.id}
                  isSelected={search.selectedId === stop.id}
                  onClick={() => handleSelectStopFromLedger(stop)}
                  label={
                    <HStack gap={1.5} vAlign="center" wrap="wrap">
                      <StatusDot
                        variant={stop.status === 'active' ? 'success' : 'neutral'}
                        label={stop.status === 'active' ? (isEn ? 'Active' : '启用') : isEn ? 'Disabled' : '停用'}
                      />
                      <Text type="body" weight="medium">
                        {stop.name}
                      </Text>
                      <Token size="sm" color="gray" label={dirLabel} />
                      {stop.r13Warnings.length > 0 && (
                        <Token size="sm" color="yellow" label={`R13 · ${stop.r13Warnings.length}`} />
                      )}
                    </HStack>
                  }
                  description={desc}
                  endContent={
                    <HStack gap={0.5} vAlign="center">
                      <IconButton
                        label={isEn ? 'Edit stop' : '编辑站点'}
                        tooltip={isEn ? 'Edit stop' : '打开站点编辑页'}
                        variant="ghost"
                        size="sm"
                        icon={<Icon icon={PencilSquareIcon} size="sm" />}
                        onClick={e => {
                          e.stopPropagation();
                          onOpenEditStop(stop.id);
                        }}
                      />
                      <MoreMenu
                        label={isEn ? 'More stop actions' : '更多站点操作'}
                        size="sm"
                        alignment="end"
                        items={[
                          {
                            label: isEn ? 'Details & Snap' : '详情与吸附',
                            onClick: () => {
                              onUpdateSearch({ selectedId: stop.id });
                              setDetailDrawerOpen(true);
                            },
                          },
                          {
                            label: isEn ? 'Edit Stop' : '编辑站点',
                            onClick: () => onOpenEditStop(stop.id),
                          },
                          ...(canWrite
                            ? [
                                {
                                  label: isEn ? 'Delete Stop' : '删除站点',
                                  variant: 'destructive' as const,
                                  onClick: () => deleteMutation.mutate({ id: stop.id, rev: stop.rev }),
                                },
                              ]
                            : []),
                        ]}
                      />
                    </HStack>
                  }
                />
              );
            })}
          </List>
        )}
      </StackItem>

      {selectedStop && (
        <>
          <Divider />
          <VStack gap={1.5} paddingInline={4} paddingBlock={3} width="100%">
            <HStack hAlign="between" vAlign="center" gap={2} width="100%" wrap="wrap">
              <HStack gap={1.5} vAlign="center" wrap="wrap">
                <Text type="label" weight="semibold">
                  {selectedStop.name}
                </Text>
                <Token
                  size="sm"
                  color="gray"
                  label={formatStopDirectionLabel(
                    selectedStop.direction,
                    directionMode,
                    codeTables,
                    locale,
                  )}
                />
              </HStack>
              <HStack gap={1} vAlign="center">
                <Button
                  size="sm"
                  variant="ghost"
                  label={isEn ? 'Details & Snap' : '详情与吸附'}
                  onClick={() => setDetailDrawerOpen(true)}
                />
                <Button
                  size="sm"
                  variant="secondary"
                  label={isEn ? 'Edit' : '编辑'}
                  icon={<Icon icon={PencilSquareIcon} size="sm" />}
                  onClick={() => onOpenEditStop(selectedStop.id)}
                />
              </HStack>
            </HStack>
          </VStack>
        </>
      )}

      <Divider />
      {paginationBar}
    </VStack>
  );

  const tableRows: StopTableRow[] = items.map(stop => ({ id: stop.id, stop }));

  const fullTableView = (
    <VStack gap={0} height="100%" width="100%">
      <StackItem size="fill" className="bb-stops-ledger-scroll">
        <VStack paddingInline={4} paddingBlock={2} width="100%">
          {stopsQuery.isLoading ? (
            <Text type="supporting" color="secondary">
              {isEn ? 'Loading stops…' : '正在加载站点台账…'}
            </Text>
          ) : stopsQuery.isError ? (
            <Banner
              status="error"
              title={formatApiProblemMessage(stopsQuery.error, locale).title}
              description={formatApiProblemMessage(stopsQuery.error, locale).description}
            />
          ) : items.length === 0 ? (
            <EmptyState
              icon={<Icon icon={MapPinIcon} size="md" />}
              title={isEn ? 'No matching stops' : '暂无匹配站点'}
              description={isEn ? 'Adjust filters or create a new stop.' : '请调整筛选条件或新建站点。'}
            />
          ) : (
            <Table<StopTableRow>
              data={tableRows}
              idKey="id"
              density="balanced"
              hasHover
              columns={[
                {
                  key: 'name',
                  header: isEn ? 'Stop' : '站点',
                  width: proportional(1.5, { minWidth: 160 }),
                  renderCell: ({ stop }) => (
                    <VStack gap={0}>
                      <HStack gap={1.5} vAlign="center">
                        <StatusDot
                          variant={stop.status === 'active' ? 'success' : 'neutral'}
                          label={stop.status === 'active' ? (isEn ? 'Active' : '启用') : isEn ? 'Disabled' : '停用'}
                        />
                        <Text type="body" weight="medium">
                          {stop.name}
                        </Text>
                      </HStack>
                      <Text type="supporting" color="secondary">
                        {stop.enName || (isEn ? 'No English name' : '未填写英文名')}
                      </Text>
                    </VStack>
                  ),
                },
                {
                  key: 'direction',
                  header: directionMode === 'code' ? (isEn ? 'Code' : '编码') : isEn ? 'Direction' : '方位',
                  width: pixel(88),
                  renderCell: ({ stop }) => (
                    <Token
                      size="sm"
                      color="gray"
                      label={formatStopDirectionLabel(stop.direction, directionMode, codeTables, locale)}
                    />
                  ),
                },
                {
                  key: 'region',
                  header: isEn ? 'Region' : '行政区划',
                  width: proportional(1.3, { minWidth: 130 }),
                  renderCell: ({ stop }) => (
                    <Text type="supporting">{formatRegionBreadcrumb(stop, regionIndex, locale)}</Text>
                  ),
                },
                {
                  key: 'platform',
                  header: isEn ? 'Road · Platform' : '路段 · 站台',
                  width: proportional(1.2, { minWidth: 120 }),
                  renderCell: ({ stop }) => (
                    <Text type="supporting">
                      {[
                        lookupCodeTableLabel(codeTables, 'road_segment', stop.roadCode, locale),
                        lookupCodeTableLabel(codeTables, 'platform_type', stop.platformTypeCode, locale),
                      ]
                        .filter(Boolean)
                        .join(' · ') || '—'}
                    </Text>
                  ),
                },
                {
                  key: 'r13',
                  header: 'R13',
                  width: pixel(92),
                  renderCell: ({ stop }) =>
                    stop.r13Warnings.length > 0 ? (
                      <Token size="sm" color="yellow" label={`${stop.r13Warnings.length}`} />
                    ) : (
                      <Token size="sm" color="green" label={isEn ? 'OK' : '通过'} />
                    ),
                },
                {
                  key: 'actions',
                  header: isEn ? 'Actions' : '操作',
                  width: pixel(136),
                  align: 'end',
                  renderCell: ({ stop }) => (
                    <HStack gap={0.5} hAlign="end" vAlign="center">
                      <IconButton
                        label={isEn ? 'Locate on map' : '地图定位'}
                        tooltip={isEn ? 'Show on map' : '切换到地图定位'}
                        variant="ghost"
                        size="sm"
                        isDisabled={!isValidGcj02Coord(stop.lng, stop.lat)}
                        icon={<Icon icon={MapPinIcon} size="sm" />}
                        onClick={() => {
                          handleSelectStopFromLedger(stop);
                          onUpdateSearch({ view: 'map', selectedId: stop.id });
                        }}
                      />
                      <IconButton
                        label={isEn ? 'Edit stop' : '编辑站点'}
                        tooltip={isEn ? 'Edit stop' : '编辑站点'}
                        variant="ghost"
                        size="sm"
                        icon={<Icon icon={PencilSquareIcon} size="sm" />}
                        onClick={() => onOpenEditStop(stop.id)}
                      />
                      {canWrite && (
                        <IconButton
                          label={isEn ? 'Delete stop' : '删除站点'}
                          tooltip={isEn ? 'Delete stop' : '删除站点'}
                          variant="ghost"
                          size="sm"
                          icon={<Icon icon={TrashIcon} size="sm" />}
                          onClick={() => deleteMutation.mutate({ id: stop.id, rev: stop.rev })}
                        />
                      )}
                    </HStack>
                  ),
                },
              ]}
            />
          )}
        </VStack>
      </StackItem>
      <Divider />
      {paginationBar}
    </VStack>
  );

  const detail = detailQuery.data;

  return (
    <>
      <Layout
        height="fill"
        header={
          <VStack gap={0} width="100%">
            <FolioPageHeader
              icon={MapPinIcon}
              tone="blue"
              title={isEn ? 'Stops Management' : '站点管理'}
              subtitle={
                isEn
                  ? 'Amap 2D GCJ-02 3-tier LOD map paired with server-filtered stop ledger.'
                  : '高德 2D GCJ-02 三级比例尺地图与站点台账双向联动。'
              }
              badges={
                <Token
                  size="sm"
                  color="gray"
                  label={
                    directionMode === 'code'
                      ? isEn
                        ? 'Code mode ("0" supported)'
                        : '编码模式（支持 "0"）'
                      : isEn
                        ? 'Orientation mode'
                        : '标准方位模式'
                  }
                />
              }
              actions={
                <HStack gap={2} vAlign="center" wrap="wrap">
                  <SegmentedControl
                    value={search.view}
                    onChange={v => handleSwitchView(v as StopsViewMode)}
                    size="sm"
                    label={isEn ? 'Stops view mode' : '站点视图'}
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
                  <Button
                    label={isEn ? 'Export CSV' : '导出 CSV'}
                    variant="secondary"
                    size="sm"
                    isLoading={stopsExport.isExporting}
                    icon={<Icon icon={ArrowDownTrayIcon} size="sm" />}
                    onClick={() =>
                      stopsExport.exportData({
                        dataset: 'stops',
                        format: 'csv',
                        track: trackRef,
                        filters: buildStopsExportFilters({
                          q: search.q,
                          cityIds,
                          districtIds,
                          streetIds,
                          roadCodes,
                          platformTypeCodes,
                          directions,
                          status: search.status,
                          r13: search.r13,
                        }),
                      })
                    }
                  />
                  {canWrite && (
                    <Button
                      label={isEn ? 'Batch Import' : '批量导入'}
                      variant="secondary"
                      size="sm"
                      icon={<Icon icon={ArrowUpTrayIcon} size="sm" />}
                      onClick={() => setImportOpen(true)}
                    />
                  )}
                  {canWrite && (
                    <Button
                      label={isEn ? 'New Stop' : '新建站点'}
                      variant="primary"
                      size="sm"
                      icon={<Icon icon={PlusIcon} size="sm" />}
                      onClick={onOpenNewStop}
                    />
                  )}
                </HStack>
              }
            />
            <Divider />
            {unifiedFilterBar}
            <Divider />
          </VStack>
        }
        content={
          <LayoutContent padding={0} isScrollable={false}>
            {search.view === 'table' ? (
              fullTableView
            ) : (
              <VStack className="bb-stops-split" gap={0}>
                <StopMapCanvas
                  locale={locale}
                  themeMode={themeMode}
                  onToggleTheme={toggleThemeMode}
                  mode="ledger"
                  chrome="bleed"
                  directionMode={directionMode}
                  codeTables={codeTables}
                  viewportData={viewportQuery.data}
                  selectedStopId={search.selectedId || null}
                  focusCoord={focusCoord}
                  initialCamera={camera}
                  onCameraChange={setCamera}
                  onViewportChange={handleViewportChange}
                  onSelectStop={handleSelectStopFromMap}
                  onOpenStop={onOpenEditStop}
                  onBlankClick={() => setMapCardStopId(null)}
                  stopCard={renderMapQuickCard()}
                  topEndOverlay={mapSearchCapsule}
                />
                {compactLedgerPane}
              </VStack>
            )}
          </LayoutContent>
        }
      />

      <Drawer
        isOpen={detailDrawerOpen}
        onOpenChange={setDetailDrawerOpen}
        label={isEn ? 'Stop Details & Auto-Snap' : '站点详情与周边吸附'}
        width={460}
        padding={0}
      >
        <Layout
          height="fill"
          header={
            <DrawerHeader
              title={detail?.item.name ?? selectedStop?.name ?? (isEn ? 'Stop Details' : '站点详情')}
              onOpenChange={setDetailDrawerOpen}
            />
          }
          content={
            <LayoutContent padding={5}>
              {detailQuery.isLoading ? (
                <Text type="supporting" color="secondary">
                  {isEn ? 'Loading stop details…' : '正在加载站点详情与吸附数据…'}
                </Text>
              ) : detailQuery.isError ? (
                <Banner
                  status="error"
                  title={formatApiProblemMessage(detailQuery.error, locale).title}
                  description={formatApiProblemMessage(detailQuery.error, locale).description}
                />
              ) : detail ? (
                <VStack gap={4} width="100%">
                  <HStack gap={2} vAlign="center" wrap="wrap">
                    <Token
                      size="sm"
                      color={detail.item.status === 'active' ? 'green' : 'gray'}
                      label={
                        detail.item.status === 'active'
                          ? isEn
                            ? 'Active'
                            : '启用'
                          : isEn
                            ? 'Disabled'
                            : '停用'
                      }
                    />
                    <Token
                      size="sm"
                      color="gray"
                      label={formatStopDirectionLabel(
                        detail.item.direction,
                        directionMode,
                        codeTables,
                        locale,
                      )}
                    />
                    <Text type="supporting" color="secondary" hasTabularNumbers>
                      {`v${detail.item.rev}`}
                    </Text>
                  </HStack>

                  <HStack gap={2} vAlign="center" wrap="wrap">
                    <Button
                      label={isEn ? 'Edit Stop' : '编辑站点'}
                      variant="primary"
                      size="sm"
                      icon={<Icon icon={PencilSquareIcon} size="sm" />}
                      onClick={() => {
                        setDetailDrawerOpen(false);
                        onOpenEditStop(detail.item.id);
                      }}
                    />
                    {canWrite && (
                      <Button
                        label={isEn ? 'Delete Stop' : '删除站点'}
                        variant="secondary"
                        size="sm"
                        isLoading={deleteMutation.isPending}
                        icon={<Icon icon={TrashIcon} size="sm" />}
                        onClick={() =>
                          deleteMutation.mutate({ id: detail.item.id, rev: detail.item.rev })
                        }
                      />
                    )}
                  </HStack>

                  {actionError && (
                    <VStack gap={2} width="100%">
                      <Banner
                        status="error"
                        title={actionError.title}
                        description={actionError.description}
                      />
                      {actionError.referenceItems && actionError.referenceItems.length > 0 && (
                        <List edge="flush" hasDividers>
                          {actionError.referenceItems.map(ref => (
                            <ListItem key={ref} label={ref} />
                          ))}
                        </List>
                      )}
                    </VStack>
                  )}

                  {detail.r13Warnings.length > 0 && (
                    <Banner
                      status={detail.r13Warnings.some(w => w.severity === 'warn') ? 'warning' : 'info'}
                      title={
                        isEn
                          ? `R13 Health Hints (${detail.r13Warnings.length} · non-blocking)`
                          : `R13 数据体检提醒（${detail.r13Warnings.length} 项 · 非阻断）`
                      }
                      description={detail.r13Warnings.map(w => w.message).join('；')}
                    />
                  )}

                  <MetadataList label={{ position: 'start', width: 92 }}>
                    <MetadataListItem label={isEn ? 'English' : '英文站名'}>
                      {detail.item.enName || '—'}
                    </MetadataListItem>
                    <MetadataListItem label={isEn ? 'Region' : '行政区划'}>
                      {formatRegionBreadcrumb(detail.item, regionIndex, locale)}
                    </MetadataListItem>
                    <MetadataListItem label={isEn ? 'Platform' : '站台类型'}>
                      {lookupCodeTableLabel(
                        codeTables,
                        'platform_type',
                        detail.item.platformTypeCode,
                        locale,
                      ) || '—'}
                    </MetadataListItem>
                    <MetadataListItem label={isEn ? 'Road' : '所属路段'}>
                      {lookupCodeTableLabel(
                        codeTables,
                        'road_segment',
                        detail.item.roadCode,
                        locale,
                      ) || '—'}
                    </MetadataListItem>
                    <MetadataListItem label={isEn ? 'Coords' : 'GCJ-02 坐标'}>
                      {isValidGcj02Coord(detail.item.lng, detail.item.lat)
                        ? `${detail.item.lng!.toFixed(6)}, ${detail.item.lat!.toFixed(6)}`
                        : '—'}
                    </MetadataListItem>
                    <MetadataListItem label={isEn ? 'Opposite' : '对向站点'}>
                      {detail.oppositeStop
                        ? `${detail.oppositeStop.name} (${formatStopDirectionLabel(detail.oppositeStop.direction, directionMode, codeTables, locale)}) · ${detail.oppositeStop.distanceMeters}m`
                        : isEn
                          ? 'None within 300m'
                          : '300m 内无同名对向站'}
                    </MetadataListItem>
                    {activeCustomFields.map(cf => {
                      const raw = detail.item.extraProperties[cf.fieldKey];
                      const val =
                        cf.dataType === 'select' && cf.codeTableCategory && typeof raw === 'string'
                          ? lookupCodeTableLabel(codeTables, cf.codeTableCategory, raw, locale) || '—'
                          : Array.isArray(raw)
                            ? raw.join(', ')
                            : raw !== null && raw !== undefined && String(raw) !== ''
                              ? String(raw)
                              : '—';
                      return (
                        <MetadataListItem
                          key={cf.id}
                          label={getMonolingualLabel(cf.labels, locale, cf.fieldKey)}
                        >
                          {val}
                        </MetadataListItem>
                      );
                    })}
                  </MetadataList>

                  <Divider />

                  <List
                    edge="flush"
                    hasDividers
                    header={
                      <Text type="label" weight="semibold">
                        {isEn
                          ? 'Auto-Snapped Landmarks & Metro Transfers (Read-Only)'
                          : '周边空间自动吸附与地铁换乘（只读派生）'}
                      </Text>
                    }
                  >
                    {detail.metroTransfers.length > 0 && (
                      <ListItem
                        label={isEn ? 'Derived Metro Transfers' : '派生换乘地铁'}
                        endContent={
                          <HStack gap={1.5} wrap="wrap">
                            {detail.metroTransfers.map(ml => (
                              <Token
                                key={ml.metroLineId}
                                size="sm"
                                color="blue"
                                label={`${getMonolingualLabel(ml.labels, locale, ml.name)} · ${Math.round(ml.distanceMeters)}m`}
                              />
                            ))}
                          </HStack>
                        }
                      />
                    )}
                    {detail.snappedLandmarks.length === 0 ? (
                      <ListItem
                        isDisabled
                        label={
                          isEn
                            ? 'No snapped landmarks within radiation range'
                            : '坐标附近无命中辐射半径的地标'
                        }
                      />
                    ) : (
                      detail.snappedLandmarks.map(lm => (
                        <ListItem
                          key={lm.landmarkId}
                          label={getMonolingualLabel(lm.labels, locale, lm.name)}
                          description={`${getMonolingualLabel(lm.categoryLabels, locale, lm.categoryCode)} · #${lm.categoryPriority}${lm.matchedLocationLabel ? ` · ${lm.matchedLocationLabel}` : ''}`}
                          endContent={
                            <Text type="supporting" color="secondary" hasTabularNumbers>
                              {`${Math.round(lm.distanceMeters)}m / ${lm.radiationRange}m`}
                            </Text>
                          }
                        />
                      ))
                    )}
                  </List>
                </VStack>
              ) : null}
            </LayoutContent>
          }
        />
      </Drawer>
      {importOpen && (
        <DataIoImportDialog
          isOpen
          dataset="stops"
          defaultTrack={search.track}
          locale={locale}
          onClose={() => setImportOpen(false)}
          onCommitted={(receipt, targetLabel) => {
            setActionError(null);
            setActionSuccess(
              isEn
                ? `Imported into ${targetLabel}: +${receipt.createdCount} created, ${receipt.updatedCount} updated`
                : `已导入至「${targetLabel}」：新建 ${receipt.createdCount} 站，更新 ${receipt.updatedCount} 站`,
            );
          }}
        />
      )}
    </>
  );
}

import { NetworkRules } from '../components/NetworkRules';
import { useCallback,
  useEffect,
  useMemo,
  useRef,
  useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Collapsible } from '@astryxdesign/core/Collapsible';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { Divider } from '@astryxdesign/core/Divider';
import { Grid } from '@astryxdesign/core/Grid';
import { Icon } from '@astryxdesign/core/Icon';
import { IconButton } from '@astryxdesign/core/IconButton';
import { HStack,
  Layout,
  LayoutContent,
  LayoutHeader,
  StackItem,
  VStack } from '@astryxdesign/core/Layout';
import { List, ListItem } from '@astryxdesign/core/List';
import { Section } from '@astryxdesign/core/Section';
import { Selector } from '@astryxdesign/core/Selector';
import { Switch } from '@astryxdesign/core/Switch';
import { Heading, Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Token } from '@astryxdesign/core/Token';
import { ArrowLeftIcon,
  ArrowPathIcon,
  MagnifyingGlassIcon,
  MapPinIcon,
  TrashIcon,
  XMarkIcon } from '@heroicons/react/24/outline';
import { useApiClient, useSession } from '../api/ApiContext';
import { formatApiProblemMessage, type FormattedProblem } from '../api/errors';
import type { CandidateRegionDraft,
  CodeTableEntry,
  CustomFieldDefRecord,
  OppositeStopResponse,
  RegionTreeResponse,
  SnapPreviewResult,
  StopDetailResponse,
  StopListResponse,
  StopRecord,
  StopStatus,
  StopViewportResponse,
  DisplayRules,
  ViewportBounds } from '../api/types';
import { FormField } from '../components/FormField';
import { StopMapCanvas, type FocusCoordCommand } from '../components/StopMapCanvas';
import { buildPassingRouteOverlays,
  buildStopPassingPatternsMap,
  StopOverviewCard,
  useTrackLineDetailsIndex,
  type StopOverviewCardStop,
  type StopPassingPattern } from '../components/StopOverviewCard';
import { formatRegionBreadcrumb, indexRegions } from '../domain/regionHierarchy';
import { evaluateDraftStopR13,
  findLiveOppositeCandidate,
  formatStopDirectionLabel,
  isValidGcj02Coord,
  lookupCodeTableLabel,
  normalizeNfkcQuery } from '../domain/stopHelpers';
import { buildCodeTableOptions, getMonolingualLabel, type AppLocale } from '../i18n/locale';
import { invalidateFromDataChanged } from '../state/invalidation';
import { businessQueryKey, targetIdToTrack } from '../state/queryKeys';
import { useStopMapStore } from '../state/stopMapStore';
import { useUiStore } from '../state/uiStore';

interface StopDraftForm {
  name: string;
  enName: string;
  direction: string;
  status: StopStatus;
  lngText: string;
  latText: string;
  cityId: string | null;
  districtId: string | null;
  streetId: string | null;
  roadCode: string;
  platformTypeCode: string;
  qrUrl: string;
  remark: string;
  extraProperties: Record<string, unknown>;
  candidateRegion: CandidateRegionDraft | null;
}

function parseCoordinateInput(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed === '') return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : Number.NaN;
}

function buildInitialDraft(stop: StopRecord | null, directionMode: string): StopDraftForm {
  if (stop) {
    return {
      name: stop.name,
      enName: stop.enName ?? stop.labels['en-US'] ?? '',
      direction: stop.direction,
      status: stop.status === 'disabled' ? 'disabled' : 'active',
      lngText: stop.lng !== null && stop.lng !== undefined ? String(stop.lng) : '',
      latText: stop.lat !== null && stop.lat !== undefined ? String(stop.lat) : '',
      cityId: stop.cityId,
      districtId: stop.districtId,
      streetId: stop.streetId,
      roadCode: stop.roadCode ?? '',
      platformTypeCode: stop.platformTypeCode ?? '',
      qrUrl: stop.qrUrl ?? '',
      remark: stop.remark ?? '',
      extraProperties: { ...stop.extraProperties },
      candidateRegion: stop.candidateRegion ?? null,
    };
  }
  return {
    name: '',
    enName: '',
    direction: directionMode === 'orientation' ? 'east' : '',
    status: 'active',
    lngText: '',
    latText: '',
    cityId: null,
    districtId: null,
    streetId: null,
    roadCode: '',
    platformTypeCode: '',
    qrUrl: '',
    remark: '',
    extraProperties: {},
    candidateRegion: null,
  };
}

function buildExtraPropertiesDiffPatch(
  activeFields: readonly CustomFieldDefRecord[],
  initialProps: Record<string, unknown>,
  currentProps: Record<string, unknown>,
): Record<string, unknown> {
  const patch: Record<string, unknown> = {};
  for (const field of activeFields) {
    const key = field.fieldKey;
    const prevVal = initialProps[key];
    const nextVal = currentProps[key];
    if (JSON.stringify(prevVal) === JSON.stringify(nextVal)) continue;

    if (nextVal === undefined || nextVal === null) {
      patch[key] = null;
      continue;
    }
    if (field.dataType === 'number') {
      if (nextVal === '') {
        patch[key] = null;
      } else {
        const num = typeof nextVal === 'number' ? nextVal : Number(nextVal);
        patch[key] = Number.isFinite(num) ? num : null;
      }
      continue;
    }
    if (field.dataType === 'string_list') {
      if (Array.isArray(nextVal)) {
        patch[key] = nextVal;
      } else {
        const items = String(nextVal)
          .split(/[,，\n]/)
          .map(s => s.trim())
          .filter(Boolean);
        patch[key] = items;
      }
      continue;
    }
    const strVal = String(nextVal).trim();
    patch[key] = strVal.length > 0 ? strVal : null;
  }
  return patch;
}

type PendingEditorNavAction =
  | { kind: 'switch'; targetStopId: string }
  | { kind: 'pattern'; item: StopPassingPattern }
  | { kind: 'sign-layout'; boardId?: string }
  | { kind: 'return' };

function serializeDraftForDirtyCheck(draft: StopDraftForm): string {
  const sortedExtra = Object.keys(draft.extraProperties)
    .sort()
    .reduce<Record<string, unknown>>((acc, key) => {
      acc[key] = draft.extraProperties[key];
      return acc;
    }, {});
  return JSON.stringify({
    name: draft.name,
    enName: draft.enName,
    direction: draft.direction,
    status: draft.status,
    lngText: draft.lngText,
    latText: draft.latText,
    cityId: draft.cityId,
    districtId: draft.districtId,
    streetId: draft.streetId,
    roadCode: draft.roadCode,
    platformTypeCode: draft.platformTypeCode,
    qrUrl: draft.qrUrl,
    remark: draft.remark,
    extraProperties: sortedExtra,
  });
}

export function StopEditorPage(props: {
  locale: AppLocale;
  track: string;
  stopId?: string;
  onReturnToStops: () => void;
  onSwitchStop?: (targetStopId: string) => void;
  onOpenLinePattern?: (item: StopPassingPattern) => void;
  onOpenSignLayout?: (stopId: string, boardId?: string) => void;
}) {
  return (
    <NetworkRules source="m1_stop" locale={props.locale}>
      {rules => <StopEditorPageContent {...props} rules={rules} />}
    </NetworkRules>
  );
}

function StopEditorPageContent({
  rules,
  locale,
  track,
  stopId,
  onReturnToStops,
  onSwitchStop,
  onOpenLinePattern,
  onOpenSignLayout,
}: Parameters<typeof StopEditorPage>[0] & { rules: DisplayRules['m1_stop'] }) {
  const isEn = locale === 'en-US';
  const isEdit = Boolean(stopId);
  const api = useApiClient();
  const queryClient = useQueryClient();
  const { session } = useSession();
  const themeMode = useUiStore(s => s.themeMode);
  const toggleThemeMode = useUiStore(s => s.toggleThemeMode);

  // Layer 3 Zustand explicit map pick guard — always starts in browse mode!
  const isPicking = useStopMapStore(s => s.isEditorPicking);
  const setIsPicking = useStopMapStore(s => s.setIsEditorPicking);

  useEffect(() => {
    setIsPicking(false);
    return () => {
      setIsPicking(false);
    };
  }, [setIsPicking, stopId, track]);

  const trackRef = useMemo(() => targetIdToTrack(track), [track]);
  const canWrite = session.permissions.includes('busbox.stop.write');

  // Reference metadata queries (aligned cache shapes with MasterData & StopsPage)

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

  const detailQuery = useQuery<StopDetailResponse>({
    queryKey: businessQueryKey(session.tenantId, trackRef, 'stops', {
      kind: 'detail',
      stopId: stopId ?? '',
    }),
    enabled: isEdit && Boolean(stopId),
    queryFn: async ({ signal }) => {
      const res = await api.getStopDetail(stopId!, trackRef, signal);
      return res.data;
    },
    retry: false,
  });

  const oppositeQuery = useQuery<OppositeStopResponse>({
    queryKey: businessQueryKey(session.tenantId, trackRef, 'stops', {
      kind: 'opposite',
      stopId: stopId ?? '',
    }),
    enabled: isEdit && Boolean(stopId),
    queryFn: async ({ signal }) => {
      const res = await api.getOppositeStop(stopId!, trackRef, signal);
      return res.data;
    },
    retry: false,
  });

  const { directionMode } = rules;
  const regions = Array.isArray(regionsQuery.data?.items) ? regionsQuery.data.items : [];
  const codeTables = Array.isArray(codeTablesQuery.data) ? codeTablesQuery.data : [];
  const activeCustomFields = Array.isArray(customFieldsQuery.data) ? customFieldsQuery.data : [];
  const regionIndex = useMemo(() => indexRegions(regions, locale), [regions, locale]);

  // Track-scoped lines/patterns index for passing-route overlays & StopOverviewCard pattern tags
  const lineDetailsQuery = useTrackLineDetailsIndex({ trackRef, enabled: true });
  const lineDetails = lineDetailsQuery.data ?? [];
  const passingPatternsByStop = useMemo(
    () => buildStopPassingPatternsMap(lineDetails),
    [lineDetails],
  );

  // Layer 4 controlled form draft state + optimistic lock baseline
  const [draft, setDraft] = useState<StopDraftForm>(() => buildInitialDraft(null, directionMode));
  const [baselineDraft, setBaselineDraft] = useState<StopDraftForm>(() =>
    buildInitialDraft(null, directionMode),
  );
  const [baselineRev, setBaselineRev] = useState<number | null>(null);
  const [baselineExtraProps, setBaselineExtraProps] = useState<Record<string, unknown>>({});
  const hydratedKeyRef = useRef<string>('');
  const directionTouchedRef = useRef<boolean>(false);
  const [regeoBusy, setRegeoBusy] = useState(false);
  const [resolvedAddress, setResolvedAddress] = useState<string | null>(null);
  const [formError, setFormError] = useState<FormattedProblem | null>(null);
  const [validationMessage, setValidationMessage] = useState<string | null>(null);
  const [editorBounds, setEditorBounds] = useState<ViewportBounds | null>(null);
  const regeoSeqRef = useRef(0);

  // Right/Map UX backfill state: passing-routes overlay, collapsed frosted search capsule, preview card & unsaved guard
  const [showPassingRoutes, setShowPassingRoutes] = useState(false);
  const [highlightedPatternId, setHighlightedPatternId] = useState<string | null>(null);
  const [routeFitNonce, setRouteFitNonce] = useState(0);
  const [previewStopId, setPreviewStopId] = useState<string | null>(null);
  const [searchedStopId, setSearchedStopId] = useState<string | null>(null);
  const [mapFocusCoord, setMapFocusCoord] = useState<FocusCoordCommand | null>(null);
  const [mapSearchExpanded, setMapSearchExpanded] = useState(false);
  const [mapSearchOpen, setMapSearchOpen] = useState(false);
  const [mapSearchQuery, setMapSearchQuery] = useState('');
  const [pendingNavAction, setPendingNavAction] = useState<PendingEditorNavAction | null>(null);

  // Reset ephemeral map overlay state when switching stops or track
  useEffect(() => {
    hydratedKeyRef.current = '';
    directionTouchedRef.current = false;
    setShowPassingRoutes(false);
    setHighlightedPatternId(null);
    setPreviewStopId(null);
    setSearchedStopId(null);
    setMapFocusCoord(null);
    setMapSearchExpanded(false);
    setMapSearchOpen(false);
    setMapSearchQuery('');
    setPendingNavAction(null);
    setFormError(null);
    setValidationMessage(null);
    setResolvedAddress(null);
  }, [stopId, track]);

  // Hydrate edit form once detail loads (or after explicit Refresh Latest on 409)
  useEffect(() => {
    if (!isEdit) {
      if (hydratedKeyRef.current !== `new:${directionMode}`) {
        hydratedKeyRef.current = `new:${directionMode}`;
        if (!directionTouchedRef.current) {
          const fresh = buildInitialDraft(null, directionMode);
          setDraft(fresh);
          setBaselineDraft(fresh);
        }
      }
      return;
    }
    const loaded = detailQuery.data?.item;
    if (!loaded) return;
    const key = `edit:${loaded.id}:${loaded.rev}`;
    if (hydratedKeyRef.current !== key) {
      hydratedKeyRef.current = key;
      directionTouchedRef.current = false;
      const initial = buildInitialDraft(loaded, directionMode);
      setDraft(initial);
      setBaselineDraft(initial);
      setBaselineRev(loaded.rev);
      setBaselineExtraProps({ ...loaded.extraProperties });
    }
  }, [isEdit, detailQuery.data?.item, directionMode]);

  const isDirty = useMemo(
    () => serializeDraftForDirtyCheck(draft) !== serializeDraftForDirtyCheck(baselineDraft),
    [draft, baselineDraft],
  );

  const passingRouteOverlays = useMemo(
    () =>
      isEdit && stopId
        ? buildPassingRouteOverlays(lineDetails, stopId, highlightedPatternId)
        : [],
    [isEdit, stopId, lineDetails, highlightedPatternId],
  );

  const handleTogglePassingRoutes = (checked: boolean) => {
    setShowPassingRoutes(checked);
    if (!checked) {
      setHighlightedPatternId(null);
    } else {
      setRouteFitNonce(n => n + 1);
    }
  };

  const executeNavAction = useCallback(
    (action: PendingEditorNavAction) => {
      setPendingNavAction(null);
      setPreviewStopId(null);
      setSearchedStopId(null);
      setMapSearchOpen(false);
      setMapSearchExpanded(false);
      if (action.kind === 'switch') {
        onSwitchStop?.(action.targetStopId);
      } else if (action.kind === 'pattern') {
        onOpenLinePattern?.(action.item);
      } else if (action.kind === 'sign-layout') {
        if (stopId) {
          onOpenSignLayout?.(stopId, action.boardId);
        }
      } else {
        onReturnToStops();
      }
    },
    [onSwitchStop, onOpenLinePattern, onOpenSignLayout, onReturnToStops, stopId],
  );

  const requestNavAction = useCallback(
    (action: PendingEditorNavAction) => {
      if (action.kind === 'switch') {
        if (!action.targetStopId || action.targetStopId === stopId || !onSwitchStop) return;
      }
      if (action.kind === 'pattern' && !onOpenLinePattern) return;
      if (action.kind === 'sign-layout' && (!stopId || !onOpenSignLayout)) return;
      if (isDirty) {
        setPendingNavAction(action);
        return;
      }
      executeNavAction(action);
    },
    [isDirty, stopId, onSwitchStop, onOpenLinePattern, onOpenSignLayout, executeNavAction],
  );

  const parsedLng = parseCoordinateInput(draft.lngText);
  const parsedLat = parseCoordinateInput(draft.latText);
  const hasAnyCoordInput = draft.lngText.trim() !== '' || draft.latText.trim() !== '';
  const hasValidCoord = isValidGcj02Coord(parsedLng, parsedLat);
  const coordDraftWarning =
    hasAnyCoordInput && !hasValidCoord
      ? isEn
        ? 'Enter a valid GCJ-02 coordinate pair (lng -180..180, lat -90..90).'
        : '请完整填写有效 GCJ-02 经纬度（经度 -180..180，纬度 -90..90），越界或半残坐标不进入地图与吸附。'
      : null;

  // Live surrounding viewport query for green double-ring peer highlighting
  const pickerBounds = useMemo<ViewportBounds | null>(() => {
    if (editorBounds) return editorBounds;
    if (hasValidCoord) {
      return {
        minLng: parsedLng - 0.015,
        minLat: parsedLat! - 0.012,
        maxLng: parsedLng + 0.015,
        maxLat: parsedLat! + 0.012,
      };
    }
    return { minLng: 120.28, minLat: 31.56, maxLng: 120.32, maxLat: 31.59 };
  }, [editorBounds, hasValidCoord, parsedLng, parsedLat]);

  const surroundingStopsQuery = useQuery<StopViewportResponse>({
    queryKey: businessQueryKey(session.tenantId, trackRef, 'stops', {
      kind: 'picker_viewport',
      bounds: pickerBounds
        ? `${pickerBounds.minLng.toFixed(4)},${pickerBounds.minLat.toFixed(4)},${pickerBounds.maxLng.toFixed(4)},${pickerBounds.maxLat.toFixed(4)}`
        : null,
    }),
    enabled: pickerBounds !== null,
    queryFn: async ({ signal }) => {
      const res = await api.getStopsViewport(
        {
          track: trackRef,
          bounds: pickerBounds!,
          zoom: 16,
        },
        signal,
      );
      return res.data;
    },
    retry: false,
  });

  // Server-backed fuzzy search for the top-right frosted map search capsule
  const trimmedMapSearch = mapSearchQuery.trim();
  const mapSearchQueryResult = useQuery<StopListResponse>({
    queryKey: businessQueryKey(session.tenantId, trackRef, 'stops', {
      kind: 'editor_map_search',
      q: trimmedMapSearch,
    }),
    enabled: mapSearchExpanded && trimmedMapSearch.length > 0,
    staleTime: 15_000,
    retry: false,
    queryFn: async ({ signal }) => {
      const res = await api.listStops({ track: trackRef, q: trimmedMapSearch, limit: 12 }, signal);
      return res.data;
    },
  });

  const mapSearchMatches = useMemo<StopOverviewCardStop[]>(() => {
    const needle = normalizeNfkcQuery(trimmedMapSearch);
    if (!needle) return [];
    const byId = new Map<string, StopOverviewCardStop>();
    for (const item of mapSearchQueryResult.data?.items ?? []) {
      byId.set(item.id, item);
    }
    for (const pt of surroundingStopsQuery.data?.points ?? []) {
      if (byId.has(pt.id)) continue;
      if (normalizeNfkcQuery(pt.name).includes(needle)) {
        byId.set(pt.id, {
          id: pt.id,
          name: pt.name,
          direction: pt.direction,
          status: pt.status,
          lng: pt.lng,
          lat: pt.lat,
          roadCode: pt.roadCode,
          platformTypeCode: pt.platformTypeCode,
        });
      }
    }
    return [...byId.values()].slice(0, 12);
  }, [trimmedMapSearch, mapSearchQueryResult.data?.items, surroundingStopsQuery.data?.points]);

  // Detail hydration for previewed stop in StopOverviewCard
  const previewStopDetailQuery = useQuery<StopDetailResponse>({
    queryKey: businessQueryKey(session.tenantId, trackRef, 'stops', {
      kind: 'detail',
      stopId: previewStopId ?? '',
    }),
    enabled: Boolean(previewStopId) && previewStopId !== stopId,
    staleTime: 30_000,
    retry: false,
    queryFn: async ({ signal }) => {
      const res = await api.getStopDetail(previewStopId!, trackRef, signal);
      return res.data;
    },
  });

  const previewStopCardData = useMemo<{
    stop: StopOverviewCardStop;
    issueCount: number;
  } | null>(() => {
    if (!previewStopId || previewStopId === stopId) return null;
    if (previewStopDetailQuery.data?.item && previewStopDetailQuery.data.item.id === previewStopId) {
      return {
        stop: previewStopDetailQuery.data.item,
        issueCount: previewStopDetailQuery.data.r13Warnings.length,
      };
    }
    const fromSearch = mapSearchMatches.find(s => s.id === previewStopId);
    if (fromSearch) {
      return { stop: fromSearch, issueCount: 0 };
    }
    const pt = surroundingStopsQuery.data?.points.find(p => p.id === previewStopId);
    if (!pt) return null;
    return {
      stop: {
        id: pt.id,
        name: pt.name,
        direction: pt.direction,
        status: pt.status,
        lng: pt.lng,
        lat: pt.lat,
        roadCode: pt.roadCode,
        platformTypeCode: pt.platformTypeCode,
      },
      issueCount: pt.hasR13Warning ? 1 : 0,
    };
  }, [
    previewStopId,
    stopId,
    previewStopDetailQuery.data,
    mapSearchMatches,
    surroundingStopsQuery.data?.points,
  ]);

  const locateStopOnMap = (target: StopOverviewCardStop) => {
    setMapSearchOpen(false);
    if (isValidGcj02Coord(target.lng, target.lat)) {
      const otherId = target.id === stopId ? null : target.id;
      setSearchedStopId(otherId);
      setPreviewStopId(otherId);
      setMapFocusCoord(prev => ({
        lng: target.lng!,
        lat: target.lat!,
        nonce: (prev?.nonce ?? 0) + 1,
        zoom: 16,
        force: true,
      }));
    }
  };

  // Live spatial auto-snap landmarks & derived metro transfers (`POST /api/v2/master/landmarks/preview-snap`)
  const snapPreviewQuery = useQuery<SnapPreviewResult>({
    queryKey: businessQueryKey(session.tenantId, { kind: 'live' }, 'landmarks', {
      kind: 'preview_snap',
      lng: hasValidCoord ? Number(parsedLng.toFixed(6)) : null,
      lat: hasValidCoord ? Number(parsedLat!.toFixed(6)) : null,
    }),
    enabled: hasValidCoord,
    queryFn: async ({ signal }) => {
      if (parsedLng === null || parsedLat === null) {
        return { snappedLandmarks: [], metroTransfers: [] };
      }
      const res = await api.previewLandmarkSnap(parsedLng, parsedLat, signal);
      return res.data;
    },
    retry: false,
  });

  const snappedLandmarks = hasValidCoord
    ? (snapPreviewQuery.data?.snappedLandmarks ?? detailQuery.data?.snappedLandmarks ?? [])
    : [];
  const metroTransfers = hasValidCoord
    ? (snapPreviewQuery.data?.metroTransfers ?? detailQuery.data?.metroTransfers ?? [])
    : [];

  // Live opposite stop: uses real-time Haversine check on draft coords against surrounding stops, falling back to /opposite response when coords haven't moved
  const liveOpposite = useMemo(() => {
    if (!hasValidCoord) return null;
    const saved = detailQuery.data?.item;
    const coordsUnchanged =
      saved && saved.lng === parsedLng && saved.lat === parsedLat && saved.name === draft.name && saved.direction === draft.direction;
    if (coordsUnchanged && (oppositeQuery.data?.opposite || detailQuery.data?.oppositeStop)) {
      return oppositeQuery.data?.opposite ?? detailQuery.data?.oppositeStop ?? null;
    }
    const pool = (surroundingStopsQuery.data?.points ?? []).map(p => ({
      id: p.id,
      name: p.name,
      direction: p.direction,
      lng: p.lng,
      lat: p.lat,
      status: p.status,
    }));
    return (
      findLiveOppositeCandidate(
        {
          id: stopId ?? null,
          name: draft.name,
          direction: draft.direction,
          lng: parsedLng,
          lat: parsedLat!,
        },
        pool,
        directionMode,
      ) ?? (coordsUnchanged ? (oppositeQuery.data?.opposite ?? null) : null)
    );
  }, [
    hasValidCoord,
    parsedLng,
    parsedLat,
    draft.name,
    draft.direction,
    detailQuery.data,
    oppositeQuery.data,
    surroundingStopsQuery.data?.points,
    stopId,
    directionMode,
  ]);

  // Real-time non-blocking R13 hints on the live draft
  const liveR13Warnings = useMemo(
    () =>
      evaluateDraftStopR13(
        {
          name: draft.name,
          enName: draft.enName,
          lng: hasValidCoord ? parsedLng : null,
          lat: hasValidCoord ? parsedLat : null,
          cityId: draft.cityId,
          districtId: draft.districtId,
          streetId: draft.streetId,
        },
        locale,
      ),
    [
      draft.name,
      draft.enName,
      hasValidCoord,
      parsedLng,
      parsedLat,
      draft.cityId,
      draft.districtId,
      draft.streetId,
      locale,
    ],
  );

  // Server-side `/api/v2/geo/regeo` with strict silent degradation (NO blocking alert, NO manual lock!)
  const runServerRegeo = useCallback(
    async (lng: number, lat: number) => {
      if (!isValidGcj02Coord(lng, lat)) return;
      const reqId = ++regeoSeqRef.current;
      setRegeoBusy(true);
      const res = await api.regeoCoordinate(lng, lat);
      if (reqId !== regeoSeqRef.current) return;
      setRegeoBusy(false);

      if (!res.ok || res.degraded) {
        // Silent degradation: never popup/block save, preserve manual regions!
        setResolvedAddress(null);
        return;
      }

      const matchedRoad = res.roadName
        ? codeTables.find(
            c =>
              c.category === 'road_segment' &&
              c.enabled &&
              (normalizeNfkcQuery(c.labels['zh-CN'] ?? '') === normalizeNfkcQuery(res.roadName!) ||
                normalizeNfkcQuery(c.labels['en-US'] ?? '') === normalizeNfkcQuery(res.roadName!)),
          )
        : undefined;

      const hasUnmatchedLevel =
        (res.city && !res.matchedRegionIds.cityId) ||
        (res.district && !res.matchedRegionIds.districtId) ||
        (res.street && !res.matchedRegionIds.streetId);

      setResolvedAddress(
        res.formattedAddress ||
          [res.city?.name, res.district?.name, res.street?.name].filter(Boolean).join(' · ') ||
          null,
      );

      setDraft(prev => ({
        ...prev,
        cityId: res.matchedRegionIds.cityId ?? prev.cityId,
        districtId: res.matchedRegionIds.districtId ?? (res.matchedRegionIds.cityId ? null : prev.districtId),
        streetId: res.matchedRegionIds.streetId ?? (res.matchedRegionIds.districtId ? null : prev.streetId),
        roadCode: matchedRoad ? matchedRoad.code : prev.roadCode,
        candidateRegion: hasUnmatchedLevel
          ? {
              city: res.city,
              district: res.district,
              street: res.street,
              formattedAddress: res.formattedAddress ?? null,
              source: res.source ?? 'amap_regeo',
            }
          : null,
      }));
    },
    [api, codeTables],
  );

  // Explicit map pick handler: updates coords, AUTO-EXITS pick mode, triggers server regeo!
  const handlePickCoord = useCallback(
    (lng: number, lat: number) => {
      if (!isValidGcj02Coord(lng, lat)) return;
      setValidationMessage(null);
      setIsPicking(false);
      setDraft(prev => ({
        ...prev,
        lngText: String(lng),
        latText: String(lat),
      }));
      void runServerRegeo(lng, lat);
    },
    [setIsPicking, runServerRegeo],
  );

  const saveMutation = useMutation({
    mutationFn: async (_nextAction?: PendingEditorNavAction) => {
      const trimmedName = draft.name.trim();
      const trimmedDir = draft.direction.trim();
      if (!trimmedName) {
        throw new Error(isEn ? 'Stop name is required.' : '请填写站名。');
      }
      // CRITICAL: Never treat "0" as empty!
      if (trimmedDir.length === 0) {
        throw new Error(
          directionMode === 'code'
            ? isEn
              ? 'Stop code is required.'
              : '请填写站点编码。'
            : isEn
              ? 'Direction is required.'
              : '请选择方位。',
        );
      }
      if (hasAnyCoordInput && !hasValidCoord) {
        throw new Error(
          isEn
            ? 'Coordinates must both be valid GCJ-02 numbers or both left empty.'
            : '经纬度须成对填写有效 GCJ-02 坐标，或同时留空。',
        );
      }

      const lngVal = hasValidCoord ? parsedLng : null;
      const latVal = hasValidCoord ? parsedLat! : null;
      const extraPatch = buildExtraPropertiesDiffPatch(
        activeCustomFields,
        isEdit ? baselineExtraProps : {},
        draft.extraProperties,
      );

      if (isEdit && stopId) {
        return api.updateStop(stopId, {
          track: trackRef,
          baseRev: baselineRev ?? detailQuery.data?.item.rev ?? 1,
          name: trimmedName,
          enName: draft.enName.trim() || null,
          direction: trimmedDir,
          status: draft.status,
          lng: lngVal,
          lat: latVal,
          cityId: draft.cityId,
          districtId: draft.districtId,
          streetId: draft.streetId,
          roadCode: draft.roadCode || null,
          platformTypeCode: draft.platformTypeCode || null,
          qrUrl: draft.qrUrl.trim() || null,
          remark: draft.remark.trim() || null,
          ...(Object.keys(extraPatch).length > 0 ? { extraProperties: extraPatch } : {}),
          candidateRegion: draft.candidateRegion,
        });
      }

      return api.createStop({
        track: trackRef,
        name: trimmedName,
        enName: draft.enName.trim() || null,
        direction: trimmedDir,
        status: draft.status,
        lng: lngVal,
        lat: latVal,
        cityId: draft.cityId,
        districtId: draft.districtId,
        streetId: draft.streetId,
        roadCode: draft.roadCode || null,
        platformTypeCode: draft.platformTypeCode || null,
        qrUrl: draft.qrUrl.trim() || null,
        remark: draft.remark.trim() || null,
        ...(Object.keys(extraPatch).length > 0 ? { extraProperties: extraPatch } : {}),
        candidateRegion: draft.candidateRegion,
      });
    },
    onSuccess: async (res, nextAction) => {
      setFormError(null);
      setValidationMessage(null);
      setBaselineDraft(draft);
      await invalidateFromDataChanged(queryClient, session.tenantId, res.meta.dataChanged);
      if (nextAction) {
        executeNavAction(nextAction);
      } else {
        onReturnToStops();
      }
    },
    onError: err => {
      if (err instanceof Error && !('problem' in err)) {
        setValidationMessage(err.message);
        return;
      }
      setValidationMessage(null);
      setFormError(formatApiProblemMessage(err, locale));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async () => {
      if (!stopId) throw new Error('missing stopId');
      return api.deleteStop(stopId, trackRef, baselineRev ?? detailQuery.data?.item.rev ?? 1);
    },
    onSuccess: async res => {
      setFormError(null);
      await invalidateFromDataChanged(queryClient, session.tenantId, res.meta.dataChanged);
      onReturnToStops();
    },
    onError: err => {
      setFormError(formatApiProblemMessage(err, locale));
    },
  });

  const handleRefreshLatest = async () => {
    setFormError(null);
    setValidationMessage(null);
    hydratedKeyRef.current = '';
    const refreshed = await detailQuery.refetch();
    if (refreshed.data?.item) {
      const latest = refreshed.data.item;
      hydratedKeyRef.current = `edit:${latest.id}:${latest.rev}`;
      const refreshedDraft = buildInitialDraft(latest, directionMode);
      setDraft(refreshedDraft);
      setBaselineDraft(refreshedDraft);
      setBaselineRev(latest.rev);
      setBaselineExtraProps({ ...latest.extraProperties });
    }
  };

  // Cascading region options
  const cities = useMemo(() => regions.filter(r => r.level === 'city'), [regions]);
  const districts = useMemo(
    () =>
      regions.filter(
        r => r.level === 'district' && (!draft.cityId || r.parentId === draft.cityId),
      ),
    [regions, draft.cityId],
  );
  const streets = useMemo(
    () =>
      regions.filter(
        r => r.level === 'street' && (!draft.districtId || r.parentId === draft.districtId),
      ),
    [regions, draft.districtId],
  );

  // Monolingual code table options (never expose raw codes!)
  const directionOptions = useMemo(
    () =>
      buildCodeTableOptions(
        codeTables.filter(c => c.category === 'direction_orientation'),
        locale,
        { preserveCode: draft.direction || null },
      ),
    [codeTables, locale, draft.direction],
  );
  const roadOptions = useMemo(
    () =>
      buildCodeTableOptions(
        codeTables.filter(c => c.category === 'road_segment'),
        locale,
        { preserveCode: draft.roadCode || null },
      ),
    [codeTables, locale, draft.roadCode],
  );
  const platformOptions = useMemo(
    () =>
      buildCodeTableOptions(
        codeTables.filter(c => c.category === 'platform_type'),
        locale,
        { preserveCode: draft.platformTypeCode || null },
      ),
    [codeTables, locale, draft.platformTypeCode],
  );

  // Collapsible group summaries (Groups 3..6)
  const platformSummary = useMemo(() => {
    const parts: string[] = [];
    const ptLabel = lookupCodeTableLabel(codeTables, 'platform_type', draft.platformTypeCode, locale);
    if (ptLabel) parts.push(ptLabel);
    if (draft.qrUrl.trim()) parts.push(isEn ? 'QR link' : '含二维码链接');
    if (draft.remark.trim()) parts.push(isEn ? 'Remark' : '含备注');
    return parts.length > 0 ? parts.join(' · ') : isEn ? 'Not set' : '未设置';
  }, [codeTables, draft.platformTypeCode, draft.qrUrl, draft.remark, locale, isEn]);

  const customFieldFilledCount = useMemo(
    () =>
      activeCustomFields.filter(cf => {
        const val = draft.extraProperties[cf.fieldKey];
        if (val === 0) return true;
        if (Array.isArray(val)) return val.length > 0;
        return val !== null && val !== undefined && String(val).trim() !== '';
      }).length,
    [activeCustomFields, draft.extraProperties],
  );
  const customFieldsSummary =
    activeCustomFields.length === 0
      ? isEn
        ? 'No fields configured'
        : '暂无扩展字段'
      : isEn
        ? `${customFieldFilledCount} / ${activeCustomFields.length} filled`
        : `${customFieldFilledCount} / ${activeCustomFields.length} 已填`;

  const snapSummary = useMemo(() => {
    if (!hasValidCoord) {
      return isEn ? 'Requires valid coords' : '需有效坐标';
    }
    const oppPart = liveOpposite
      ? isEn
        ? `Opposite ${Math.round(liveOpposite.distanceMeters)}m`
        : `对向 ${Math.round(liveOpposite.distanceMeters)}m`
      : isEn
        ? 'No opposite'
        : '无对向站';
    return isEn
      ? `${snappedLandmarks.length} landmarks · ${metroTransfers.length} metro · ${oppPart}`
      : `${snappedLandmarks.length} 处地标 · ${metroTransfers.length} 条地铁 · ${oppPart}`;
  }, [hasValidCoord, snappedLandmarks.length, metroTransfers.length, liveOpposite, isEn]);

  const r13Summary =
    liveR13Warnings.length === 0
      ? isEn
        ? 'Passed · 0 hints'
        : '通过 · 0 项提醒'
      : isEn
        ? `${liveR13Warnings.length} non-blocking hints`
        : `${liveR13Warnings.length} 项非阻断提醒`;

  const isRevisionConflict = formError?.code === 'REVISION_CONFLICT';

  const mapSearchOverlay = !mapSearchExpanded ? (
    <HStack paddingBlock={1} paddingInline={1.5} className="bb-map-glass bb-map-pill">
      <Button
        label={isEn ? 'Search stops' : '搜索站点'}
        variant="ghost"
        size="sm"
        icon={<Icon icon={MagnifyingGlassIcon} size="sm" />}
        onClick={() => setMapSearchExpanded(true)}
      />
    </HStack>
  ) : (
    <VStack gap={0} className="bb-map-search-capsule bb-map-search-expanded">
      <HStack gap={1} vAlign="center" paddingBlock={1} paddingInline={2} className="bb-map-glass bb-map-pill" width="100%">
        <StackItem size="fill">
          <TextInput
            type="search"
            size="sm"
            label={isEn ? 'Search stop on map' : '地图站名搜索'}
            isLabelHidden
            width="100%"
            hasClear
            enterKeyHint="search"
            startIcon={MagnifyingGlassIcon}
            placeholder={isEn ? 'Search stop name…' : '按站名搜索…'}
            value={mapSearchQuery}
            onChange={val => {
              setMapSearchQuery(val);
              setMapSearchOpen(Boolean(val.trim()));
            }}
            onEnter={() => {
              const firstLocated = mapSearchMatches.find(s => isValidGcj02Coord(s.lng, s.lat));
              if (firstLocated) locateStopOnMap(firstLocated);
            }}
            onKeyDown={e => {
              if (e.key === 'Escape') {
                setMapSearchOpen(false);
                if (!mapSearchQuery.trim()) setMapSearchExpanded(false);
              }
            }}
          />
        </StackItem>
        <IconButton
          label={isEn ? 'Collapse search' : '收起搜索'}
          tooltip={isEn ? 'Collapse search' : '收起搜索'}
          variant="ghost"
          size="sm"
          icon={<Icon icon={XMarkIcon} size="sm" />}
          onClick={() => {
            setMapSearchOpen(false);
            setMapSearchExpanded(false);
          }}
        />
      </HStack>

      {mapSearchOpen && trimmedMapSearch.length > 0 && (
        <VStack gap={0} className="bb-map-search-dropdown">
          {mapSearchMatches.length === 0 ? (
            <VStack padding={3} width="100%">
              <Text type="supporting" color="secondary">
                {mapSearchQueryResult.isLoading
                  ? isEn
                    ? 'Searching stops…'
                    : '正在检索站点…'
                  : isEn
                    ? `No stops matching "${trimmedMapSearch}"`
                    : `未找到名称包含「${trimmedMapSearch}」的站点`}
              </Text>
            </VStack>
          ) : (
            <>
              <HStack
                gap={3}
                paddingInline={4}
                paddingBlock={2}
                hAlign="between"
                vAlign="center"
                width="100%"
                className="bb-map-search-dropdown-header"
              >
                <Text type="supporting" weight="medium" color="secondary" hasTabularNumbers textWrap="nowrap">
                  {isEn ? `${mapSearchMatches.length} matches` : `找到 ${mapSearchMatches.length} 站`}
                </Text>
                <Text type="supporting" color="secondary" textWrap="nowrap">
                  {isEn ? 'Click to locate · Switch to edit' : '单击定位 · 切换编辑'}
                </Text>
              </HStack>
              <VStack isScrollable paddingBlock={1} className="bb-map-search-dropdown-list" width="100%">
                <List edge="padded" density="compact" hasDividers>
                  {mapSearchMatches.map(stop => {
                    const hasCoord = isValidGcj02Coord(stop.lng, stop.lat);
                    const isCurrent = stop.id === stopId;
                    return (
                      <ListItem
                        key={stop.id}
                        isSelected={searchedStopId === stop.id}
                        onClick={() => locateStopOnMap(stop)}
                        label={
                          <HStack gap={1.5} vAlign="center" wrap="wrap">
                            <Text type="body" weight="medium">
                              {stop.name}
                            </Text>
                            <Token
                              size="sm"
                              color="gray"
                              label={formatStopDirectionLabel(
                                stop.direction,
                                directionMode,
                                codeTables,
                                locale,
                              )}
                            />
                            {isCurrent && (
                              <Token size="sm" color="blue" label={isEn ? 'Current' : '当前'} />
                            )}
                          </HStack>
                        }
                        description={[
                          formatRegionBreadcrumb(
                            {
                              cityId: stop.cityId ?? null,
                              districtId: stop.districtId ?? null,
                              streetId: stop.streetId ?? null,
                            },
                            regionIndex,
                            locale,
                          ),
                          !hasCoord ? (isEn ? 'Unlocated' : '未定位') : null,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                        endContent={
                          !isCurrent && onSwitchStop ? (
                            <Button
                              label={isEn ? 'Switch' : '切换'}
                              variant="ghost"
                              size="sm"
                              onClick={e => {
                                e.stopPropagation();
                                requestNavAction({ kind: 'switch', targetStopId: stop.id });
                              }}
                            />
                          ) : undefined
                        }
                      />
                    );
                  })}
                </List>
              </VStack>
            </>
          )}
        </VStack>
      )}
    </VStack>
  );

  return (
    <>
    <Layout
      height="fill"
      header={
        <LayoutHeader hasDivider padding={3}>
          <HStack hAlign="between" vAlign="center" gap={3} wrap="wrap" width="100%">
            <HStack gap={2} vAlign="center" wrap="wrap">
              <IconButton
                label={isEn ? 'Back to Stops' : '返回站点台账'}
                tooltip={isEn ? 'Back to Stops' : '返回站点台账'}
                variant="ghost"
                size="sm"
                icon={<Icon icon={ArrowLeftIcon} size="sm" />}
                onClick={() => requestNavAction({ kind: 'return' })}
              />
              <Heading level={3}>
                {isEdit
                  ? draft.name || (isEn ? 'Edit Stop' : '编辑站点')
                  : isEn
                    ? 'Create Stop'
                    : '新建站点'}
              </Heading>
              {isEdit && baselineRev !== null && (
                <Token size="sm" color="gray" label={`v${baselineRev}`} />
              )}
              {draft.direction.length > 0 && (
                <Token
                  size="sm"
                  color="gray"
                  label={formatStopDirectionLabel(
                    draft.direction,
                    directionMode,
                    codeTables,
                    locale,
                  )}
                />
              )}
              {isDirty && (
                <Token size="sm" color="blue" label={isEn ? 'Unsaved' : '未保存'} />
              )}
            </HStack>

            <HStack gap={2} vAlign="center" wrap="wrap">
              {isEdit && canWrite && (
                <Button
                  label={isEn ? 'Delete Stop' : '删除站点'}
                  variant="ghost"
                  size="sm"
                  isLoading={deleteMutation.isPending}
                  icon={<Icon icon={TrashIcon} size="sm" />}
                  onClick={() => deleteMutation.mutate()}
                />
              )}
              <Button
                label={isEn ? 'Cancel' : '取消'}
                variant="secondary"
                size="sm"
                onClick={() => requestNavAction({ kind: 'return' })}
              />
              {canWrite && (
                <Button
                  label={
                    isEdit
                      ? isEn
                        ? 'Save Stop Changes'
                        : '保存站点修改'
                      : isEn
                        ? 'Confirm Create Stop'
                        : '确认新建站点'
                  }
                  variant="primary"
                  size="sm"
                  isLoading={saveMutation.isPending}
                  onClick={() => saveMutation.mutate(undefined)}
                />
              )}
            </HStack>
          </HStack>
        </LayoutHeader>
      }
      content={
        <LayoutContent padding={0} isScrollable={false}>
          <VStack className="bb-stops-editor-split" gap={0}>
            {/* Map Stage: cobalt-blue current-stop beacon, passing-routes toggle, collapsed search capsule, StopOverviewCard & dblclick switch */}
            <StopMapCanvas
              locale={locale}
              themeMode={themeMode}
              onToggleTheme={toggleThemeMode}
              mode="picker"
              chrome="bleed"
              directionMode={directionMode}
              codeTables={codeTables}
              viewportData={surroundingStopsQuery.data}
              selectedStopId={stopId ?? null}
              highlightedStopId={previewStopId ?? searchedStopId}
              oppositeStopId={liveOpposite?.stopId ?? null}
              focusCoord={mapFocusCoord}
              draftCoord={hasValidCoord ? { lng: parsedLng, lat: parsedLat! } : null}
              draftStopName={draft.name}
              draftDirection={draft.direction}
              isPicking={isPicking}
              initialCamera={{
                center: hasValidCoord ? [parsedLng, parsedLat!] : [120.3019, 31.5747],
                zoom: 16,
              }}
              onViewportChange={bounds => {
                if (bounds) setEditorBounds(bounds);
              }}
              onPickCoord={handlePickCoord}
              routeOverlays={showPassingRoutes ? passingRouteOverlays : undefined}
              routeFitNonce={routeFitNonce}
              onClickRouteOverlay={patternId =>
                setHighlightedPatternId(prev => (prev === patternId ? null : patternId))
              }
              onSelectStop={targetStopId => {
                if (targetStopId === stopId) return;
                setMapSearchOpen(false);
                setPreviewStopId(targetStopId);
              }}
              onOpenStop={targetStopId =>
                requestNavAction({ kind: 'switch', targetStopId })
              }
              onBlankClick={() => {
                setMapSearchOpen(false);
                setPreviewStopId(null);
                setSearchedStopId(null);
              }}
              stopCard={
                previewStopCardData
                  ? {
                      stopId: previewStopCardData.stop.id,
                      content: (
                        <StopOverviewCard
                          stop={previewStopCardData.stop}
                          locale={locale}
                          directionMode={directionMode}
                          codeTables={codeTables}
                          regionIndex={regionIndex}
                          issueCount={previewStopCardData.issueCount}
                          passingPatterns={
                            passingPatternsByStop.get(previewStopCardData.stop.id) ?? []
                          }
                          isPassingPatternsLoading={lineDetailsQuery.isLoading}
                          onClose={() => setPreviewStopId(null)}
                          onSelectPattern={item => requestNavAction({ kind: 'pattern', item })}
                          detailButtonLabel={isEn ? 'Switch to this stop' : '切换到此站'}
                          doubleClickHint={
                            isEn ? 'Double-click stop to switch' : '双击站点切换编辑'
                          }
                          onOpenDetail={targetId =>
                            requestNavAction({ kind: 'switch', targetStopId: targetId })
                          }
                        />
                      ),
                    }
                  : null
              }
              topStartOverlay={
                <>
                  <Button
                    label={
                      isPicking
                        ? isEn
                          ? 'Exit Pick Mode'
                          : '退出选点'
                        : isEn
                          ? 'Pick on Map'
                          : '地图选点'
                    }
                    variant={isPicking ? 'primary' : 'ghost'}
                    size="sm"
                    icon={<Icon icon={MapPinIcon} size="sm" />}
                    onClick={() => {
                      const nextPicking = !isPicking;
                      if (nextPicking) setPreviewStopId(null);
                      setIsPicking(nextPicking);
                    }}
                  />
                  {isPicking && (
                    <Text type="supporting" color="secondary">
                      {isEn
                        ? 'Click map or drag pin (auto-exits)'
                        : '点击地图或拖拽蓝点落位（落点自动退出）'}
                    </Text>
                  )}
                  {isEdit && (
                    <>
                      <StackItem className="bb-map-overlay-divider">
                        <Divider orientation="vertical" />
                      </StackItem>
                      <HStack gap={1.5} vAlign="center" paddingInlineEnd={1}>
                        <Switch
                          size="sm"
                          label={isEn ? 'Passing Routes' : '途经线路'}
                          value={showPassingRoutes}
                          isDisabled={passingRouteOverlays.length === 0}
                          disabledMessage={
                            isEn
                              ? 'No mappable passing routes for this stop'
                              : '当前站点暂无可在地图展示的途经线路'
                          }
                          onChange={handleTogglePassingRoutes}
                        />
                      </HStack>
                    </>
                  )}
                </>
              }
              topEndOverlay={mapSearchOverlay}
            />

            {/* Right Scrollable Form: 2 Expanded Groups + 4 Independently Collapsible Groups with Summaries */}
            <VStack className="bb-stops-ledger-pane" gap={0}>
              <LayoutContent padding={5}>
                <VStack gap={4} width="100%">
                  {validationMessage && (
                    <Banner
                      status="error"
                      title={isEn ? 'Check required fields' : '请检查表单填写'}
                      description={validationMessage}
                      onDismiss={() => setValidationMessage(null)}
                    />
                  )}

                  {formError && (
                    <VStack gap={2} width="100%">
                      <Banner
                        status="error"
                        title={formError.title}
                        description={formError.description}
                        endContent={
                          isRevisionConflict ? (
                            <Button
                              label={isEn ? 'Refresh Latest' : '刷新最新数据'}
                              size="sm"
                              variant="secondary"
                              icon={<Icon icon={ArrowPathIcon} size="sm" />}
                              onClick={() => void handleRefreshLatest()}
                            />
                          ) : undefined
                        }
                      />
                      {formError.referenceItems && formError.referenceItems.length > 0 && (
                        <List edge="flush" hasDividers>
                          {formError.referenceItems.map(ref => (
                            <ListItem key={ref} label={ref} />
                          ))}
                        </List>
                      )}
                    </VStack>
                  )}

                  {/* Group 1 (Expanded by default): Basic Info */}
                  <Section padding={5} width="100%" className="bb-editor-section-card">
                    <VStack gap={4} width="100%">
                      <Heading level={4}>{isEn ? 'Basic Info' : '基本信息'}</Heading>
                      <Grid columns={{ minWidth: 190, max: 2 }} columnGap={4} rowGap={4}>
                        <FormField label={isEn ? 'Stop Name' : '站名'} required>
                          <TextInput
                            label={isEn ? 'Stop Name' : '站名'}
                            isLabelHidden
                            value={draft.name}
                            onChange={name => setDraft(prev => ({ ...prev, name }))}
                            placeholder={isEn ? 'e.g. Sanyang Plaza' : '例如：三阳广场'}
                          />
                        </FormField>
                        <FormField label={isEn ? 'English Name' : '英文站名'}>
                          <TextInput
                            label={isEn ? 'English Name' : '英文站名'}
                            isLabelHidden
                            value={draft.enName}
                            onChange={enName => setDraft(prev => ({ ...prev, enName }))}
                            placeholder="Sanyang Plaza"
                          />
                        </FormField>

                        {directionMode === 'orientation' ? (
                          <FormField label={isEn ? 'Direction' : '方位'} required>
                            <Selector
                              label={isEn ? 'Direction' : '方位'}
                              isLabelHidden
                              value={draft.direction || 'east'}
                              onChange={val => {
                                directionTouchedRef.current = true;
                                setDraft(prev => ({ ...prev, direction: val ?? '' }));
                              }}
                              options={directionOptions}
                            />
                          </FormField>
                        ) : (
                          <FormField label={isEn ? 'Stop Code' : '站点编码'} required>
                            <TextInput
                              label={isEn ? 'Stop Code' : '站点编码'}
                              isLabelHidden
                              value={draft.direction}
                              onChange={direction => {
                                directionTouchedRef.current = true;
                                setDraft(prev => ({ ...prev, direction }));
                              }}
                              placeholder={isEn ? 'e.g. 0 / A1 / B2' : '例如：0 / A1 / B2'}
                            />
                          </FormField>
                        )}

                        <FormField label={isEn ? 'Status' : '运营状态'} required>
                          <Selector
                            label={isEn ? 'Status' : '运营状态'}
                            isLabelHidden
                            value={draft.status}
                            onChange={v =>
                              setDraft(prev => ({
                                ...prev,
                                status: v === 'disabled' ? 'disabled' : 'active',
                              }))
                            }
                            options={[
                              { value: 'active', label: isEn ? 'Active' : '启用' },
                              { value: 'disabled', label: isEn ? 'Disabled' : '停用' },
                            ]}
                          />
                        </FormField>
                      </Grid>
                    </VStack>
                  </Section>

                  {/* Group 2 (Expanded by default): Coordinates & Region (NO manual region lock toggle!) */}
                  <Section padding={5} width="100%" className="bb-editor-section-card">
                    <VStack gap={4} width="100%">
                      <HStack hAlign="between" vAlign="center" gap={2} width="100%" wrap="wrap">
                        <Heading level={4}>
                          {isEn ? 'Coordinates & Region' : '坐标与行政区划'}
                        </Heading>
                        <Button
                          label={isEn ? 'Recognize Region' : '识别区划'}
                          variant="secondary"
                          size="sm"
                          isLoading={regeoBusy}
                          isDisabled={!hasValidCoord}
                          onClick={() => {
                            if (hasValidCoord) void runServerRegeo(parsedLng, parsedLat!);
                          }}
                        />
                      </HStack>

                      <Grid columns={{ minWidth: 190, max: 2 }} columnGap={4} rowGap={4}>
                        <FormField label={isEn ? 'Longitude (GCJ-02)' : '经度'}>
                          <TextInput
                            label={isEn ? 'Longitude' : '经度'}
                            isLabelHidden
                            value={draft.lngText}
                            onChange={lngText => setDraft(prev => ({ ...prev, lngText }))}
                            placeholder="120.301200"
                          />
                        </FormField>
                        <FormField label={isEn ? 'Latitude (GCJ-02)' : '纬度'}>
                          <TextInput
                            label={isEn ? 'Latitude' : '纬度'}
                            isLabelHidden
                            value={draft.latText}
                            onChange={latText => setDraft(prev => ({ ...prev, latText }))}
                            placeholder="31.576800"
                          />
                        </FormField>
                      </Grid>

                      {coordDraftWarning && (
                        <Text type="supporting" className="bb-r13-error-text">
                          {coordDraftWarning}
                        </Text>
                      )}
                      {!coordDraftWarning && resolvedAddress && (
                        <Text type="supporting" color="secondary">
                          {`${isEn ? 'Recognized: ' : '已识别：'}${resolvedAddress}`}
                        </Text>
                      )}

                      <Grid columns={{ minWidth: 132, max: 3 }} columnGap={3} rowGap={4}>
                        <FormField label={isEn ? 'City' : '城市'}>
                          <Selector
                            label={isEn ? 'City' : '城市'}
                            isLabelHidden
                            hasClear
                            placeholder={isEn ? 'City' : '选择城市'}
                            value={draft.cityId}
                            onChange={v =>
                              setDraft(prev => ({
                                ...prev,
                                cityId: v || null,
                                districtId: null,
                                streetId: null,
                              }))
                            }
                            options={cities.map(c => ({
                              value: c.id,
                              label: getMonolingualLabel(c.labels, locale, c.name),
                            }))}
                          />
                        </FormField>
                        <FormField label={isEn ? 'District' : '行政区'}>
                          <Selector
                            label={isEn ? 'District' : '行政区'}
                            isLabelHidden
                            hasClear
                            placeholder={isEn ? 'District' : '选择行政区'}
                            value={draft.districtId}
                            onChange={v =>
                              setDraft(prev => ({
                                ...prev,
                                districtId: v || null,
                                streetId: null,
                              }))
                            }
                            options={districts.map(d => ({
                              value: d.id,
                              label: getMonolingualLabel(d.labels, locale, d.name),
                            }))}
                          />
                        </FormField>
                        <FormField label={isEn ? 'Street' : '街道'}>
                          <Selector
                            label={isEn ? 'Street' : '街道'}
                            isLabelHidden
                            hasClear
                            placeholder={isEn ? 'Street' : '选择街道'}
                            value={draft.streetId}
                            onChange={v => setDraft(prev => ({ ...prev, streetId: v || null }))}
                            options={streets.map(st => ({
                              value: st.id,
                              label: getMonolingualLabel(st.labels, locale, st.name),
                            }))}
                          />
                        </FormField>
                      </Grid>

                      <FormField label={isEn ? 'Road Segment' : '所属路段'}>
                        <Selector
                          label={isEn ? 'Road Segment' : '所属路段'}
                          isLabelHidden
                          hasClear
                          placeholder={isEn ? 'Select road segment' : '选择所属路段'}
                          value={draft.roadCode || null}
                          onChange={v => setDraft(prev => ({ ...prev, roadCode: v ?? '' }))}
                          options={roadOptions}
                        />
                      </FormField>
                    </VStack>
                  </Section>

                  {/* Group 3 (Collapsible, defaultIsOpen=false): Platform & Service (sole facility field: platformTypeCode) */}
                  <Section padding={4} width="100%" className="bb-editor-section-card">
                    <Collapsible
                      defaultIsOpen={false}
                      trigger={
                        <HStack hAlign="between" vAlign="center" gap={2} width="100%">
                          <Text type="label" weight="semibold">
                            {isEn ? 'Platform & Service' : '站台与服务信息'}
                          </Text>
                          <Text type="supporting" color="secondary" maxLines={1}>
                            {platformSummary}
                          </Text>
                        </HStack>
                      }
                    >
                      <VStack gap={4} paddingBlockStart={3} width="100%">
                        <Divider />
                        <Grid columns={{ minWidth: 190, max: 2 }} columnGap={4} rowGap={4}>
                          <FormField label={isEn ? 'Platform Type' : '站台类型'}>
                            <Selector
                              label={isEn ? 'Platform Type' : '站台类型'}
                              isLabelHidden
                              hasClear
                              placeholder={isEn ? 'Select platform type' : '选择站台类型'}
                              value={draft.platformTypeCode || null}
                              onChange={v =>
                                setDraft(prev => ({ ...prev, platformTypeCode: v ?? '' }))
                              }
                              options={platformOptions}
                            />
                          </FormField>
                          <FormField label={isEn ? 'QR / E-Sign URL' : '电子站牌 / 二维码链接'}>
                            <TextInput
                              label={isEn ? 'QR / E-Sign URL' : '电子站牌 / 二维码链接'}
                              isLabelHidden
                              value={draft.qrUrl}
                              onChange={qrUrl => setDraft(prev => ({ ...prev, qrUrl }))}
                              placeholder="https://..."
                            />
                          </FormField>
                        </Grid>
                        <FormField label={isEn ? 'Remark' : '备注'}>
                          <TextInput
                            label={isEn ? 'Remark' : '备注'}
                            isLabelHidden
                            value={draft.remark}
                            onChange={remark => setDraft(prev => ({ ...prev, remark }))}
                            placeholder={isEn ? 'Optional stop notes' : '补充站点说明'}
                          />
                        </FormField>
                      </VStack>
                    </Collapsible>
                  </Section>

                  {/* Group 4 (Collapsible, defaultIsOpen=false): Custom Fields */}
                  <Section padding={4} width="100%" className="bb-editor-section-card">
                    <Collapsible
                      defaultIsOpen={false}
                      trigger={
                        <HStack hAlign="between" vAlign="center" gap={2} width="100%">
                          <Text type="label" weight="semibold">
                            {isEn ? 'Custom Fields' : '扩展属性'}
                          </Text>
                          <Text type="supporting" color="secondary" hasTabularNumbers>
                            {customFieldsSummary}
                          </Text>
                        </HStack>
                      }
                    >
                      <VStack gap={4} paddingBlockStart={3} width="100%">
                        <Divider />
                        {activeCustomFields.length === 0 ? (
                          <Text type="supporting" color="secondary">
                            {isEn
                              ? 'No active stop-level custom fields.'
                              : '当前租户尚未启用站点级动态扩展字段。'}
                          </Text>
                        ) : (
                          <Grid columns={{ minWidth: 190, max: 2 }} columnGap={4} rowGap={4}>
                            {activeCustomFields.map(cf => {
                              const cfLabel = getMonolingualLabel(cf.labels, locale, cf.fieldKey);
                              const cur = draft.extraProperties[cf.fieldKey];
                              if (cf.dataType === 'select' && cf.codeTableCategory) {
                                return (
                                  <FormField key={cf.id} label={cfLabel}>
                                    <Selector
                                      label={cfLabel}
                                      isLabelHidden
                                      hasClear
                                      value={typeof cur === 'string' ? cur : null}
                                      onChange={val =>
                                        setDraft(prev => ({
                                          ...prev,
                                          extraProperties: {
                                            ...prev.extraProperties,
                                            [cf.fieldKey]: val || null,
                                          },
                                        }))
                                      }
                                      options={buildCodeTableOptions(
                                        codeTables.filter(c => c.category === cf.codeTableCategory),
                                        locale,
                                        { preserveCode: typeof cur === 'string' ? cur : null },
                                      )}
                                    />
                                  </FormField>
                                );
                              }
                              const displayVal = Array.isArray(cur)
                                ? cur.join(', ')
                                : cur !== null && cur !== undefined
                                  ? String(cur)
                                  : '';
                              return (
                                <FormField key={cf.id} label={cfLabel}>
                                  <TextInput
                                    label={cfLabel}
                                    isLabelHidden
                                    value={displayVal}
                                    onChange={val =>
                                      setDraft(prev => ({
                                        ...prev,
                                        extraProperties: {
                                          ...prev.extraProperties,
                                          [cf.fieldKey]: val,
                                        },
                                      }))
                                    }
                                  />
                                </FormField>
                              );
                            })}
                          </Grid>
                        )}
                      </VStack>
                    </Collapsible>
                  </Section>

                  {/* Group 5 (Collapsible, defaultIsOpen=false): Live Auto-Snapped Landmarks, Metro & Opposite Stop */}
                  <Section padding={4} width="100%" className="bb-editor-section-card">
                    <Collapsible
                      defaultIsOpen={false}
                      trigger={
                        <HStack hAlign="between" vAlign="center" gap={2} width="100%">
                          <Text type="label" weight="semibold">
                            {isEn
                              ? 'Auto-Snapped Landmarks & Metro'
                              : '周边自动吸附与换乘参考'}
                          </Text>
                          <Text type="supporting" color="secondary" hasTabularNumbers>
                            {snapSummary}
                          </Text>
                        </HStack>
                      }
                    >
                      <VStack gap={3} paddingBlockStart={3} width="100%">
                        <Divider />
                        <VStack gap={1} width="100%">
                          <Text type="supporting" weight="semibold" color="secondary">
                            {isEn ? 'Opposite Stop (≤300m)' : '对向站点（≤300m 实时判定）'}
                          </Text>
                          {liveOpposite ? (
                            <HStack gap={2} vAlign="center" wrap="wrap">
                              <Text type="body" weight="medium">
                                {liveOpposite.name}
                              </Text>
                              <Token
                                size="sm"
                                color="blue"
                                label={formatStopDirectionLabel(
                                  liveOpposite.direction,
                                  directionMode,
                                  codeTables,
                                  locale,
                                )}
                              />
                              <Text type="supporting" color="secondary" hasTabularNumbers>
                                {`${Math.round(liveOpposite.distanceMeters)}m`}
                              </Text>
                            </HStack>
                          ) : (
                            <Text type="supporting" color="secondary">
                              {hasValidCoord
                                ? isEn
                                  ? 'No same-name opposite stop within 300m'
                                  : '300m 内无同名对向站'
                                : isEn
                                  ? 'Enter valid coordinates to calculate'
                                  : '录入有效坐标后实时判定'}
                            </Text>
                          )}
                        </VStack>

                        <VStack gap={1} width="100%">
                          <Text type="supporting" weight="semibold" color="secondary">
                            {isEn ? 'Derived Metro Transfers' : '派生换乘地铁'}
                          </Text>
                          {metroTransfers.length > 0 ? (
                            <HStack gap={1.5} wrap="wrap">
                              {metroTransfers.map(ml => (
                                <Token
                                  key={ml.metroLineId}
                                  size="sm"
                                  color="blue"
                                  label={`${getMonolingualLabel(ml.labels, locale, ml.name)} · ${Math.round(ml.distanceMeters)}m`}
                                />
                              ))}
                            </HStack>
                          ) : (
                            <Text type="supporting" color="secondary">
                              {isEn ? 'No metro transfers derived' : '无命中地铁换乘'}
                            </Text>
                          )}
                        </VStack>

                        <List
                          edge="flush"
                          hasDividers
                          header={
                            <Text type="supporting" weight="semibold" color="secondary">
                              {isEn ? 'Snapped Landmarks (Read-Only)' : '空间自动吸附地标（只读）'}
                            </Text>
                          }
                        >
                          {snappedLandmarks.length === 0 ? (
                            <ListItem
                              isDisabled
                              label={
                                hasValidCoord
                                  ? isEn
                                    ? 'No landmarks within radiation range'
                                    : '周边无命中辐射半径的地标'
                                  : isEn
                                    ? 'Valid coordinates required'
                                    : '无有效坐标'
                              }
                            />
                          ) : (
                            snappedLandmarks.map(lm => (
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
                    </Collapsible>
                  </Section>

                  {/* Group 6 (Collapsible, defaultIsOpen=false): Live R13 Non-Blocking Health Hints */}
                  <Section padding={4} width="100%" className="bb-editor-section-card">
                    <Collapsible
                      defaultIsOpen={false}
                      trigger={
                        <HStack hAlign="between" vAlign="center" gap={2} width="100%">
                          <Text type="label" weight="semibold">
                            {isEn ? 'R13 Health Hints' : 'R13 数据体检'}
                          </Text>
                          <Token
                            size="sm"
                            color={liveR13Warnings.length === 0 ? 'green' : 'yellow'}
                            label={r13Summary}
                          />
                        </HStack>
                      }
                    >
                      <VStack gap={2} paddingBlockStart={3} width="100%">
                        <Divider />
                        {liveR13Warnings.length === 0 ? (
                          <Text type="supporting" color="secondary">
                            {isEn
                              ? 'All stop-level R13 quality checks passed.'
                              : '站点级 R13 数据质量检查全部通过。'}
                          </Text>
                        ) : (
                          <List edge="flush" hasDividers>
                            {liveR13Warnings.map(w => (
                              <ListItem
                                key={w.ruleCode}
                                label={w.ruleCode}
                                description={w.message}
                                endContent={
                                  <Token
                                    size="sm"
                                    color={w.severity === 'warn' ? 'yellow' : 'blue'}
                                    label={w.severity === 'warn' ? (isEn ? 'Warn' : '提醒') : (isEn ? 'Info' : '提示')}
                                  />
                                }
                              />
                            ))}
                          </List>
                        )}
                      </VStack>
                    </Collapsible>
                  </Section>

                </VStack>
              </LayoutContent>
            </VStack>
          </VStack>
        </LayoutContent>
      }
    />

    {pendingNavAction !== null && (
      <Dialog
        isOpen
        purpose="required"
        onOpenChange={open => {
          if (!open) setPendingNavAction(null);
        }}
      >
        <DialogHeader
          title={isEn ? 'Unsaved changes' : '当前站点有未保存的修改'}
          onOpenChange={() => setPendingNavAction(null)}
        />
        <VStack gap={4} width="100%">
          <Text type="body" color="secondary">
            {isEn
              ? 'Leaving or switching stops now will discard your unsaved edits. Save or discard before continuing?'
              : '切换站点或离开当前页面将丢失尚未保存的表单修改。请选择继续编辑、放弃修改或先保存后切换。'}
          </Text>
          <HStack gap={2} hAlign="end" vAlign="center" wrap="wrap" width="100%">
            <Button
              label={isEn ? 'Stay & Keep Editing' : '继续编辑'}
              variant="secondary"
              size="sm"
              onClick={() => setPendingNavAction(null)}
            />
            <Button
              label={isEn ? 'Discard & Continue' : '放弃修改并切换'}
              variant="destructive"
              size="sm"
              onClick={() => executeNavAction(pendingNavAction)}
            />
            {canWrite && (
              <Button
                label={isEn ? 'Save & Continue' : '保存并切换'}
                variant="primary"
                size="sm"
                isLoading={saveMutation.isPending}
                onClick={() => saveMutation.mutate(pendingNavAction)}
              />
            )}
          </HStack>
        </VStack>
      </Dialog>
    )}
    </>
  );
}

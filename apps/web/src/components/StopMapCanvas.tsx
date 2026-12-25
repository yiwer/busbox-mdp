import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Icon } from '@astryxdesign/core/Icon';
import { IconButton } from '@astryxdesign/core/IconButton';
import { HStack, Layout, StackItem, VStack } from '@astryxdesign/core/Layout';
import { StatusDot } from '@astryxdesign/core/StatusDot';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import {
  GlobeAsiaAustraliaIcon,
  MapIcon,
  MapPinIcon,
  MinusIcon,
  MoonIcon,
  PlusIcon,
  SunIcon,
} from '@heroicons/react/24/outline';
import type {
  CodeTableEntry,
  StopViewportResponse,
  ViewportBounds,
  ViewportPointSummary,
} from '../api/types';
import type { AppLocale } from '../i18n/locale';
import { dimmedPatternColor } from '../domain/lineHelpers';
import {
  formatStopDirectionLabel,
  isValidGcj02Coord,
  normalizeNfkcQuery,
} from '../domain/stopHelpers';
import {
  inViewport,
  mapTextMetrics,
  resolveLodTier,
  StopScreenGrid,
  type MapLodTier,
  type MapPoint,
} from '../domain/stopMapGeometry';
import {
  streetBasemapOptions,
  type AmapMapInstance,
  type AmapMarkerInstance,
  type AmapMassMarksInstance,
  type AmapPolylineInstance,
  type AmapSdk,
  type AmapTextInstance,
} from '../map/amapAdapter';
import { useAmapSdkLoader } from '../map/MapContext';
import { escapeMapHtml, resolveCssTokenToRgbHex } from '../map/mapMarkerUtils';
import type { StopMapCamera } from '../state/stopMapStore';
import { PatternColorDot } from './PatternColorDot';
import type { StopMapRouteOverlay } from './StopOverviewCard';

export type { StopMapRouteOverlay };

const DOUBLE_CLICK_MS = 400;
const OVERLAP_PAGE_SIZE = 25;

function cloneMassMarksData(rows: readonly MapPoint[]): MapPoint[] {
  return rows.map(row => ({ ...row, lnglat: [row.lnglat[0], row.lnglat[1]] }));
}

function buildDotDataUrl(
  fillColor: string,
  strokeColor: string,
  size: number,
  ringColor?: string,
): string {
  if (typeof document === 'undefined') return '';
  try {
    const dpr = 2;
    const c = document.createElement('canvas');
    c.width = size * dpr;
    c.height = size * dpr;
    const ctx = c.getContext('2d');
    if (!ctx) return '';
    ctx.scale(dpr, dpr);
    const half = size / 2;
    if (ringColor) {
      ctx.beginPath();
      ctx.arc(half, half, half - 1, 0, Math.PI * 2);
      ctx.strokeStyle = ringColor;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(half, half, ringColor ? half - 4.5 : half - 1.5, 0, Math.PI * 2);
    ctx.fillStyle = fillColor;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = strokeColor;
    ctx.stroke();
    return c.toDataURL('image/png');
  } catch {
    return '';
  }
}

function buildMarkerDotHtml(size: number, fill: string, border: string, markerTag?: string): string {
  const attr = markerTag ? ` data-marker="${markerTag}"` : '';
  return (
    '<div' +
    attr +
    ' style="box-sizing:border-box;width:' +
    size +
    'px;height:' +
    size +
    'px;border-radius:999px;background:' +
    fill +
    ';border:2px solid ' +
    border +
    ';box-shadow:0 1px 4px rgba(0,0,0,0.25)"></div>'
  );
}

function buildCurrentStopBeaconHtml(fill: string, border: string): string {
  return (
    '<div data-beacon="current-stop" style="box-sizing:border-box;width:36px;height:36px;border-radius:999px;display:flex;align-items:center;justify-content:center;' +
    'background:color-mix(in srgb,' +
    fill +
    ' 20%,transparent);' +
    'border:2px solid color-mix(in srgb,' +
    fill +
    ' 78%,transparent);' +
    'box-shadow:0 0 0 3px color-mix(in srgb,' +
    fill +
    ' 16%,transparent),0 3px 12px color-mix(in srgb,' +
    fill +
    ' 42%,transparent)">' +
    '<div style="box-sizing:border-box;width:18px;height:18px;border-radius:999px;display:flex;align-items:center;justify-content:center;' +
    'background:' +
    fill +
    ';border:2.5px solid ' +
    border +
    ';box-shadow:0 1px 4px rgba(0,0,0,0.28)">' +
    '<div style="width:5px;height:5px;border-radius:999px;background:' +
    border +
    '"></div>' +
    '</div></div>'
  );
}

function buildOppositeStopRingHtml(fill: string, border: string): string {
  return (
    '<div data-marker="opposite-stop" style="box-sizing:border-box;width:22px;height:22px;border-radius:999px;display:flex;align-items:center;justify-content:center;' +
    'background:color-mix(in srgb,' +
    fill +
    ' 24%,transparent);' +
    'border:2px solid ' +
    fill +
    ';box-shadow:0 1px 5px rgba(0,0,0,0.24)">' +
    '<div style="box-sizing:border-box;width:10px;height:10px;border-radius:999px;background:' +
    fill +
    ';border:1.5px solid ' +
    border +
    '"></div></div>'
  );
}

function buildClusterBubbleHtml(
  size: number,
  fill: string,
  textColor: string,
  count: number,
): string {
  return (
    '<div style="width:' +
    size +
    'px;height:' +
    size +
    'px;border-radius:999px;background:' +
    fill +
    ';color:' +
    textColor +
    ';border:2px solid ' +
    textColor +
    ';display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:600">' +
    count +
    '</div>'
  );
}

export interface MapOverlayInsets {
  top?: string;
  end?: string;
  bottom?: string;
  start?: string;
}

export interface FocusCoordCommand {
  lng: number;
  lat: number;
  nonce: number;
  zoom?: number;
  force?: boolean;
  offsetEndPx?: number;
}

export interface AnchoredStopCard {
  stopId: string;
  content: ReactNode;
}

function isAnchoredStopCard(value: ReactNode | AnchoredStopCard | null | undefined): value is AnchoredStopCard {
  return (
    typeof value === 'object' &&
    value !== null &&
    'stopId' in value &&
    'content' in value &&
    typeof (value as AnchoredStopCard).stopId === 'string'
  );
}

export interface StopMapCanvasProps {
  locale: AppLocale;
  themeMode: 'light' | 'dark';
  onToggleTheme?: () => void;
  mode?: 'ledger' | 'picker';
  chrome?: 'framed' | 'bleed';
  overlayInsets?: MapOverlayInsets;
  directionMode: string;
  codeTables: readonly CodeTableEntry[];
  viewportData: StopViewportResponse | undefined;
  selectedStopId: string | null;
  highlightedStopId?: string | null;
  oppositeStopId?: string | null;
  focusCoord?: FocusCoordCommand | null;
  draftCoord?: { lng: number; lat: number } | null;
  draftStopName?: string;
  draftDirection?: string;
  isPicking?: boolean;
  initialCamera?: StopMapCamera | null;
  onCameraChange?: (camera: StopMapCamera) => void;
  onViewportChange?: (
    bounds: ViewportBounds | null,
    zoom: number,
    status: 'loading' | 'live' | 'unavailable',
  ) => void;
  onSelectStop?: (stopId: string) => void;
  onOpenStop?: (stopId: string) => void;
  onBlankClick?: () => void;
  onPickCoord?: (lng: number, lat: number) => void;
  stopCard?: ReactNode | AnchoredStopCard | null;
  topStartOverlay?: ReactNode;
  topEndOverlay?: ReactNode;
  routeOverlays?: readonly StopMapRouteOverlay[];
  routeFitNonce?: number;
  onClickRouteOverlay?: (overlayId: string) => void;
}

/**
 * Production Amap 2D GCJ-02 street map canvas driven by real `/api/v2/stops/viewport`.
 *
 * Supports:
 * - Light/Dark basemap switching via `setMapStyle` preserving camera (`center`/`zoom`);
 * - Graceful failure + retry UI without blocking normal ledger editing;
 * - 3-level LOD: `<13` grid cluster bubbles, `13..15` reusable MassMarks, `>=15` collision-avoiding labels;
 * - >25 coincident stops pagination + cross-page NFKC search;
 * - Picker mode cobalt-blue current-stop beacon (`--color-info`), opposite-stop ring, green double-ring peers,
 *   passing-route polyline overlays with click-to-highlight, overlay insets, and double-click stop switching.
 */
export function StopMapCanvas({
  locale,
  themeMode,
  onToggleTheme,
  mode = 'ledger',
  chrome = 'bleed',
  overlayInsets,
  directionMode,
  codeTables,
  viewportData,
  selectedStopId,
  highlightedStopId,
  oppositeStopId,
  focusCoord,
  draftCoord: proposedDraftCoord,
  draftStopName,
  draftDirection,
  isPicking = false,
  initialCamera,
  onCameraChange,
  onViewportChange,
  onSelectStop,
  onOpenStop,
  onBlankClick,
  onPickCoord,
  stopCard,
  topStartOverlay,
  topEndOverlay,
  routeOverlays,
  routeFitNonce,
  onClickRouteOverlay,
}: StopMapCanvasProps) {
  const isEn = locale === 'en-US';
  const loadAmapSdk = useAmapSdkLoader();

  const draftCoord =
    proposedDraftCoord && isValidGcj02Coord(proposedDraftCoord.lng, proposedDraftCoord.lat)
      ? proposedDraftCoord
      : null;

  const hostRef = useRef<HTMLDivElement>(null);
  const topBarRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const sdkRef = useRef<AmapSdk | null>(null);
  const mapRef = useRef<AmapMapInstance | null>(null);
  const basemapThemeRef = useRef(themeMode);

  const massMarksRef = useRef<AmapMassMarksInstance | null>(null);
  const hoverRef = useRef<AmapTextInstance | null>(null);
  const labelLayersRef = useRef(
    new Map<string, { layer: AmapTextInstance; row: MapPoint; selected: boolean }>(),
  );
  const clusterLayersRef = useRef(
    new Map<string, { layer: AmapMarkerInstance; signature: string }>(),
  );
  const routeLinesRef = useRef<AmapPolylineInstance[]>([]);
  const lastRouteFitNonceRef = useRef(0);
  const retainedRowsRef = useRef<MapPoint[] | null>(null);
  const retainedPaletteRef = useRef<unknown>(null);

  const defaultZoom = initialCamera?.zoom ?? (mode === 'picker' ? 16 : 12);
  const [zoom, setZoom] = useState(defaultZoom);
  const [center, setCenter] = useState<[number, number]>(() => {
    if (draftCoord) return [draftCoord.lng, draftCoord.lat];
    if (initialCamera) return initialCamera.center;
    return [120.3012, 31.5768];
  });
  const [liveBounds, setLiveBounds] = useState<ViewportBounds | null>(null);
  const [sdkState, setSdkState] = useState<'loading' | 'live' | 'unavailable'>('loading');
  const [loadAttempt, setLoadAttempt] = useState(0);

  const [overlapIds, setOverlapIds] = useState<string[]>([]);
  const [overlapPage, setOverlapPage] = useState(0);
  const [overlapQuery, setOverlapQuery] = useState('');

  const pointClickSeqRef = useRef(0);
  const handlingPointClickRef = useRef(false);
  const lastHitRef = useRef<{ id: string; at: number } | null>(null);
  const lastOpenedAtRef = useRef(0);

  const isPickingRef = useRef(isPicking);
  isPickingRef.current = isPicking;
  const onPickRef = useRef(onPickCoord);
  onPickRef.current = onPickCoord;
  const onSelectRef = useRef(onSelectStop);
  onSelectRef.current = onSelectStop;
  const onOpenRef = useRef(onOpenStop);
  onOpenRef.current = onOpenStop;
  const onBlankRef = useRef(onBlankClick);
  onBlankRef.current = onBlankClick;
  const onClickRouteRef = useRef(onClickRouteOverlay);
  onClickRouteRef.current = onClickRouteOverlay;
  const cameraListenerRef = useRef(onCameraChange);
  cameraListenerRef.current = onCameraChange;
  const viewportListenerRef = useRef(onViewportChange);
  viewportListenerRef.current = onViewportChange;

  const lod: MapLodTier = resolveLodTier(zoom);
  const excludedId = mode === 'picker' ? selectedStopId : null;

  const pointsById = useMemo(() => {
    const map = new Map<string, ViewportPointSummary>();
    for (const pt of viewportData?.points ?? []) {
      map.set(pt.id, pt);
    }
    return map;
  }, [viewportData?.points]);

  // Anchored stop-card projection (with graceful fallback in headless/zero-size containers)
  const anchoredCard = isAnchoredStopCard(stopCard) ? stopCard : null;
  const cardStopPoint = anchoredCard ? pointsById.get(anchoredCard.stopId) : undefined;
  const cardTargetRef = useRef<[number, number] | null>(null);
  cardTargetRef.current = cardStopPoint ? [cardStopPoint.lng, cardStopPoint.lat] : null;
  const [cardPoint, setCardPoint] = useState<{ x: number; top: number; offscreen: boolean } | null>(
    null,
  );
  const cardFrameRef = useRef(0);

  const syncCardPoint = useCallback(() => {
    const map = mapRef.current;
    const host = hostRef.current;
    const target = cardTargetRef.current;
    if (!target || !host || !map?.lngLatToContainer) {
      setCardPoint(prev => (prev ? null : prev));
      return;
    }
    const width = host.clientWidth;
    const height = host.clientHeight;
    if (width <= 0 || height <= 0) {
      // Headless / JSDOM fallback: let CSS `.bb-map-stop-card` position the card cleanly.
      setCardPoint(prev => (prev ? null : prev));
      return;
    }
    try {
      const pixel = map.lngLatToContainer(target);
      const x = pixel.getX();
      const y = pixel.getY();
      if (x < 0 || y < 0 || x > width || y > height) {
        setCardPoint(prev => (prev?.offscreen ? prev : { x: 0, top: 0, offscreen: true }));
        return;
      }
      const edgePad = 16;
      const measuredTopBar = topBarRef.current?.offsetHeight ?? 0;
      const topPad =
        measuredTopBar > 0
          ? Math.min(measuredTopBar + 24, Math.max(edgePad, height - 220))
          : edgePad;
      const pinGap = 18;
      const maxCardHeight = Math.max(0, height - topPad - edgePad);
      const cardHeight = Math.min(cardRef.current?.offsetHeight || 300, maxCardHeight);
      const aboveTop = y - pinGap - cardHeight;
      const belowTop = y + pinGap;
      let rawTop: number;
      if (aboveTop >= topPad) {
        rawTop = aboveTop;
      } else if (belowTop + cardHeight <= height - edgePad) {
        rawTop = belowTop;
      } else {
        rawTop = y - topPad >= height - edgePad - y ? aboveTop : belowTop;
      }
      const clampedTop = Math.max(
        topPad,
        Math.min(rawTop, Math.max(topPad, height - edgePad - cardHeight)),
      );
      const next = { x: Math.round(x), top: Math.round(clampedTop), offscreen: false };
      setCardPoint(prev =>
        prev &&
        !prev.offscreen &&
        prev.x === next.x &&
        prev.top === next.top
          ? prev
          : next,
      );
    } catch {
      // ignore teardown race
    }
  }, []);

  const scheduleCardSync = useCallback(() => {
    if (cardFrameRef.current || !cardTargetRef.current) return;
    cardFrameRef.current = requestAnimationFrame(() => {
      cardFrameRef.current = 0;
      syncCardPoint();
    });
  }, [syncCardPoint]);

  useLayoutEffect(() => {
    syncCardPoint();
  }, [
    syncCardPoint,
    cardStopPoint?.id,
    cardStopPoint?.lng,
    cardStopPoint?.lat,
    liveBounds,
    zoom,
    sdkState,
  ]);

  useEffect(
    () => () => {
      if (cardFrameRef.current) cancelAnimationFrame(cardFrameRef.current);
    },
    [],
  );

  const syncViewportFromMap = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;
    try {
      const z = map.getZoom();
      const c = map.getCenter();
      const bounds = map.getBounds();
      setZoom(z);
      if (c) {
        const nextCenter: [number, number] = [c.getLng(), c.getLat()];
        setCenter(prev =>
          prev[0] === nextCenter[0] && prev[1] === nextCenter[1] ? prev : nextCenter,
        );
        cameraListenerRef.current?.({ center: nextCenter, zoom: z });
      }
      if (bounds) {
        const sw = bounds.getSouthWest();
        const ne = bounds.getNorthEast();
        const nextBounds: ViewportBounds = {
          minLng: sw.getLng(),
          minLat: sw.getLat(),
          maxLng: ne.getLng(),
          maxLat: ne.getLat(),
        };
        setLiveBounds(prev =>
          prev &&
          prev.minLng === nextBounds.minLng &&
          prev.minLat === nextBounds.minLat &&
          prev.maxLng === nextBounds.maxLng &&
          prev.maxLat === nextBounds.maxLat
            ? prev
            : nextBounds,
        );
      }
    } catch {
      // ignore teardown race
    }
  }, []);

  useEffect(() => {
    viewportListenerRef.current?.(sdkState === 'live' ? liveBounds : null, zoom, sdkState);
  }, [liveBounds, zoom, sdkState]);

  const applyCamera = useCallback((nextCenter: [number, number], nextZoom: number) => {
    const clampedZoom = Math.max(3, Math.min(18, Math.round(nextZoom)));
    mapRef.current?.setZoomAndCenter(clampedZoom, nextCenter);
  }, []);

  // Initialize / retry AMap instance
  useEffect(() => {
    let active = true;
    let ro: ResizeObserver | null = null;
    let interactive = false;
    let tileTimedOut = false;
    let tileTimeout: ReturnType<typeof setTimeout> | undefined;

    void loadAmapSdk().then(sdk => {
      if (!active) return;
      if (!sdk || !hostRef.current) {
        sdkRef.current = null;
        setSdkState('unavailable');
        return;
      }
      sdkRef.current = sdk;
      try {
        const map = new sdk.Map(hostRef.current, {
          ...streetBasemapOptions(basemapThemeRef.current),
          rotateEnable: false,
          zoom,
          center,
        });
        mapRef.current = map;

        tileTimeout = setTimeout(() => {
          tileTimedOut = true;
          if (active) setSdkState('unavailable');
        }, 15_000);

        map.on('complete', () => {
          if (!active || tileTimedOut) return;
          clearTimeout(tileTimeout);
          interactive = true;
          setSdkState('live');
          syncViewportFromMap();
        });

        const onCameraEnd = () => {
          if (active && interactive) syncViewportFromMap();
        };
        map.on('zoomend', onCameraEnd);
        map.on('moveend', onCameraEnd);
        map.on('resize', onCameraEnd);
        map.on('mapmove', scheduleCardSync);
        map.on('zoomchange', scheduleCardSync);

        map.on('click', evt => {
          if (!interactive) return;
          const payload = evt as { lnglat?: { getLng(): number; getLat(): number } } | undefined;
          if (!payload?.lnglat) return;
          const lng = Number(payload.lnglat.getLng().toFixed(6));
          const lat = Number(payload.lnglat.getLat().toFixed(6));
          if (isPickingRef.current) {
            onPickRef.current?.(lng, lat);
          } else if (!handlingPointClickRef.current) {
            const seq = pointClickSeqRef.current;
            queueMicrotask(() => {
              if (active && seq === pointClickSeqRef.current) {
                lastHitRef.current = null;
                onBlankRef.current?.();
              }
            });
          }
        });

        if (typeof ResizeObserver !== 'undefined' && hostRef.current) {
          ro = new ResizeObserver(() => {
            try {
              mapRef.current?.resize?.();
              onCameraEnd();
            } catch {
              // ignore
            }
          });
          ro.observe(hostRef.current);
        }
      } catch {
        setSdkState('unavailable');
      }
    });

    return () => {
      active = false;
      clearTimeout(tileTimeout);
      ro?.disconnect();
      massMarksRef.current?.setMap(null);
      massMarksRef.current = null;
      hoverRef.current?.setMap(null);
      hoverRef.current = null;
      for (const item of labelLayersRef.current.values()) item.layer.setMap(null);
      labelLayersRef.current.clear();
      for (const item of clusterLayersRef.current.values()) item.layer.setMap(null);
      clusterLayersRef.current.clear();
      for (const line of routeLinesRef.current) line.setMap(null);
      routeLinesRef.current = [];
      retainedRowsRef.current = null;
      retainedPaletteRef.current = null;
      if (mapRef.current) {
        try {
          mapRef.current.destroy();
        } catch {
          // ignore
        }
        mapRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadAttempt, loadAmapSdk]);

  // Native dblclick fallback on map host when AMap suppresses the 2nd overlay click
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const onDoubleClick = (event: MouseEvent) => {
      const now = Date.now();
      if (now - lastOpenedAtRef.current < 300) {
        event.stopPropagation();
        event.preventDefault();
        return;
      }
      const previous = lastHitRef.current;
      const open = onOpenRef.current;
      if (!open || isPickingRef.current || !previous || now - previous.at > DOUBLE_CLICK_MS * 2) {
        return;
      }
      event.stopPropagation();
      event.preventDefault();
      lastHitRef.current = null;
      lastOpenedAtRef.current = now;
      open(previous.id);
    };
    host.addEventListener('dblclick', onDoubleClick, true);
    return () => host.removeEventListener('dblclick', onDoubleClick, true);
  }, [sdkState]);

  // Switch Light / Dark basemap theme WITHOUT recreating map -> strictly preserves camera!
  useEffect(() => {
    if (basemapThemeRef.current !== themeMode) {
      basemapThemeRef.current = themeMode;
      mapRef.current?.setMapStyle(streetBasemapOptions(themeMode).mapStyle);
    }
  }, [themeMode]);

  // Focus external stop coordinate on demand
  useEffect(() => {
    if (
      focusCoord &&
      isValidGcj02Coord(focusCoord.lng, focusCoord.lat) &&
      mapRef.current &&
      sdkState === 'live'
    ) {
      if (
        !focusCoord.force &&
        lod !== 'cluster' &&
        liveBounds &&
        inViewport(focusCoord.lng, focusCoord.lat, liveBounds)
      ) {
        // Still allow explicit focus when offset or force isn't blocking, or if already close
        if (focusCoord.force === false) return;
      }
      const targetZoom = Math.max(zoom, focusCoord.zoom ?? 16);
      let targetLng = focusCoord.lng;
      if (focusCoord.offsetEndPx && focusCoord.offsetEndPx > 0) {
        const hostWidth = hostRef.current?.clientWidth || 1200;
        const clampedEnd = Math.min(focusCoord.offsetEndPx, hostWidth * 0.45);
        const degPerPx = 360 / (256 * Math.pow(2, targetZoom));
        targetLng = focusCoord.lng + (clampedEnd / 2) * degPerPx;
      }
      applyCamera([targetLng, focusCoord.lat], targetZoom);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusCoord?.nonce, sdkState]);

  // Sync cursor with explicit pick-mode guard
  useEffect(() => {
    if (mapRef.current && sdkState === 'live') {
      mapRef.current.setDefaultCursor(isPicking ? 'crosshair' : 'default');
    }
  }, [isPicking, sdkState]);

  // Center on picker draft coord when changed
  useEffect(() => {
    if (mode === 'picker' && draftCoord && mapRef.current && sdkState === 'live') {
      mapRef.current.setCenter([draftCoord.lng, draftCoord.lat]);
    }
  }, [mode, draftCoord?.lng, draftCoord?.lat, sdkState]);

  const committedThemeRef = useRef(themeMode);
  const [themeTick, setThemeTick] = useState(0);
  useLayoutEffect(() => {
    if (committedThemeRef.current !== themeMode) {
      committedThemeRef.current = themeMode;
      setThemeTick(t => t + 1);
    }
  }, [themeMode]);

  const palette = useMemo(() => {
    const sdk = sdkRef.current;
    if (sdkState !== 'live' || !sdk || !hostRef.current) return null;
    const color = (name: string) => resolveCssTokenToRgbHex(hostRef.current, `--color-${name}`);
    const card = color('background-card');
    const surface = color('background-surface');
    const border = color('border');
    const text = color('text-primary');
    const accent = color('accent');
    const info = color('info');
    const muted = color('text-secondary');
    const peer = color('success');
    const warning = color('warning');

    const dot = (fill: string, size: number, zIndex: number, ring?: string) => ({
      url: buildDotDataUrl(fill, surface, size, ring),
      anchor: new sdk.Pixel(size / 2, size / 2),
      size: new sdk.Size(size, size),
      zIndex,
    });
    const isLight = themeMode === 'light';
    return {
      card,
      surface,
      border,
      text,
      accent,
      info,
      peer,
      warning,
      labelBg: isLight ? text : card,
      labelColor: isLight ? card : text,
      labelBorder: isLight ? 'rgba(255, 255, 255, 0.18)' : border,
      labelShadow: isLight ? '0 2px 6px rgba(0, 0, 0, 0.24)' : '0 2px 6px rgba(0, 0, 0, 0.42)',
      selectedBg: info,
      selectedColor: isLight ? card : text,
      selectedBorder: isLight ? card : text,
      selectedShadow: isLight ? '0 2px 8px rgba(0, 0, 0, 0.3)' : '0 2px 8px rgba(0, 0, 0, 0.48)',
      // 0: active stop, 1: disabled stop, 2: selected stop, 3: green double-ring peer stop
      styles: [
        dot(accent, 10, 5),
        dot(muted, 9, 3),
        dot(info, 15, 12),
        dot(peer, 16, 11, peer),
      ],
    };
  }, [themeMode, themeTick, sdkState, loadAttempt]);

  const rows = useMemo<MapPoint[]>(() => {
    if (lod === 'cluster') return [];
    const pts = viewportData?.points ?? [];
    const normDraftName = mode === 'picker' && draftStopName ? normalizeNfkcQuery(draftStopName) : '';
    const hasDraftDir =
      mode === 'picker' && draftDirection !== undefined && draftDirection.trim().length > 0;
    const result: MapPoint[] = [];

    for (const pt of pts) {
      if (pt.id === excludedId) continue;
      const dirLabel = formatStopDirectionLabel(pt.direction, directionMode, codeTables, locale);
      const isSameName =
        mode === 'picker' && normDraftName.length > 0 && normalizeNfkcQuery(pt.name) === normDraftName;
      const isNearbySameDirection =
        mode === 'picker' &&
        hasDraftDir &&
        pt.direction === draftDirection &&
        Boolean(draftCoord) &&
        Math.abs(pt.lng - draftCoord!.lng) < 0.006 &&
        Math.abs(pt.lat - draftCoord!.lat) < 0.006;
      const isPeer = isSameName || isNearbySameDirection;

      result.push({
        stopId: pt.id,
        lnglat: [pt.lng, pt.lat],
        name: `${pt.name} · ${dirLabel}`,
        style: isPeer ? 3 : pt.status === 'disabled' ? 1 : 0,
      });
    }
    return result;
  }, [
    lod,
    viewportData?.points,
    excludedId,
    mode,
    draftStopName,
    draftDirection,
    draftCoord?.lng,
    draftCoord?.lat,
    directionMode,
    codeTables,
    locale,
  ]);

  const textMetrics = useMemo(
    () => (sdkState === 'live' && hostRef.current ? mapTextMetrics(hostRef.current) : null),
    [sdkState],
  );

  const screenGrid = useMemo(() => {
    const map = mapRef.current;
    if (!map || !textMetrics || lod === 'cluster' || rows.length === 0) return null;
    return new StopScreenGrid(rows, map, textMetrics.width);
  }, [rows, zoom, lod, textMetrics]);

  const baseLabels = useMemo(
    () => (lod === 'label' && screenGrid && liveBounds ? screenGrid.baseLabels(liveBounds) : []),
    [lod, screenGrid, liveBounds],
  );

  const selectedPoint = selectedStopId ? pointsById.get(selectedStopId) : undefined;
  const emphasizedPoint =
    mode === 'ledger'
      ? selectedPoint
      : highlightedStopId && highlightedStopId !== excludedId
        ? pointsById.get(highlightedStopId)
        : undefined;
  const selectedInView =
    emphasizedPoint &&
    liveBounds &&
    inViewport(emphasizedPoint.lng, emphasizedPoint.lat, liveBounds)
      ? emphasizedPoint.id
      : null;

  const visibleLabels = useMemo(
    () => (lod === 'label' && screenGrid ? screenGrid.labelsFor(baseLabels, selectedInView) : []),
    [lod, screenGrid, baseLabels, selectedInView],
  );

  // Coincident / local neighborhood disambiguation state
  const overlapStops = useMemo(() => {
    return overlapIds
      .map(id => pointsById.get(id))
      .filter((pt): pt is ViewportPointSummary => Boolean(pt && pt.id !== excludedId));
  }, [overlapIds, pointsById, excludedId]);

  const normalizedOverlapNeedle = normalizeNfkcQuery(overlapQuery);
  const matchingOverlap = useMemo(() => {
    if (!normalizedOverlapNeedle) return overlapStops;
    return overlapStops.filter(stop => {
      const dirLabel = formatStopDirectionLabel(stop.direction, directionMode, codeTables, locale);
      return [stop.id, stop.name, stop.direction, dirLabel].some(val =>
        normalizeNfkcQuery(val).includes(normalizedOverlapNeedle),
      );
    });
  }, [overlapStops, normalizedOverlapNeedle, directionMode, codeTables, locale]);

  const totalOverlapPages = Math.max(1, Math.ceil(matchingOverlap.length / OVERLAP_PAGE_SIZE));
  const safeOverlapPage = Math.max(0, Math.min(overlapPage, totalOverlapPages - 1));

  useEffect(() => {
    setOverlapIds(prev => (prev.length > 0 ? [] : prev));
    setOverlapPage(0);
    setOverlapQuery('');
  }, [zoom, mode, excludedId, sdkState]);

  const presentHits = useCallback((ids: string[]) => {
    if (ids.length > 1) {
      setOverlapPage(0);
      setOverlapQuery('');
      setOverlapIds(ids);
      return;
    }
    if (ids.length === 1) {
      const hitId = ids[0]!;
      const now = Date.now();
      const prev = lastHitRef.current;
      if (onOpenRef.current && prev?.id === hitId && now - prev.at < DOUBLE_CLICK_MS) {
        lastHitRef.current = null;
        lastOpenedAtRef.current = now;
        onOpenRef.current(hitId);
        return;
      }
      lastHitRef.current = { id: hitId, at: now };
      onSelectRef.current?.(hitId);
    }
  }, []);

  const chooseRef = useRef<(id: string) => void>(() => {});
  chooseRef.current = (id: string) => {
    if (isPickingRef.current || (!onSelectRef.current && !onOpenRef.current) || !liveBounds) return;
    handlingPointClickRef.current = true;
    pointClickSeqRef.current += 1;
    queueMicrotask(() => {
      handlingPointClickRef.current = false;
    });
    if (screenGrid) {
      const hits = screenGrid.nearby(id, liveBounds, 6);
      presentHits(hits.length > 0 ? hits : [id]);
    } else {
      presentHits([id]);
    }
  };

  // LOD Level 2 & 3: ONE reusable MassMarks layer + ONE reusable hover label
  const pointTier = lod !== 'cluster';
  useEffect(() => {
    const map = mapRef.current;
    const sdk = sdkRef.current;
    if (!map || !sdk || !palette) return;

    if (!pointTier) {
      massMarksRef.current?.setMap(null);
      massMarksRef.current = null;
      hoverRef.current?.setMap(null);
      hoverRef.current = null;
      retainedRowsRef.current = null;
      retainedPaletteRef.current = null;
      return;
    }

    const hoverStyle = {
      'pointer-events': 'none',
      'background-color': palette.labelBg,
      border: `1px solid ${palette.labelBorder}`,
      color: palette.labelColor,
      'font-size': '11.5px',
      'font-weight': '500',
      'line-height': '18px',
      padding: '2px 7px',
      'border-radius': '6px',
      'box-shadow': palette.labelShadow,
      'white-space': 'nowrap',
    };

    if (!hoverRef.current) {
      const hover = new sdk.Text({
        text: '',
        anchor: 'middle-left',
        offset: new sdk.Pixel(12, 0),
        style: hoverStyle,
        zIndex: 140,
      });
      hover.hide();
      hoverRef.current = hover;
      map.add(hover);
    } else if (retainedPaletteRef.current !== palette) {
      hoverRef.current.setStyle?.(hoverStyle);
    }

    const mass = massMarksRef.current;
    if (!mass) {
      const layer = new sdk.MassMarks(cloneMassMarksData(rows), {
        zIndex: 100,
        cursor: 'inherit',
        style: palette.styles,
      });
      layer.on('mouseover', event => {
        const hit = event.data;
        const hover = hoverRef.current;
        if (!hit || !hover) return;
        map.setDefaultCursor(isPickingRef.current ? 'crosshair' : 'pointer');
        if (labelLayersRef.current.has(hit.stopId)) {
          hover.hide();
          return;
        }
        hover.setText(escapeMapHtml(hit.name));
        hover.setPosition(hit.lnglat);
        hover.show();
      });
      layer.on('mouseout', () => {
        hoverRef.current?.hide();
        map.setDefaultCursor(isPickingRef.current ? 'crosshair' : 'default');
      });
      layer.on('click', event => {
        if (event.data) chooseRef.current(event.data.stopId);
      });
      layer.setMap(map);
      massMarksRef.current = layer;
    } else {
      if (retainedRowsRef.current !== rows) {
        hoverRef.current?.hide();
        mass.setData(cloneMassMarksData(rows));
      }
      if (retainedPaletteRef.current !== palette) {
        mass.setStyle?.(palette.styles);
      }
    }

    retainedRowsRef.current = rows;
    retainedPaletteRef.current = palette;
  }, [rows, palette, pointTier]);

  // LOD Level 3 (zoom >= 15): Reconcile collision-avoiding stop name labels
  const labelPaletteRef = useRef<typeof palette>(null);
  const labelPickingRef = useRef(isPicking);
  useEffect(() => {
    const map = mapRef.current;
    const sdk = sdkRef.current;
    if (!map || !sdk || !palette) return;

    const layers = labelLayersRef.current;
    const ids = new Set(visibleLabels.map(row => row.stopId));
    for (const [id, item] of layers) {
      if (!ids.has(id) || labelPickingRef.current !== isPicking) {
        item.layer.setMap(null);
        layers.delete(id);
      }
    }

    const additions: AmapTextInstance[] = [];
    for (const row of visibleLabels) {
      const id = row.stopId;
      const isSelected = id === selectedInView;
      const item = layers.get(id);
      const side = row.labelSide ?? 'right';
      const anchor = side === 'left' ? 'middle-right' : 'middle-left';
      const offset = new sdk.Pixel(side === 'left' ? -12 : 12, 0);
      const style = {
        color: isSelected ? palette.selectedColor : palette.labelColor,
        'background-color': isSelected ? palette.selectedBg : palette.labelBg,
        border: `${isSelected ? '1.5px solid ' : '1px solid '}${isSelected ? palette.selectedBorder : palette.labelBorder}`,
        'border-radius': '6px',
        'box-shadow': isSelected ? palette.selectedShadow : palette.labelShadow,
        'font-family': textMetrics?.family,
        'font-size': '11.5px',
        'font-weight': isSelected ? '600' : '500',
        'line-height': '18px',
        padding: '2px 7px',
        'white-space': 'nowrap',
        cursor: isPicking ? 'crosshair' : 'pointer',
      };

      if (item) {
        if (item.row !== row) {
          if (item.row.name !== row.name) item.layer.setText(escapeMapHtml(row.name));
          if (item.row.lnglat[0] !== row.lnglat[0] || item.row.lnglat[1] !== row.lnglat[1]) {
            item.layer.setPosition(row.lnglat);
          }
          if ((item.row.labelSide ?? 'right') !== side) {
            item.layer.setAnchor?.(anchor);
            item.layer.setOffset?.(offset);
          }
          item.row = row;
        }
        if (item.selected !== isSelected || labelPaletteRef.current !== palette) {
          item.layer.setStyle?.(style);
          item.layer.setzIndex?.(isSelected ? 135 : 110);
        }
        item.selected = isSelected;
      } else {
        const layer = new sdk.Text({
          text: escapeMapHtml(row.name),
          position: row.lnglat,
          offset,
          anchor,
          bubble: isPicking,
          zIndex: isSelected ? 135 : 110,
          style,
        });
        layer.on('click', () => chooseRef.current(id));
        layers.set(id, { layer, row, selected: isSelected });
        additions.push(layer);
      }
    }

    if (additions.length > 0) map.add(additions);
    labelPickingRef.current = isPicking;
    labelPaletteRef.current = palette;
  }, [visibleLabels, selectedInView, palette, isPicking, textMetrics]);

  // Passing-route polyline overlays: dimmed dashed unselected patterns + vivid halo-backed highlighted pattern
  useEffect(() => {
    const map = mapRef.current;
    const sdk = sdkRef.current;
    if (!map || !sdk || !sdk.Polyline || !palette || sdkState !== 'live') return;

    if (routeLinesRef.current.length > 0) {
      if (typeof map.remove === 'function') map.remove(routeLinesRef.current);
      else for (const line of routeLinesRef.current) line.setMap(null);
      routeLinesRef.current = [];
    }
    if (!routeOverlays || routeOverlays.length === 0) return;

    const created: AmapPolylineInstance[] = [];
    const highlightedLines: AmapPolylineInstance[] = [];

    for (const overlay of routeOverlays) {
      if (overlay.highlighted) continue;
      const dimmedColor = dimmedPatternColor(overlay.color, themeMode);
      for (const path of overlay.paths) {
        if (path.length < 2) continue;
        const line = new sdk.Polyline({
          path,
          strokeColor: dimmedColor,
          strokeOpacity: 0.62,
          strokeWeight: 3,
          strokeStyle: 'dashed',
          strokeDasharray: [7, 6],
          lineJoin: 'round',
          lineCap: 'round',
          zIndex: 45,
          cursor: !isPicking && onClickRouteRef.current ? 'pointer' : 'default',
          bubble: isPicking,
          extData: { overlayId: overlay.id, highlighted: false },
        });
        line.on?.('click', () => {
          if (!isPickingRef.current) onClickRouteRef.current?.(overlay.id);
        });
        created.push(line);
      }
    }

    for (const overlay of routeOverlays) {
      if (!overlay.highlighted) continue;
      for (const path of overlay.paths) {
        if (path.length < 2) continue;
        const halo = new sdk.Polyline({
          path,
          strokeColor: palette.surface,
          strokeWeight: 9,
          strokeOpacity: 0.92,
          lineJoin: 'round',
          lineCap: 'round',
          zIndex: 88,
          bubble: true,
          extData: { overlayId: overlay.id, role: 'halo' },
        });
        const primary = new sdk.Polyline({
          path,
          strokeColor: overlay.color,
          strokeWeight: 5,
          strokeOpacity: 1,
          lineJoin: 'round',
          lineCap: 'round',
          showDir: true,
          zIndex: 92,
          cursor: !isPicking && onClickRouteRef.current ? 'pointer' : 'default',
          bubble: isPicking,
          extData: { overlayId: overlay.id, highlighted: true },
        });
        primary.on?.('click', () => {
          if (!isPickingRef.current) onClickRouteRef.current?.(overlay.id);
        });
        created.push(halo, primary);
        highlightedLines.push(primary);
      }
    }

    routeLinesRef.current = created;
    if (created.length > 0) map.add(created);

    if (routeFitNonce && routeFitNonce !== lastRouteFitNonceRef.current) {
      lastRouteFitNonceRef.current = routeFitNonce;
      const targets = highlightedLines.length > 0 ? highlightedLines : created;
      if (targets.length > 0) {
        map.setFitView?.(targets, false, [84, 76, 56, 68], 16);
      }
    }
  }, [routeOverlays, routeFitNonce, palette, sdkState, isPicking, themeMode]);

  // Independent emphasized-stop marker overlay (never forces MassMarks rebuild)
  useEffect(() => {
    const map = mapRef.current;
    const sdk = sdkRef.current;
    if (!map || !sdk || !palette || !selectedInView || !emphasizedPoint || !pointTier) return;
    const marker = new sdk.Marker({
      position: [emphasizedPoint.lng, emphasizedPoint.lat],
      offset: new sdk.Pixel(-7.5, -7.5),
      zIndex: 130,
      cursor: 'pointer',
      bubble: false,
      content: buildMarkerDotHtml(15, palette.info, palette.surface, 'selected-stop'),
    });
    marker.on('click', () => chooseRef.current(emphasizedPoint.id));
    map.add(marker);
    return () => marker.setMap(null);
  }, [palette, pointTier, emphasizedPoint, selectedInView]);

  // Picker mode: distinct opposite-stop amber halo marker (non-draggable)
  const oppositePoint =
    mode === 'picker' && oppositeStopId && oppositeStopId !== excludedId
      ? pointsById.get(oppositeStopId)
      : undefined;
  useEffect(() => {
    const map = mapRef.current;
    const sdk = sdkRef.current;
    if (!map || !sdk || !palette || !oppositePoint || !pointTier) return;
    const marker = new sdk.Marker({
      position: [oppositePoint.lng, oppositePoint.lat],
      offset: new sdk.Pixel(-11, -11),
      draggable: false,
      zIndex: 125,
      cursor: isPicking ? 'crosshair' : 'pointer',
      bubble: isPicking,
      content: buildOppositeStopRingHtml(palette.warning, palette.surface),
    });
    marker.on('click', () => chooseRef.current(oppositePoint.id));
    map.add(marker);
    return () => marker.setMap(null);
  }, [palette, pointTier, oppositePoint, isPicking]);

  // LOD Level 1 (zoom < 13): Spatial grid cluster bubbles clicking to drill down
  const clusters = useMemo(
    () => (lod === 'cluster' ? viewportData?.clusters ?? [] : []),
    [lod, viewportData?.clusters],
  );

  useEffect(() => {
    const map = mapRef.current;
    const sdk = sdkRef.current;
    if (!map || !sdk || !palette) return;

    const retained = clusterLayersRef.current;
    const ids = new Set(clusters.map(c => c.clusterId));
    for (const [id, item] of retained) {
      if (!ids.has(id)) {
        item.layer.setMap(null);
        retained.delete(id);
      }
    }

    for (const cluster of clusters) {
      const { clusterId, count, lng, lat, sampleStopIds } = cluster;
      const size = count >= 60 ? 42 : count >= 20 ? 34 : 26;
      const containsSelected = Boolean(selectedStopId && sampleStopIds.includes(selectedStopId));
      const fill = containsSelected ? palette.info : palette.accent;
      const signature = [lng, lat, count, fill, palette.surface, isPicking, Math.floor(zoom)].join('/');
      const existing = retained.get(clusterId);
      if (existing?.signature === signature) continue;
      existing?.layer.setMap(null);

      const layer = new sdk.Marker({
        position: [lng, lat],
        offset: new sdk.Pixel(-size / 2, -size / 2),
        cursor: isPicking ? 'crosshair' : 'pointer',
        bubble: isPicking,
        content: buildClusterBubbleHtml(size, fill, palette.surface, count),
      });
      layer.on('click', () => {
        if (!isPickingRef.current) {
          applyCamera([lng, lat], Math.min(15, Math.floor(zoom) + 2));
        }
      });
      map.add(layer);
      retained.set(clusterId, { layer, signature });
    }
  }, [clusters, palette, isPicking, selectedStopId, zoom, applyCamera]);

  // Picker mode: cobalt-blue current-stop beacon + pill label (draggable ONLY when isPicking === true!)
  const currentStopLabel = useMemo(() => {
    if (mode !== 'picker') return '';
    const name = draftStopName?.trim() || (isEn ? 'Current stop' : '当前站点');
    const dir =
      draftDirection && draftDirection.trim().length > 0
        ? formatStopDirectionLabel(draftDirection, directionMode, codeTables, locale)
        : '';
    return dir ? `${name} · ${dir}` : name;
  }, [mode, draftStopName, draftDirection, directionMode, codeTables, locale, isEn]);

  useEffect(() => {
    const map = mapRef.current;
    const sdk = sdkRef.current;
    if (!map || !sdk || !palette || mode !== 'picker' || !draftCoord) return;
    const pin = new sdk.Marker({
      position: [draftCoord.lng, draftCoord.lat],
      draggable: isPicking,
      cursor: isPicking ? 'move' : 'default',
      zIndex: 160,
      offset: new sdk.Pixel(-18, -18),
      content: buildCurrentStopBeaconHtml(palette.info, palette.surface),
    });
    const pinLabel = new sdk.Text({
      text: escapeMapHtml(currentStopLabel),
      position: [draftCoord.lng, draftCoord.lat],
      anchor: 'middle-left',
      offset: new sdk.Pixel(20, 0),
      bubble: true,
      zIndex: 161,
      style: {
        'pointer-events': 'none',
        'background-color': palette.info,
        color: palette.selectedColor,
        border: `2px solid ${palette.surface}`,
        'box-shadow': `0 0 0 2px ${palette.info}, 0 4px 12px rgba(0, 0, 0, 0.24)`,
        'border-radius': '999px',
        'font-family': textMetrics?.family,
        'font-size': '12px',
        'font-weight': '700',
        'line-height': '18px',
        padding: '3px 10px',
        'white-space': 'nowrap',
      },
    });
    pin.on('dragging', () => {
      const pos = pin.getPosition();
      if (pos) pinLabel.setPosition([pos.getLng(), pos.getLat()]);
    });
    pin.on('dragend', () => {
      if (!isPickingRef.current) return;
      const pos = pin.getPosition();
      if (pos) {
        pinLabel.setPosition([pos.getLng(), pos.getLat()]);
        onPickRef.current?.(Number(pos.getLng().toFixed(6)), Number(pos.getLat().toFixed(6)));
      }
    });
    map.add([pin, pinLabel]);
    return () => {
      pin.setMap(null);
      pinLabel.setMap(null);
    };
  }, [palette, mode, draftCoord?.lng, draftCoord?.lat, isPicking, currentStopLabel, textMetrics]);

  // Compute true visible-in-viewport count against actual liveBounds
  const visibleInActualBounds = useMemo(() => {
    if (!liveBounds || !viewportData) return 0;
    if (lod === 'cluster') {
      return viewportData.totalInViewport;
    }
    let count = 0;
    for (const pt of viewportData.points) {
      if (pt.id === excludedId) continue;
      if (inViewport(pt.lng, pt.lat, liveBounds)) count += 1;
    }
    return count;
  }, [liveBounds, viewportData, lod, excludedId]);

  const mapReady = sdkState === 'live' && liveBounds !== null;
  const focusTarget: [number, number] = draftCoord
    ? [draftCoord.lng, draftCoord.lat]
    : selectedPoint
      ? [selectedPoint.lng, selectedPoint.lat]
      : center;

  const statusLine = mapReady
    ? isEn
      ? `${mode === 'picker' ? 'Nearby' : 'Visible'}: ${visibleInActualBounds} stops (z${Math.round(zoom)})`
      : `${mode === 'picker' ? '周边可见' : '视口可见'} ${visibleInActualBounds} 站 · z${Math.round(zoom)}`
    : sdkState === 'unavailable'
      ? isEn
        ? 'Basemap unavailable'
        : '底图不可用'
      : isEn
        ? 'Loading map…'
        : '地图加载中…';

  const stageInsetStyle = useMemo<CSSProperties | undefined>(() => {
    if (!overlayInsets) return undefined;
    const vars: Record<string, string> = {};
    if (overlayInsets.top) vars['--bb-map-inset-top'] = overlayInsets.top;
    if (overlayInsets.end) vars['--bb-map-inset-end'] = overlayInsets.end;
    if (overlayInsets.bottom) vars['--bb-map-inset-bottom'] = overlayInsets.bottom;
    if (overlayInsets.start) vars['--bb-map-inset-start'] = overlayInsets.start;
    return Object.keys(vars).length > 0 ? (vars as CSSProperties) : undefined;
  }, [overlayInsets]);

  const stopCardContent: ReactNode = isAnchoredStopCard(stopCard) ? stopCard.content : stopCard;
  const showStopCard = Boolean(stopCardContent) && !(anchoredCard && cardPoint?.offscreen);
  const anchoredCardStyle = useMemo<CSSProperties | undefined>(() => {
    if (!anchoredCard || !cardPoint || cardPoint.offscreen) return undefined;
    return {
      '--bb-card-x': `${cardPoint.x}px`,
      '--bb-card-top': `${cardPoint.top}px`,
    } as CSSProperties;
  }, [anchoredCard, cardPoint]);

  return (
    <VStack gap={0} height="100%" width="100%">
      <StackItem size="fill">
        <VStack
          className="bb-map-stage"
          data-chrome={chrome}
          data-picking={isPicking ? 'true' : undefined}
          style={stageInsetStyle}
        >
          {sdkState === 'unavailable' ? (
            <VStack height="100%" width="100%" hAlign="center" vAlign="center" padding={4}>
              <EmptyState
                icon={<Icon icon={MapPinIcon} size="lg" />}
                title={isEn ? 'Amap basemap failed to load' : '高德地图未加载'}
                description={
                  isEn
                    ? 'The map tiles are temporarily unavailable. You can still search, edit, and manage stops in the ledger.'
                    : '底图暂时不可用，普通台账查询与编辑不受影响。'
                }
                actions={
                  <Button
                    label={isEn ? 'Retry Map' : '重新加载地图'}
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setSdkState('loading');
                      setLiveBounds(null);
                      setLoadAttempt(n => n + 1);
                    }}
                  />
                }
              />
            </VStack>
          ) : (
            <Layout
              height="auto"
              ref={hostRef}
              className="bb-map-host"
              data-picking={isPicking ? 'true' : undefined}
            />
          )}

          {(topStartOverlay || topEndOverlay) && (
            <HStack
              ref={topBarRef}
              gap={2}
              hAlign={topStartOverlay ? 'between' : 'end'}
              vAlign="start"
              wrap="wrap"
              className="bb-map-overlay-top-bar"
            >
              {topStartOverlay && (
                <HStack
                  gap={2}
                  vAlign="center"
                  wrap="wrap"
                  paddingBlock={1.5}
                  paddingInline={2}
                  className="bb-map-glass bb-map-pill bb-map-overlay-interactive"
                  onDoubleClick={e => e.stopPropagation()}
                >
                  {topStartOverlay}
                </HStack>
              )}
              {topEndOverlay && (
                <VStack
                  gap={0}
                  className="bb-map-overlay-interactive"
                  onDoubleClick={e => e.stopPropagation()}
                >
                  {topEndOverlay}
                </VStack>
              )}
            </HStack>
          )}

          {sdkState !== 'unavailable' && (
            <HStack
              gap={3}
              vAlign="center"
              wrap="wrap"
              paddingBlock={1}
              paddingInline={3}
              className="bb-map-glass bb-map-pill bb-map-overlay-bottom-start"
              onDoubleClick={e => e.stopPropagation()}
            >
              <Text type="supporting" color="secondary" hasTabularNumbers>
                {statusLine}
              </Text>
              {mode === 'picker' && (
                <HStack gap={3} vAlign="center" wrap="wrap">
                  <HStack gap={1} vAlign="center">
                    <PatternColorDot color="var(--color-info)" active size={8} />
                    <Text type="supporting" color="secondary">
                      {isEn ? 'Current stop' : '当前编辑站'}
                    </Text>
                  </HStack>
                  <HStack gap={1} vAlign="center">
                    <PatternColorDot color="var(--color-warning)" active size={8} />
                    <Text type="supporting" color="secondary">
                      {isEn ? 'Opposite stop' : '对侧站'}
                    </Text>
                  </HStack>
                  <HStack gap={1} vAlign="center">
                    <StatusDot
                      variant="success"
                      label={isEn ? 'Peer stops' : '周边关联站'}
                    />
                    <Text type="supporting" color="secondary">
                      {isEn ? 'Peer stops' : '周边站'}
                    </Text>
                  </HStack>
                </HStack>
              )}
            </HStack>
          )}

          {showStopCard && (
            <VStack
              ref={cardRef}
              gap={3}
              padding={4}
              isScrollable
              className={
                anchoredCardStyle
                  ? 'bb-map-glass bb-map-stop-card bb-map-stop-card-anchored'
                  : 'bb-map-glass bb-map-stop-card'
              }
              style={anchoredCardStyle}
              onDoubleClick={e => e.stopPropagation()}
            >
              {stopCardContent}
            </VStack>
          )}

          {/* Bottom-end vertical map control rail: 3-tier LOD presets + zoom + Light/Dark theme */}
          <VStack
            gap={2}
            hAlign="center"
            className="bb-map-overlay-bottom-end"
            onDoubleClick={e => e.stopPropagation()}
          >
            <VStack gap={1} padding={1} hAlign="center" className="bb-map-glass">
              <IconButton
                label={isEn ? 'Cluster view (z11)' : '全城聚合'}
                tooltip={isEn ? 'Cluster grid view (zoom < 13)' : '全城聚合（zoom < 13）'}
                variant={mapReady && lod === 'cluster' ? 'secondary' : 'ghost'}
                size="sm"
                isDisabled={!mapReady}
                icon={<Icon icon={GlobeAsiaAustraliaIcon} size="sm" />}
                onClick={() => applyCamera(focusTarget, 11)}
              />
              <IconButton
                label={isEn ? 'Street points (z14)' : '街道点层'}
                tooltip={isEn ? 'Mass point layer (13 ≤ zoom < 15)' : '街道点层（13 ≤ zoom < 15）'}
                variant={mapReady && lod === 'mass' ? 'secondary' : 'ghost'}
                size="sm"
                isDisabled={!mapReady}
                icon={<Icon icon={MapIcon} size="sm" />}
                onClick={() => applyCamera(focusTarget, 14)}
              />
              <IconButton
                label={isEn ? 'Stop labels (z16)' : '站台标注'}
                tooltip={isEn ? 'Collision-avoiding labels (zoom ≥ 15)' : '站台标注（zoom ≥ 15）'}
                variant={mapReady && lod === 'label' ? 'secondary' : 'ghost'}
                size="sm"
                isDisabled={!mapReady}
                icon={<Icon icon={MapPinIcon} size="sm" />}
                onClick={() => applyCamera(focusTarget, 16)}
              />
            </VStack>

            <VStack gap={1} padding={1} hAlign="center" className="bb-map-glass">
              {onToggleTheme && (
                <IconButton
                  label={
                    themeMode === 'light'
                      ? isEn
                        ? 'Switch to dark map'
                        : '切换深色底图'
                      : isEn
                        ? 'Switch to light map'
                        : '切换浅色底图'
                  }
                  tooltip={
                    themeMode === 'light'
                      ? isEn
                        ? 'Dark basemap (preserves camera)'
                        : '深色底图（保留镜头）'
                      : isEn
                        ? 'Light basemap (preserves camera)'
                        : '浅色底图（保留镜头）'
                  }
                  variant="ghost"
                  size="sm"
                  icon={<Icon icon={themeMode === 'light' ? MoonIcon : SunIcon} size="sm" />}
                  onClick={onToggleTheme}
                />
              )}
              <IconButton
                label={isEn ? 'Zoom in' : '放大'}
                tooltip={isEn ? 'Zoom in' : '放大'}
                isDisabled={!mapReady}
                variant="ghost"
                size="sm"
                icon={<Icon icon={PlusIcon} size="sm" />}
                onClick={() => applyCamera(center, zoom + 1)}
              />
              <IconButton
                label={isEn ? 'Zoom out' : '缩小'}
                tooltip={isEn ? 'Zoom out' : '缩小'}
                isDisabled={!mapReady}
                variant="ghost"
                size="sm"
                icon={<Icon icon={MinusIcon} size="sm" />}
                onClick={() => applyCamera(center, zoom - 1)}
              />
            </VStack>
          </VStack>
        </VStack>
      </StackItem>

      <Dialog
        isOpen={overlapStops.length > 1}
        onOpenChange={open => {
          if (!open) setOverlapIds([]);
        }}
      >
        <DialogHeader
          title={isEn ? 'Select stop at this location' : '选择此处的站点'}
          onOpenChange={() => setOverlapIds([])}
        />
        <VStack gap={2} width="100%">
          {overlapStops.length > OVERLAP_PAGE_SIZE && (
            <TextInput
              type="search"
              label={isEn ? 'Search coincident stops' : '搜索候选站点'}
              placeholder={isEn ? 'Name, direction, or stop ID' : '站名、方位或站码'}
              hasClear
              value={overlapQuery}
              onChange={value => {
                setOverlapPage(0);
                setOverlapQuery(value);
              }}
            />
          )}
          {matchingOverlap.length === 0 && (
            <Text type="supporting" color="secondary">
              {isEn ? 'No matching candidate stops' : '无匹配候选站点'}
            </Text>
          )}
          {matchingOverlap
            .slice(safeOverlapPage * OVERLAP_PAGE_SIZE, (safeOverlapPage + 1) * OVERLAP_PAGE_SIZE)
            .map(stop => {
              const dirLabel = formatStopDirectionLabel(
                stop.direction,
                directionMode,
                codeTables,
                locale,
              );
              return (
                <Button
                  key={stop.id}
                  variant="secondary"
                  size="sm"
                  width="100%"
                  label={`${stop.name} · ${dirLabel} · ${stop.id}`}
                  onClick={() => {
                    setOverlapIds([]);
                    if (onSelectStop) onSelectStop(stop.id);
                    else onOpenStop?.(stop.id);
                  }}
                />
              );
            })}
          {matchingOverlap.length > OVERLAP_PAGE_SIZE && (
            <HStack gap={2} vAlign="center" hAlign="between" width="100%">
              <Button
                label={isEn ? 'Previous' : '上一页'}
                size="sm"
                variant="secondary"
                isDisabled={safeOverlapPage === 0}
                onClick={() => setOverlapPage(safeOverlapPage - 1)}
              />
              <Text type="supporting" color="secondary" hasTabularNumbers>
                {`${safeOverlapPage + 1} / ${totalOverlapPages} · ${matchingOverlap.length} ${isEn ? 'stops' : '站'}`}
              </Text>
              <Button
                label={isEn ? 'Next' : '下一页'}
                size="sm"
                variant="secondary"
                isDisabled={safeOverlapPage + 1 >= totalOverlapPages}
                onClick={() => setOverlapPage(safeOverlapPage + 1)}
              />
            </HStack>
          )}
        </VStack>
      </Dialog>
    </VStack>
  );
}

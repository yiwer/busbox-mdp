import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Icon } from '@astryxdesign/core/Icon';
import { HStack, Layout, VStack } from '@astryxdesign/core/Layout';
import { Pagination } from '@astryxdesign/core/Pagination';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { MapPinIcon } from '@heroicons/react/24/outline';
import type { CodeTableEntry, PatternDetailView } from '../api/types';
import type { AppLocale } from '../i18n/locale';
import {
  dimmedPatternColor,
  resolveLinePatternColors,
  resolvePatternColor,
} from '../domain/lineHelpers';
import {
  buildPatternPolylinePaths,
  findNearbyVisitIds,
  locationOfVisit,
  projectRoutePreview,
  sameCoord,
  type RouteCoord,
  type RoutePreviewModel,
  type RouteVisitLocation,
} from '../domain/routePreviewModel';
import {
  streetBasemapOptions,
  type AmapMapInstance,
  type AmapMarkerInstance,
  type AmapPolylineInstance,
  type AmapSdk,
} from '../map/amapAdapter';
import { useAmapSdkLoader } from '../map/MapContext';
import { escapeMapHtml, resolveCssTokenToColor } from '../map/mapMarkerUtils';

const CANDIDATE_PAGE_SIZE = 25;

interface PaletteColors {
  info: string;
  first: string;
  last: string;
  surface: string;
}

function readPalette(host: HTMLElement | null): PaletteColors {
  return {
    info: resolveCssTokenToColor(host, '--color-info', 'rgb(37, 99, 235)'),
    first: resolveCssTokenToColor(host, '--color-success', 'rgb(22, 163, 74)'),
    last: resolveCssTokenToColor(host, '--color-error', 'rgb(225, 29, 72)'),
    surface: resolveCssTokenToColor(host, '--color-background-card', 'rgb(255, 255, 255)'),
  };
}

type LocationRole = 'start' | 'end' | 'loop' | 'mid';

interface LocationDisplay {
  coord: RouteCoord;
  active: boolean;
  fill: string;
  seqLabel: string;
  name: string;
  direction: string;
  role: LocationRole;
  roleBadgeText: string;
  multiCount: number;
  title: string;
}

function computeLocationDisplay(
  model: RoutePreviewModel,
  location: RouteVisitLocation,
  selectedRouteStopId: string | undefined,
  colors: PaletteColors,
  isEn: boolean,
  midFill?: string,
): LocationDisplay {
  const { ids, coord } = location;
  const selected = selectedRouteStopId ? model.byId.get(selectedRouteStopId) : undefined;
  const active = Boolean(selected && sameCoord(selected.coord, coord));
  const first = model.byId.get(ids[0])!;
  const visit = active && selected ? selected : first;
  const atStart = first.index === 0;
  const atEnd = ids[ids.length - 1] === model.visits[model.visits.length - 1]?.id;
  const role: LocationRole =
    atStart && atEnd && model.visits.length > 1 ? 'loop' : atStart ? 'start' : atEnd ? 'end' : 'mid';

  const fill =
    active && visit.index === model.visits.length - 1 && visit.index !== 0
      ? colors.last
      : atStart
        ? colors.first
        : atEnd
          ? colors.last
          : (midFill ?? colors.info);

  const seqLabel =
    ids.length > 1
      ? ids.length <= 2
        ? ids.map(id => model.byId.get(id)!.seq).join('/')
        : `${visit.seq}+`
      : String(visit.seq);

  const dirPart = visit.direction ? ` · ${visit.direction}` : '';
  const roleSuffix = isEn
    ? role === 'loop'
      ? ' · Start/End'
      : role === 'start'
        ? ' · Start'
        : role === 'end'
          ? ' · End'
          : ''
    : role === 'loop'
      ? ' · 起终点'
      : role === 'start'
        ? ' · 起点'
        : role === 'end'
          ? ' · 终点'
          : '';
  const roleBadgeText = isEn
    ? role === 'loop'
      ? 'S/E'
      : role === 'start'
        ? 'S'
        : role === 'end'
          ? 'E'
          : ''
    : role === 'loop'
      ? '起终'
      : role === 'start'
        ? '起'
        : role === 'end'
          ? '终'
          : '';
  const title = `#${seqLabel} ${visit.name}${dirPart}${roleSuffix}`;

  return {
    coord,
    active,
    fill,
    seqLabel,
    name: visit.name,
    direction: visit.direction,
    role,
    roleBadgeText,
    multiCount: ids.length,
    title,
  };
}

function buildPinHtml(d: LocationDisplay): string {
  const compact = d.seqLabel.length >= 3;
  return `<div class="bb-route-pin" style="--pin-color:${d.fill}" data-active="${d.active ? 'true' : 'false'}" data-compact-seq="${compact ? 'true' : 'false'}" title="${escapeMapHtml(d.title)}">${escapeMapHtml(d.seqLabel)}</div>`;
}

function buildCalloutHtml(d: LocationDisplay): string {
  const roleBadge = d.roleBadgeText
    ? `<span class="bb-route-callout-role" data-role="${d.role}">${escapeMapHtml(d.roleBadgeText)}</span>`
    : '';
  const dirBadge = d.direction
    ? `<span class="bb-route-callout-dir">${escapeMapHtml(d.direction)}</span>`
    : '';
  const multiBadge =
    d.multiCount > 1 ? `<span class="bb-route-callout-multi">×${d.multiCount}</span>` : '';
  return `<div class="bb-route-callout" style="--pin-color:${d.fill}" data-active="${d.active ? 'true' : 'false'}" title="${escapeMapHtml(d.title)}">${roleBadge}<span class="bb-route-callout-name">${escapeMapHtml(d.name)}</span>${dirBadge}${multiBadge}</div>`;
}

interface OverlayEntry {
  marker: AmapMarkerInstance;
  label: AmapMarkerInstance;
  display: LocationDisplay;
}

function updateMarkerEntry(entry: OverlayEntry, next: LocationDisplay, themeChanged = false): void {
  const prev = entry.display;
  if (!sameCoord(prev.coord, next.coord)) {
    entry.marker.setPosition?.(next.coord);
    entry.label.setPosition?.(next.coord);
  }
  const pinChanged =
    themeChanged ||
    prev.active !== next.active ||
    prev.fill !== next.fill ||
    prev.seqLabel !== next.seqLabel ||
    prev.title !== next.title;
  if (pinChanged) {
    entry.marker.setContent?.(buildPinHtml(next));
    entry.marker.setzIndex?.(next.active ? 240 : next.role !== 'mid' ? 160 : 130);
  }
  const calloutChanged =
    pinChanged ||
    prev.name !== next.name ||
    prev.direction !== next.direction ||
    prev.role !== next.role ||
    prev.roleBadgeText !== next.roleBadgeText ||
    prev.multiCount !== next.multiCount;
  if (calloutChanged) {
    entry.label.setContent?.(buildCalloutHtml(next));
    entry.label.setzIndex?.(next.active ? 250 : next.role !== 'mid' ? 170 : 140);
  }
  entry.display = next;
}

export interface RoutePolylineMapProps {
  pattern: PatternDetailView | null;
  patterns?: readonly PatternDetailView[];
  directionMode: string;
  codeTables: readonly CodeTableEntry[];
  locale: AppLocale;
  themeMode: 'light' | 'dark';
  selectedRouteStopId?: string;
  focusRequest?: { routeStopId: string; seq: number } | null;
  onSelectRouteStop?: (routeStopId: string) => void;
  onSelectPattern?: (patternId: string) => void;
  topStartOverlay?: ReactNode;
  chrome?: 'bleed' | 'framed';
}

/**
 * Production AMap 2D Route Polyline Map with strict local incremental redraw:
 * 1. Switching `selectedRouteStopId` updates ONLY previous & next marker/callout overlays (0 polyline rebuilds).
 * 2. Renaming a stop preserves `model.paths` identity so polylines are NOT rebuilt or `setPath()`'d.
 * 3. Missing coordinates break polyline legs cleanly while preserving original stop `seq`.
 * 4. Coincident stops open a searchable picker matching by stop name, stop code/ID, or `#seq`.
 */
export function RoutePolylineMap({
  pattern,
  patterns,
  directionMode,
  codeTables,
  locale,
  themeMode,
  selectedRouteStopId,
  focusRequest,
  onSelectRouteStop,
  onSelectPattern,
  topStartOverlay,
  chrome = 'bleed',
}: RoutePolylineMapProps) {
  const isEn = locale === 'en-US';
  const loadAmapSdk = useAmapSdkLoader();

  const hostRef = useRef<HTMLDivElement>(null);
  const sdkRef = useRef<AmapSdk | null>(null);
  const mapRef = useRef<AmapMapInstance | null>(null);
  const basemapThemeRef = useRef(themeMode);
  const overlaysRef = useRef<unknown[]>([]);
  const fittedPatternRef = useRef<string | null>(null);
  const markersRef = useRef(new Map<string, OverlayEntry>());
  const linesRef = useRef<Array<{ overlay: AmapPolylineInstance; path: RouteCoord[]; color: string }>>([]);
  const siblingLinesRef = useRef<Array<{ key: string; overlay: AmapPolylineInstance }>>([]);
  const siblingSignatureRef = useRef<string>('');
  const paletteRef = useRef<{ theme: string; colors: PaletteColors } | null>(null);
  const highlightedRef = useRef<string | undefined>(selectedRouteStopId);
  const activeColorRef = useRef<string | undefined>(undefined);
  const lastProjectionRef = useRef<RoutePreviewModel | undefined>(undefined);

  const selectStopRef = useRef(onSelectRouteStop);
  selectStopRef.current = onSelectRouteStop;
  const selectPatternRef = useRef(onSelectPattern);
  selectPatternRef.current = onSelectPattern;

  const [sdkState, setSdkState] = useState<'loading' | 'live' | 'unavailable'>('loading');
  const [attempt, setAttempt] = useState(0);
  const [choices, setChoices] = useState<{
    locationVersion: symbol;
    ids: string[];
    page: number;
    query: string;
  } | null>(null);

  const model = useMemo(() => {
    const patId = pattern?.id ?? '';
    const stops = pattern?.stops ?? [];
    return projectRoutePreview(patId, stops, {
      directionMode,
      codeTables,
      locale,
      previous: lastProjectionRef.current,
    });
  }, [pattern?.id, pattern?.stops, directionMode, codeTables, locale]);

  useEffect(() => {
    lastProjectionRef.current = model;
  }, [model]);

  const patternColorMap = useMemo(
    () => (patterns && patterns.length > 0 ? resolveLinePatternColors(patterns) : null),
    [patterns],
  );

  const activeStrokeColor = useMemo(() => {
    if (!pattern) return undefined;
    if (patternColorMap) {
      return patternColorMap.get(pattern.id) ?? resolvePatternColor(pattern, patterns);
    }
    return undefined;
  }, [pattern, patterns, patternColorMap]);

  const siblingTracks = useMemo(() => {
    if (!pattern || !patterns || patterns.length <= 1) return [];
    const tracks: Array<{ patternId: string; color: string; path: RouteCoord[] }> = [];
    for (const pat of patterns) {
      if (pat.id === pattern.id) continue;
      const base = patternColorMap?.get(pat.id) ?? resolvePatternColor(pat, patterns);
      const dimmed = dimmedPatternColor(base, themeMode);
      for (const path of buildPatternPolylinePaths(pat.stops)) {
        tracks.push({ patternId: pat.id, color: dimmed, path });
      }
    }
    return tracks;
  }, [pattern, patterns, patternColorMap, themeMode]);

  const picker = choices?.locationVersion === model.locationVersion ? choices : null;
  const pickerQuery = picker?.query.trim().toLowerCase() ?? '';
  const pickerIds = picker?.ids;

  const matchedIds = useMemo(() => {
    if (!pickerIds) return [];
    if (!pickerQuery) return pickerIds;
    const seqNum = /^#?\d+$/.test(pickerQuery) ? Number(pickerQuery.replace('#', '')) : undefined;
    return pickerIds.filter(id => {
      const v = model.byId.get(id);
      if (!v) return false;
      return (
        v.seq === seqNum ||
        v.name.toLowerCase().includes(pickerQuery) ||
        v.stopId.toLowerCase().includes(pickerQuery) ||
        v.id.toLowerCase().includes(pickerQuery)
      );
    });
  }, [pickerIds, pickerQuery, model.byId]);

  const totalPickerPages = Math.max(1, Math.ceil(matchedIds.length / CANDIDATE_PAGE_SIZE));
  const currentPickerPage = Math.min(picker?.page ?? 1, totalPickerPages);
  const pageCandidates = matchedIds.slice(
    (currentPickerPage - 1) * CANDIDATE_PAGE_SIZE,
    currentPickerPage * CANDIDATE_PAGE_SIZE,
  );

  // Initialize AMap instance once per attempt
  useEffect(() => {
    let active = true;
    let observer: ResizeObserver | null = null;
    let timeoutId: ReturnType<typeof setTimeout> | undefined;

    void loadAmapSdk()
      .then(AMap => {
        if (!active) return;
        if (!AMap || !hostRef.current) {
          setSdkState('unavailable');
          return;
        }
        try {
          sdkRef.current = AMap;
          const initialCenter = lastProjectionRef.current?.firstCoord;
          const map = new AMap.Map(hostRef.current, {
            ...streetBasemapOptions(basemapThemeRef.current),
            zoom: 14,
            ...(initialCenter ? { center: initialCenter } : {}),
          });
          mapRef.current = map;

          let timedOut = false;
          timeoutId = setTimeout(() => {
            timedOut = true;
            if (active) setSdkState('unavailable');
          }, 12_000);

          map.on('complete', () => {
            clearTimeout(timeoutId);
            if (active && !timedOut) setSdkState('live');
          });

          if (typeof ResizeObserver !== 'undefined') {
            observer = new ResizeObserver(() => {
              map.resize?.();
            });
            observer.observe(hostRef.current);
          }
        } catch {
          setSdkState('unavailable');
        }
      })
      .catch(() => {
        if (active) setSdkState('unavailable');
      });

    return () => {
      active = false;
      clearTimeout(timeoutId);
      observer?.disconnect();
      mapRef.current?.destroy();
      mapRef.current = null;
      sdkRef.current = null;
      fittedPatternRef.current = null;
      paletteRef.current = null;
      markersRef.current.clear();
      linesRef.current = [];
      siblingLinesRef.current = [];
      siblingSignatureRef.current = '';
      overlaysRef.current = [];
    };
  }, [attempt, loadAmapSdk]);

  // Basemap light/dark sync without remounting
  useEffect(() => {
    if (basemapThemeRef.current !== themeMode) {
      basemapThemeRef.current = themeMode;
      mapRef.current?.setMapStyle(streetBasemapOptions(themeMode).mapStyle);
    }
  }, [themeMode]);

  // Sync active pattern markers and polyline legs incrementally
  useEffect(() => {
    const map = mapRef.current;
    const AMap = sdkRef.current;
    if (!map || !AMap || sdkState !== 'live') return;

    const themeChanged = paletteRef.current?.theme !== themeMode;
    if (!paletteRef.current || themeChanged) {
      paletteRef.current = { theme: themeMode, colors: readPalette(hostRef.current) };
    }
    const colors = paletteRef.current.colors;
    const strokeColor = activeStrokeColor ?? colors.info;
    activeColorRef.current = strokeColor;

    const toAdd: unknown[] = [];
    const toRemove: unknown[] = [];

    const handleChooseLocation = (primaryId: string) => {
      const current = lastProjectionRef.current;
      const visit = current?.byId.get(primaryId);
      if (!current || !visit?.coord) return;
      if (!selectStopRef.current) return;
      const hits = findNearbyVisitIds(current, visit, map, AMap);
      if (hits.length > 1) {
        setChoices({
          locationVersion: current.locationVersion,
          ids: hits,
          page: 1,
          query: '',
        });
      } else {
        setChoices(null);
        selectStopRef.current(primaryId);
      }
    };

    // Remove obsolete markers
    for (const [id, entry] of markersRef.current) {
      if (locationOfVisit(model, id)?.ids[0] !== id) {
        toRemove.push(entry.marker, entry.label);
        markersRef.current.delete(id);
      }
    }

    // Create or incrementally update location markers/callouts
    for (const location of model.coLocated.values()) {
      const primaryId = location.ids[0];
      const display = computeLocationDisplay(
        model,
        location,
        highlightedRef.current,
        colors,
        isEn,
        strokeColor,
      );
      const existing = markersRef.current.get(primaryId);
      if (existing) {
        updateMarkerEntry(existing, display, themeChanged);
        continue;
      }
      const marker = new AMap.Marker({
        position: display.coord,
        anchor: 'center',
        offset: new AMap.Pixel(0, 0),
        zIndex: display.active ? 240 : display.role !== 'mid' ? 160 : 130,
        cursor: 'pointer',
        content: buildPinHtml(display),
      });
      const label = new AMap.Marker({
        position: display.coord,
        anchor: 'middle-left',
        offset: new AMap.Pixel(18, 0),
        zIndex: display.active ? 250 : display.role !== 'mid' ? 170 : 140,
        cursor: 'pointer',
        content: buildCalloutHtml(display),
      });
      marker.on('click', () => handleChooseLocation(primaryId));
      label.on('click', () => handleChooseLocation(primaryId));
      markersRef.current.set(primaryId, { marker, label, display });
      toAdd.push(marker, label);
    }

    // Incrementally sync polylines — ONLY calls setPath if `entry.path !== path`!
    const PolylineCtor = AMap.Polyline;
    if (PolylineCtor) {
      for (const extra of linesRef.current.splice(model.paths.length)) {
        toRemove.push(extra.overlay);
      }
      for (const [index, path] of model.paths.entries()) {
        const existing = linesRef.current[index];
        if (existing) {
          if (existing.path !== path) {
            existing.overlay.setPath(path);
            existing.path = path;
          }
          if (themeChanged || existing.color !== strokeColor) {
            existing.overlay.setOptions?.({ strokeColor });
            existing.color = strokeColor;
          }
        } else {
          const overlay = new PolylineCtor({
            path,
            strokeColor,
            strokeWeight: 4.5,
            strokeOpacity: 1,
            lineJoin: 'round',
            lineCap: 'round',
            showDir: true,
            zIndex: 120,
          });
          linesRef.current.push({ overlay, path, color: strokeColor });
          toAdd.push(overlay);
        }
      }
    }

    if (toRemove.length > 0) {
      if (map.remove) {
        map.remove(toRemove);
      } else {
        for (const ov of toRemove) {
          (ov as { setMap?: (m: null) => void }).setMap?.(null);
        }
      }
    }
    if (toAdd.length > 0) {
      map.add(toAdd);
    }
    if (toAdd.length > 0 || toRemove.length > 0) {
      overlaysRef.current = [
        ...[...markersRef.current.values()].map(e => e.marker),
        ...linesRef.current.map(l => l.overlay),
      ];
    }

    if (overlaysRef.current.length > 0 && fittedPatternRef.current !== model.patternId) {
      map.setFitView?.(overlaysRef.current, false, [36, 36, 36, 36]);
      fittedPatternRef.current = model.patternId;
    }
  }, [model, sdkState, themeMode, activeStrokeColor, isEn]);

  // Sibling non-selected patterns rendered as dimmed dashed tracks; skip rebuild when signature unchanged!
  useEffect(() => {
    const map = mapRef.current;
    const AMap = sdkRef.current;
    if (!map || !AMap?.Polyline || sdkState !== 'live') return;

    const nextSig = siblingTracks
      .map(t => `${t.patternId}|${t.color}|${t.path.map(c => `${c[0]},${c[1]}`).join(';')}`)
      .join('||');
    if (nextSig === siblingSignatureRef.current) {
      return;
    }
    siblingSignatureRef.current = nextSig;

    if (siblingLinesRef.current.length > 0) {
      const oldOverlays = siblingLinesRef.current.map(s => s.overlay);
      if (map.remove) {
        map.remove(oldOverlays);
      } else {
        for (const ov of oldOverlays) ov.setMap(null);
      }
      siblingLinesRef.current = [];
    }

    if (siblingTracks.length === 0) return;

    const created: Array<{ key: string; overlay: AmapPolylineInstance }> = [];
    for (const track of siblingTracks) {
      const poly = new AMap.Polyline({
        path: track.path,
        strokeColor: track.color,
        strokeOpacity: 0.65,
        strokeWeight: 3,
        strokeStyle: 'dashed',
        strokeDasharray: [7, 6],
        lineJoin: 'round',
        lineCap: 'round',
        zIndex: 45,
        cursor: selectPatternRef.current ? 'pointer' : 'default',
      });
      poly.on?.('click', () => {
        selectPatternRef.current?.(track.patternId);
      });
      created.push({ key: track.patternId, overlay: poly });
    }
    siblingLinesRef.current = created;
    map.add(created.map(c => c.overlay));
  }, [siblingTracks, sdkState]);

  // Dedicated local incremental highlight effect: updates ONLY previous & next marker/callout!
  useEffect(() => {
    const colors = paletteRef.current?.colors;
    const previous = highlightedRef.current;
    const projection = lastProjectionRef.current;
    if (sdkState !== 'live' || !colors || !projection || previous === selectedRouteStopId) {
      highlightedRef.current = selectedRouteStopId;
      return;
    }

    const touchedLocations = new Set<RouteVisitLocation>();
    const prevLoc = locationOfVisit(projection, previous);
    const nextLoc = locationOfVisit(projection, selectedRouteStopId);
    if (prevLoc) touchedLocations.add(prevLoc);
    if (nextLoc) touchedLocations.add(nextLoc);

    for (const loc of touchedLocations) {
      const entry = markersRef.current.get(loc.ids[0]);
      if (entry) {
        const nextDisplay = computeLocationDisplay(
          projection,
          loc,
          selectedRouteStopId,
          colors,
          isEn,
          activeColorRef.current,
        );
        updateMarkerEntry(entry, nextDisplay);
      }
    }
    highlightedRef.current = selectedRouteStopId;
  }, [selectedRouteStopId, sdkState, isEn]);

  // Focus camera on explicit stop selection command
  useEffect(() => {
    if (!focusRequest || sdkState !== 'live') return;
    const target = lastProjectionRef.current?.byId.get(focusRequest.routeStopId);
    if (!target?.coord) return;
    const map = mapRef.current;
    if (!map) return;
    const curZoom = map.getZoom();
    if (curZoom < 14.5) {
      map.setZoomAndCenter(15, target.coord);
    } else {
      map.setCenter(target.coord);
    }
  }, [focusRequest, sdkState]);

  const activeVisit = selectedRouteStopId ? model.byId.get(selectedRouteStopId) : undefined;

  return (
    <VStack
      gap={0}
      className="bb-map-stage"
      data-chrome={chrome === 'framed' ? 'framed' : undefined}
      width="100%"
      height="100%"
    >
      {sdkState === 'unavailable' ? (
        <VStack height="100%" width="100%" hAlign="center" vAlign="center" padding={6}>
          <EmptyState
            icon={<Icon icon={MapPinIcon} size="md" />}
            title={isEn ? 'Map unavailable' : '高德地图未加载'}
            description={
              isEn
                ? 'Route ledger and editing remain fully usable.'
                : '线路台账与编排功能仍可正常使用，可随时重试加载地图。'
            }
            actions={
              <Button
                label={isEn ? 'Retry Map' : '重新加载地图'}
                size="sm"
                variant="secondary"
                onClick={() => {
                  setSdkState('loading');
                  setAttempt(n => n + 1);
                }}
              />
            }
          />
        </VStack>
      ) : (
        <Layout height="auto" ref={hostRef} className="bb-map-host" />
      )}

      {topStartOverlay && (
        <HStack
          gap={2}
          vAlign="center"
          paddingBlock={2}
          paddingInline={3}
          className="bb-map-glass bb-map-overlay-top-start"
        >
          {topStartOverlay}
        </HStack>
      )}

      {picker && (
        <VStack
          gap={2}
          padding={3}
          className="bb-map-glass bb-coincident-picker-overlay"
        >
          <HStack hAlign="between" vAlign="center" gap={2} width="100%">
            <Text type="label" weight="semibold">
              {isEn
                ? `Select stop at this location (${picker.ids.length})`
                : `选择此处停靠（共 ${picker.ids.length} 次）`}
            </Text>
            <Button
              label={isEn ? 'Close' : '关闭'}
              size="sm"
              variant="ghost"
              onClick={() => setChoices(null)}
            />
          </HStack>
          <TextInput
            label={isEn ? 'Filter coincident stops' : '筛选重合停靠'}
            isLabelHidden
            size="sm"
            width="100%"
            hasClear
            placeholder={isEn ? 'Stop name, code or #seq' : '站名、站码或站序（如 #5）'}
            value={picker.query}
            onChange={q => setChoices({ ...picker, query: q, page: 1 })}
          />
          <HStack gap={1.5} wrap="wrap" width="100%">
            {pageCandidates.length === 0 ? (
              <Text type="supporting" color="secondary">
                {isEn ? 'No matching stops' : '未找到匹配的停靠'}
              </Text>
            ) : (
              pageCandidates.map(id => {
                const v = model.byId.get(id);
                if (!v) return null;
                const dirText = v.direction ? ` · ${v.direction}` : '';
                const passText = v.pass > 1 ? (isEn ? ` · Pass ${v.pass}` : ` · 第${v.pass}次`) : '';
                return (
                  <Button
                    key={id}
                    size="sm"
                    variant="secondary"
                    label={`#${v.seq} ${v.name}${dirText}${passText}`}
                    onClick={() => {
                      setChoices(null);
                      selectStopRef.current?.(id);
                    }}
                  />
                );
              })
            )}
          </HStack>
          {matchedIds.length > CANDIDATE_PAGE_SIZE && (
            <Pagination
              size="sm"
              label={isEn ? 'Coincident stops pages' : '重合停靠分页'}
              totalItems={matchedIds.length}
              pageSize={CANDIDATE_PAGE_SIZE}
              page={currentPickerPage}
              onChange={nextPage => setChoices({ ...picker, page: nextPage })}
            />
          )}
        </VStack>
      )}

      {sdkState === 'live' && (
        <HStack
          gap={2}
          vAlign="center"
          wrap="wrap"
          paddingBlock={1}
          paddingInline={3}
          className="bb-map-glass bb-map-pill bb-map-overlay-bottom-start"
        >
          <Button
            label={isEn ? 'Fit Route' : '全线视角'}
            size="sm"
            variant="ghost"
            isDisabled={!model.firstCoord}
            onClick={() => mapRef.current?.setFitView?.(overlaysRef.current, false, [36, 36, 36, 36])}
          />
          {activeVisit && (
            <Text type="supporting" color="primary" hasTabularNumbers>
              {isEn ? 'Selected' : '已选'} #{activeVisit.seq} {activeVisit.name}
              {activeVisit.direction ? ` · ${activeVisit.direction}` : ''}
              {!activeVisit.coord ? (isEn ? ' · No coord' : ' · 缺坐标') : ''}
            </Text>
          )}
          {model.missingText && (
            <Text type="supporting" color="secondary">
              {isEn ? 'Missing coord: ' : '缺坐标：'}
              {model.missingText}
            </Text>
          )}
        </HStack>
      )}
    </VStack>
  );
}

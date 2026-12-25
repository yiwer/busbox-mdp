import { useQuery } from '@tanstack/react-query';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Divider } from '@astryxdesign/core/Divider';
import { Icon } from '@astryxdesign/core/Icon';
import { IconButton } from '@astryxdesign/core/IconButton';
import { HStack, VStack } from '@astryxdesign/core/Layout';
import { MetadataList, MetadataListItem } from '@astryxdesign/core/MetadataList';
import { StatusDot } from '@astryxdesign/core/StatusDot';
import { Text } from '@astryxdesign/core/Text';
import { Token } from '@astryxdesign/core/Token';
import { Tooltip } from '@astryxdesign/core/Tooltip';
import { PencilSquareIcon, XMarkIcon } from '@heroicons/react/24/outline';
import type { TrackRef } from '@hbads-busbox/api-client';
import { useApiClient, useSession } from '../api/ApiContext';
import type { CodeTableEntry, LineDetailItem, OperatingStatus } from '../api/types';
import { resolveLinePatternColors, resolvePatternColor } from '../domain/lineHelpers';
import { formatRegionBreadcrumb, type RegionIndex } from '../domain/regionHierarchy';
import { buildPatternPolylinePaths } from '../domain/routePreviewModel';
import {
  formatStopDirectionLabel,
  isValidGcj02Coord,
  lookupCodeTableLabel,
} from '../domain/stopHelpers';
import type { AppLocale } from '../i18n/locale';
import { businessQueryKey } from '../state/queryKeys';
import { PatternColorDot } from './PatternColorDot';

export interface StopPassingPattern {
  lineId: string;
  lineName: string;
  patternId: string;
  patternName: string;
  routeStopId: string;
  seq: number;
  passCount: number;
  effectiveStatus: OperatingStatus | string;
  color: string;
}

export interface StopMapRouteOverlay {
  id: string;
  color: string;
  paths: Array<Array<[number, number]>>;
  highlighted?: boolean;
}

export interface StopOverviewCardStop {
  id: string;
  name: string;
  enName?: string | null;
  labels?: Record<string, string>;
  direction: string;
  status: string;
  lng: number | null;
  lat: number | null;
  cityId?: string | null;
  districtId?: string | null;
  streetId?: string | null;
  roadCode?: string | null;
  platformTypeCode?: string | null;
}

export function buildStopPassingPatternsMap(
  lines: readonly LineDetailItem[],
): Map<string, StopPassingPattern[]> {
  const map = new Map<string, StopPassingPattern[]>();
  for (const line of lines) {
    const patternColors = resolveLinePatternColors(line.patterns);
    for (const pat of line.patterns) {
      const color = patternColors.get(pat.id) ?? resolvePatternColor(pat, line.patterns);
      const effectiveStatus =
        line.status === 'suspended' ||
        pat.status === 'suspended' ||
        pat.effectiveStatus === 'suspended'
          ? 'suspended'
          : 'running';
      const seenForPattern = new Map<string, StopPassingPattern>();
      for (const rs of pat.stops) {
        const existing = seenForPattern.get(rs.stopId);
        if (existing) {
          existing.passCount += 1;
          continue;
        }
        const entry: StopPassingPattern = {
          lineId: line.id,
          lineName: line.name,
          patternId: pat.id,
          patternName: pat.name,
          routeStopId: rs.routeStopId,
          seq: rs.seq,
          passCount: 1,
          effectiveStatus,
          color,
        };
        seenForPattern.set(rs.stopId, entry);
        const list = map.get(rs.stopId);
        if (list) list.push(entry);
        else map.set(rs.stopId, [entry]);
      }
    }
  }
  return map;
}

export function getStopPassingPatterns(
  lines: readonly LineDetailItem[],
  stopId: string,
): StopPassingPattern[] {
  return buildStopPassingPatternsMap(lines).get(stopId) ?? [];
}

export function buildPassingRouteOverlays(
  lines: readonly LineDetailItem[],
  stopId: string,
  highlightedPatternId: string | null,
): StopMapRouteOverlay[] {
  const overlays: StopMapRouteOverlay[] = [];
  const seenPatternIds = new Set<string>();

  for (const line of lines) {
    const hasStop = line.patterns.some(pat => pat.stops.some(rs => rs.stopId === stopId));
    if (!hasStop) continue;
    const patternColors = resolveLinePatternColors(line.patterns);
    for (const pat of line.patterns) {
      if (seenPatternIds.has(pat.id)) continue;
      if (!pat.stops.some(rs => rs.stopId === stopId)) continue;
      seenPatternIds.add(pat.id);
      const paths = buildPatternPolylinePaths(pat.stops);
      if (paths.length === 0) continue;
      const color = patternColors.get(pat.id) ?? resolvePatternColor(pat, line.patterns);
      overlays.push({
        id: pat.id,
        color,
        paths,
        highlighted: highlightedPatternId === pat.id,
      });
    }
  }
  return overlays;
}

/**
 * Fetches track-scoped line details (including ordered route stops & coordinates) to power
 * `StopOverviewCard` passing-pattern tags and `StopEditorPage` passing-routes map overlays.
 * Gracefully returns `[]` if the user lacks `busbox.line.read` or the lines endpoint is absent.
 */
export function useTrackLineDetailsIndex({
  trackRef,
  enabled = true,
}: {
  trackRef: TrackRef;
  enabled?: boolean;
}) {
  const api = useApiClient();
  const { session } = useSession();
  const canReadLines = session.permissions.includes('busbox.line.read');

  return useQuery<LineDetailItem[]>({
    queryKey: businessQueryKey(session.tenantId, trackRef, 'patterns', {
      kind: 'stop_passing_index',
    }),
    enabled: enabled && canReadLines,
    staleTime: 30_000,
    retry: false,
    queryFn: async ({ signal }) => {
      try {
        const lineIds: string[] = [];
        let cursor: string | undefined;
        for (let page = 0; page < 5; page += 1) {
          const listRes = await api.listLines({ track: trackRef, cursor, limit: 100 }, signal);
          for (const item of listRes.data.items) {
            lineIds.push(item.id);
          }
          if (!listRes.data.hasMore || !listRes.data.nextCursor) break;
          cursor = listRes.data.nextCursor;
        }
        if (lineIds.length === 0) return [];

        const details: LineDetailItem[] = [];
        const batchSize = 8;
        for (let i = 0; i < lineIds.length; i += batchSize) {
          const chunk = lineIds.slice(i, i + batchSize);
          const settled = await Promise.all(
            chunk.map(lineId =>
              api
                .getLineDetail(lineId, trackRef, signal)
                .then(res => res.data.item)
                .catch(() => null),
            ),
          );
          for (const item of settled) {
            if (item) details.push(item);
          }
        }
        return details;
      } catch {
        return [];
      }
    },
  });
}

export interface StopOverviewCardProps {
  stop: StopOverviewCardStop;
  locale: AppLocale;
  directionMode: string;
  codeTables: readonly CodeTableEntry[];
  regionIndex: RegionIndex;
  issueCount?: number;
  passingPatterns: readonly StopPassingPattern[];
  isPassingPatternsLoading?: boolean;
  onClose: () => void;
  onSelectPattern: (item: StopPassingPattern) => void;
  onQuickView?: () => void;
  onOpenDetail: (stopId: string) => void;
  detailButtonLabel?: string;
  doubleClickHint?: string;
}

export function StopOverviewCard({
  stop,
  locale,
  directionMode,
  codeTables,
  regionIndex,
  issueCount = 0,
  passingPatterns,
  isPassingPatternsLoading = false,
  onClose,
  onSelectPattern,
  onQuickView,
  onOpenDetail,
  detailButtonLabel,
  doubleClickHint,
}: StopOverviewCardProps) {
  const isEn = locale === 'en-US';
  const linePatternCount = new Map<string, number>();
  for (const item of passingPatterns) {
    linePatternCount.set(item.lineId, (linePatternCount.get(item.lineId) ?? 0) + 1);
  }

  const directionLabel = formatStopDirectionLabel(
    stop.direction,
    directionMode,
    codeTables,
    locale,
  );
  const roadLabel = lookupCodeTableLabel(codeTables, 'road_segment', stop.roadCode, locale);
  const platformLabel = lookupCodeTableLabel(
    codeTables,
    'platform_type',
    stop.platformTypeCode,
    locale,
  );
  const platformSummary = [roadLabel, platformLabel].filter(Boolean).join(' · ');
  const hasCoord = isValidGcj02Coord(stop.lng, stop.lat);
  const englishName = stop.enName || stop.labels?.['en-US'] || '';
  const isActive = stop.status !== 'disabled';
  const regionText = formatRegionBreadcrumb(
    {
      cityId: stop.cityId ?? null,
      districtId: stop.districtId ?? null,
      streetId: stop.streetId ?? null,
    },
    regionIndex,
    locale,
  );

  const resolvedDetailLabel = detailButtonLabel ?? (isEn ? 'Stop Details' : '站点详情');
  const resolvedDblClickHint =
    doubleClickHint ?? (isEn ? 'Double-click stop to open details' : '双击站点打开详情');

  return (
    <VStack gap={3} width="100%">
      <HStack gap={2} hAlign="between" vAlign="start" width="100%">
        <VStack gap={0.5} className="bb-flex-fill">
          <HStack gap={1.5} vAlign="center" wrap="wrap">
            <StatusDot
              variant={isActive ? 'success' : 'neutral'}
              label={isActive ? (isEn ? 'Active' : '启用') : isEn ? 'Disabled' : '停用'}
            />
            <Text type="label" weight="semibold">
              {stop.name}
            </Text>
            <Token size="sm" color="gray" label={directionLabel} />
            {issueCount > 0 && <Token size="sm" color="yellow" label={`R13 · ${issueCount}`} />}
          </HStack>
          <Text type="supporting" color="secondary">
            {englishName || (isEn ? 'No English name' : '未填写英文名')}
          </Text>
        </VStack>
        <IconButton
          label={isEn ? 'Close stop card' : '关闭站点浮窗'}
          variant="ghost"
          size="sm"
          icon={<Icon icon={XMarkIcon} size="sm" />}
          onClick={onClose}
        />
      </HStack>

      <MetadataList label={{ position: 'start', width: isEn ? 68 : 48 }}>
        <MetadataListItem label={isEn ? 'Region' : '区划'}>{regionText}</MetadataListItem>
        <MetadataListItem label={isEn ? 'Platform' : '站台'}>
          {platformSummary || (isEn ? 'No road or platform set' : '未设置路段与站台类型')}
        </MetadataListItem>
        <MetadataListItem label={isEn ? 'Coords' : '坐标'}>
          <Text type="code" hasTabularNumbers>
            {hasCoord
              ? `${stop.lng!.toFixed(5)}, ${stop.lat!.toFixed(5)}`
              : isEn
                ? 'No valid coords'
                : '无有效坐标'}
          </Text>
        </MetadataListItem>
      </MetadataList>

      <Divider />

      <VStack gap={1.5} width="100%">
        <HStack gap={1.5} hAlign="between" vAlign="center" width="100%">
          <HStack gap={1.5} vAlign="center">
            <Text type="supporting" weight="semibold" color="secondary">
              {isEn ? 'Passing Routes' : '途经线路'}
            </Text>
            {passingPatterns.length > 0 && <Badge label={passingPatterns.length} variant="info" />}
          </HStack>
          {passingPatterns.length > 0 && (
            <Text type="supporting" color="secondary">
              {isEn ? 'Click to open pattern' : '点击查看走向地图'}
            </Text>
          )}
        </HStack>

        {passingPatterns.length === 0 ? (
          <Text type="supporting" color="secondary">
            {isPassingPatternsLoading
              ? isEn
                ? 'Loading passing routes…'
                : '正在加载途经线路…'
              : isEn
                ? 'No passing routes'
                : '暂无途经线路'}
          </Text>
        ) : (
          <HStack gap={1.5} wrap="wrap" className="bb-stop-overview-routes">
            {passingPatterns.map(item => {
              const multiForLine = (linePatternCount.get(item.lineId) ?? 0) > 1;
              const tagLabel = multiForLine
                ? `${item.lineName} · ${item.patternName}`
                : item.lineName;
              const isSuspended = item.effectiveStatus === 'suspended';
              const tooltip = isEn
                ? `${item.lineName} · ${item.patternName}${isSuspended ? ' (Suspended)' : ''} · Stop #${item.seq}${item.passCount > 1 ? ` (${item.passCount} passes)` : ''} · Click to open pattern`
                : `${item.lineName} · ${item.patternName}${isSuspended ? '（停运）' : ''} · 第 ${item.seq} 站${item.passCount > 1 ? `（共经过 ${item.passCount} 次）` : ''} · 点击前往线路走向`;

              return (
                <Tooltip
                  key={`${item.lineId}:${item.patternId}`}
                  content={tooltip}
                  placement="above"
                >
                  <Token
                    size="sm"
                    color={isSuspended ? 'yellow' : 'default'}
                    label={tagLabel}
                    description={tooltip}
                    icon={
                      <PatternColorDot color={item.color} active={!isSuspended} size={7} />
                    }
                    endContent={<Icon icon="chevronRight" size="xsm" />}
                    onClick={() => onSelectPattern(item)}
                  />
                </Tooltip>
              );
            })}
          </HStack>
        )}
      </VStack>

      <HStack gap={2} hAlign="between" vAlign="center" width="100%">
        <Text type="supporting" color="secondary">
          {resolvedDblClickHint}
        </Text>
        <HStack gap={1} vAlign="center">
          {onQuickView && (
            <Button
              label={isEn ? 'Quick View' : '快览'}
              variant="ghost"
              size="sm"
              onClick={onQuickView}
            />
          )}
          <Button
            label={resolvedDetailLabel}
            variant="primary"
            size="sm"
            icon={<Icon icon={PencilSquareIcon} size="sm" />}
            onClick={() => onOpenDetail(stop.id)}
          />
        </HStack>
      </HStack>
    </VStack>
  );
}

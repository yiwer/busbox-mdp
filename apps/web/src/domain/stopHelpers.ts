import type {
  CodeTableEntry,
  OppositeStopCandidate,
  R13StopWarning,
} from '../api/types';
import { getCodeTableDisplayLabel, type AppLocale } from '../i18n/locale';

export const OPPOSITE_STOP_MAX_DISTANCE_M = 300;

export function normalizeNfkcQuery(raw: string): string {
  return raw
    .normalize('NFKC')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

export function isValidGcj02Coord(
  lng: number | null | undefined,
  lat: number | null | undefined,
): lng is number {
  return (
    typeof lng === 'number' &&
    typeof lat === 'number' &&
    Number.isFinite(lng) &&
    Number.isFinite(lat) &&
    lng >= -180 &&
    lng <= 180 &&
    lat >= -90 &&
    lat <= 90
  );
}

export function haversineMeters(lng1: number, lat1: number, lng2: number, lat2: number): number {
  const EARTH_RADIUS_M = 6_371_000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const lat1Rad = toRad(lat1);
  const lat2Rad = toRad(lat2);
  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const a = sinDLat * sinDLat + Math.cos(lat1Rad) * Math.cos(lat2Rad) * sinDLng * sinDLng;
  const c = 2 * Math.asin(Math.min(1, Math.max(0, Math.sqrt(a))));
  return EARTH_RADIUS_M * c;
}

/**
 * Formats a stop's direction monolingually in orientation mode (never exposing raw code),
 * or verbatim in code mode — strictly preserving `"0"` as `"0"`.
 */
export function formatStopDirectionLabel(
  direction: string,
  directionMode: string,
  codeTables: readonly CodeTableEntry[],
  locale: AppLocale,
): string {
  if (directionMode === 'code') {
    return direction;
  }
  const hit = codeTables.find(
    c => c.category === 'direction_orientation' && c.code === direction,
  );
  if (hit) {
    const label = getCodeTableDisplayLabel(hit, locale);
    if (label) return label;
  }
  return direction;
}

export function lookupCodeTableLabel(
  codeTables: readonly CodeTableEntry[],
  category: string,
  code: string | null | undefined,
  locale: AppLocale,
): string {
  if (!code) return '';
  const hit = codeTables.find(c => c.category === category && c.code === code);
  return hit ? getCodeTableDisplayLabel(hit, locale) : '';
}

export interface DraftStopR13Input {
  name: string;
  enName: string | null | undefined;
  lng: number | null | undefined;
  lat: number | null | undefined;
  cityId: string | null | undefined;
  districtId: string | null | undefined;
  streetId: string | null | undefined;
}

/**
 * Mirrors backend `evaluate_stop_r13` in real time on the unsaved stop draft.
 */
export function evaluateDraftStopR13(
  draft: DraftStopR13Input,
  locale: AppLocale = 'zh-CN',
): R13StopWarning[] {
  const warnings: R13StopWarning[] = [];
  const labelName = draft.name.trim() || (locale === 'en-US' ? 'Draft stop' : '当前站点');

  if (!draft.enName || !draft.enName.trim()) {
    warnings.push({
      ruleCode: 'R13_MISSING_EN_NAME',
      severity: 'info',
      message:
        locale === 'en-US'
          ? `Stop '${labelName}' is missing an English name (en-US).`
          : `站点「${labelName}」尚未填写英文站名（en-US）。`,
    });
  }

  const hasValidCoord = isValidGcj02Coord(draft.lng, draft.lat);
  if (!hasValidCoord) {
    warnings.push({
      ruleCode: 'R13_MISSING_COORD',
      severity: 'warn',
      message:
        locale === 'en-US'
          ? `Stop '${labelName}' is missing complete valid GCJ-02 coordinates.`
          : `站点「${labelName}」缺少完整有效的 GCJ-02 经纬度坐标。`,
    });
  } else if (!draft.cityId || !draft.districtId || !draft.streetId) {
    warnings.push({
      ruleCode: 'R13_MISSING_REGION',
      severity: 'warn',
      message:
        locale === 'en-US'
          ? `Stop '${labelName}' has coordinates but is missing city/district/street assignment.`
          : `站点「${labelName}」已有坐标但行政区划（市/区/街道）尚不完整。`,
    });
  }

  return warnings;
}

function strictOppositeOrientation(direction: string): string | null {
  switch (direction) {
    case 'east':
      return 'west';
    case 'west':
      return 'east';
    case 'south':
      return 'north';
    case 'north':
      return 'south';
    default:
      return null;
  }
}

export interface OppositeCandidateSource {
  id: string;
  name: string;
  direction: string;
  lng: number | null;
  lat: number | null;
  status: string;
}

export function findLiveOppositeCandidate(
  target: { id?: string | null; name: string; direction: string; lng: number | null; lat: number | null },
  pool: readonly OppositeCandidateSource[],
  directionMode: string,
): OppositeStopCandidate | null {
  const normName = normalizeNfkcQuery(target.name);
  if (!normName || !isValidGcj02Coord(target.lng, target.lat)) {
    return null;
  }
  const srcLng = target.lng;
  const srcLat = target.lat!;
  const requiredOpposite =
    directionMode === 'orientation' ? strictOppositeOrientation(target.direction) : null;

  const candidates: OppositeStopCandidate[] = [];
  for (const other of pool) {
    if (other.id === target.id || other.status !== 'active') continue;
    if (normalizeNfkcQuery(other.name) !== normName) continue;
    if (!isValidGcj02Coord(other.lng, other.lat)) continue;
    const dist = haversineMeters(srcLng, srcLat, other.lng, other.lat!);
    if (dist > OPPOSITE_STOP_MAX_DISTANCE_M) continue;
    if (requiredOpposite && other.direction !== requiredOpposite) continue;

    candidates.push({
      stopId: other.id,
      name: other.name,
      direction: other.direction,
      distanceMeters: Math.round(dist * 100) / 100,
      lng: other.lng,
      lat: other.lat!,
      strictOppositeDirection: requiredOpposite !== null,
    });
  }

  candidates.sort(
    (a, b) => a.distanceMeters - b.distanceMeters || a.stopId.localeCompare(b.stopId),
  );
  return candidates[0] ?? null;
}

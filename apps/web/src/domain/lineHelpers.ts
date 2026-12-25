import type {
  CodeTableEntry,
  CustomFieldDefRecord,
  DerivedMetroTransfer,
  R13Finding,
  RouteStopDetailView,
  SnappedLandmark,
} from '../api/types';
import {
  getCodeTableDisplayLabel,
  getMonolingualLabel,
  type AppLocale,
} from '../i18n/locale';
import {
  formatStopDirectionLabel,
  haversineMeters,
  isValidGcj02Coord,
  lookupCodeTableLabel,
} from './stopHelpers';

export const R13_LONG_HOP_THRESHOLD_M = 3000;
export const R13_MIN_ROUTE_STOPS = 2;

// ── Deterministic Pattern Map Colors (AMap Polyline / SVG Dot) ───────────

export interface PatternColorSeed {
  id: string;
  name: string;
  directionKindCode: string;
  sortOrder: number;
}

const PATTERN_RGB_PALETTE: ReadonlyArray<readonly [number, number, number]> = [
  [37, 99, 235],
  [13, 148, 136],
  [217, 119, 6],
  [124, 58, 237],
  [22, 163, 74],
  [225, 29, 72],
  [2, 132, 199],
  [192, 38, 211],
  [234, 88, 12],
  [79, 70, 229],
  [5, 150, 105],
  [180, 83, 9],
];

const COLLISION_STRIDE = 5;

function rgbToHex(r: number, g: number, b: number): string {
  const h = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return ['#', h(r), h(g), h(b)].join('');
}

export function hashPatternKey(key: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < key.length; i++) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

function patternSeedString(pattern: PatternColorSeed): string {
  const id = pattern.id?.trim();
  if (id) return id;
  return `${pattern.name}:${pattern.directionKindCode}:${pattern.sortOrder}`;
}

export function resolveLinePatternColors(
  patterns: readonly PatternColorSeed[],
): Map<string, string> {
  const result = new Map<string, string>();
  const usedSlots = new Set<number>();
  let overflow = 0;

  for (const pat of patterns) {
    const hash = hashPatternKey(patternSeedString(pat));
    let assigned: string | null = null;
    if (usedSlots.size < PATTERN_RGB_PALETTE.length) {
      let slot = hash % PATTERN_RGB_PALETTE.length;
      for (let step = 0; step < PATTERN_RGB_PALETTE.length; step++) {
        if (!usedSlots.has(slot)) {
          usedSlots.add(slot);
          const [r, g, b] = PATTERN_RGB_PALETTE[slot];
          assigned = rgbToHex(r, g, b);
          break;
        }
        slot = (slot + COLLISION_STRIDE) % PATTERN_RGB_PALETTE.length;
      }
    }
    if (!assigned) {
      overflow += 1;
      const [r, g, b] = PATTERN_RGB_PALETTE[(hash + overflow) % PATTERN_RGB_PALETTE.length];
      assigned = rgbToHex(r, g, b);
    }
    result.set(pat.id, assigned);
  }
  return result;
}

export function resolvePatternColor(
  pattern: PatternColorSeed,
  siblings?: readonly PatternColorSeed[],
): string {
  if (siblings && siblings.length > 0) {
    const hit = resolveLinePatternColors(siblings).get(pattern.id);
    if (hit) return hit;
  }
  const hash = hashPatternKey(patternSeedString(pattern));
  const [r, g, b] = PATTERN_RGB_PALETTE[hash % PATTERN_RGB_PALETTE.length];
  return rgbToHex(r, g, b);
}

export function dimmedPatternColor(hex: string, themeMode: 'light' | 'dark' = 'light'): string {
  if (!/^#[0-9a-fA-F]{6}$/.test(hex)) {
    return themeMode === 'dark' ? rgbToHex(107, 114, 128) : rgbToHex(156, 163, 175);
  }
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const gray = themeMode === 'dark' ? 116 : 152;
  const mix = (ch: number) => ch * 0.42 + gray * 0.58;
  return rgbToHex(mix(r), mix(g), mix(b));
}

// ── Structured Fare Validation & Monolingual Summary ─────────────────────

export interface StructuredFareValidation {
  ok: boolean;
  error?: string;
  fareMin: number | null;
  fareMax: number | null;
}

function roundMoney(v: number): number {
  return Math.round(v * 100) / 100;
}

function isValidMoney(v: number | null | undefined): v is number {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 999_999.99;
}

/**
 * Validates structured fare strictly by immutable `fareSystemCode`:
 * - `free`: clears both `fareMin` & `fareMax` to `null`.
 * - `flat`: requires `fareMin >= 0`; clears `fareMax` to `null`.
 * - `tiered`: requires both `fareMin` & `fareMax` with `fareMin <= fareMax`.
 * - `other` (or extended): optional values enforcing `fareMin <= fareMax` when both present.
 */
export function validateStructuredFareDraft(
  fareSystemCode: string,
  fareMin: number | null,
  fareMax: number | null,
  locale: AppLocale,
): StructuredFareValidation {
  const isEn = locale === 'en-US';
  if (fareSystemCode === 'free') {
    return { ok: true, fareMin: null, fareMax: null };
  }
  if (fareSystemCode === 'flat') {
    if (!isValidMoney(fareMin)) {
      return {
        ok: false,
        fareMin,
        fareMax: null,
        error: isEn ? 'Enter a valid flat fare (>= 0).' : '请输入有效的单一票价（>= 0 元）。',
      };
    }
    return { ok: true, fareMin: roundMoney(fareMin), fareMax: null };
  }
  if (fareSystemCode === 'tiered') {
    if (!isValidMoney(fareMin) || !isValidMoney(fareMax)) {
      return {
        ok: false,
        fareMin,
        fareMax,
        error: isEn
          ? 'Both minimum and maximum fares are required for tiered fare.'
          : '分段计价须同时填写起步价与最高票价。',
      };
    }
    const cleanMin = roundMoney(fareMin);
    const cleanMax = roundMoney(fareMax);
    if (cleanMin > cleanMax) {
      return {
        ok: false,
        fareMin: cleanMin,
        fareMax: cleanMax,
        error: isEn
          ? `Minimum fare (${cleanMin}) must be <= maximum fare (${cleanMax}).`
          : `起步价（${cleanMin}）不可高于最高票价（${cleanMax}）。`,
      };
    }
    return { ok: true, fareMin: cleanMin, fareMax: cleanMax };
  }
  // 'other' or tenant-extended fare system
  if (fareMin !== null && !isValidMoney(fareMin)) {
    return {
      ok: false,
      fareMin,
      fareMax,
      error: isEn ? 'Minimum fare must be a valid non-negative number.' : '最低票价须为非负有效数字。',
    };
  }
  if (fareMax !== null && !isValidMoney(fareMax)) {
    return {
      ok: false,
      fareMin,
      fareMax,
      error: isEn ? 'Maximum fare must be a valid non-negative number.' : '最高票价须为非负有效数字。',
    };
  }
  const cleanMin = fareMin !== null ? roundMoney(fareMin) : null;
  const cleanMax = fareMax !== null ? roundMoney(fareMax) : null;
  if (cleanMin !== null && cleanMax !== null && cleanMin > cleanMax) {
    return {
      ok: false,
      fareMin: cleanMin,
      fareMax: cleanMax,
      error: isEn
        ? `Minimum fare (${cleanMin}) must be <= maximum fare (${cleanMax}).`
        : `最低票价（${cleanMin}）不可高于最高票价（${cleanMax}）。`,
    };
  }
  return { ok: true, fareMin: cleanMin, fareMax: cleanMax };
}

export function formatFareSummary(
  fareSystemCode: string,
  fareMin: number | null,
  fareMax: number | null,
  codeTables: readonly CodeTableEntry[],
  locale: AppLocale,
): string {
  const isEn = locale === 'en-US';
  const sysLabel =
    lookupCodeTableLabel(codeTables, 'fare_system', fareSystemCode, locale) ||
    (isEn ? 'Fare' : '票价');
  const unit = isEn ? ' CNY' : '元';

  if (fareSystemCode === 'free') {
    return sysLabel;
  }
  if (fareSystemCode === 'flat' && fareMin !== null) {
    return `${sysLabel} · ${fareMin}${unit}`;
  }
  if (fareMin !== null && fareMax !== null) {
    return `${sysLabel} · ${fareMin}–${fareMax}${unit}`;
  }
  if (fareMin !== null) {
    return `${sysLabel} · ${fareMin}${unit}`;
  }
  return sysLabel;
}

// ── Departure Times Validation (strictly ascending HH:mm) ────────────────

export function parseDepartureTimesText(raw: string): string[] {
  return raw
    .split(/[\r\n,，、;\s]+/)
    .map(s => s.trim())
    .filter(Boolean);
}

export function validateDepartureTimesInput(
  times: readonly string[],
  locale: AppLocale,
): { ok: boolean; normalized: string[]; error?: string } {
  const isEn = locale === 'en-US';
  const normalized: string[] = [];
  let prevTotal: number | null = null;
  for (const raw of times) {
    const trimmed = raw.trim();
    const match = /^(\d{2}):(\d{2})$/.exec(trimmed);
    if (!match) {
      return {
        ok: false,
        normalized,
        error: isEn
          ? `Invalid time "${trimmed}" — expected HH:mm.`
          : `发车时刻「${trimmed}」格式无效，请使用 HH:mm 格式。`,
      };
    }
    const h = Number(match[1]);
    const m = Number(match[2]);
    if (h > 23 || m > 59) {
      return {
        ok: false,
        normalized,
        error: isEn
          ? `Out-of-range time "${trimmed}" — expected 00:00..23:59.`
          : `发车时刻「${trimmed}」超出 00:00–23:59 范围。`,
      };
    }
    const total = h * 60 + m;
    if (prevTotal !== null && total <= prevTotal) {
      return {
        ok: false,
        normalized,
        error: isEn
          ? `Departure times must be strictly ascending ("${trimmed}").`
          : `定点发车时刻须严格递增（「${trimmed}」不晚于前序时刻）。`,
      };
    }
    prevTotal = total;
    normalized.push(trimmed);
  }
  return { ok: true, normalized };
}

// ── 3-Format One-Click Copy-Out & Clipboard/File IO ──────────────────────

export type CopyOutFormat = 'tsv_2col' | 'numbered' | 'arrow';

export function formatPatternStopsForCopy(
  stops: readonly RouteStopDetailView[],
  format: CopyOutFormat,
  directionMode: string,
  codeTables: readonly CodeTableEntry[],
  locale: AppLocale,
  routeStopFields: readonly CustomFieldDefRecord[] = [],
): string {
  if (format === 'arrow') {
    return stops.map(s => s.stopName).join(' → ');
  }
  if (format === 'tsv_2col') {
    return stops
      .map(s => {
        const dir = formatStopDirectionLabel(s.direction, directionMode, codeTables, locale);
        return `${s.stopName}\t${dir}`;
      })
      .join('\n');
  }
  const activeFields = routeStopFields.filter(f => f.scope === 'route_stop' && f.enabled);
  const header = [
    locale === 'en-US' ? 'Seq' : '序号',
    locale === 'en-US' ? 'Stop' : '站名',
    directionMode === 'code'
      ? locale === 'en-US'
        ? 'Code'
        : '编码'
      : locale === 'en-US'
        ? 'Direction'
        : '方位',
    ...activeFields.map(f => getMonolingualLabel(f.labels, locale, f.fieldKey)),
  ];
  const rows = stops.map(s => {
    const dir = formatStopDirectionLabel(s.direction, directionMode, codeTables, locale);
    const extras = activeFields.map(f => {
      const val = s.extraProperties?.[f.fieldKey];
      if (val === null || val === undefined) return '';
      if (Array.isArray(val)) return val.join(', ');
      if (f.dataType === 'select' && f.codeTableCategory && typeof val === 'string') {
        return lookupCodeTableLabel(codeTables, f.codeTableCategory, val, locale) || val;
      }
      return String(val);
    });
    return [String(s.seq), s.stopName, dir, ...extras].join('\t');
  });
  return [header.join('\t'), ...rows].join('\n');
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // fall through to textarea fallback
    }
  }
  if (typeof document !== 'undefined') {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  }
  return false;
}

export async function readTextFromClipboard(): Promise<string | null> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.readText) {
    try {
      return await navigator.clipboard.readText();
    } catch {
      return null;
    }
  }
  return null;
}

export function readLocalTextFile(file: File): Promise<string> {
  if (typeof file.text === 'function') {
    return file.text();
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(reader.error ?? new Error('Failed to read file'));
    reader.readAsText(file, 'utf-8');
  });
}

// ── Live Pattern R13 Evaluation (mirrors backend `evaluate_pattern_r13`) ─

function isRhdDirectionSuspect(dxMeters: number, dyMeters: number, direction: string): string | null {
  const dist = Math.hypot(dxMeters, dyMeters);
  if (dist < 15) return null;
  const absDx = Math.abs(dxMeters);
  const absDy = Math.abs(dyMeters);

  // Dominant East-West travel
  if (absDx >= absDy * 1.4) {
    if (dxMeters > 0) {
      // Moving east: China RHD curb is south/east-facing; 'west' or 'north' is suspect
      if (direction === 'west' || direction === 'north') return 'eastbound';
    } else if (direction === 'east' || direction === 'south') {
      return 'westbound';
    }
  } else if (absDy >= absDx * 1.4) {
    // Dominant North-South travel
    if (dyMeters > 0) {
      // Moving north: China RHD curb is east/north-facing; 'south' or 'west' is suspect
      if (direction === 'south' || direction === 'west') return 'northbound';
    } else if (direction === 'north' || direction === 'east') {
      return 'southbound';
    }
  }
  return null;
}

export function evaluateDraftPatternR13(
  lineName: string,
  patternName: string,
  stops: readonly RouteStopDetailView[],
  directionMode: string,
  locale: AppLocale = 'zh-CN',
): R13Finding[] {
  const isEn = locale === 'en-US';
  const findings: R13Finding[] = [];
  const entityName = `${lineName || (isEn ? 'Line' : '当前线路')} · ${patternName || (isEn ? 'Pattern' : '当前走向')}`;

  if (stops.length < R13_MIN_ROUTE_STOPS) {
    findings.push({
      ruleCode: 'R13_SHORT_ROUTE',
      severity: 'warn',
      entityType: 'route_pattern',
      entityId: patternName,
      entityName,
      message: isEn
        ? `Pattern has only ${stops.length} stop(s) (minimum 2 required).`
        : `当前走向仅 ${stops.length} 站（至少需 2 站）。`,
      details: { stopCount: stops.length },
    });
  }

  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i];
    const b = stops[i + 1];
    if (!isValidGcj02Coord(a.lng, a.lat) || !isValidGcj02Coord(b.lng, b.lat)) continue;
    const dist = haversineMeters(a.lng, a.lat!, b.lng, b.lat!);
    if (dist > R13_LONG_HOP_THRESHOLD_M) {
      const distRounded = Math.round(dist);
      findings.push({
        ruleCode: 'R13_LONG_HOP',
        severity: 'warn',
        entityType: 'route_pattern',
        entityId: a.routeStopId,
        entityName,
        message: isEn
          ? `Long hop: #${a.seq} ${a.stopName} → #${b.seq} ${b.stopName} (${distRounded}m > 3,000m)`
          : `异常跳距：#${a.seq} ${a.stopName} → #${b.seq} ${b.stopName}（${distRounded}m > 3,000m）`,
        details: {
          fromRouteStopId: a.routeStopId,
          toRouteStopId: b.routeStopId,
          fromSeq: a.seq,
          toSeq: b.seq,
          distanceMeters: distRounded,
        },
      });
    }
  }

  if (directionMode === 'orientation' && stops.length >= 2) {
    const coords = stops.map(s =>
      isValidGcj02Coord(s.lng, s.lat) ? ([s.lng, s.lat!] as [number, number]) : null,
    );
    for (let i = 0; i < stops.length; i++) {
      const stop = stops[i];
      if (!['east', 'west', 'south', 'north'].includes(stop.direction)) continue;
      const cur = coords[i];
      if (!cur) continue;
      let prev: [number, number] | null = null;
      for (let j = i - 1; j >= 0; j--) {
        if (coords[j]) {
          prev = coords[j];
          break;
        }
      }
      let next: [number, number] | null = null;
      for (let j = i + 1; j < coords.length; j++) {
        if (coords[j]) {
          next = coords[j];
          break;
        }
      }
      const from = prev ?? cur;
      const to = next ?? cur;
      if (from === to) continue;
      const avgLat = (from[1] + to[1]) / 2;
      const dxM = (to[0] - from[0]) * 111_320 * Math.cos((avgLat * Math.PI) / 180);
      const dyM = (to[1] - from[1]) * 110_574;
      const bearing = isRhdDirectionSuspect(dxM, dyM, stop.direction);
      if (bearing) {
        findings.push({
          ruleCode: 'R13_RHD_DIRECTION_SUSPECT',
          severity: 'info',
          entityType: 'route_pattern',
          entityId: stop.routeStopId,
          entityName,
          message: isEn
            ? `Suspect RHD stop direction at #${stop.seq} ${stop.stopName} along ${bearing} travel`
            : `右侧通行方位疑似反向：#${stop.seq} ${stop.stopName}`,
          details: {
            routeStopId: stop.routeStopId,
            stopId: stop.stopId,
            seq: stop.seq,
            direction: stop.direction,
            travelBearing: bearing,
          },
        });
      }
    }
  }

  return findings;
}

// ── Same-Route Single-Bind Landmark Arbitration ──────────────────────────

export interface PatternSnappedLandmarkSummary {
  landmarkId: string;
  landmark: SnappedLandmark;
  winnerRouteStopId: string;
  winnerStopName: string;
  winnerSeq: number;
  suppressedCount: number;
  metroTransfers: DerivedMetroTransfer[];
}

export function arbitrateSingleBindLandmarks(
  stops: readonly RouteStopDetailView[],
  sameRouteSingleBind: boolean,
): {
  stops: RouteStopDetailView[];
  summary: PatternSnappedLandmarkSummary[];
} {
  const bestByLandmark = new Map<
    string,
    { dist: number; seq: number; routeStopId: string; stopName: string; landmark: SnappedLandmark }
  >();
  const hitCountByLandmark = new Map<string, number>();

  for (const rs of stops) {
    for (const lm of rs.snappedLandmarks) {
      hitCountByLandmark.set(lm.landmarkId, (hitCountByLandmark.get(lm.landmarkId) ?? 0) + 1);
      const cur = bestByLandmark.get(lm.landmarkId);
      if (
        !cur ||
        lm.distanceMeters < cur.dist ||
        (lm.distanceMeters === cur.dist && rs.seq < cur.seq)
      ) {
        bestByLandmark.set(lm.landmarkId, {
          dist: lm.distanceMeters,
          seq: rs.seq,
          routeStopId: rs.routeStopId,
          stopName: rs.stopName,
          landmark: lm,
        });
      }
    }
  }

  const arbitratedStops: RouteStopDetailView[] = stops.map(rs => {
    if (!sameRouteSingleBind) {
      return { ...rs };
    }
    const keptLandmarks = rs.snappedLandmarks.filter(lm => {
      const winner = bestByLandmark.get(lm.landmarkId);
      return winner && winner.seq === rs.seq && winner.dist === lm.distanceMeters;
    });
    const keptSubwayIds = new Set(
      keptLandmarks
        .filter(lm => lm.isSubway || lm.categoryCode === 'subway')
        .map(lm => lm.landmarkId),
    );
    const keptMetros = rs.metroTransfers.filter(mt => keptSubwayIds.has(mt.subwayLandmarkId));
    return {
      ...rs,
      snappedLandmarks: keptLandmarks,
      metroTransfers: keptMetros,
    };
  });

  const summary: PatternSnappedLandmarkSummary[] = [];
  if (sameRouteSingleBind) {
    for (const [landmarkId, winner] of bestByLandmark.entries()) {
      const totalHits = hitCountByLandmark.get(landmarkId) ?? 1;
      const winningStop = arbitratedStops.find(s => s.routeStopId === winner.routeStopId);
      const metros = (winningStop?.metroTransfers ?? []).filter(
        m => m.subwayLandmarkId === landmarkId,
      );
      summary.push({
        landmarkId,
        landmark: winner.landmark,
        winnerRouteStopId: winner.routeStopId,
        winnerStopName: winner.stopName,
        winnerSeq: winner.seq,
        suppressedCount: Math.max(0, totalHits - 1),
        metroTransfers: metros,
      });
    }
  } else {
    for (const rs of arbitratedStops) {
      for (const lm of rs.snappedLandmarks) {
        const metros = rs.metroTransfers.filter(m => m.subwayLandmarkId === lm.landmarkId);
        summary.push({
          landmarkId: `${lm.landmarkId}:${rs.routeStopId}`,
          landmark: lm,
          winnerRouteStopId: rs.routeStopId,
          winnerStopName: rs.stopName,
          winnerSeq: rs.seq,
          suppressedCount: 0,
          metroTransfers: metros,
        });
      }
    }
  }

  summary.sort(
    (a, b) =>
      a.winnerSeq - b.winnerSeq ||
      a.landmark.categoryPriority - b.landmark.categoryPriority ||
      a.landmark.distanceMeters - b.landmark.distanceMeters,
  );

  return { stops: arbitratedStops, summary };
}

export function formatRouteStopExtraSummary(
  extraProperties: Record<string, unknown>,
  fields: readonly CustomFieldDefRecord[],
  codeTables: readonly CodeTableEntry[],
  locale: AppLocale,
): Array<{ fieldKey: string; label: string; displayValue: string }> {
  const out: Array<{ fieldKey: string; label: string; displayValue: string }> = [];
  for (const field of fields) {
    if (field.scope !== 'route_stop') continue;
    const raw = extraProperties?.[field.fieldKey];
    if (raw === undefined || raw === null || raw === '') continue;
    if (Array.isArray(raw) && raw.length === 0) continue;

    let displayValue = '';
    if (Array.isArray(raw)) {
      displayValue = raw.map(String).join(locale === 'en-US' ? ', ' : '、');
    } else if (field.dataType === 'select' && field.codeTableCategory && typeof raw === 'string') {
      const ct = codeTables.find(
        c => c.category === field.codeTableCategory && c.code === raw,
      );
      displayValue = ct ? getCodeTableDisplayLabel(ct, locale) : raw;
    } else {
      displayValue = String(raw);
    }

    if (displayValue) {
      out.push({
        fieldKey: field.fieldKey,
        label: getMonolingualLabel(field.labels, locale, field.fieldKey),
        displayValue,
      });
    }
  }
  return out;
}

export function buildExtraPropertiesDiffPatch(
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
        patch[key] = String(nextVal)
          .split(/[,，\n]/)
          .map(s => s.trim())
          .filter(Boolean);
      }
      continue;
    }
    const str = String(nextVal).trim();
    patch[key] = str.length > 0 ? str : null;
  }
  return patch;
}

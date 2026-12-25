import type {
  DeltaConflictItem,
  WorkspaceAtomKind,
  WorkspaceSummary,
} from '../api/types';
import type { AppLocale } from '../i18n/locale';

export interface ActiveWorkspaceQueueEntry {
  workspace: WorkspaceSummary;
  queuePosition: number;
  isQueueHead: boolean;
  sameDayCount: number;
  sameDayIndex: number;
}

export type ConflictResolverKind = 'scalar' | 'pattern_stops' | 'board_layout';

export interface PatternStopMergeItem {
  routeStopId: string;
  stopId: string;
  stopName?: string;
  direction?: string;
  seq?: number;
  pass?: number;
  extraProperties?: Record<string, unknown>;
}

/**
 * Deterministically sorts active workspaces by `(effectiveDate ASC, sortOrder ASC, id ASC)`
 * matching PostgreSQL `idx_ws_active_queue` and computes same-day multi-target metadata.
 */
export function sortActiveWorkspaces(
  workspaces: readonly WorkspaceSummary[],
): ActiveWorkspaceQueueEntry[] {
  const active = workspaces
    .filter(w => !w.status || w.status === 'active')
    .slice()
    .sort((a, b) => {
      const dateCmp = (a.effectiveDate ?? '').localeCompare(b.effectiveDate ?? '');
      if (dateCmp !== 0) return dateCmp;
      const sortCmp = (a.sortOrder ?? 1) - (b.sortOrder ?? 1);
      if (sortCmp !== 0) return sortCmp;
      return a.id.localeCompare(b.id);
    });

  const dayCounts = new Map<string, number>();
  for (const ws of active) {
    const day = ws.effectiveDate ?? '';
    dayCounts.set(day, (dayCounts.get(day) ?? 0) + 1);
  }

  const dayCursor = new Map<string, number>();
  return active.map((workspace, idx) => {
    const day = workspace.effectiveDate ?? '';
    const sameDayIndex = (dayCursor.get(day) ?? 0) + 1;
    dayCursor.set(day, sameDayIndex);
    return {
      workspace,
      queuePosition: workspace.queuePosition ?? idx + 1,
      isQueueHead: idx === 0,
      sameDayCount: dayCounts.get(day) ?? 1,
      sameDayIndex,
    };
  });
}

export function classifyDeltaConflict(
  atomKind: WorkspaceAtomKind | string,
): ConflictResolverKind {
  switch (atomKind) {
    case 'pattern_stops':
      return 'pattern_stops';
    case 'physical_board':
    case 'stop_shelf':
    case 'hidden_route_stops':
      return 'board_layout';
    default:
      return 'scalar';
  }
}

export function isAal2Session(acr: string | undefined | null): boolean {
  if (!acr) return false;
  if (acr === 'passkey') return true;
  const lower = acr.trim().toLowerCase();
  if (!lower) return false;
  return (
    lower === 'aal2' ||
    lower === 'aal3' ||
    lower.endsWith(':aal2') ||
    lower.endsWith('/aal2') ||
    lower.endsWith(':aal3') ||
    lower.endsWith('/aal3') ||
    lower.includes('aal2')
  );
}

/**
 * Extracts normalized `PatternStopMergeItem[]` from a raw JSON conflict value
 * (supports either `{ stops: [...] }` or direct array `[...]`).
 */
export function extractPatternStopsList(raw: unknown): PatternStopMergeItem[] {
  const arr = Array.isArray(raw)
    ? raw
    : raw && typeof raw === 'object' && Array.isArray((raw as Record<string, unknown>).stops)
      ? ((raw as Record<string, unknown>).stops as unknown[])
      : [];

  const result: PatternStopMergeItem[] = [];
  for (let i = 0; i < arr.length; i += 1) {
    const entry = arr[i];
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as Record<string, unknown>;
    const stopId = typeof obj.stopId === 'string' ? obj.stopId : '';
    const routeStopId =
      typeof obj.routeStopId === 'string' && obj.routeStopId.trim()
        ? obj.routeStopId
        : typeof obj.id === 'string' && obj.id.trim()
          ? obj.id
          : `rs-gen-${i + 1}-${stopId}`;
    if (!stopId && !routeStopId) continue;
    result.push({
      routeStopId,
      stopId,
      stopName: typeof obj.stopName === 'string' ? obj.stopName : undefined,
      direction: typeof obj.direction === 'string' ? obj.direction : undefined,
      seq: typeof obj.seq === 'number' ? obj.seq : i + 1,
      pass: typeof obj.pass === 'number' ? obj.pass : 1,
      extraProperties:
        obj.extraProperties && typeof obj.extraProperties === 'object'
          ? (obj.extraProperties as Record<string, unknown>)
          : {},
    });
  }
  return result;
}

/**
 * Computes a deterministic 3-way overlay for route-pattern stops preserving immutable `routeStopId`s:
 * - Starts from `theirs` (latest upstream)
 * - Removes stops that existed in `base` and were intentionally deleted in `ours`
 * - Inserts stops newly introduced in `ours` (not in `base` and not already in `theirs`) right after their
 *   nearest surviving predecessor from `ours` (or at the start if inserted before index 0)
 * - Recomputes `seq` (1..N) and `pass` (1..K per stopId)
 */
export function computeSmartOverlayPatternStops(
  base: readonly PatternStopMergeItem[],
  ours: readonly PatternStopMergeItem[],
  theirs: readonly PatternStopMergeItem[],
): PatternStopMergeItem[] {
  const baseIds = new Set(base.map(s => s.routeStopId));
  const oursIds = new Set(ours.map(s => s.routeStopId));
  const deletedInOurs = new Set(Array.from(baseIds).filter(id => !oursIds.has(id)));

  // Keep theirs minus stops explicitly removed in ours
  const merged: PatternStopMergeItem[] = theirs
    .filter(item => !deletedInOurs.has(item.routeStopId))
    .map(item => ({ ...item }));

  const presentIds = new Set(merged.map(s => s.routeStopId));

  // Insert items newly added in ours near their preceding anchor
  for (let i = 0; i < ours.length; i += 1) {
    const item = ours[i];
    if (presentIds.has(item.routeStopId)) continue;
    if (baseIds.has(item.routeStopId)) {
      // Existed in base, removed in theirs — skip during smart overlay unless user re-adds manually
      continue;
    }

    // Find nearest preceding stop in `ours` that is present in `merged`
    let insertAt = -1;
    for (let prev = i - 1; prev >= 0; prev -= 1) {
      const anchorIdx = merged.findIndex(m => m.routeStopId === ours[prev].routeStopId);
      if (anchorIdx >= 0) {
        insertAt = anchorIdx + 1;
        break;
      }
    }
    if (insertAt < 0) {
      // Try finding nearest following anchor
      for (let next = i + 1; next < ours.length; next += 1) {
        const anchorIdx = merged.findIndex(m => m.routeStopId === ours[next].routeStopId);
        if (anchorIdx >= 0) {
          insertAt = anchorIdx;
          break;
        }
      }
    }
    if (insertAt < 0) {
      merged.push({ ...item });
    } else {
      merged.splice(insertAt, 0, { ...item });
    }
    presentIds.add(item.routeStopId);
  }

  return renumberPatternStops(merged);
}

export function renumberPatternStops(
  stops: readonly PatternStopMergeItem[],
): PatternStopMergeItem[] {
  const passCounter = new Map<string, number>();
  return stops.map((item, idx) => {
    const key = item.stopId || item.routeStopId;
    const pass = (passCounter.get(key) ?? 0) + 1;
    passCounter.set(key, pass);
    return {
      ...item,
      seq: idx + 1,
      pass,
    };
  });
}

export function formatAtomKindLabel(atomKind: string, locale: AppLocale): string {
  const isEn = locale === 'en-US';
  switch (atomKind) {
    case 'stop_fields':
      return isEn ? 'Stop Fields' : '站点字段';
    case 'line_common':
      return isEn ? 'Line Common' : '线路公共字段';
    case 'pattern_attrs':
      return isEn ? 'Pattern Attributes' : '走向属性';
    case 'pattern_stops':
      return isEn ? 'Pattern Stop Sequence' : '走向站序';
    case 'stop_shelf':
      return isEn ? 'Stop Shelf' : '站架实例';
    case 'physical_board':
      return isEn ? 'Physical Board' : '物理站牌';
    case 'hidden_route_stops':
      return isEn ? 'Hidden Route Stops' : '隐藏停靠关系';
    default:
      return atomKind;
  }
}

export function formatInvariantCodeLabel(code: string, locale: AppLocale): string {
  const isEn = locale === 'en-US';
  switch (code) {
    case 'DELETED_STOP_REFERENCED':
      return isEn ? 'Deleted Stop Referenced' : '引用已删站点';
    case 'DISABLED_STOP_NEW_VISIT':
      return isEn ? 'New Visit on Disabled Stop' : '已停用站新增停靠';
    case 'LINE_NO_PATTERNS':
      return isEn ? 'Line Has No Patterns' : '线路缺少运行走向';
    case 'INVALID_FOREIGN_KEY':
      return isEn ? 'Invalid Reference Foreign Key' : '引用外键失效';
    case 'DUPLICATE_BUSINESS_KEY':
      return isEn ? 'Duplicate Business Key' : '业务唯一键冲突';
    case 'DUPLICATE_PLACEMENT_ID':
      return isEn ? 'Duplicate Placement ID' : '排位 ID 重复';
    case 'ORPHAN_ROUTE_STOP_REF':
      return isEn ? 'Orphan routeStopId Placement/Hidden' : '已删停靠孤儿排位/隐藏项';
    case 'PLACEMENT_HIDDEN_MUTEX':
      return isEn ? 'Visible & Hidden Mutex Violation' : '可见排位与隐藏停靠互斥冲突';
    case 'ACCIDENTAL_CROSS_BOARD_DUPLICATE':
      return isEn ? 'Accidental Cross-Board Duplicate' : '合并导致意外跨牌重复';
    case 'ORPHAN_BOARD_SHELF_REF':
      return isEn ? 'Orphan Board Shelf Reference' : '站架删除导致牌面孤立';
    case 'DUPLICATE_BOARD_NUM':
      return isEn ? 'Duplicate Board Number' : '同站物理牌号冲突';
    default:
      return code;
  }
}

export function formatConflictValue(value: unknown): string {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'string') return value || '""';
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

export function parseCustomFieldInput(rawText: string, templateValue: unknown): unknown {
  const trimmed = rawText.trim();
  if (trimmed === '' && (templateValue === null || templateValue === undefined)) {
    return null;
  }
  if (typeof templateValue === 'number') {
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) ? parsed : trimmed;
  }
  if (typeof templateValue === 'boolean') {
    if (trimmed.toLowerCase() === 'true') return true;
    if (trimmed.toLowerCase() === 'false') return false;
  }
  if (Array.isArray(templateValue) || (templateValue && typeof templateValue === 'object')) {
    try {
      return JSON.parse(rawText);
    } catch {
      return rawText;
    }
  }
  return rawText;
}

export function getConflictStopsTriad(conflict: DeltaConflictItem): {
  base: PatternStopMergeItem[];
  ours: PatternStopMergeItem[];
  theirs: PatternStopMergeItem[];
} {
  const stopsField =
    conflict.fields.find(f => f.field === 'stops' || f.field === '$') ?? conflict.fields[0];
  if (!stopsField) {
    return { base: [], ours: [], theirs: [] };
  }
  return {
    base: extractPatternStopsList(stopsField.base),
    ours: extractPatternStopsList(stopsField.ours),
    theirs: extractPatternStopsList(stopsField.theirs),
  };
}

/**
 * Production bilingual (zh-CN / en-US) semantic workspace delta & conflict formatter.
 *
 * Pure domain module (zero DOM dependency) ported and internationalized from
 * `design/console/src/domain/workspaceChangeFormat.ts` for production 7-atom
 * M1 (`stop`, `stop_fields`, `line`, `line_common`, `pattern_attrs`, `pattern_stops`)
 * and M2 (`stop_shelf`, `physical_board`, `hidden_route_stops`) workspace deltas & conflicts.
 */

import type {
  AutoMergedField,
  DeltaConflictItem,
  WorkspaceDeltaSummary,
} from '../api/types';
import type { AppLocale } from '../i18n/locale';

export type WorkspaceChangeAtomKind =
  | 'stop'
  | 'stop_fields'
  | 'line'
  | 'line_common'
  | 'pattern_attrs'
  | 'pattern_stops'
  | 'stop_shelf'
  | 'physical_board'
  | 'hidden_route_stops'
  | (string & {});

export interface WorkspaceChangeHighlight {
  kind: 'added' | 'removed';
  text: string;
}

export interface FormattedWorkspaceChange {
  key: string;
  atomKind: WorkspaceChangeAtomKind;
  entityId: string;
  entityName: string;
  scope?: string;
  fieldLabel: string;
  rawPath: string;
  kind: 'added' | 'modified' | 'removed';
  before: string;
  after: string;
  isLong: boolean;
  highlights?: WorkspaceChangeHighlight[];
}

export interface WorkspaceChangeGroup {
  key: string;
  atomKind: WorkspaceChangeAtomKind;
  entityId: string;
  entityName: string;
  items: FormattedWorkspaceChange[];
}

export interface WorkspaceFormatLookupContext {
  stopsById?: Readonly<Record<string, { name: string; direction?: string; enName?: string | null }>>;
  linesById?: Readonly<Record<string, { name: string; enName?: string | null }>>;
  patternsById?: Readonly<Record<string, { name: string; lineName?: string }>>;
  regionsById?: Readonly<Record<string, { name: string; labels?: Record<string, string> }>>;
  companiesById?: Readonly<Record<string, { name: string; labels?: Record<string, string> }>>;
  templatesById?: Readonly<Record<string, { name: string }>>;
  shelfSpecsById?: Readonly<Record<string, { name: string }>>;
  codeLabels?: Readonly<Record<string, Readonly<Record<string, Readonly<Record<string, string>>>>>>;
  customFieldLabels?: Readonly<Record<string, Readonly<Record<string, string>>>>;
}

export interface FormatWorkspaceOptions {
  locale?: AppLocale;
  lookup?: WorkspaceFormatLookupContext;
}

type BilingualLabel = Readonly<{ 'zh-CN': string; 'en-US': string }>;

const STOP_FIELD_LABELS: Readonly<Record<string, BilingualLabel>> = {
  name: { 'zh-CN': '站点名称', 'en-US': 'Stop Name' },
  enName: { 'zh-CN': '英文站名', 'en-US': 'English Name' },
  'labels.zh-CN': { 'zh-CN': '中文站名', 'en-US': 'Chinese Name' },
  'labels.en-US': { 'zh-CN': '英文站名', 'en-US': 'English Name' },
  direction: { 'zh-CN': '站点方位', 'en-US': 'Direction' },
  lng: { 'zh-CN': '经度 (GCJ-02)', 'en-US': 'Longitude (GCJ-02)' },
  lat: { 'zh-CN': '纬度 (GCJ-02)', 'en-US': 'Latitude (GCJ-02)' },
  cityId: { 'zh-CN': '所属城市', 'en-US': 'City' },
  districtId: { 'zh-CN': '所属行政区', 'en-US': 'District' },
  streetId: { 'zh-CN': '所属街道', 'en-US': 'Street' },
  roadCode: { 'zh-CN': '所属路段', 'en-US': 'Road Segment' },
  platformTypeCode: { 'zh-CN': '站台类型', 'en-US': 'Platform Type' },
  qrUrl: { 'zh-CN': '站牌二维码链接', 'en-US': 'Stop QR URL' },
  remark: { 'zh-CN': '站点备注', 'en-US': 'Remark' },
  status: { 'zh-CN': '启用状态', 'en-US': 'Status' },
  photos: { 'zh-CN': '站点实景照片', 'en-US': 'Site Photos' },
  candidateRegion: { 'zh-CN': '草稿候选区划', 'en-US': 'Draft Candidate Region' },
};

const LINE_FIELD_LABELS: Readonly<Record<string, BilingualLabel>> = {
  name: { 'zh-CN': '线路名称', 'en-US': 'Line Name' },
  lineNumber: { 'zh-CN': '管理编号', 'en-US': 'Manage Code' },
  number: { 'zh-CN': '管理编号', 'en-US': 'Manage Code' },
  'labels.zh-CN': { 'zh-CN': '中文线路名', 'en-US': 'Chinese Line Name' },
  'labels.en-US': { 'zh-CN': '英文线路名', 'en-US': 'English Line Name' },
  companyId: { 'zh-CN': '公交公司', 'en-US': 'Bus Company' },
  lineTypeCode: { 'zh-CN': '线路类型', 'en-US': 'Line Type' },
  ticketTypeCode: { 'zh-CN': '售票制', 'en-US': 'Ticketing Mode' },
  fareSystemCode: { 'zh-CN': '票制', 'en-US': 'Fare System' },
  fareMin: { 'zh-CN': '基础票价', 'en-US': 'Base Fare' },
  fareMax: { 'zh-CN': '最高票价', 'en-US': 'Max Fare' },
  'fareNote.zh-CN': { 'zh-CN': '票价说明（中文）', 'en-US': 'Fare Note (Chinese)' },
  'fareNote.en-US': { 'zh-CN': '票价说明（英文）', 'en-US': 'Fare Note (English)' },
  status: { 'zh-CN': '整线运营状态', 'en-US': 'Line Operating Status' },
};

const PATTERN_FIELD_LABELS: Readonly<Record<string, BilingualLabel>> = {
  name: { 'zh-CN': '走向名称', 'en-US': 'Pattern Name' },
  directionKindCode: { 'zh-CN': '走向方向', 'en-US': 'Direction Kind' },
  patternTypeCode: { 'zh-CN': '走向形态', 'en-US': 'Pattern Type' },
  isPrimary: { 'zh-CN': '主走向', 'en-US': 'Primary Pattern' },
  pairedPatternId: { 'zh-CN': '配对走向', 'en-US': 'Paired Pattern' },
  serviceDaysNote: { 'zh-CN': '运营日说明', 'en-US': 'Service Days Note' },
  serviceTypeCode: { 'zh-CN': '发车模式', 'en-US': 'Service Mode' },
  firstBusTime: { 'zh-CN': '首班时间', 'en-US': 'First Bus Time' },
  lastBusTime: { 'zh-CN': '末班时间', 'en-US': 'Last Bus Time' },
  serviceTime: { 'zh-CN': '运营时段', 'en-US': 'Service Hours' },
  interval: { 'zh-CN': '发车间隔', 'en-US': 'Headway Interval' },
  departureTimes: { 'zh-CN': '定点发车时刻', 'en-US': 'Scheduled Departures' },
  startStopLabel: { 'zh-CN': '起点自定义显示名', 'en-US': 'Custom Start Label' },
  endStopLabel: { 'zh-CN': '终点自定义显示名', 'en-US': 'Custom End Label' },
  status: { 'zh-CN': '走向运营状态', 'en-US': 'Pattern Status' },
  sortOrder: { 'zh-CN': '走向排序', 'en-US': 'Sort Order' },
  trajectory: { 'zh-CN': '自定义轨迹', 'en-US': 'Custom Trajectory' },
  stops: { 'zh-CN': '停靠站序', 'en-US': 'Stop Sequence' },
};

const SHELF_FIELD_LABELS: Readonly<Record<string, BilingualLabel>> = {
  shelfNumber: { 'zh-CN': '站架序号', 'en-US': 'Shelf Number' },
  shelfSpecId: { 'zh-CN': '站架规格', 'en-US': 'Shelf Spec' },
  specId: { 'zh-CN': '站架规格', 'en-US': 'Shelf Spec' },
  specNameSnapshot: { 'zh-CN': '站架名称', 'en-US': 'Shelf Spec Name' },
  shelfTypeCode: { 'zh-CN': '站架类型', 'en-US': 'Shelf Type' },
  noPhysicalShelf: { 'zh-CN': '无实体架', 'en-US': 'No Physical Shelf' },
  materialDescription: { 'zh-CN': '材质与安装说明', 'en-US': 'Material & Mounting Note' },
  boards: { 'zh-CN': '站牌列表', 'en-US': 'Physical Boards' },
};

const BOARD_FIELD_LABELS: Readonly<Record<string, BilingualLabel>> = {
  boardNum: { 'zh-CN': '站牌编号', 'en-US': 'Board Number' },
  boardNumber: { 'zh-CN': '站牌编号', 'en-US': 'Board Number' },
  orientationCode: { 'zh-CN': '牌面朝向', 'en-US': 'Board Orientation' },
  boardKind: { 'zh-CN': '牌面形态', 'en-US': 'Board Kind' },
  boardType: { 'zh-CN': '牌面形态', 'en-US': 'Board Kind' },
  widthMm: { 'zh-CN': '牌面宽度 (mm)', 'en-US': 'Board Width (mm)' },
  heightMm: { 'zh-CN': '牌面高度 (mm)', 'en-US': 'Board Height (mm)' },
  capacitySlots: { 'zh-CN': '容量上限', 'en-US': 'Slot Capacity' },
  maxCapacity: { 'zh-CN': '容量上限', 'en-US': 'Slot Capacity' },
  templateId: { 'zh-CN': '绑定 M3 模板', 'en-US': 'Bound M3 Template' },
  placements: { 'zh-CN': '版面排线', 'en-US': 'Board Placements' },
  scheduleItems: { 'zh-CN': '版面排线', 'en-US': 'Board Placements' },
  slots: { 'zh-CN': '卡槽配置', 'en-US': 'Board Slots' },
  removeRouteStopIds: { 'zh-CN': '移出冲突排位', 'en-US': 'Removed Placements' },
};

const HIDDEN_FIELD_LABELS: Readonly<Record<string, BilingualLabel>> = {
  hiddenRouteStopIds: { 'zh-CN': '隐藏线路池', 'en-US': 'Hidden Route Stops' },
  hiddenRouteStops: { 'zh-CN': '隐藏线路池', 'en-US': 'Hidden Route Stops' },
  hiddenRelations: { 'zh-CN': '隐藏线路池', 'en-US': 'Hidden Route Stops' },
};

const ORIENTATION_LABELS: Readonly<Record<string, BilingualLabel>> = {
  east: { 'zh-CN': '东', 'en-US': 'East' },
  west: { 'zh-CN': '西', 'en-US': 'West' },
  south: { 'zh-CN': '南', 'en-US': 'South' },
  north: { 'zh-CN': '北', 'en-US': 'North' },
  none: { 'zh-CN': '无', 'en-US': 'None' },
  depot: { 'zh-CN': '场站', 'en-US': 'Depot' },
};

const CODE_CATEGORY_BY_FIELD: Readonly<Record<string, string>> = {
  direction: 'direction_orientation',
  roadCode: 'road_segment',
  platformTypeCode: 'platform_type',
  lineTypeCode: 'line_type',
  ticketTypeCode: 'ticket_type',
  fareSystemCode: 'fare_system',
  directionKindCode: 'direction_kind',
  patternTypeCode: 'pattern_type',
  serviceTypeCode: 'service_type',
  shelfTypeCode: 'shelf_type',
  orientationCode: 'board_orientation',
};

const IGNORED_TECHNICAL_KEYS = new Set([
  'id',
  'tenantId',
  'stopId',
  'lineId',
  'routePatternId',
  'stopShelfId',
  'physicalBoardId',
  'rev',
  'createdAt',
  'updatedAt',
  'normalizedName',
]);

function normalizeAtomKind(atomKind: string): WorkspaceChangeAtomKind {
  switch (atomKind) {
    case 'stop':
      return 'stop_fields';
    case 'line':
      return 'line_common';
    default:
      return atomKind;
  }
}

export function formatWorkspaceAtomLabel(atomKind: string, locale: AppLocale): string {
  const isEn = locale === 'en-US';
  switch (normalizeAtomKind(atomKind)) {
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

export function formatDirectionSemantic(
  raw: string,
  locale: AppLocale,
  lookup?: WorkspaceFormatLookupContext,
): string {
  const trimmed = raw.trim();
  if (trimmed === '') return locale === 'en-US' ? '(empty)' : '空';
  const codeHit = lookup?.codeLabels?.direction_orientation?.[trimmed]?.[locale];
  if (codeHit) return codeHit;
  const builtin = ORIENTATION_LABELS[trimmed.toLowerCase()];
  if (builtin) return builtin[locale];
  return trimmed;
}

export function formatWorkspaceFieldLabel(
  atomKind: WorkspaceChangeAtomKind,
  fieldPath: string,
  locale: AppLocale,
  lookup?: WorkspaceFormatLookupContext,
): string {
  const norm = normalizeAtomKind(atomKind);
  if (fieldPath.startsWith('extraProperties.')) {
    const key = fieldPath.slice('extraProperties.'.length);
    const customLabel = lookup?.customFieldLabels?.[key]?.[locale];
    if (customLabel) return customLabel;
    return locale === 'en-US' ? `Custom Field: ${key}` : `扩展字段 · ${key}`;
  }

  let table: Readonly<Record<string, BilingualLabel>> | undefined;
  switch (norm) {
    case 'stop_fields':
      table = STOP_FIELD_LABELS;
      break;
    case 'line_common':
      table = LINE_FIELD_LABELS;
      break;
    case 'pattern_attrs':
    case 'pattern_stops':
      table = PATTERN_FIELD_LABELS;
      break;
    case 'stop_shelf':
      table = SHELF_FIELD_LABELS;
      break;
    case 'physical_board':
      table = BOARD_FIELD_LABELS;
      break;
    case 'hidden_route_stops':
      table = HIDDEN_FIELD_LABELS;
      break;
    default:
      table = undefined;
  }

  if (table?.[fieldPath]) {
    return table[fieldPath][locale];
  }
  if (fieldPath === '$') {
    return formatWorkspaceAtomLabel(norm, locale);
  }
  return fieldPath;
}

function isEmptyValue(value: unknown): boolean {
  return value === undefined || value === null || value === '';
}

function formatStopItemLabel(
  item: unknown,
  locale: AppLocale,
  lookup?: WorkspaceFormatLookupContext,
): string {
  if (typeof item === 'string') {
    const hit = lookup?.stopsById?.[item];
    if (!hit) return item;
    const baseName = locale === 'en-US' && hit.enName ? hit.enName : hit.name;
    if (hit.direction !== undefined && hit.direction !== '') {
      const dir = formatDirectionSemantic(hit.direction, locale, lookup);
      return locale === 'en-US' ? `${baseName} (${dir})` : `${baseName}（${dir}）`;
    }
    return baseName;
  }
  if (item && typeof item === 'object') {
    const rec = item as Record<string, unknown>;
    const stopId = typeof rec.stopId === 'string' ? rec.stopId : '';
    const hit = stopId ? lookup?.stopsById?.[stopId] : undefined;
    const rawName =
      (locale === 'en-US' && hit?.enName) ||
      (typeof rec.stopName === 'string' && rec.stopName.trim() ? rec.stopName.trim() : null) ||
      hit?.name ||
      stopId ||
      (typeof rec.routeStopId === 'string' ? rec.routeStopId : '');
    const rawDir =
      typeof rec.direction === 'string' && rec.direction !== ''
        ? rec.direction
        : hit?.direction;
    const pass = typeof rec.pass === 'number' && rec.pass > 1 ? ` ×${rec.pass}` : '';
    if (rawDir !== undefined && rawDir !== '') {
      const dir = formatDirectionSemantic(rawDir, locale, lookup);
      return locale === 'en-US'
        ? `${rawName} (${dir})${pass}`
        : `${rawName}（${dir}）${pass}`;
    }
    return `${rawName}${pass}`;
  }
  return String(item);
}

function formatPlacementItemLabel(
  item: unknown,
  locale: AppLocale,
  lookup?: WorkspaceFormatLookupContext,
): string {
  if (typeof item === 'string') return item;
  if (!item || typeof item !== 'object') return String(item);
  const rec = item as Record<string, unknown>;
  const lineId = typeof rec.lineId === 'string' ? rec.lineId : '';
  const patId = typeof rec.routePatternId === 'string' ? rec.routePatternId : '';
  const rsId = typeof rec.routeStopId === 'string' ? rec.routeStopId : '';
  const slotNum =
    typeof rec.slotNum === 'number'
      ? rec.slotNum
      : typeof rec.slotNo === 'string' || typeof rec.slotNo === 'number'
        ? rec.slotNo
        : null;
  const lineName =
    (typeof rec.lineName === 'string' && rec.lineName) ||
    (lineId && lookup?.linesById?.[lineId]?.name) ||
    lineId;
  const patName =
    (typeof rec.patternName === 'string' && rec.patternName) ||
    (patId && lookup?.patternsById?.[patId]?.name) ||
    patId;
  const base =
    lineName && patName
      ? `${lineName} · ${patName}`
      : lineName || patName || rsId || String(rec.placementId ?? rec.id ?? '');
  const cloneTag = rec.intentionalClone
    ? locale === 'en-US'
      ? ' [Clone]'
      : '（克隆）'
    : '';
  const slotTag =
    slotNum !== null
      ? locale === 'en-US'
        ? ` [Slot ${slotNum}]`
        : ` [槽位 ${slotNum}]`
      : '';
  return `${base}${slotTag}${cloneTag}`;
}

export function formatWorkspaceFieldValue(
  atomKind: WorkspaceChangeAtomKind,
  fieldPath: string,
  value: unknown,
  locale: AppLocale,
  lookup?: WorkspaceFormatLookupContext,
): string {
  const isEn = locale === 'en-US';
  if (value === undefined) return isEn ? '(unset)' : '未设置';
  if (value === null || value === '') return isEn ? '(empty)' : '空';

  const norm = normalizeAtomKind(atomKind);

  if (fieldPath === 'status' && typeof value === 'string') {
    if (norm === 'stop_fields') {
      if (value === 'active') return isEn ? 'Active' : '启用';
      if (value === 'disabled') return isEn ? 'Disabled' : '停用';
    } else {
      if (value === 'running' || value === 'active') return isEn ? 'Running' : '运营中';
      if (value === 'suspended') return isEn ? 'Suspended' : '停运';
    }
  }

  if ((fieldPath === 'boardKind' || fieldPath === 'boardType') && typeof value === 'string') {
    if (value === 'FULL') return isEn ? 'Full Board' : '整版站牌';
    if (value === 'SLOTTED') return isEn ? 'Slotted Board' : '分片站牌';
  }

  if (fieldPath === 'slotType' && typeof value === 'string') {
    if (value === 'ROUTE') return isEn ? 'Route Insert' : '线路插片';
    if (value === 'STATIC_INSERT') return isEn ? 'Static Insert' : '非线路插片';
  }

  if (typeof value === 'boolean') {
    return value ? (isEn ? 'Yes' : '是') : isEn ? 'No' : '否';
  }

  if (fieldPath === 'direction' && (typeof value === 'string' || typeof value === 'number')) {
    return formatDirectionSemantic(String(value), locale, lookup);
  }

  if ((fieldPath === 'cityId' || fieldPath === 'districtId' || fieldPath === 'streetId') && typeof value === 'string') {
    const reg = lookup?.regionsById?.[value];
    if (reg) return reg.labels?.[locale] || reg.name;
  }

  if (fieldPath === 'companyId' && typeof value === 'string') {
    const comp = lookup?.companiesById?.[value];
    if (comp) return comp.labels?.[locale] || comp.name;
  }

  if (fieldPath === 'templateId' && typeof value === 'string') {
    const tpl = lookup?.templatesById?.[value];
    if (tpl) return tpl.name;
  }

  if ((fieldPath === 'shelfSpecId' || fieldPath === 'specId') && typeof value === 'string') {
    const spec = lookup?.shelfSpecsById?.[value];
    if (spec) return spec.name;
  }

  if ((fieldPath === 'fareMin' || fieldPath === 'fareMax') && typeof value === 'number') {
    return isEn ? `CNY ${value}` : `¥${value}`;
  }

  if ((fieldPath === 'lng' || fieldPath === 'lat') && typeof value === 'number') {
    return value.toFixed(6);
  }

  const codeCat = CODE_CATEGORY_BY_FIELD[fieldPath];
  if (codeCat && typeof value === 'string') {
    const label = lookup?.codeLabels?.[codeCat]?.[value]?.[locale];
    if (label) return label;
  }

  if (fieldPath === 'stops' && Array.isArray(value)) {
    if (value.length === 0) return isEn ? 'No stops' : '无停靠站';
    return value.map(item => formatStopItemLabel(item, locale, lookup)).join(' → ');
  }

  if ((fieldPath === 'placements' || fieldPath === 'scheduleItems') && Array.isArray(value)) {
    if (value.length === 0) return isEn ? 'Empty board' : '空牌面';
    const sep = isEn ? ', ' : '、';
    return value.map(item => formatPlacementItemLabel(item, locale, lookup)).join(sep);
  }

  if (
    (fieldPath === 'hiddenRouteStopIds' ||
      fieldPath === 'hiddenRouteStops' ||
      fieldPath === 'hiddenRelations') &&
    Array.isArray(value)
  ) {
    if (value.length === 0) return isEn ? 'None' : '无';
    const sep = isEn ? ', ' : '、';
    return value.map(item => formatPlacementItemLabel(item, locale, lookup)).join(sep);
  }

  if (fieldPath === 'trajectory' && Array.isArray(value)) {
    return value.length > 0
      ? isEn
        ? `Custom polyline (${value.length} pts)`
        : `自定义轨迹（${value.length} 个点）`
      : isEn
        ? 'Direct stop-to-stop'
        : '停靠直连';
  }

  if (fieldPath === 'photos' && Array.isArray(value)) {
    return isEn ? `${value.length} photo(s)` : `${value.length} 张照片`;
  }

  if (Array.isArray(value)) {
    if (value.length === 0) return isEn ? '(empty)' : '空';
    const sep = isEn ? ', ' : '、';
    if (value.every(v => typeof v === 'string' || typeof v === 'number')) {
      return value.map(String).join(sep);
    }
    return isEn ? `${value.length} item(s)` : `共 ${value.length} 项`;
  }

  if (typeof value === 'object') {
    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  }

  return String(value);
}

function flattenSemanticPayload(
  obj: Record<string, unknown> | null | undefined,
): Record<string, unknown> {
  if (!obj || typeof obj !== 'object') return {};
  const out: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(obj)) {
    if (IGNORED_TECHNICAL_KEYS.has(key)) continue;
    if (
      (key === 'labels' || key === 'fareNote' || key === 'extraProperties') &&
      val &&
      typeof val === 'object' &&
      !Array.isArray(val)
    ) {
      for (const [subKey, subVal] of Object.entries(val as Record<string, unknown>)) {
        out[`${key}.${subKey}`] = subVal;
      }
      continue;
    }
    out[key] = val;
  }
  return out;
}

function resolveDeltaEntityName(
  atomKind: WorkspaceChangeAtomKind,
  entityId: string,
  baseObj: Record<string, unknown>,
  afterObj: Record<string, unknown>,
  locale: AppLocale,
  lookup?: WorkspaceFormatLookupContext,
): string {
  const norm = normalizeAtomKind(atomKind);
  if (norm === 'stop_fields') {
    const hit = lookup?.stopsById?.[entityId];
    const name =
      (typeof afterObj.name === 'string' && afterObj.name) ||
      (typeof baseObj.name === 'string' && baseObj.name) ||
      (locale === 'en-US' && hit?.enName ? hit.enName : hit?.name);
    const dir =
      (typeof afterObj.direction === 'string' && afterObj.direction !== ''
        ? afterObj.direction
        : undefined) ??
      (typeof baseObj.direction === 'string' && baseObj.direction !== ''
        ? baseObj.direction
        : undefined) ??
      hit?.direction;
    if (name) {
      if (dir !== undefined && dir !== '') {
        const dirText = formatDirectionSemantic(dir, locale, lookup);
        return locale === 'en-US' ? `${name} (${dirText})` : `${name}（${dirText}）`;
      }
      return name;
    }
  }
  if (norm === 'line_common') {
    const name =
      (typeof afterObj.name === 'string' && afterObj.name) ||
      (typeof baseObj.name === 'string' && baseObj.name) ||
      lookup?.linesById?.[entityId]?.name;
    if (name) return name;
  }
  if (norm === 'pattern_attrs' || norm === 'pattern_stops') {
    const hit = lookup?.patternsById?.[entityId];
    const name =
      (typeof afterObj.name === 'string' && afterObj.name) ||
      (typeof baseObj.name === 'string' && baseObj.name) ||
      (hit ? (hit.lineName ? `${hit.lineName} · ${hit.name}` : hit.name) : undefined);
    if (name) return name;
  }
  if (norm === 'stop_shelf') {
    const num =
      typeof afterObj.shelfNumber === 'number'
        ? afterObj.shelfNumber
        : typeof baseObj.shelfNumber === 'number'
          ? baseObj.shelfNumber
          : null;
    if (num !== null) {
      return locale === 'en-US' ? `Shelf #${num}` : `${num} 号站架`;
    }
  }
  if (norm === 'physical_board') {
    const num =
      typeof afterObj.boardNum === 'number'
        ? afterObj.boardNum
        : typeof baseObj.boardNum === 'number'
          ? baseObj.boardNum
          : null;
    if (num !== null) {
      return locale === 'en-US' ? `Board #${num}` : `#${num} 号站牌`;
    }
  }
  if (norm === 'hidden_route_stops') {
    const hit = lookup?.stopsById?.[entityId];
    if (hit) {
      return locale === 'en-US' && hit.enName ? hit.enName : hit.name;
    }
  }
  return entityId;
}

function computeArrayHighlights(
  fieldPath: string,
  beforeVal: unknown,
  afterVal: unknown,
  locale: AppLocale,
  lookup?: WorkspaceFormatLookupContext,
): WorkspaceChangeHighlight[] | undefined {
  const beforeArr = Array.isArray(beforeVal) ? beforeVal : [];
  const afterArr = Array.isArray(afterVal) ? afterVal : [];
  if (beforeArr.length === 0 && afterArr.length === 0) return undefined;

  const keyOf = (item: unknown): string => {
    if (typeof item === 'string' || typeof item === 'number') return String(item);
    if (item && typeof item === 'object') {
      const rec = item as Record<string, unknown>;
      if (typeof rec.routeStopId === 'string' && rec.routeStopId) return rec.routeStopId;
      if (typeof rec.placementId === 'string' && rec.placementId) return rec.placementId;
      if (typeof rec.id === 'string' && rec.id) return rec.id;
      if (typeof rec.stopId === 'string' && rec.stopId) return rec.stopId;
    }
    return JSON.stringify(item);
  };

  const labelOf = (item: unknown): string => {
    if (fieldPath === 'stops') return formatStopItemLabel(item, locale, lookup);
    return formatPlacementItemLabel(item, locale, lookup);
  };

  const beforeKeys = new Set(beforeArr.map(keyOf));
  const afterKeys = new Set(afterArr.map(keyOf));
  const highlights: WorkspaceChangeHighlight[] = [];

  for (const item of afterArr) {
    if (!beforeKeys.has(keyOf(item))) {
      highlights.push({ kind: 'added', text: labelOf(item) });
    }
  }
  for (const item of beforeArr) {
    if (!afterKeys.has(keyOf(item))) {
      highlights.push({ kind: 'removed', text: labelOf(item) });
    }
  }
  return highlights.length > 0 ? highlights : undefined;
}

/**
 * Converts a single production `WorkspaceDeltaSummary` into semantic, localized field change rows.
 */
export function formatWorkspaceDeltaChanges(
  delta: Pick<
    WorkspaceDeltaSummary,
    'id' | 'atomKind' | 'entityId' | 'op' | 'baseSnapshot' | 'deltaPayload' | 'resolvedPayload'
  >,
  options: FormatWorkspaceOptions = {},
): FormattedWorkspaceChange[] {
  const locale = options.locale ?? 'zh-CN';
  const isEn = locale === 'en-US';
  const lookup = options.lookup;
  const norm = normalizeAtomKind(delta.atomKind);
  const baseObj = (delta.baseSnapshot ?? {}) as Record<string, unknown>;
  const effectiveAfter = ((delta.resolvedPayload ?? delta.deltaPayload) ?? {}) as Record<
    string,
    unknown
  >;
  const entityName = resolveDeltaEntityName(norm, delta.entityId, baseObj, effectiveAfter, locale, lookup);

  if (delta.op === 'delete') {
    return [
      {
        key: `${delta.id}::delete`,
        atomKind: norm,
        entityId: delta.entityId,
        entityName,
        fieldLabel: formatWorkspaceAtomLabel(norm, locale),
        rawPath: '$',
        kind: 'removed',
        before: entityName,
        after: isEn ? 'Deleted' : '已删除',
        isLong: false,
      },
    ];
  }

  const flatBase = flattenSemanticPayload(baseObj);
  const flatAfter = flattenSemanticPayload(effectiveAfter);
  const allKeys = Array.from(new Set([...Object.keys(flatAfter), ...Object.keys(flatBase)]));
  const results: FormattedWorkspaceChange[] = [];

  for (const key of allKeys) {
    if (!(key in flatAfter)) continue;
    const beforeRaw = flatBase[key];
    const afterRaw = flatAfter[key];
    if (JSON.stringify(beforeRaw) === JSON.stringify(afterRaw)) continue;

    const kind: 'added' | 'modified' | 'removed' =
      isEmptyValue(beforeRaw) && !isEmptyValue(afterRaw)
        ? 'added'
        : !isEmptyValue(beforeRaw) && isEmptyValue(afterRaw)
          ? 'removed'
          : 'modified';

    const before = formatWorkspaceFieldValue(norm, key, beforeRaw, locale, lookup);
    const after = formatWorkspaceFieldValue(norm, key, afterRaw, locale, lookup);
    const highlights =
      key === 'stops' ||
      key === 'placements' ||
      key === 'scheduleItems' ||
      key === 'hiddenRouteStopIds' ||
      key === 'hiddenRouteStops' ||
      key === 'hiddenRelations'
        ? computeArrayHighlights(key, beforeRaw, afterRaw, locale, lookup)
        : undefined;

    results.push({
      key: `${delta.id}::${key}`,
      atomKind: norm,
      entityId: delta.entityId,
      entityName,
      fieldLabel: formatWorkspaceFieldLabel(norm, key, locale, lookup),
      rawPath: key,
      kind,
      before,
      after,
      isLong: before.length > 26 || after.length > 26 || Boolean(highlights?.length),
      highlights,
    });
  }

  // Fallback so non-empty deltas never disappear silently
  if (results.length === 0) {
    results.push({
      key: `${delta.id}::summary`,
      atomKind: norm,
      entityId: delta.entityId,
      entityName,
      fieldLabel: formatWorkspaceAtomLabel(norm, locale),
      rawPath: '$',
      kind: 'modified',
      before: isEn ? 'Parent baseline' : '父基线快照',
      after: isEn ? 'Updated in workspace' : '工作空间已变更',
      isLong: false,
    });
  }

  return results;
}

/**
 * Formats an `AutoMergedField` into concise localized description text.
 */
export function formatAutoMergedFieldSummary(
  item: AutoMergedField,
  options: FormatWorkspaceOptions = {},
): { title: string; diffText: string } {
  const locale = options.locale ?? 'zh-CN';
  const lookup = options.lookup;
  const atomLabel = formatWorkspaceAtomLabel(item.atomKind, locale);
  const fieldLabel = formatWorkspaceFieldLabel(item.atomKind, item.field, locale, lookup);
  const before = formatWorkspaceFieldValue(item.atomKind, item.field, item.base, locale, lookup);
  const after = formatWorkspaceFieldValue(item.atomKind, item.field, item.merged, locale, lookup);
  return {
    title: `${atomLabel} · ${item.entityId} · ${fieldLabel}`,
    diffText: `${before} → ${after}`,
  };
}

/**
 * Formats a `DeltaConflictItem` into semantic bilingual field previews (base / ours / theirs).
 */
export function formatWorkspaceConflictSummary(
  conflict: DeltaConflictItem,
  options: FormatWorkspaceOptions = {},
): {
  atomLabel: string;
  headline: string;
  fields: Array<{
    field: string;
    fieldLabel: string;
    base: string;
    ours: string;
    theirs: string;
  }>;
} {
  const locale = options.locale ?? 'zh-CN';
  const isEn = locale === 'en-US';
  const lookup = options.lookup;
  const norm = normalizeAtomKind(conflict.atomKind);
  const atomLabel = formatWorkspaceAtomLabel(norm, locale);

  const fields = conflict.fields.map(f => ({
    field: f.field,
    fieldLabel: formatWorkspaceFieldLabel(norm, f.field, locale, lookup),
    base: formatWorkspaceFieldValue(norm, f.field, f.base, locale, lookup),
    ours: formatWorkspaceFieldValue(norm, f.field, f.ours, locale, lookup),
    theirs: formatWorkspaceFieldValue(norm, f.field, f.theirs, locale, lookup),
  }));

  const fieldNames = fields.map(f => f.fieldLabel).join(isEn ? ', ' : '、');
  const headline = isEn
    ? `${atomLabel} (${conflict.entityId}): ${fields.length} conflicting field(s)${fieldNames ? ` — ${fieldNames}` : ''}`
    : `${atomLabel}（${conflict.entityId}）：${fields.length} 项字段冲突${fieldNames ? `（${fieldNames}）` : ''}`;

  return {
    atomLabel,
    headline,
    fields,
  };
}

/**
 * Groups formatted workspace changes by `(atomKind, entityId)` for entity-level review panels.
 */
export function groupFormattedWorkspaceChanges(
  items: readonly FormattedWorkspaceChange[],
): WorkspaceChangeGroup[] {
  const groups = new Map<string, WorkspaceChangeGroup>();
  for (const item of items) {
    const key = `${item.atomKind}::${item.entityId}`;
    let group = groups.get(key);
    if (!group) {
      group = {
        key,
        atomKind: item.atomKind,
        entityId: item.entityId,
        entityName: item.entityName,
        items: [],
      };
      groups.set(key, group);
    }
    group.items.push(item);
  }
  return Array.from(groups.values());
}

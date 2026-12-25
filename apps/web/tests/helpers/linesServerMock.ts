import { vi } from 'vitest';
import type {
  BusCompanyRecord,
  CapacityRecalculationReport,
  CodeTableEntry,
  CustomFieldDefRecord,
  GenerateReversePreviewResult,
  LineDetailItem,
  LineListItem,
  LineRecord,
  M2ReferenceCheckResult,
  PastePreviewResult,
  PastePreviewRow,
  PatternDetailView,
  RegionRecord,
  ReverseSyncPreviewResult,
  ReverseSyncRow,
  RouteStopDetailView,
  SnappedLandmark,
  StopRecord,
  DerivedMetroTransfer,
} from '../../src/api/types';
import {
  arbitrateSingleBindLandmarks,
  evaluateDraftPatternR13,
  validateStructuredFareDraft,
} from '../../src/domain/lineHelpers';
import {
  findLiveOppositeCandidate,
  normalizeNfkcQuery,
} from '../../src/domain/stopHelpers';

function jsonRes(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

export interface StatefulLinesServerOptions {
  directionMode?: 'orientation' | 'code';
  sameRouteSingleBind?: boolean;
  protectedLineIds?: string[];
  protectedPatternIds?: string[];
  protectedRouteStopIds?: string[];
  overCapacityOnResume?: boolean;
}

export function createStatefulLinesServer(options?: StatefulLinesServerOptions) {
  const directionMode = options?.directionMode ?? 'orientation';
  const sameRouteSingleBind = options?.sameRouteSingleBind ?? true;
  const protectedLineIds = new Set(options?.protectedLineIds ?? ['line-1']);
  const protectedPatternIds = new Set(options?.protectedPatternIds ?? ['pat-1-up']);
  const protectedRouteStopIds = new Set(options?.protectedRouteStopIds ?? ['rs-1-1']);
  const overCapacityOnResume = options?.overCapacityOnResume ?? true;

  let reqSeq = 1;
  let rsIdCounter = 100;
  const nextMeta = (dataChanged?: { track: { kind: 'live' } | { kind: 'workspace'; workspaceId: string }; domains: string[]; entityIds: string[] }) => {
    const id = `req-${reqSeq++}`;
    return { requestId: id, traceId: `tr-${id}`, ...(dataChanged ? { dataChanged } : {}) };
  };

  const regions: RegionRecord[] = [
    { id: 'city-wx', tenantId: 't-1', parentId: null, level: 'city', adcode: '320200', name: '无锡市', labels: { 'zh-CN': '无锡市', 'en-US': 'Wuxi' }, source: 'manual', sortOrder: 1, enabled: true, rev: 1, createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z' },
    { id: 'dist-lx', tenantId: 't-1', parentId: 'city-wx', level: 'district', adcode: '320213', name: '梁溪区', labels: { 'zh-CN': '梁溪区', 'en-US': 'Liangxi' }, source: 'manual', sortOrder: 1, enabled: true, rev: 1, createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z' },
    { id: 'dist-bh', tenantId: 't-1', parentId: 'city-wx', level: 'district', adcode: '320211', name: '滨湖区', labels: { 'zh-CN': '滨湖区', 'en-US': 'Binhu' }, source: 'manual', sortOrder: 2, enabled: true, rev: 1, createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z' },
    { id: 'st-ca', tenantId: 't-1', parentId: 'dist-lx', level: 'street', adcode: '320213001', name: '崇安寺街道', labels: { 'zh-CN': '崇安寺街道', 'en-US': 'Chongansi' }, source: 'manual', sortOrder: 1, enabled: true, rev: 1, createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z' },
    { id: 'st-hl', tenantId: 't-1', parentId: 'dist-bh', level: 'street', adcode: '320211001', name: '河埒街道', labels: { 'zh-CN': '河埒街道', 'en-US': 'Helie' }, source: 'manual', sortOrder: 1, enabled: true, rev: 1, createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z' },
  ];

  const companies: BusCompanyRecord[] = [
    { id: 'comp-1', tenantId: 't-1', name: '无锡公交集团', labels: { 'zh-CN': '无锡公交集团', 'en-US': 'Wuxi Bus Group' }, shortName: '无锡公交', code: 'WXGJ', logoObjectKey: null, serviceHotline: '0510-82588188', enabled: true, rev: 1, createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z' },
    { id: 'comp-2', tenantId: 't-1', name: '新区公交公司', labels: { 'zh-CN': '新区公交公司', 'en-US': 'New District Bus' }, shortName: '新区公交', code: 'XQGJ', logoObjectKey: null, serviceHotline: '0510-85220000', enabled: true, rev: 1, createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z' },
  ];

  const codeTables: CodeTableEntry[] = [
    { id: 'ct-d-e', tenantId: 't-1', category: 'direction_orientation', code: 'east', labels: { 'zh-CN': '东', 'en-US': 'East' }, isSystem: true, sortOrder: 1, enabled: true, rev: 1, createdAt: '', updatedAt: '' },
    { id: 'ct-d-w', tenantId: 't-1', category: 'direction_orientation', code: 'west', labels: { 'zh-CN': '西', 'en-US': 'West' }, isSystem: true, sortOrder: 2, enabled: true, rev: 1, createdAt: '', updatedAt: '' },
    { id: 'ct-d-s', tenantId: 't-1', category: 'direction_orientation', code: 'south', labels: { 'zh-CN': '南', 'en-US': 'South' }, isSystem: true, sortOrder: 3, enabled: true, rev: 1, createdAt: '', updatedAt: '' },
    { id: 'ct-d-n', tenantId: 't-1', category: 'direction_orientation', code: 'north', labels: { 'zh-CN': '北', 'en-US': 'North' }, isSystem: true, sortOrder: 4, enabled: true, rev: 1, createdAt: '', updatedAt: '' },
    { id: 'ct-d-none', tenantId: 't-1', category: 'direction_orientation', code: 'none', labels: { 'zh-CN': '无', 'en-US': 'None' }, isSystem: true, sortOrder: 5, enabled: true, rev: 1, createdAt: '', updatedAt: '' },
    { id: 'ct-lt-trunk', tenantId: 't-1', category: 'line_type', code: 'trunk', labels: { 'zh-CN': '干线公交', 'en-US': 'Trunk Line' }, isSystem: true, sortOrder: 1, enabled: true, rev: 1, createdAt: '', updatedAt: '' },
    { id: 'ct-lt-branch', tenantId: 't-1', category: 'line_type', code: 'branch', labels: { 'zh-CN': '微巴支线', 'en-US': 'Feeder Branch' }, isSystem: true, sortOrder: 2, enabled: true, rev: 1, createdAt: '', updatedAt: '' },
    { id: 'ct-tt-unattended', tenantId: 't-1', category: 'ticket_type', code: 'unattended', labels: { 'zh-CN': '无人售票', 'en-US': 'Driver-Only' }, isSystem: true, sortOrder: 1, enabled: true, rev: 1, createdAt: '', updatedAt: '' },
    { id: 'ct-tt-attended', tenantId: 't-1', category: 'ticket_type', code: 'attended', labels: { 'zh-CN': '人工售票', 'en-US': 'Conductor' }, isSystem: true, sortOrder: 2, enabled: true, rev: 1, createdAt: '', updatedAt: '' },
    { id: 'ct-fs-flat', tenantId: 't-1', category: 'fare_system', code: 'flat', labels: { 'zh-CN': '一票制', 'en-US': 'Flat Fare' }, isSystem: true, sortOrder: 1, enabled: true, rev: 1, createdAt: '', updatedAt: '' },
    { id: 'ct-fs-tiered', tenantId: 't-1', category: 'fare_system', code: 'tiered', labels: { 'zh-CN': '分段计价', 'en-US': 'Tiered Fare' }, isSystem: true, sortOrder: 2, enabled: true, rev: 1, createdAt: '', updatedAt: '' },
    { id: 'ct-fs-free', tenantId: 't-1', category: 'fare_system', code: 'free', labels: { 'zh-CN': '免费乘车', 'en-US': 'Free Ride' }, isSystem: true, sortOrder: 3, enabled: true, rev: 1, createdAt: '', updatedAt: '' },
    { id: 'ct-fs-other', tenantId: 't-1', category: 'fare_system', code: 'other', labels: { 'zh-CN': '其他票制', 'en-US': 'Other Fare' }, isSystem: true, sortOrder: 4, enabled: true, rev: 1, createdAt: '', updatedAt: '' },
    { id: 'ct-dk-up', tenantId: 't-1', category: 'direction_kind', code: 'up', labels: { 'zh-CN': '上行', 'en-US': 'Outbound' }, isSystem: true, sortOrder: 1, enabled: true, rev: 1, createdAt: '', updatedAt: '' },
    { id: 'ct-dk-down', tenantId: 't-1', category: 'direction_kind', code: 'down', labels: { 'zh-CN': '下行', 'en-US': 'Inbound' }, isSystem: true, sortOrder: 2, enabled: true, rev: 1, createdAt: '', updatedAt: '' },
    { id: 'ct-dk-loop', tenantId: 't-1', category: 'direction_kind', code: 'inner', labels: { 'zh-CN': '内环', 'en-US': 'Inner Loop' }, isSystem: true, sortOrder: 3, enabled: true, rev: 1, createdAt: '', updatedAt: '' },
    { id: 'ct-pt-regular', tenantId: 't-1', category: 'pattern_type', code: 'regular', labels: { 'zh-CN': '常规走向', 'en-US': 'Regular' }, isSystem: true, sortOrder: 1, enabled: true, rev: 1, createdAt: '', updatedAt: '' },
    { id: 'ct-pt-peak', tenantId: 't-1', category: 'pattern_type', code: 'peak_short', labels: { 'zh-CN': '高峰区间', 'en-US': 'Peak Short' }, isSystem: true, sortOrder: 2, enabled: true, rev: 1, createdAt: '', updatedAt: '' },
    { id: 'ct-st-interval', tenantId: 't-1', category: 'service_type', code: 'interval', labels: { 'zh-CN': '定距发车', 'en-US': 'Interval' }, isSystem: true, sortOrder: 1, enabled: true, rev: 1, createdAt: '', updatedAt: '' },
    { id: 'ct-st-scheduled', tenantId: 't-1', category: 'service_type', code: 'scheduled', labels: { 'zh-CN': '定点发车', 'en-US': 'Scheduled' }, isSystem: true, sortOrder: 2, enabled: true, rev: 1, createdAt: '', updatedAt: '' },
    { id: 'ct-tag-express', tenantId: 't-1', category: 'stop_grade', code: 'hub', labels: { 'zh-CN': '枢纽站', 'en-US': 'Hub' }, isSystem: false, sortOrder: 1, enabled: true, rev: 1, createdAt: '', updatedAt: '' },
  ];

  const customFields: CustomFieldDefRecord[] = [
    { id: 'cf-line-note', tenantId: 't-1', scope: 'line', section: null, fieldKey: 'operator_memo', labels: { 'zh-CN': '运营备注', 'en-US': 'Operator Memo' }, dataType: 'text', codeTableCategory: null, sortOrder: 1, state: 'active', enabled: true, rev: 1, createdAt: '', updatedAt: '' },
    { id: 'cf-line-fleet', tenantId: 't-1', scope: 'line', section: null, fieldKey: 'fleet_size', labels: { 'zh-CN': '配车数', 'en-US': 'Fleet Size' }, dataType: 'number', codeTableCategory: null, sortOrder: 2, state: 'active', enabled: true, rev: 1, createdAt: '', updatedAt: '' },
    { id: 'cf-rs-badge', tenantId: 't-1', scope: 'route_stop', section: null, fieldKey: 'stop_note', labels: { 'zh-CN': '停靠备注', 'en-US': 'Stop Note' }, dataType: 'text', codeTableCategory: null, sortOrder: 1, state: 'active', enabled: true, rev: 1, createdAt: '', updatedAt: '' },
    { id: 'cf-rs-tags', tenantId: 't-1', scope: 'route_stop', section: null, fieldKey: 'badges', labels: { 'zh-CN': '停靠标签', 'en-US': 'Badges' }, dataType: 'string_list', codeTableCategory: null, sortOrder: 2, state: 'active', enabled: true, rev: 1, createdAt: '', updatedAt: '' },
  ];

  // Physical stops with realistic opposite pairs (<= 300m) + 1 solo stop without opposite + 1 coord-less stop
  const stops: StopRecord[] = [
    { id: 'stop-sy-e', tenantId: 't-1', name: '三阳广场', normalizedName: '三阳广场', enName: 'Sanyang Plaza', labels: { 'zh-CN': '三阳广场', 'en-US': 'Sanyang Plaza' }, direction: directionMode === 'code' ? '0' : 'east', platformTypeCode: 'bay', roadCode: 'zhongshan', cityId: 'city-wx', districtId: 'dist-lx', streetId: 'st-ca', adcode: '320213', lng: 120.3012, lat: 31.5768, qrUrl: null, remark: null, status: 'active', extraProperties: { stop_only_prop: 'DO_NOT_LEAK' }, rev: 1, createdAt: '', updatedAt: '' },
    { id: 'stop-sy-w', tenantId: 't-1', name: '三阳广场', normalizedName: '三阳广场', enName: 'Sanyang Plaza', labels: { 'zh-CN': '三阳广场', 'en-US': 'Sanyang Plaza' }, direction: directionMode === 'code' ? '1' : 'west', platformTypeCode: 'bay', roadCode: 'zhongshan', cityId: 'city-wx', districtId: 'dist-lx', streetId: 'st-ca', adcode: '320213', lng: 120.3014, lat: 31.5764, qrUrl: null, remark: null, status: 'active', extraProperties: {}, rev: 1, createdAt: '', updatedAt: '' },
    { id: 'stop-nc-e', tenantId: 't-1', name: '南禅寺', normalizedName: '南禅寺', enName: 'Nanchan Temple', labels: { 'zh-CN': '南禅寺', 'en-US': 'Nanchan Temple' }, direction: directionMode === 'code' ? '2' : 'east', platformTypeCode: 'curb', roadCode: 'zhongshan', cityId: 'city-wx', districtId: 'dist-lx', streetId: 'st-ca', adcode: '320213', lng: 120.3095, lat: 31.5685, qrUrl: null, remark: null, status: 'active', extraProperties: {}, rev: 1, createdAt: '', updatedAt: '' },
    { id: 'stop-nc-w', tenantId: 't-1', name: '南禅寺', normalizedName: '南禅寺', enName: 'Nanchan Temple', labels: { 'zh-CN': '南禅寺', 'en-US': 'Nanchan Temple' }, direction: directionMode === 'code' ? '3' : 'west', platformTypeCode: 'curb', roadCode: 'zhongshan', cityId: 'city-wx', districtId: 'dist-lx', streetId: 'st-ca', adcode: '320213', lng: 120.3097, lat: 31.5682, qrUrl: null, remark: null, status: 'active', extraProperties: {}, rev: 1, createdAt: '', updatedAt: '' },
    { id: 'stop-rm-e', tenantId: 't-1', name: '人民医院', normalizedName: '人民医院', enName: 'Peoples Hospital', labels: { 'zh-CN': '人民医院', 'en-US': 'Peoples Hospital' }, direction: directionMode === 'code' ? '4' : 'east', platformTypeCode: 'curb', roadCode: 'qingyang', cityId: 'city-wx', districtId: 'dist-lx', streetId: 'st-ca', adcode: '320213', lng: 120.3195, lat: 31.5605, qrUrl: null, remark: null, status: 'active', extraProperties: {}, rev: 1, createdAt: '', updatedAt: '' },
    { id: 'stop-rm-w', tenantId: 't-1', name: '人民医院', normalizedName: '人民医院', enName: 'Peoples Hospital', labels: { 'zh-CN': '人民医院', 'en-US': 'Peoples Hospital' }, direction: directionMode === 'code' ? '5' : 'west', platformTypeCode: 'curb', roadCode: 'qingyang', cityId: 'city-wx', districtId: 'dist-lx', streetId: 'st-ca', adcode: '320213', lng: 120.3197, lat: 31.5602, qrUrl: null, remark: null, status: 'active', extraProperties: {}, rev: 1, createdAt: '', updatedAt: '' },
    { id: 'stop-mid-e', tenantId: 't-1', name: '清名桥', normalizedName: '清名桥', enName: 'Qingming Bridge', labels: { 'zh-CN': '清名桥', 'en-US': 'Qingming Bridge' }, direction: 'east', platformTypeCode: 'curb', roadCode: 'qingyang', cityId: 'city-wx', districtId: 'dist-lx', streetId: 'st-ca', adcode: '320213', lng: 120.3145, lat: 31.5645, qrUrl: null, remark: null, status: 'active', extraProperties: {}, rev: 1, createdAt: '', updatedAt: '' },
    { id: 'stop-mid-w', tenantId: 't-1', name: '清名桥', normalizedName: '清名桥', enName: 'Qingming Bridge', labels: { 'zh-CN': '清名桥', 'en-US': 'Qingming Bridge' }, direction: 'west', platformTypeCode: 'curb', roadCode: 'qingyang', cityId: 'city-wx', districtId: 'dist-lx', streetId: 'st-ca', adcode: '320213', lng: 120.3147, lat: 31.5643, qrUrl: null, remark: null, status: 'active', extraProperties: {}, rev: 1, createdAt: '', updatedAt: '' },
    // Solo stop with NO opposite stop
    { id: 'stop-solo', tenantId: 't-1', name: '太湖湿地独站', normalizedName: '太湖湿地独站', enName: 'Wetland Solo', labels: { 'zh-CN': '太湖湿地独站', 'en-US': 'Wetland Solo' }, direction: 'east', platformTypeCode: 'curb', roadCode: 'taihu', cityId: 'city-wx', districtId: 'dist-bh', streetId: 'st-hl', adcode: '320211', lng: 120.2610, lat: 31.5450, qrUrl: null, remark: null, status: 'active', extraProperties: {}, rev: 1, createdAt: '', updatedAt: '' },
    // Far stop (> 4km away to trigger R13_LONG_HOP!)
    { id: 'stop-far-e', tenantId: 't-1', name: '梅园景区', normalizedName: '梅园景区', enName: 'Plum Garden', labels: { 'zh-CN': '梅园景区', 'en-US': 'Plum Garden' }, direction: 'east', platformTypeCode: 'bay', roadCode: 'liangxi', cityId: 'city-wx', districtId: 'dist-bh', streetId: 'st-hl', adcode: '320211', lng: 120.2350, lat: 31.5550, qrUrl: null, remark: null, status: 'active', extraProperties: {}, rev: 1, createdAt: '', updatedAt: '' },
  ];

  // Shared subway landmark snapped by BOTH 三阳广场 (140m) and 南禅寺 (55m) to test sameRouteSingleBind!
  const sharedSubwayLm = (dist: number): SnappedLandmark => ({
    landmarkId: 'lm-sanyang-metro',
    categoryId: 'cat-subway',
    categoryCode: 'subway',
    categoryLabels: { 'zh-CN': '地铁站', 'en-US': 'Metro' },
    categoryPriority: 1,
    isSubway: true,
    name: '三阳广场地铁站',
    enName: 'Sanyang Plaza Metro',
    labels: { 'zh-CN': '三阳广场地铁站', 'en-US': 'Sanyang Plaza Metro' },
    radiationRange: 300,
    distanceMeters: dist,
    matchedLocationId: 'loc-1',
    matchedLocationLabel: '1号口',
    matchedLng: 120.3012,
    matchedLat: 31.5768,
  });

  const sharedMetroTransfer = (dist: number): DerivedMetroTransfer => ({
    metroLineId: 'metro-1',
    lineCode: '1',
    name: '1号线',
    labels: { 'zh-CN': '1号线', 'en-US': 'Line 1' },
    colorHex: '#e11d48',
    iconCasId: null,
    iconObjectKey: null,
    distanceMeters: dist,
    subwayLandmarkId: 'lm-sanyang-metro',
    subwayLandmarkName: '三阳广场地铁站',
    subwayLandmarkLabels: { 'zh-CN': '三阳广场地铁站', 'en-US': 'Sanyang Plaza Metro' },
  });

  interface InternalPattern {
    id: string;
    lineId: string;
    name: string;
    directionKindCode: string;
    patternTypeCode: string;
    isPrimary: boolean;
    pairedPatternId: string | null;
    serviceDaysNote: string | null;
    serviceTypeCode: string;
    serviceTime: string | null;
    interval: string | null;
    departureTimes: string[];
    startStopLabel: string | null;
    endStopLabel: string | null;
    status: 'running' | 'suspended';
    sortOrder: number;
    rev: number;
    stops: Array<{ routeStopId: string; stopId: string; extraProperties: Record<string, unknown> }>;
  }

  const lines: LineRecord[] = [
    {
      id: 'line-1',
      tenantId: 't-1',
      name: '1路',
      lineNumber: 'L001',
      labels: { 'zh-CN': '1路', 'en-US': 'Route 1' },
      companyId: 'comp-1',
      lineTypeCode: 'trunk',
      ticketTypeCode: 'unattended',
      fareSystemCode: 'flat',
      fareMin: 2,
      fareMax: null,
      fareNote: { 'zh-CN': '刷卡享6折', 'en-US': '40% off with IC card' },
      status: 'running',
      extraProperties: { operator_memo: '主干示范线', fleet_size: 24 },
      rev: 2,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    },
    {
      id: 'line-2',
      tenantId: 't-1',
      name: '快2线',
      lineNumber: 'K002',
      labels: { 'zh-CN': '快2线', 'en-US': 'Express 2' },
      companyId: 'comp-2',
      lineTypeCode: 'branch',
      ticketTypeCode: 'attended',
      fareSystemCode: 'tiered',
      fareMin: 2,
      fareMax: 5,
      fareNote: { 'zh-CN': '按站递进', 'en-US': 'Distance based' },
      status: 'suspended',
      extraProperties: {},
      rev: 1,
      createdAt: '2026-01-02T00:00:00Z',
      updatedAt: '2026-01-02T00:00:00Z',
    },
  ];

  const patterns: InternalPattern[] = [
    {
      id: 'pat-1-up',
      lineId: 'line-1',
      name: '常规上行',
      directionKindCode: 'up',
      patternTypeCode: 'regular',
      isPrimary: true,
      pairedPatternId: 'pat-1-down',
      serviceDaysNote: '每日运营',
      serviceTypeCode: 'interval',
      serviceTime: '05:30-22:30',
      interval: '6-8分钟',
      departureTimes: [],
      startStopLabel: null,
      endStopLabel: null,
      status: 'running',
      sortOrder: 1,
      rev: 3,
      stops: [
        { routeStopId: 'rs-1-1', stopId: 'stop-sy-e', extraProperties: { stop_note: '首班发车点' } },
        { routeStopId: 'rs-1-2', stopId: 'stop-nc-e', extraProperties: {} },
        { routeStopId: 'rs-1-3', stopId: 'stop-rm-e', extraProperties: {} },
      ],
    },
    {
      id: 'pat-1-down',
      lineId: 'line-1',
      name: '常规下行',
      directionKindCode: 'down',
      patternTypeCode: 'regular',
      isPrimary: false,
      pairedPatternId: 'pat-1-up',
      serviceDaysNote: '每日运营',
      serviceTypeCode: 'interval',
      serviceTime: '06:00-23:00',
      interval: '6-8分钟',
      departureTimes: [],
      startStopLabel: null,
      endStopLabel: null,
      status: 'running',
      sortOrder: 2,
      rev: 2,
      stops: [
        { routeStopId: 'rs-1d-1', stopId: 'stop-rm-w', extraProperties: {} },
        { routeStopId: 'rs-1d-2', stopId: 'stop-nc-w', extraProperties: {} },
        { routeStopId: 'rs-1d-3', stopId: 'stop-sy-w', extraProperties: {} },
      ],
    },
    {
      id: 'pat-2-up',
      lineId: 'line-2',
      name: '太湖专线上行',
      directionKindCode: 'up',
      patternTypeCode: 'peak_short',
      isPrimary: true,
      pairedPatternId: null,
      serviceDaysNote: '工作日高峰',
      serviceTypeCode: 'scheduled',
      serviceTime: '07:00-19:00',
      interval: null,
      departureTimes: ['07:00', '08:00', '17:30'],
      startStopLabel: null,
      endStopLabel: null,
      status: 'running',
      sortOrder: 1,
      rev: 1,
      stops: [
        { routeStopId: 'rs-2-1', stopId: 'stop-solo', extraProperties: {} },
        { routeStopId: 'rs-2-2', stopId: 'stop-far-e', extraProperties: {} },
      ],
    },
  ];

  const stopMap = () => new Map(stops.map(s => [s.id, s]));

  function hydratePattern(pat: InternalPattern): PatternDetailView {
    const line = lines.find(l => l.id === pat.lineId)!;
    const sm = stopMap();
    const passCount = new Map<string, number>();
    const rawStops: RouteStopDetailView[] = pat.stops.map((rs, idx) => {
      const st = sm.get(rs.stopId);
      const p = (passCount.get(rs.stopId) ?? 0) + 1;
      passCount.set(rs.stopId, p);
      let snapped: SnappedLandmark[] = [];
      let metros: DerivedMetroTransfer[] = [];
      if (rs.stopId === 'stop-sy-e' || rs.stopId === 'stop-sy-w') {
        snapped = [sharedSubwayLm(140)];
        metros = [sharedMetroTransfer(140)];
      } else if (rs.stopId === 'stop-nc-e' || rs.stopId === 'stop-nc-w') {
        snapped = [sharedSubwayLm(55)];
        metros = [sharedMetroTransfer(55)];
      }
      return {
        routeStopId: rs.routeStopId,
        stopId: rs.stopId,
        stopName: st?.name ?? rs.stopId,
        direction: st?.direction ?? '',
        stopStatus: st?.status ?? 'active',
        lng: st?.lng ?? null,
        lat: st?.lat ?? null,
        seq: idx + 1,
        pass: p,
        extraProperties: { ...rs.extraProperties },
        snappedLandmarks: snapped,
        metroTransfers: metros,
      };
    });

    const arbitrated = arbitrateSingleBindLandmarks(rawStops, sameRouteSingleBind);
    const r13 = evaluateDraftPatternR13(line.name, pat.name, arbitrated.stops, directionMode, 'zh-CN');
    const effStatus = line.status === 'suspended' || pat.status === 'suspended' ? 'suspended' : 'running';

    return {
      id: pat.id,
      tenantId: 't-1',
      lineId: pat.lineId,
      name: pat.name,
      directionKindCode: pat.directionKindCode,
      patternTypeCode: pat.patternTypeCode,
      isPrimary: pat.isPrimary,
      pairedPatternId: pat.pairedPatternId,
      serviceDaysNote: pat.serviceDaysNote,
      serviceTypeCode: pat.serviceTypeCode,
      serviceTime: pat.serviceTime,
      interval: pat.interval,
      departureTimes: [...pat.departureTimes],
      startStopLabel: pat.startStopLabel,
      endStopLabel: pat.endStopLabel,
      status: pat.status,
      sortOrder: pat.sortOrder,
      rev: pat.rev,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
      lineName: line.name,
      lineStatus: line.status,
      effectiveStatus: effStatus,
      resolvedStartStopLabel: pat.startStopLabel || arbitrated.stops[0]?.stopName || null,
      resolvedEndStopLabel: pat.endStopLabel || arbitrated.stops[arbitrated.stops.length - 1]?.stopName || null,
      sameRouteSingleBind,
      stops: arbitrated.stops,
      r13Warnings: r13,
    };
  }

  function buildLineDetail(line: LineRecord): LineDetailItem {
    const linePats = patterns
      .filter(p => p.lineId === line.id)
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map(hydratePattern);
    return {
      ...line,
      sameRouteSingleBind,
      patterns: linePats,
    };
  }

  function buildLineListItem(line: LineRecord): LineListItem {
    const linePats = patterns
      .filter(p => p.lineId === line.id)
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map(hydratePattern);
    return {
      ...line,
      patternCount: linePats.length,
      patterns: linePats.map(p => ({
        id: p.id,
        name: p.name,
        directionKindCode: p.directionKindCode,
        patternTypeCode: p.patternTypeCode,
        isPrimary: p.isPrimary,
        pairedPatternId: p.pairedPatternId,
        serviceTypeCode: p.serviceTypeCode,
        serviceTime: p.serviceTime,
        status: p.status,
        effectiveStatus: p.effectiveStatus,
        resolvedStartStopLabel: p.resolvedStartStopLabel,
        resolvedEndStopLabel: p.resolvedEndStopLabel,
        stopCount: p.stops.length,
        sortOrder: p.sortOrder,
        rev: p.rev,
      })),
    };
  }

  function makeCapacityRecalc(): CapacityRecalculationReport | null {
    if (!overCapacityOnResume) return null;
    return {
      triggered: true,
      affectedBoardCount: 1,
      overCapacityBoardCount: 1,
      m4LockBlocked: true,
      boards: [
        {
          physicalBoardId: 'board-1',
          stopId: 'stop-sy-e',
          stopName: '三阳广场',
          boardNum: 1,
          boardKind: 'FULL',
          capacitySlots: 6,
          runningPlacementCount: 7,
          suspendedPlacementCount: 0,
          isOverCapacity: true,
          overflowSlots: 1,
          remediationRequired: true,
          m4LockBlocked: true,
          m4BlockReason: 'BOARD_OVER_CAPACITY_AFTER_RESUME',
        },
      ],
    };
  }

  function makeM2Refs(targetType: string, targetIds: string[]): M2ReferenceCheckResult {
    const hasRef =
      (targetType === 'line' && targetIds.some(id => protectedLineIds.has(id))) ||
      (targetType === 'route_pattern' && targetIds.some(id => protectedPatternIds.has(id))) ||
      (targetType === 'route_stop' && targetIds.some(id => protectedRouteStopIds.has(id)));
    return {
      targetType,
      targetIds,
      hasBlockingReferences: hasRef,
      totalReferences: hasRef ? 1 : 0,
      placements: hasRef
        ? [
            {
              placementId: 'pl-m2-1',
              stopId: 'stop-sy-e',
              stopName: '三阳广场',
              physicalBoardId: 'board-1',
              boardNum: 1,
              boardKind: 'SLOTTED',
              boardSlotId: 'slot-3',
              slotNum: 3,
              routeStopId: 'rs-1-1',
              routePatternId: 'pat-1-up',
              lineId: 'line-1',
              displayOrder: 1,
            },
          ]
        : [],
      hiddenRouteStops: [],
      shelves: [],
      boards: [],
    };
  }

  function parsePastePreview(pat: InternalPattern, text: string, mode: 'append' | 'replace' | 'insert'): PastePreviewResult {
    const rawLines = text
      .split(/\r?\n/)
      .map(l => l.trim())
      .filter(Boolean);
    let detectedFormat = 'newline_names';
    const items: Array<{ lineNo: number; name: string; dir: string }> = [];

    if (rawLines.length === 1 && (rawLines[0].includes('→') || rawLines[0].includes('->') || rawLines[0].includes('、'))) {
      detectedFormat = 'single_line_delimited';
      const tokens = rawLines[0].split(/→|->|、/).map(t => t.trim()).filter(Boolean);
      tokens.forEach((tok, idx) => {
        const m = /^(.+?)[(（]([^)）]+)[)）]$/.exec(tok);
        items.push({ lineNo: idx + 1, name: m ? m[1].trim() : tok, dir: m ? m[2].trim() : '' });
      });
    } else {
      rawLines.forEach((line, idx) => {
        const cols = line.includes('\t') ? line.split('\t').map(c => c.trim()) : line.includes(',') ? line.split(',').map(c => c.trim()) : [line];
        if (idx === 0 && (cols[0] === '序号' || cols[0] === '站名')) return;
        if (cols.length >= 3 && /^\d+$/.test(cols[0])) {
          detectedFormat = 'excel_seq_cols';
          items.push({ lineNo: idx + 1, name: cols[1], dir: cols[2] ?? '' });
        } else if (cols.length >= 2) {
          detectedFormat = 'excel_2col';
          items.push({ lineNo: idx + 1, name: cols[0], dir: cols[1] ?? '' });
        } else {
          const m = /^(.+?)[(（]([^)）]+)[)）]$/.exec(cols[0]);
          items.push({ lineNo: idx + 1, name: m ? m[1].trim() : cols[0], dir: m ? m[2].trim() : '' });
        }
      });
    }

    const dirAlias = (raw: string): string => {
      if (directionMode === 'code') return raw.trim();
      const map: Record<string, string> = { 东: 'east', 西: 'west', 南: 'south', 北: 'north', east: 'east', west: 'west', south: 'south', north: 'north' };
      return map[raw.trim().toLowerCase()] ?? raw.trim().toLowerCase();
    };

    const rows: PastePreviewRow[] = [];
    const smartDisambiguation: Record<string, string> = {};

    items.forEach((item, idx) => {
      const rowKey = `paste_${idx}`;
      const normName = normalizeNfkcQuery(item.name);
      const matches = stops.filter(s => normalizeNfkcQuery(s.name) === normName);
      if (matches.length === 0) {
        rows.push({
          rowKey,
          lineNo: item.lineNo,
          rawName: item.name,
          rawDirection: item.dir,
          rawBadges: [],
          status: 'missing',
          color: 'red',
          matchedStopId: null,
          suggestedStopId: null,
          candidates: [],
          reason: `站点「${item.name}」尚未入库`,
        });
        return;
      }
      if (item.dir) {
        const d = dirAlias(item.dir);
        const exact = matches.find(s => s.direction === d);
        if (exact) {
          rows.push({
            rowKey,
            lineNo: item.lineNo,
            rawName: item.name,
            rawDirection: item.dir,
            rawBadges: [],
            status: 'exact',
            color: 'green',
            matchedStopId: exact.id,
            suggestedStopId: null,
            candidates: [],
            reason: '精确命中',
          });
          return;
        }
      }
      if (matches.length === 1) {
        rows.push({
          rowKey,
          lineNo: item.lineNo,
          rawName: item.name,
          rawDirection: item.dir,
          rawBadges: [],
          status: 'exact',
          color: 'green',
          matchedStopId: matches[0].id,
          suggestedStopId: null,
          candidates: [],
          reason: '唯一同名命中',
        });
        return;
      }
      // Ambiguous multi-direction -> smart suggestion prefers east (corridor forward)
      const suggested = matches.find(m => m.direction === 'east') ?? matches[0];
      smartDisambiguation[rowKey] = suggested.id;
      rows.push({
        rowKey,
        lineNo: item.lineNo,
        rawName: item.name,
        rawDirection: item.dir,
        rawBadges: [],
        status: 'ambiguous',
        color: 'yellow',
        matchedStopId: null,
        suggestedStopId: suggested.id,
        candidates: matches.map(m => ({
          stopId: m.id,
          name: m.name,
          direction: m.direction,
          status: m.status,
          lng: m.lng,
          lat: m.lat,
        })),
        reason: `存在 ${matches.length} 个候选方位待消歧`,
      });
    });

    const removedStops =
      mode === 'replace'
        ? pat.stops.map((rs, i) => ({
            routeStopId: rs.routeStopId,
            stopId: rs.stopId,
            stopName: stopMap().get(rs.stopId)?.name ?? rs.stopId,
            seq: i + 1,
            pass: 1,
          }))
        : [];
    const removedM2References =
      mode === 'replace' && removedStops.length > 0
        ? makeM2Refs('route_stop', removedStops.map(r => r.routeStopId))
        : null;

    return {
      patternId: pat.id,
      mode,
      detectedFormat,
      exactCount: rows.filter(r => r.status === 'exact').length,
      ambiguousCount: rows.filter(r => r.status === 'ambiguous').length,
      missingCount: rows.filter(r => r.status === 'missing').length,
      rows,
      smartDisambiguation,
      removedRouteStops: removedStops,
      removedM2References,
    };
  }

  function computeReverseSyncPreview(
    src: InternalPattern,
    insertAfterSeq: number | undefined,
    insertStops: Array<{ stopId: string }>,
  ): ReverseSyncPreviewResult {
    const paired = patterns.find(p => p.id === src.pairedPatternId)!;
    const sm = stopMap();
    const srcIdx = insertAfterSeq !== undefined ? Math.min(insertAfterSeq, src.stops.length) : src.stops.length;
    const prevSrc = srcIdx > 0 ? src.stops[srcIdx - 1] : null;
    const nextSrc = srcIdx < src.stops.length ? src.stops[srcIdx] : null;

    // Find opposite positions in paired pattern
    const findMatches = (stopId: string) => {
      const st = sm.get(stopId);
      if (!st) return [];
      const opp = findLiveOppositeCandidate(st, stops, directionMode);
      if (!opp) return [];
      return paired.stops
        .map((ps, idx) => (ps.stopId === opp.stopId ? idx : -1))
        .filter(idx => idx >= 0);
    };

    let anchorStatus: 'resolved' | 'ambiguous' | 'asymmetric' = 'asymmetric';
    let candidateAnchorIndices: number[] = [];

    if (prevSrc && nextSrc) {
      const prevM = new Set(findMatches(prevSrc.stopId));
      const nextM = findMatches(nextSrc.stopId);
      const adj = nextM.filter(j => prevM.has(j + 1)).map(j => j + 1);
      if (adj.length === 1) {
        anchorStatus = 'resolved';
        candidateAnchorIndices = adj;
      } else if (adj.length > 1) {
        anchorStatus = 'ambiguous';
        candidateAnchorIndices = adj;
      } else {
        anchorStatus = 'asymmetric';
        candidateAnchorIndices = Array.from({ length: paired.stops.length + 1 }, (_, i) => i);
      }
    } else {
      anchorStatus = 'resolved';
      candidateAnchorIndices = [prevSrc ? 0 : paired.stops.length];
    }

    const makeAnchor = (idx: number) => {
      const p = idx > 0 ? paired.stops[idx - 1] : null;
      const n = idx < paired.stops.length ? paired.stops[idx] : null;
      const pName = p ? `${sm.get(p.stopId)?.name ?? p.stopId} (#${idx})` : '起点前';
      const nName = n ? `${sm.get(n.stopId)?.name ?? n.stopId} (#${idx + 1})` : '终点后';
      return {
        insertIndex: idx,
        insertAfterRouteStopId: p?.routeStopId ?? null,
        insertBeforeRouteStopId: n?.routeStopId ?? null,
        prevAnchorSeq: p ? idx : null,
        nextAnchorSeq: n ? idx + 1 : null,
        label: `${pName} → ${nName}`,
      };
    };

    const candidateAnchors = candidateAnchorIndices.map(makeAnchor);
    const resolvedAnchor = anchorStatus === 'resolved' ? candidateAnchors[0] : null;

    const rows: ReverseSyncRow[] = [...insertStops].reverse().map((item, revIdx) => {
      const st = sm.get(item.stopId)!;
      const opp = findLiveOppositeCandidate(st, stops, directionMode);
      const resolved = Boolean(resolvedAnchor && opp);
      const reason = !opp
        ? 'MISSING_OPPOSITE_STOP'
        : !resolvedAnchor
          ? anchorStatus === 'ambiguous'
            ? 'MULTI_ANCHOR_AMBIGUOUS'
            : 'ASYMMETRIC_ANCHORS'
          : null;
      return {
        rowKey: `sync_${revIdx}`,
        sourceIndex: insertStops.length - 1 - revIdx,
        sourceStopId: st.id,
        sourceStopName: st.name,
        sourceDirection: st.direction,
        status: resolved ? 'resolved' : 'unresolved',
        reason,
        resolvedOppositeStop: opp,
        targetStopId: resolved && opp ? opp.stopId : null,
        insertIndex: resolvedAnchor ? resolvedAnchor.insertIndex : null,
        insertAfterRouteStopId: resolvedAnchor?.insertAfterRouteStopId ?? null,
        insertBeforeRouteStopId: resolvedAnchor?.insertBeforeRouteStopId ?? null,
        candidateAnchors,
        candidateStops: opp ? [opp] : [],
      };
    });

    const unresolvedRows = rows.filter(r => r.status !== 'resolved');

    return {
      sourcePatternId: src.id,
      sourceRev: src.rev,
      pairedPatternId: paired.id,
      pairedRev: paired.rev,
      canAutoCommit: unresolvedRows.length === 0,
      anchorStatus,
      resolvedAnchor,
      candidateAnchors,
      rows,
      unresolvedRows,
      sourcePreviewStops: [],
      pairedPreviewStops: [],
    };
  }

  const recordedUrls: string[] = [];
  let reverseSyncCommitCalls = 0;
  let generateReverseCommitCalls = 0;
  let batchPasteCalls = 0;
  let copySegmentCalls = 0;

  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const urlStr = typeof input === 'string' ? input : input.toString();
    const method = (init?.method ?? 'GET').toUpperCase();
    const u = new URL(urlStr, 'http://localhost');
    const path = u.pathname;
    const body = typeof init?.body === 'string' && init.body ? (JSON.parse(init.body) as Record<string, unknown>) : {};
    recordedUrls.push(`${method} ${path}${u.search}`);

    const track =
      (body.track as { kind: 'live' } | { kind: 'workspace'; workspaceId: string } | undefined) ??
      (u.searchParams.get('workspaceId')
        ? { kind: 'workspace' as const, workspaceId: u.searchParams.get('workspaceId')! }
        : { kind: 'live' as const });

    if (path === '/auth/me') {
      return jsonRes(200, {
        data: {
          authenticated: true,
          tenantId: 't-1',
          sub: 'operator-1',
          acr: 'aal1',
          sessionId: 'sess-1',
          sessionVersion: 1,
          accessExpiresAt: new Date(Date.now() + 3600_000).toISOString(),
          hasRefreshToken: true,
          permissions: [
            'busbox.overview.read',
            'busbox.master.read',
            'busbox.stop.read',
            'busbox.line.read',
            'busbox.line.write',
            'busbox.sign.read',
            'busbox.workspace.read',
            'busbox.workspace.write',
          ],
          entitlements: {},
        },
        meta: nextMeta(),
      });
    }

    if (path === '/api/v2/settings') {
      return jsonRes(403, { code: 'FORBIDDEN', message: 'busbox.config.write required' });
    }

    if (path === '/api/v2/workspaces') {
      return jsonRes(200, {
        data: {
          items: [{ id: 'ws-spring', name: '春季调线', effectiveDate: '2026-05-01', status: 'active' }],
          totalCount: 1,
        },
        meta: nextMeta(),
      });
    }

    if (path === '/api/v2/master/regions' || path === '/api/v2/master/regions/tree') {
      return jsonRes(200, { data: { tree: [], items: regions, totalCount: regions.length }, meta: nextMeta() });
    }
    if (path === '/api/v2/master/companies') {
      return jsonRes(200, { data: { items: companies, totalCount: companies.length }, meta: nextMeta() });
    }
    if (path === '/api/v2/master/code-tables') {
      return jsonRes(200, { data: { items: codeTables, totalCount: codeTables.length }, meta: nextMeta() });
    }
    if (path === '/api/v2/master/custom-fields') {
      const scope = u.searchParams.get('scope');
      const filtered = scope ? customFields.filter(c => c.scope === scope) : customFields;
      return jsonRes(200, { data: { items: filtered, totalCount: filtered.length }, meta: nextMeta() });
    }

    function page<T extends { id: string }>(records: T[]) {
      const after = u.searchParams.get('cursor') ?? '';
      const limit = Number(u.searchParams.get('limit') ?? '100');
      const rest = records.filter(r => r.id > after).sort((a, b) => a.id < b.id ? -1 : 1);
      const items = rest.slice(0, limit);
      const hasMore = rest.length > limit;
      return { items, totalCount: records.length, hasMore, nextCursor: hasMore ? items.at(-1)!.id : null };
    }

    // Stops read + opposite
    if (path === '/api/v2/stops' && method === 'GET') {
      const q = normalizeNfkcQuery(u.searchParams.get('q') ?? '');
      const status = u.searchParams.get('status');
      const filtered = stops.filter(s => (!q || normalizeNfkcQuery(s.name).includes(q)) && (!status || status === s.status));
      return jsonRes(200, {
        data: {
          ...page(filtered.map(s => ({ ...s, r13Warnings: [] }))),
          displayRules: { directionMode },
          viewVersion: 'v1',
        },
        meta: nextMeta(),
      });
    }

    const oppMatch = /^\/api\/v2\/stops\/([^/]+)\/opposite$/.exec(path);
    if (oppMatch && method === 'GET') {
      const st = stops.find(s => s.id === oppMatch[1]);
      const opp = st ? findLiveOppositeCandidate(st, stops, directionMode) : null;
      return jsonRes(200, {
        data: {
          stopId: oppMatch[1],
          directionMode,
          opposite: opp,
          candidates: opp ? [opp] : [],
        },
        meta: nextMeta(),
      });
    }

    // M2 reference check
    if (path === '/api/v2/signage/reference-check' && method === 'POST') {
      const targetType = String(body.targetType ?? 'line');
      const ids: string[] = [];
      if (typeof body.targetId === 'string') ids.push(body.targetId);
      if (Array.isArray(body.targetIds)) ids.push(...body.targetIds.map(String));
      return jsonRes(200, { data: makeM2Refs(targetType, ids), meta: nextMeta() });
    }

    // Lines list & create
    if (path === '/api/v2/lines' && method === 'GET') {
      const q = normalizeNfkcQuery(u.searchParams.get('q') ?? '');
      const compIds = (u.searchParams.get('companyIds') ?? '').split(',').filter(Boolean);
      const ltCodes = (u.searchParams.get('lineTypeCodes') ?? '').split(',').filter(Boolean);
      const fsCodes = (u.searchParams.get('fareSystemCodes') ?? '').split(',').filter(Boolean);
      const status = u.searchParams.get('status') ?? '';
      const cityIds = (u.searchParams.get('cityIds') ?? '').split(',').filter(Boolean);
      const distIds = (u.searchParams.get('districtIds') ?? '').split(',').filter(Boolean);
      const streetIds = (u.searchParams.get('streetIds') ?? '').split(',').filter(Boolean);
      const sm = stopMap();

      const filtered = lines.filter(l => {
        if (q && !normalizeNfkcQuery(l.name).includes(q) && !normalizeNfkcQuery(l.lineNumber).includes(q)) return false;
        if (compIds.length > 0 && (!l.companyId || !compIds.includes(l.companyId))) return false;
        if (ltCodes.length > 0 && (!l.lineTypeCode || !ltCodes.includes(l.lineTypeCode))) return false;
        if (fsCodes.length > 0 && !fsCodes.includes(l.fareSystemCode)) return false;
        if (status && l.status !== status) return false;
        if (cityIds.length > 0 || distIds.length > 0 || streetIds.length > 0) {
          const lineStops = patterns
            .filter(p => p.lineId === l.id)
            .flatMap(p => p.stops.map(rs => sm.get(rs.stopId)).filter((s): s is StopRecord => Boolean(s)));
          const hit = lineStops.some(
            s =>
              (s.cityId && cityIds.includes(s.cityId)) ||
              (s.districtId && distIds.includes(s.districtId)) ||
              (s.streetId && streetIds.includes(s.streetId)),
          );
          if (!hit) return false;
        }
        return true;
      });

      return jsonRes(200, {
        data: {
          displayRules: { directionMode, sameRouteSingleBind },
          ...page(filtered.map(buildLineListItem)),
        },
        meta: nextMeta(),
      });
    }

    if (path === '/api/v2/lines' && method === 'POST') {
      const name = String(body.name ?? '').trim();
      const lineNumber = String(body.lineNumber ?? '').trim();
      if (lines.some(l => normalizeNfkcQuery(l.name) === normalizeNfkcQuery(name))) {
        return jsonRes(409, { code: 'LINE_NAME_EXISTS', message: `Line '${name}' already exists`, requestId: 'r-dup', traceId: 't-dup' });
      }
      if (lines.some(l => normalizeNfkcQuery(l.lineNumber) === normalizeNfkcQuery(lineNumber))) {
        return jsonRes(409, { code: 'LINE_NUMBER_EXISTS', message: `Line number '${lineNumber}' already exists`, requestId: 'r-dup', traceId: 't-dup' });
      }
      const fareCheck = validateStructuredFareDraft(
        String(body.fareSystemCode ?? 'flat'),
        typeof body.fareMin === 'number' ? body.fareMin : null,
        typeof body.fareMax === 'number' ? body.fareMax : null,
        'zh-CN',
      );
      if (!fareCheck.ok) {
        return jsonRes(400, { code: 'VALIDATION_ERROR', message: fareCheck.error, requestId: 'r-v', traceId: 't-v' });
      }
      const newId = typeof body.id === 'string' ? body.id : `line-${lines.length + 1}`;
      const newLine: LineRecord = {
        id: newId,
        tenantId: 't-1',
        name,
        lineNumber,
        labels: (body.labels as Record<string, string>) ?? { 'zh-CN': name },
        companyId: typeof body.companyId === 'string' ? body.companyId : null,
        lineTypeCode: typeof body.lineTypeCode === 'string' ? body.lineTypeCode : null,
        ticketTypeCode: String(body.ticketTypeCode ?? 'unattended'),
        fareSystemCode: String(body.fareSystemCode ?? 'flat'),
        fareMin: fareCheck.fareMin,
        fareMax: fareCheck.fareMax,
        fareNote: (body.fareNote as Record<string, string>) ?? {},
        status: 'running',
        extraProperties: (body.extraProperties as Record<string, unknown>) ?? {},
        rev: 1,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      lines.push(newLine);
      const rawPats = Array.isArray(body.patterns) && body.patterns.length > 0
        ? (body.patterns as Array<Record<string, unknown>>)
        : [{ name: '常规上行', directionKindCode: 'up', isPrimary: true }];
      rawPats.forEach((p, idx) => {
        const pid = typeof p.id === 'string' ? p.id : `pat-${newId}-${idx + 1}`;
        const rawStops = Array.isArray(p.stops) ? (p.stops as Array<Record<string, unknown>>) : [];
        patterns.push({
          id: pid,
          lineId: newId,
          name: String(p.name ?? `走向 ${idx + 1}`),
          directionKindCode: String(p.directionKindCode ?? 'up'),
          patternTypeCode: String(p.patternTypeCode ?? 'regular'),
          isPrimary: Boolean(p.isPrimary ?? idx === 0),
          pairedPatternId: null,
          serviceDaysNote: typeof p.serviceDaysNote === 'string' ? p.serviceDaysNote : null,
          serviceTypeCode: String(p.serviceTypeCode ?? 'interval'),
          serviceTime: typeof p.serviceTime === 'string' ? p.serviceTime : null,
          interval: typeof p.interval === 'string' ? p.interval : null,
          departureTimes: Array.isArray(p.departureTimes) ? p.departureTimes.map(String) : [],
          startStopLabel: typeof p.startStopLabel === 'string' ? p.startStopLabel : null,
          endStopLabel: typeof p.endStopLabel === 'string' ? p.endStopLabel : null,
          status: 'running',
          sortOrder: idx + 1,
          rev: 1,
          stops: rawStops.map(s => ({
            routeStopId: `rs-new-${rsIdCounter++}`,
            stopId: String(s.stopId),
            extraProperties: (s.extraProperties as Record<string, unknown>) ?? {},
          })),
        });
      });
      return jsonRes(200, {
        data: { item: buildLineDetail(newLine) },
        meta: nextMeta({ track, domains: ['lines', 'patterns'], entityIds: [newId] }),
      });
    }

    // Line status
    const lineStatusMatch = /^\/api\/v2\/lines\/([^/]+)\/status$/.exec(path);
    if (lineStatusMatch && method === 'POST') {
      const line = lines.find(l => l.id === lineStatusMatch[1]);
      if (!line) return jsonRes(404, { code: 'NOT_FOUND', message: 'line not found', requestId: 'r', traceId: 't' });
      const prev = line.status;
      const nextSt = String(body.status) === 'suspended' ? 'suspended' : 'running';
      line.status = nextSt;
      line.rev += 1;
      const cap = prev === 'suspended' && nextSt === 'running' ? makeCapacityRecalc() : null;
      return jsonRes(200, {
        data: {
          item: { ...line },
          previousStatus: prev,
          effectivePatternStatuses: [],
          capacityRecalculation: cap,
        },
        meta: nextMeta({ track, domains: ['lines', 'patterns'], entityIds: [line.id] }),
      });
    }

    // Line get/update/delete
    const lineIdMatch = /^\/api\/v2\/lines\/([^/]+)$/.exec(path);
    if (lineIdMatch) {
      const line = lines.find(l => l.id === lineIdMatch[1]);
      if (!line) return jsonRes(404, { code: 'NOT_FOUND', message: 'line not found', requestId: 'r', traceId: 't' });
      if (method === 'GET') {
        return jsonRes(200, { data: { item: buildLineDetail(line) }, meta: nextMeta() });
      }
      if (method === 'PATCH') {
        if (line.status === 'suspended') {
          return jsonRes(409, { code: 'LINE_SUSPENDED', message: 'Line is suspended', requestId: 'r', traceId: 't' });
        }
        if (typeof body.baseRev === 'number' && body.baseRev !== line.rev) {
          return jsonRes(409, { code: 'REVISION_CONFLICT', message: 'rev conflict', currentRev: line.rev, requestId: 'r', traceId: 't' });
        }
        if (typeof body.name === 'string') line.name = body.name;
        if (typeof body.lineNumber === 'string') line.lineNumber = body.lineNumber;
        if (body.labels && typeof body.labels === 'object') line.labels = body.labels as Record<string, string>;
        if ('companyId' in body) line.companyId = (body.companyId as string | null) ?? null;
        if ('lineTypeCode' in body) line.lineTypeCode = (body.lineTypeCode as string | null) ?? null;
        if (typeof body.ticketTypeCode === 'string') line.ticketTypeCode = body.ticketTypeCode;
        if (typeof body.fareSystemCode === 'string') line.fareSystemCode = body.fareSystemCode;
        if ('fareMin' in body) line.fareMin = typeof body.fareMin === 'number' ? body.fareMin : null;
        if ('fareMax' in body) line.fareMax = typeof body.fareMax === 'number' ? body.fareMax : null;
        if (body.fareNote && typeof body.fareNote === 'object') line.fareNote = body.fareNote as Record<string, string>;
        if (body.extraProperties && typeof body.extraProperties === 'object') {
          const nextExtra = { ...line.extraProperties };
          for (const [k, v] of Object.entries(body.extraProperties as Record<string, unknown>)) {
            if (v === null) delete nextExtra[k];
            else nextExtra[k] = v;
          }
          line.extraProperties = nextExtra;
        }
        line.rev += 1;
        return jsonRes(200, {
          data: { item: { ...line } },
          meta: nextMeta({ track, domains: ['lines'], entityIds: [line.id] }),
        });
      }
      if (method === 'DELETE') {
        if (protectedLineIds.has(line.id)) {
          return jsonRes(409, {
            code: 'LINE_IN_USE',
            message: `Line '${line.name}' is referenced by M2 boards`,
            requestId: 'r-inuse',
            traceId: 't-inuse',
            references: makeM2Refs('line', [line.id]),
          });
        }
        const idx = lines.findIndex(l => l.id === line.id);
        lines.splice(idx, 1);
        for (let i = patterns.length - 1; i >= 0; i--) {
          if (patterns[i].lineId === line.id) patterns.splice(i, 1);
        }
        return jsonRes(200, {
          data: { deleted: true, item: line },
          meta: nextMeta({ track, domains: ['lines', 'patterns'], entityIds: [line.id] }),
        });
      }
    }

    // List patterns for line
    const linePatsMatch = /^\/api\/v2\/lines\/([^/]+)\/patterns$/.exec(path);
    if (linePatsMatch && method === 'GET') {
      const list = patterns
        .filter(p => p.lineId === linePatsMatch[1])
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map(hydratePattern);
      return jsonRes(200, { data: { items: list }, meta: nextMeta() });
    }

    // Upsert pattern
    const upsertPatMatch = /^\/api\/v2\/lines\/([^/]+)\/patterns\/([^/]+)$/.exec(path);
    if (upsertPatMatch && method === 'PUT') {
      const [, lineId, patId] = upsertPatMatch;
      const line = lines.find(l => l.id === lineId);
      if (!line) return jsonRes(404, { code: 'NOT_FOUND', message: 'line not found', requestId: 'r', traceId: 't' });
      if (line.status === 'suspended') {
        return jsonRes(409, { code: 'LINE_SUSPENDED', message: 'Line is suspended', requestId: 'r', traceId: 't' });
      }
      let pat = patterns.find(p => p.id === patId);
      const created = !pat;
      if (!pat) {
        pat = {
          id: patId,
          lineId,
          name: String(body.name ?? '新走向'),
          directionKindCode: String(body.directionKindCode ?? 'up'),
          patternTypeCode: String(body.patternTypeCode ?? 'regular'),
          isPrimary: Boolean(body.isPrimary ?? false),
          pairedPatternId: null,
          serviceDaysNote: typeof body.serviceDaysNote === 'string' ? body.serviceDaysNote : null,
          serviceTypeCode: String(body.serviceTypeCode ?? 'interval'),
          serviceTime: typeof body.serviceTime === 'string' ? body.serviceTime : null,
          interval: typeof body.interval === 'string' ? body.interval : null,
          departureTimes: Array.isArray(body.departureTimes) ? body.departureTimes.map(String) : [],
          startStopLabel: typeof body.startStopLabel === 'string' ? body.startStopLabel : null,
          endStopLabel: typeof body.endStopLabel === 'string' ? body.endStopLabel : null,
          status: 'running',
          sortOrder: typeof body.sortOrder === 'number' ? body.sortOrder : patterns.filter(p => p.lineId === lineId).length + 1,
          rev: 1,
          stops: [],
        };
        patterns.push(pat);
      } else {
        if (typeof body.name === 'string') pat.name = body.name;
        if (typeof body.directionKindCode === 'string') pat.directionKindCode = body.directionKindCode;
        if (typeof body.patternTypeCode === 'string') pat.patternTypeCode = body.patternTypeCode;
        if (typeof body.isPrimary === 'boolean') pat.isPrimary = body.isPrimary;
        if ('serviceDaysNote' in body) pat.serviceDaysNote = (body.serviceDaysNote as string | null) ?? null;
        if (typeof body.serviceTypeCode === 'string') pat.serviceTypeCode = body.serviceTypeCode;
        if ('serviceTime' in body) pat.serviceTime = (body.serviceTime as string | null) ?? null;
        if ('interval' in body) pat.interval = (body.interval as string | null) ?? null;
        if (Array.isArray(body.departureTimes)) pat.departureTimes = body.departureTimes.map(String);
        if ('startStopLabel' in body) pat.startStopLabel = (body.startStopLabel as string | null) ?? null;
        if ('endStopLabel' in body) pat.endStopLabel = (body.endStopLabel as string | null) ?? null;
        if (typeof body.sortOrder === 'number') pat.sortOrder = body.sortOrder;
        pat.rev += 1;
      }
      if (pat.isPrimary) {
        patterns.forEach(sib => {
          if (sib.lineId === lineId && sib.id !== pat!.id) sib.isPrimary = false;
        });
      }
      if ('pairedPatternId' in body) {
        const nextPairId = typeof body.pairedPatternId === 'string' ? body.pairedPatternId : null;
        if (pat.pairedPatternId && pat.pairedPatternId !== nextPairId) {
          const oldPartner = patterns.find(p => p.id === pat!.pairedPatternId);
          if (oldPartner) {
            oldPartner.pairedPatternId = null;
            oldPartner.rev += 1;
          }
        }
        pat.pairedPatternId = nextPairId;
        if (nextPairId) {
          const partner = patterns.find(p => p.id === nextPairId);
          if (partner) {
            partner.pairedPatternId = pat.id;
            partner.rev += 1;
          }
        }
      }
      return jsonRes(200, {
        data: { item: hydratePattern(pat), created },
        meta: nextMeta({ track, domains: ['lines', 'patterns'], entityIds: [lineId, patId] }),
      });
    }

    // Pattern status
    const patStatusMatch = /^\/api\/v2\/patterns\/([^/]+)\/status$/.exec(path);
    if (patStatusMatch && method === 'POST') {
      const pat = patterns.find(p => p.id === patStatusMatch[1]);
      if (!pat) return jsonRes(404, { code: 'NOT_FOUND', message: 'pattern not found', requestId: 'r', traceId: 't' });
      const line = lines.find(l => l.id === pat.lineId)!;
      if (line.status === 'suspended') {
        return jsonRes(409, { code: 'LINE_SUSPENDED', message: 'Line is suspended', requestId: 'r', traceId: 't' });
      }
      const prev = pat.status;
      pat.status = String(body.status) === 'suspended' ? 'suspended' : 'running';
      pat.rev += 1;
      const cap = prev === 'suspended' && pat.status === 'running' ? makeCapacityRecalc() : null;
      return jsonRes(200, {
        data: { item: hydratePattern(pat), previousStatus: prev, capacityRecalculation: cap },
        meta: nextMeta({ track, domains: ['lines', 'patterns'], entityIds: [pat.lineId, pat.id] }),
      });
    }

    // Pattern set stops
    const patStopsMatch = /^\/api\/v2\/patterns\/([^/]+)\/stops$/.exec(path);
    if (patStopsMatch && method === 'PUT') {
      const pat = patterns.find(p => p.id === patStopsMatch[1]);
      if (!pat) return jsonRes(404, { code: 'NOT_FOUND', message: 'pattern not found', requestId: 'r', traceId: 't' });
      const line = lines.find(l => l.id === pat.lineId)!;
      if (line.status === 'suspended') {
        return jsonRes(409, { code: 'LINE_SUSPENDED', message: 'Line is suspended', requestId: 'r', traceId: 't' });
      }
      const incoming = (body.stops as Array<{ routeStopId?: string; stopId: string; extraProperties?: Record<string, unknown> }>) ?? [];
      const incomingIds = new Set(incoming.map(s => s.routeStopId).filter(Boolean));
      const removedIds = pat.stops.map(s => s.routeStopId).filter(id => !incomingIds.has(id));
      const removedProtected = removedIds.filter(id => protectedRouteStopIds.has(id));
      if (removedProtected.length > 0) {
        return jsonRes(409, {
          code: 'PATTERN_IN_USE',
          message: 'Removed routeStopId is referenced by M2 signage',
          requestId: 'r-rs',
          traceId: 't-rs',
          references: makeM2Refs('route_stop', removedProtected),
        });
      }
      const existingById = new Map(pat.stops.map(s => [s.routeStopId, s]));
      pat.stops = incoming.map(item => {
        const cur = item.routeStopId ? existingById.get(item.routeStopId) : undefined;
        if (cur && cur.stopId === item.stopId) {
          const nextExtra = { ...cur.extraProperties };
          if (item.extraProperties) {
            for (const [k, v] of Object.entries(item.extraProperties)) {
              if (v === null) delete nextExtra[k];
              else nextExtra[k] = v;
            }
          }
          return { routeStopId: cur.routeStopId, stopId: cur.stopId, extraProperties: nextExtra };
        }
        const cleanExtra: Record<string, unknown> = {};
        if (item.extraProperties) {
          for (const [k, v] of Object.entries(item.extraProperties)) {
            if (v !== null) cleanExtra[k] = v;
          }
        }
        return { routeStopId: `rs-new-${rsIdCounter++}`, stopId: item.stopId, extraProperties: cleanExtra };
      });
      pat.rev += 1;
      return jsonRes(200, {
        data: { item: hydratePattern(pat) },
        meta: nextMeta({ track, domains: ['lines', 'patterns'], entityIds: [pat.lineId, pat.id] }),
      });
    }

    // Paste preview
    const pastePrevMatch = /^\/api\/v2\/patterns\/([^/]+)\/stops\/paste\/preview$/.exec(path);
    if (pastePrevMatch && method === 'POST') {
      const pat = patterns.find(p => p.id === pastePrevMatch[1]);
      if (!pat) return jsonRes(404, { code: 'NOT_FOUND', message: 'pattern not found', requestId: 'r', traceId: 't' });
      const preview = parsePastePreview(
        pat,
        String(body.text ?? ''),
        (body.mode as 'append' | 'replace' | 'insert') ?? 'append',
      );
      return jsonRes(200, { data: preview, meta: nextMeta() });
    }

    // Batch paste commit
    const pasteCommitMatch = /^\/api\/v2\/patterns\/([^/]+)\/stops\/paste$/.exec(path);
    if (pasteCommitMatch && method === 'POST') {
      batchPasteCalls += 1;
      const pat = patterns.find(p => p.id === pasteCommitMatch[1]);
      if (!pat) return jsonRes(404, { code: 'NOT_FOUND', message: 'pattern not found', requestId: 'r', traceId: 't' });
      const mode = (body.mode as 'append' | 'replace' | 'insert') ?? 'append';
      const preview = parsePastePreview(pat, String(body.text ?? ''), mode);
      const selMap = (body.disambigSelections as Record<string, string>) ?? {};
      const skipMissing = Boolean(body.skipMissing);
      const resolvedStopIds: string[] = [];
      let skipped = 0;

      for (const row of preview.rows) {
        if (row.status === 'exact' && row.matchedStopId) {
          resolvedStopIds.push(row.matchedStopId);
        } else if (row.status === 'ambiguous') {
          const chosen = selMap[row.rowKey];
          if (!chosen) {
            return jsonRes(400, { code: 'VALIDATION_ERROR', message: `Ambiguous stop ${row.rawName} unresolved`, requestId: 'r', traceId: 't' });
          }
          resolvedStopIds.push(chosen);
        } else if (row.status === 'missing') {
          if (skipMissing) skipped += 1;
          else return jsonRes(400, { code: 'VALIDATION_ERROR', message: `Missing stop ${row.rawName}`, requestId: 'r', traceId: 't' });
        }
      }

      const addedEntries = resolvedStopIds.map(sid => ({
        routeStopId: `rs-paste-${rsIdCounter++}`,
        stopId: sid,
        extraProperties: {},
      }));
      if (mode === 'replace') {
        pat.stops = addedEntries;
      } else if (mode === 'insert') {
        const idx = typeof body.insertAfterSeq === 'number' ? Math.min(body.insertAfterSeq, pat.stops.length) : pat.stops.length;
        pat.stops.splice(idx, 0, ...addedEntries);
      } else {
        pat.stops.push(...addedEntries);
      }
      pat.rev += 1;
      return jsonRes(200, {
        data: { item: hydratePattern(pat), insertedCount: addedEntries.length, skippedCount: skipped },
        meta: nextMeta({ track, domains: ['lines', 'patterns'], entityIds: [pat.lineId, pat.id] }),
      });
    }

    // Copy segment
    const copySegMatch = /^\/api\/v2\/patterns\/([^/]+)\/stops\/copy-segment$/.exec(path);
    if (copySegMatch && method === 'POST') {
      copySegmentCalls += 1;
      const target = patterns.find(p => p.id === copySegMatch[1]);
      const source = patterns.find(p => p.id === String(body.sourcePatternId));
      if (!target || !source) return jsonRes(404, { code: 'NOT_FOUND', message: 'pattern not found', requestId: 'r', traceId: 't' });
      const startSeq = typeof body.startSeq === 'number' ? body.startSeq : 1;
      const endSeq = typeof body.endSeq === 'number' ? body.endSeq : source.stops.length;
      const slice = source.stops.slice(Math.max(0, startSeq - 1), Math.min(source.stops.length, endSeq));
      const direction = body.direction === 'reverse' ? 'reverse' : 'forward';
      const ordered = direction === 'reverse' ? [...slice].reverse() : slice;
      const sm = stopMap();
      const unresolved: Array<{ sourceSeq: number; sourceStopId: string; sourceStopName: string; sourceDirection: string }> = [];

      const copiedEntries = ordered.map((rs, idx) => {
        if (direction === 'reverse') {
          const st = sm.get(rs.stopId);
          const opp = st ? findLiveOppositeCandidate(st, stops, directionMode) : null;
          if (opp) {
            return { routeStopId: `rs-copy-${rsIdCounter++}`, stopId: opp.stopId, extraProperties: {} };
          }
          unresolved.push({
            sourceSeq: startSeq + idx,
            sourceStopId: rs.stopId,
            sourceStopName: st?.name ?? rs.stopId,
            sourceDirection: st?.direction ?? '',
          });
        }
        return { routeStopId: `rs-copy-${rsIdCounter++}`, stopId: rs.stopId, extraProperties: {} };
      });

      const mode = (body.mode as 'append' | 'replace' | 'insert') ?? 'append';
      if (mode === 'replace') {
        target.stops = copiedEntries;
      } else if (mode === 'insert') {
        const idx = typeof body.insertAfterSeq === 'number' ? Math.min(body.insertAfterSeq, target.stops.length) : target.stops.length;
        target.stops.splice(idx, 0, ...copiedEntries);
      } else {
        target.stops.push(...copiedEntries);
      }
      target.rev += 1;
      return jsonRes(200, {
        data: { item: hydratePattern(target), copiedCount: copiedEntries.length, unresolvedOppositeStops: unresolved },
        meta: nextMeta({ track, domains: ['lines', 'patterns'], entityIds: [target.lineId, target.id] }),
      });
    }

    // Reverse sync preview & commit
    const revSyncPrevMatch = /^\/api\/v2\/patterns\/([^/]+)\/stops\/reverse-sync\/preview$/.exec(path);
    if (revSyncPrevMatch && method === 'POST') {
      const src = patterns.find(p => p.id === revSyncPrevMatch[1]);
      if (!src || !src.pairedPatternId) {
        return jsonRes(400, { code: 'VALIDATION_ERROR', message: 'pattern has no pairedPatternId', requestId: 'r', traceId: 't' });
      }
      const preview = computeReverseSyncPreview(
        src,
        typeof body.insertAfterSeq === 'number' ? body.insertAfterSeq : undefined,
        (body.stops as Array<{ stopId: string }>) ?? [],
      );
      return jsonRes(200, { data: preview, meta: nextMeta() });
    }

    const revSyncCommitMatch = /^\/api\/v2\/patterns\/([^/]+)\/stops\/reverse-sync\/commit$/.exec(path);
    if (revSyncCommitMatch && method === 'POST') {
      reverseSyncCommitCalls += 1;
      const src = patterns.find(p => p.id === revSyncCommitMatch[1]);
      if (!src || !src.pairedPatternId) {
        return jsonRes(400, { code: 'VALIDATION_ERROR', message: 'pattern has no pairedPatternId', requestId: 'r', traceId: 't' });
      }
      const paired = patterns.find(p => p.id === src.pairedPatternId)!;
      if (body.baseRev !== src.rev) {
        return jsonRes(409, { code: 'REVISION_CONFLICT', message: 'source rev mismatch', currentRev: src.rev, requestId: 'r', traceId: 't' });
      }
      if (body.pairedBaseRev !== paired.rev) {
        return jsonRes(409, { code: 'REVISION_CONFLICT', message: 'paired rev mismatch', currentRev: paired.rev, requestId: 'r', traceId: 't' });
      }
      const insertStops = (body.stops as Array<{ stopId: string }>) ?? [];
      const insertAfterSeq = typeof body.insertAfterSeq === 'number' ? body.insertAfterSeq : src.stops.length;
      const preview = computeReverseSyncPreview(src, insertAfterSeq, insertStops);
      const resolutions = new Map(
        ((body.resolutions as Array<{ rowKey: string; action: string; targetStopId?: string; insertIndex?: number }>) ?? []).map(
          r => [r.rowKey, r],
        ),
      );

      // Apply source insert
      const srcEntries = insertStops.map(s => ({
        routeStopId: `rs-sync-s-${rsIdCounter++}`,
        stopId: s.stopId,
        extraProperties: {},
      }));
      src.stops.splice(Math.min(insertAfterSeq, src.stops.length), 0, ...srcEntries);

      // Apply paired insert
      let insertedPaired = 0;
      let skippedPaired = 0;
      for (const row of preview.rows) {
        const res = resolutions.get(row.rowKey);
        if (res?.action === 'skip') {
          skippedPaired += 1;
          continue;
        }
        const targetStopId = res?.targetStopId ?? row.targetStopId ?? row.resolvedOppositeStop?.stopId;
        const targetIdx = res?.insertIndex ?? row.insertIndex ?? 0;
        if (targetStopId) {
          paired.stops.splice(Math.min(targetIdx, paired.stops.length), 0, {
            routeStopId: `rs-sync-p-${rsIdCounter++}`,
            stopId: targetStopId,
            extraProperties: {},
          });
          insertedPaired += 1;
        }
      }
      src.rev += 1;
      paired.rev += 1;
      return jsonRes(200, {
        data: {
          sourcePattern: hydratePattern(src),
          pairedPattern: hydratePattern(paired),
          insertedSourceCount: srcEntries.length,
          insertedPairedCount: insertedPaired,
          skippedPairedCount: skippedPaired,
        },
        meta: nextMeta({ track, domains: ['lines', 'patterns'], entityIds: [src.lineId, src.id, paired.id] }),
      });
    }

    // Generate reverse preview & commit
    const genRevPrevMatch = /^\/api\/v2\/patterns\/([^/]+)\/generate-reverse\/preview$/.exec(path);
    if (genRevPrevMatch && method === 'POST') {
      const src = patterns.find(p => p.id === genRevPrevMatch[1]);
      if (!src) return jsonRes(404, { code: 'NOT_FOUND', message: 'pattern not found', requestId: 'r', traceId: 't' });
      const sm = stopMap();
      const rows = [...src.stops].reverse().map((rs, idx) => {
        const st = sm.get(rs.stopId)!;
        const opp = findLiveOppositeCandidate(st, stops, directionMode);
        return {
          rowKey: `rev_${idx}`,
          seq: idx + 1,
          sourceRouteStopId: rs.routeStopId,
          sourceStopId: st.id,
          sourceStopName: st.name,
          sourceDirection: st.direction,
          status: opp ? 'resolved' : 'unresolved',
          reason: opp ? null : 'MISSING_OPPOSITE_STOP',
          targetStopId: opp?.stopId ?? null,
          fallbackStopId: st.id,
          oppositeStop: opp,
          candidateStops: opp ? [opp] : [],
        };
      });
      const unresolvedRows = rows.filter(r => r.status !== 'resolved');
      const result: GenerateReversePreviewResult = {
        sourcePatternId: src.id,
        sourceRev: src.rev,
        lineId: src.lineId,
        canAutoCommit: unresolvedRows.length === 0,
        suggestedName: src.name.includes('上行') ? src.name.replace('上行', '下行') : `${src.name}（反向）`,
        suggestedDirectionKindCode: src.directionKindCode === 'up' ? 'down' : 'up',
        suggestedStartStopLabel: src.endStopLabel,
        suggestedEndStopLabel: src.startStopLabel,
        rows,
        unresolvedRows,
      };
      return jsonRes(200, { data: result, meta: nextMeta() });
    }

    const genRevCommitMatch = /^\/api\/v2\/patterns\/([^/]+)\/generate-reverse\/commit$/.exec(path);
    if (genRevCommitMatch && method === 'POST') {
      generateReverseCommitCalls += 1;
      const src = patterns.find(p => p.id === genRevCommitMatch[1]);
      if (!src) return jsonRes(404, { code: 'NOT_FOUND', message: 'pattern not found', requestId: 'r', traceId: 't' });
      const sm = stopMap();
      const resMap = new Map(
        ((body.resolutions as Array<{ rowKey: string; action: string; targetStopId?: string }>) ?? []).map(
          r => [r.rowKey, r],
        ),
      );
      const newStops: Array<{ routeStopId: string; stopId: string; extraProperties: Record<string, unknown> }> = [];
      [...src.stops].reverse().forEach((rs, idx) => {
        const rowKey = `rev_${idx}`;
        const dec = resMap.get(rowKey);
        if (dec?.action === 'skip') return;
        const st = sm.get(rs.stopId)!;
        const opp = findLiveOppositeCandidate(st, stops, directionMode);
        const sid =
          dec?.action === 'use_original'
            ? st.id
            : dec?.action === 'use_stop' && dec.targetStopId
              ? dec.targetStopId
              : opp?.stopId ?? st.id;
        newStops.push({ routeStopId: `rs-gen-${rsIdCounter++}`, stopId: sid, extraProperties: {} });
      });
      const newPatId = typeof body.id === 'string' ? body.id : `pat-rev-${patterns.length + 1}`;
      const generated: InternalPattern = {
        id: newPatId,
        lineId: src.lineId,
        name: String(body.name ?? `${src.name}（反向）`),
        directionKindCode: String(body.directionKindCode ?? 'down'),
        patternTypeCode: src.patternTypeCode,
        isPrimary: false,
        pairedPatternId: src.id,
        serviceDaysNote: src.serviceDaysNote,
        serviceTypeCode: src.serviceTypeCode,
        serviceTime: src.serviceTime,
        interval: src.interval,
        departureTimes: [...src.departureTimes],
        startStopLabel: src.endStopLabel,
        endStopLabel: src.startStopLabel,
        status: 'running',
        sortOrder: patterns.filter(p => p.lineId === src.lineId).length + 1,
        rev: 1,
        stops: newStops,
      };
      patterns.push(generated);
      src.pairedPatternId = generated.id;
      src.rev += 1;
      return jsonRes(200, {
        data: {
          sourcePattern: hydratePattern(src),
          generatedPattern: hydratePattern(generated),
        },
        meta: nextMeta({ track, domains: ['lines', 'patterns'], entityIds: [src.lineId, src.id, generated.id] }),
      });
    }

    // Pattern get/delete
    const patIdMatch = /^\/api\/v2\/patterns\/([^/]+)$/.exec(path);
    if (patIdMatch) {
      const pat = patterns.find(p => p.id === patIdMatch[1]);
      if (!pat) return jsonRes(404, { code: 'NOT_FOUND', message: 'pattern not found', requestId: 'r', traceId: 't' });
      if (method === 'GET') {
        return jsonRes(200, { data: { item: hydratePattern(pat) }, meta: nextMeta() });
      }
      if (method === 'DELETE') {
        const sibs = patterns.filter(p => p.lineId === pat.lineId);
        if (sibs.length <= 1) {
          return jsonRes(409, {
            code: 'LAST_PATTERN_PROTECTED',
            message: 'Cannot delete the last pattern of a line',
            requestId: 'r-last',
            traceId: 't-last',
          });
        }
        if (protectedPatternIds.has(pat.id)) {
          return jsonRes(409, {
            code: 'PATTERN_IN_USE',
            message: `Pattern '${pat.name}' is referenced by M2 signage`,
            requestId: 'r-pinuse',
            traceId: 't-pinuse',
            references: makeM2Refs('route_pattern', [pat.id]),
          });
        }
        if (pat.pairedPatternId) {
          const partner = patterns.find(p => p.id === pat.pairedPatternId);
          if (partner) partner.pairedPatternId = null;
        }
        const idx = patterns.findIndex(p => p.id === pat.id);
        patterns.splice(idx, 1);
        return jsonRes(200, {
          data: { deleted: true, item: pat },
          meta: nextMeta({ track, domains: ['lines', 'patterns'], entityIds: [pat.lineId, pat.id] }),
        });
      }
    }

    return jsonRes(404, { code: 'NOT_FOUND', message: `Unhandled mock route: ${method} ${path}`, requestId: 'r-404', traceId: 't-404' });
  });

  return {
    fetchMock,
    lines,
    patterns,
    stops,
    recordedUrls,
    getCounts: () => ({
      reverseSyncCommitCalls,
      generateReverseCommitCalls,
      batchPasteCalls,
      copySegmentCalls,
    }),
    setPatternStopsDirect: (patternId: string, newStops: Array<{ routeStopId: string; stopId: string; extraProperties?: Record<string, unknown> }>) => {
      const p = patterns.find(x => x.id === patternId);
      if (p) {
        p.stops = newStops.map(s => ({ routeStopId: s.routeStopId, stopId: s.stopId, extraProperties: s.extraProperties ?? {} }));
      }
    },
  };
}

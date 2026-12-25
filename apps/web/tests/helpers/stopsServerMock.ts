import { vi } from 'vitest';
import type {
  CodeTableEntry,
  CustomFieldDefRecord,
  GeoRegeoData,
  RegionRecord,
  RegionTreeCity,
  SnapPreviewResult,
  StopRecord,
  ViewportCluster,
  ViewportPointSummary,
} from '../../src/api/types';
import { evaluateDraftStopR13, haversineMeters, isValidGcj02Coord, normalizeNfkcQuery } from '../../src/domain/stopHelpers';

function jsonRes(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

export interface MockStopServerOptions {
  tenantId?: string;
  directionMode?: 'orientation' | 'code';
  initialStops?: StopRecord[];
  inUseStopIds?: Record<
    string,
    {
      routeStops?: Array<{ lineName: string; patternName: string; seq: number; pass?: number }>;
      shelves?: Array<{ shelfId?: string; physicalBoardId?: string; boardNum?: number }>;
      workspaces?: Array<{ workspaceId: string; workspaceName: string; atomKind: string }>;
    }
  >;
  regeoBehavior?: 'ok' | 'degraded' | 'network_error';
  customRegeoResponse?: Partial<GeoRegeoData>;
}

export function createStatefulStopsServer(options?: MockStopServerOptions) {
  const tenantId = options?.tenantId ?? 'tenant-stops-1';
  const now = '2026-12-04T00:00:00Z';
  let directionMode: 'orientation' | 'code' = options?.directionMode ?? 'orientation';
  let regeoBehavior = options?.regeoBehavior ?? 'ok';

  const regions: RegionRecord[] = [
    {
      id: 'city-wx',
      tenantId,
      parentId: null,
      level: 'city',
      adcode: '320200',
      name: '无锡市',
      labels: { 'zh-CN': '无锡市', 'en-US': 'Wuxi' },
      source: 'amap_regeo',
      sortOrder: 1,
      enabled: true,
      rev: 1,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'dist-lx',
      tenantId,
      parentId: 'city-wx',
      level: 'district',
      adcode: '320213',
      name: '梁溪区',
      labels: { 'zh-CN': '梁溪区', 'en-US': 'Liangxi' },
      source: 'amap_regeo',
      sortOrder: 1,
      enabled: true,
      rev: 1,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'dist-bh',
      tenantId,
      parentId: 'city-wx',
      level: 'district',
      adcode: '320211',
      name: '滨湖区',
      labels: { 'zh-CN': '滨湖区', 'en-US': 'Binhu' },
      source: 'amap_regeo',
      sortOrder: 2,
      enabled: true,
      rev: 1,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'st-cas',
      tenantId,
      parentId: 'dist-lx',
      level: 'street',
      adcode: '320213001',
      name: '崇安寺街道',
      labels: { 'zh-CN': '崇安寺街道', 'en-US': 'Chongansi' },
      source: 'amap_regeo',
      sortOrder: 1,
      enabled: true,
      rev: 1,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'st-hl',
      tenantId,
      parentId: 'dist-bh',
      level: 'street',
      adcode: '320211001',
      name: '河埒街道',
      labels: { 'zh-CN': '河埒街道', 'en-US': 'Helie' },
      source: 'amap_regeo',
      sortOrder: 1,
      enabled: true,
      rev: 1,
      createdAt: now,
      updatedAt: now,
    },
  ];

  const codeTables: CodeTableEntry[] = [
    {
      id: 'ct-east',
      tenantId,
      category: 'direction_orientation',
      code: 'east',
      labels: { 'zh-CN': '东', 'en-US': 'East' },
      isSystem: true,
      sortOrder: 1,
      enabled: true,
      rev: 1,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'ct-west',
      tenantId,
      category: 'direction_orientation',
      code: 'west',
      labels: { 'zh-CN': '西', 'en-US': 'West' },
      isSystem: true,
      sortOrder: 2,
      enabled: true,
      rev: 1,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'ct-south',
      tenantId,
      category: 'direction_orientation',
      code: 'south',
      labels: { 'zh-CN': '南', 'en-US': 'South' },
      isSystem: true,
      sortOrder: 3,
      enabled: true,
      rev: 1,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'ct-north',
      tenantId,
      category: 'direction_orientation',
      code: 'north',
      labels: { 'zh-CN': '北', 'en-US': 'North' },
      isSystem: true,
      sortOrder: 4,
      enabled: true,
      rev: 1,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'ct-harbor',
      tenantId,
      category: 'platform_type',
      code: 'harbor_bay',
      labels: { 'zh-CN': '港湾式站台', 'en-US': 'Harbor Bay' },
      isSystem: false,
      sortOrder: 1,
      enabled: true,
      rev: 1,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'ct-curb',
      tenantId,
      category: 'platform_type',
      code: 'curbside',
      labels: { 'zh-CN': '路侧式站台', 'en-US': 'Curbside' },
      isSystem: false,
      sortOrder: 2,
      enabled: true,
      rev: 1,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'ct-rd-zs',
      tenantId,
      category: 'road_segment',
      code: 'zhongshan_rd',
      labels: { 'zh-CN': '中山路', 'en-US': 'Zhongshan Rd' },
      isSystem: false,
      sortOrder: 1,
      enabled: true,
      rev: 1,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'ct-rd-th',
      tenantId,
      category: 'road_segment',
      code: 'taihu_ave',
      labels: { 'zh-CN': '太湖大道', 'en-US': 'Taihu Ave' },
      isSystem: false,
      sortOrder: 2,
      enabled: true,
      rev: 1,
      createdAt: now,
      updatedAt: now,
    },
  ];

  const customFields: CustomFieldDefRecord[] = [
    {
      id: 'cf-1',
      tenantId,
      scope: 'stop',
      section: 'other',
      fieldKey: 'shelter_note',
      labels: { 'zh-CN': '候车亭备注', 'en-US': 'Shelter Note' },
      dataType: 'text',
      codeTableCategory: null,
      sortOrder: 1,
      state: 'active',
      enabled: true,
      rev: 1,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'cf-2',
      tenantId,
      scope: 'stop',
      section: 'other',
      fieldKey: 'bench_count',
      labels: { 'zh-CN': '座位数', 'en-US': 'Bench Count' },
      dataType: 'number',
      codeTableCategory: null,
      sortOrder: 2,
      state: 'active',
      enabled: true,
      rev: 1,
      createdAt: now,
      updatedAt: now,
    },
  ];

  let stops: StopRecord[] = options?.initialStops
    ? options.initialStops.map(s => ({ ...s }))
    : [
        {
          id: 'stop-001',
          tenantId,
          name: '三阳广场',
          normalizedName: '三阳广场',
          enName: 'Sanyang Plaza',
          labels: { 'zh-CN': '三阳广场', 'en-US': 'Sanyang Plaza' },
          direction: directionMode === 'code' ? '0' : 'east',
          platformTypeCode: 'harbor_bay',
          roadCode: 'zhongshan_rd',
          cityId: 'city-wx',
          districtId: 'dist-lx',
          streetId: 'st-cas',
          adcode: '320213001',
          lng: 120.3012,
          lat: 31.5768,
          qrUrl: 'https://bus.example/s/001',
          remark: '中心换乘枢纽',
          status: 'active',
          extraProperties: { shelter_note: '玻璃雨棚', bench_count: 4 },
          rev: 2,
          createdAt: now,
          updatedAt: now,
        },
        {
          id: 'stop-002',
          tenantId,
          name: '三阳广场',
          normalizedName: '三阳广场',
          enName: 'Sanyang Plaza',
          labels: { 'zh-CN': '三阳广场', 'en-US': 'Sanyang Plaza' },
          direction: directionMode === 'code' ? '1' : 'west',
          platformTypeCode: 'harbor_bay',
          roadCode: 'zhongshan_rd',
          cityId: 'city-wx',
          districtId: 'dist-lx',
          streetId: 'st-cas',
          adcode: '320213001',
          lng: 120.3017,
          lat: 31.5769,
          qrUrl: null,
          remark: null,
          status: 'active',
          extraProperties: {},
          rev: 1,
          createdAt: now,
          updatedAt: now,
        },
        {
          id: 'stop-003',
          tenantId,
          name: '河埒口',
          normalizedName: '河埒口',
          enName: null,
          labels: { 'zh-CN': '河埒口' },
          direction: directionMode === 'code' ? 'A2' : 'south',
          platformTypeCode: 'curbside',
          roadCode: 'taihu_ave',
          cityId: 'city-wx',
          districtId: 'dist-bh',
          streetId: 'st-hl',
          adcode: '320211001',
          lng: 120.255,
          lat: 31.562,
          qrUrl: null,
          remark: null,
          status: 'disabled',
          extraProperties: {},
          rev: 1,
          createdAt: now,
          updatedAt: now,
        },
        {
          id: 'stop-004',
          tenantId,
          name: '未定位临时站',
          normalizedName: '未定位临时站',
          enName: null,
          labels: { 'zh-CN': '未定位临时站' },
          direction: directionMode === 'code' ? 'B9' : 'north',
          platformTypeCode: null,
          roadCode: null,
          cityId: null,
          districtId: null,
          streetId: null,
          adcode: null,
          lng: null,
          lat: null,
          qrUrl: null,
          remark: null,
          status: 'active',
          extraProperties: {},
          rev: 1,
          createdAt: now,
          updatedAt: now,
        },
      ];

  const inUseStopIds = options?.inUseStopIds ?? {
    'stop-001': {
      routeStops: [{ lineName: '1路', patternName: '常规上行', seq: 3, pass: 1 }],
      shelves: [{ physicalBoardId: 'board-1', boardNum: 1 }],
      workspaces: [{ workspaceId: 'ws-spring', workspaceName: '春季调线', atomKind: 'pattern_stops' }],
    },
  };

  let stopListCalls = 0;
  let viewportCalls = 0;
  let regeoCalls = 0;
  let snapCalls = 0;
  let oppositeCalls = 0;
  const recordedListUrls: string[] = [];
  const recordedViewportUrls: string[] = [];
  const recordedSnapBodies: Array<{ lng: number; lat: number }> = [];

  function buildRegionTree(): RegionTreeCity[] {
    const cities = regions.filter(r => r.level === 'city');
    return cities.map(city => {
      const dists = regions.filter(r => r.level === 'district' && r.parentId === city.id);
      const districts = dists.map(dist => ({
        region: dist,
        stopCount: stops.filter(s => s.districtId === dist.id).length,
        streets: regions
          .filter(r => r.level === 'street' && r.parentId === dist.id)
          .map(st => ({
            region: st,
            stopCount: stops.filter(s => s.streetId === st.id).length,
          })),
      }));
      return {
        region: city,
        stopCount: stops.filter(s => s.cityId === city.id).length,
        streetCount: districts.reduce((sum, d) => sum + d.streets.length, 0),
        districts,
      };
    });
  }

  function filterStops(sp: URLSearchParams): StopRecord[] {
    const q = sp.get('q') ? normalizeNfkcQuery(sp.get('q')!) : '';
    const cityIds = sp.get('cityIds')?.split(',').filter(Boolean) ?? [];
    const districtIds = sp.get('districtIds')?.split(',').filter(Boolean) ?? [];
    const streetIds = sp.get('streetIds')?.split(',').filter(Boolean) ?? [];
    const roadCodes = sp.get('roadCodes')?.split(',').filter(Boolean) ?? [];
    const platformTypeCodes = sp.get('platformTypeCodes')?.split(',').filter(Boolean) ?? [];
    const directions = sp.get('directions')?.split(',').filter(v => v.length > 0) ?? [];
    const status = sp.get('status') ?? '';
    const r13 = sp.get('r13') ?? '';
    const bboxRaw = sp.get('bbox');
    let bbox: [number, number, number, number] | null = null;
    if (bboxRaw) {
      const parts = bboxRaw.split(',').map(Number);
      if (parts.length === 4 && parts.every(Number.isFinite)) {
        bbox = [parts[0]!, parts[1]!, parts[2]!, parts[3]!];
      }
    }

    return stops
      .filter(s => {
        if (status && s.status !== status) return false;
        if (q) {
          const hay = normalizeNfkcQuery(`${s.name} ${s.enName ?? ''} ${s.direction} ${s.remark ?? ''}`);
          if (!hay.includes(q)) return false;
        }
        if (cityIds.length > 0 || districtIds.length > 0 || streetIds.length > 0) {
          const hit =
            (s.cityId && cityIds.includes(s.cityId)) ||
            (s.districtId && districtIds.includes(s.districtId)) ||
            (s.streetId && streetIds.includes(s.streetId));
          if (!hit) return false;
        }
        if (roadCodes.length > 0 && (!s.roadCode || !roadCodes.includes(s.roadCode))) return false;
        if (
          platformTypeCodes.length > 0 &&
          (!s.platformTypeCode || !platformTypeCodes.includes(s.platformTypeCode))
        ) {
          return false;
        }
        if (directions.length > 0 && !directions.includes(s.direction)) return false;
        if (bbox) {
          if (!isValidGcj02Coord(s.lng, s.lat)) return false;
          if (s.lng < bbox[0] || s.lng > bbox[2] || s.lat! < bbox[1] || s.lat! > bbox[3]) return false;
        }
        if (r13) {
          const warns = evaluateDraftStopR13(s);
          if (r13 === 'any' && warns.length === 0) return false;
          if (r13 !== 'any' && !warns.some(w => w.ruleCode === r13)) return false;
        }
        return true;
      })
      .sort((a, b) => a.id.localeCompare(b.id));
  }

  function computeSnap(lng: number, lat: number): SnapPreviewResult {
    const snappedLandmarks: SnapPreviewResult['snappedLandmarks'] = [];
    const metroTransfers: SnapPreviewResult['metroTransfers'] = [];

    const dSanyang = haversineMeters(lng, lat, 120.3012, 31.5768);
    if (dSanyang <= 350) {
      snappedLandmarks.push({
        landmarkId: 'lm-sanyang',
        categoryId: 'cat-subway',
        categoryCode: 'subway',
        categoryLabels: { 'zh-CN': '地铁站', 'en-US': 'Metro Station' },
        categoryPriority: 1,
        isSubway: true,
        name: '三阳广场站',
        enName: 'Sanyang Plaza Station',
        labels: { 'zh-CN': '三阳广场站', 'en-US': 'Sanyang Plaza Station' },
        radiationRange: 350,
        distanceMeters: Math.round(dSanyang),
        matchedLocationId: 'loc-1',
        matchedLocationLabel: '1号口',
        matchedLng: 120.3012,
        matchedLat: 31.5768,
      });
      metroTransfers.push({
        metroLineId: 'ml-1',
        lineCode: '1',
        name: '1号线',
        labels: { 'zh-CN': '1号线', 'en-US': 'Line 1' },
        colorHex: '#D93025',
        iconCasId: null,
        iconObjectKey: null,
        distanceMeters: Math.round(dSanyang),
        subwayLandmarkId: 'lm-sanyang',
        subwayLandmarkName: '三阳广场站',
        subwayLandmarkLabels: { 'zh-CN': '三阳广场站', 'en-US': 'Sanyang Plaza Station' },
      });
    }

    const dHosp = haversineMeters(lng, lat, 120.312, 31.552);
    if (dHosp <= 450) {
      snappedLandmarks.push({
        landmarkId: 'lm-hosp',
        categoryId: 'cat-hosp',
        categoryCode: 'hospital',
        categoryLabels: { 'zh-CN': '医院', 'en-US': 'Hospital' },
        categoryPriority: 2,
        isSubway: false,
        name: '人民医院',
        enName: 'Peoples Hospital',
        labels: { 'zh-CN': '人民医院', 'en-US': 'Peoples Hospital' },
        radiationRange: 450,
        distanceMeters: Math.round(dHosp),
        matchedLocationId: 'loc-2',
        matchedLocationLabel: '北门',
        matchedLng: 120.312,
        matchedLat: 31.552,
      });
    }

    return { snappedLandmarks, metroTransfers };
  }

  function computeOpposite(stop: StopRecord) {
    if (!isValidGcj02Coord(stop.lng, stop.lat)) return null;
    const oppDir =
      directionMode === 'orientation'
        ? ({ east: 'west', west: 'east', south: 'north', north: 'south' }[stop.direction] ?? null)
        : null;
    const hit = stops.find(other => {
      if (other.id === stop.id || other.status !== 'active') return false;
      if (normalizeNfkcQuery(other.name) !== normalizeNfkcQuery(stop.name)) return false;
      if (!isValidGcj02Coord(other.lng, other.lat)) return false;
      if (oppDir && other.direction !== oppDir) return false;
      return haversineMeters(stop.lng!, stop.lat!, other.lng, other.lat!) <= 300;
    });
    if (!hit || !isValidGcj02Coord(hit.lng, hit.lat)) return null;
    return {
      stopId: hit.id,
      name: hit.name,
      direction: hit.direction,
      distanceMeters: Math.round(haversineMeters(stop.lng, stop.lat!, hit.lng, hit.lat!)),
      lng: hit.lng,
      lat: hit.lat!,
      strictOppositeDirection: oppDir !== null,
    };
  }

  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const rawUrl = typeof input === 'string' ? input : input.toString();
    const url = new URL(rawUrl, 'http://localhost');
    const path = url.pathname;
    const method = (init?.method ?? 'GET').toUpperCase();
    const body =
      init?.body && typeof init.body === 'string'
        ? (JSON.parse(init.body) as Record<string, unknown>)
        : {};

    if (path === '/auth/me') {
      return jsonRes(200, {
        data: {
          authenticated: true,
          tenantId,
          sub: 'operator-stops',
          acr: 'aal1',
          sessionId: 'sess-stops',
          sessionVersion: 1,
          accessExpiresAt: new Date(Date.now() + 3600_000).toISOString(),
          hasRefreshToken: true,
          permissions: [
            'busbox.overview.read',
            'busbox.master.read',
            'busbox.master.write',
            'busbox.stop.read',
            'busbox.stop.write',
            'busbox.line.read',
            'busbox.workspace.read',
            'busbox.workspace.write',
          ],
          entitlements: {},
        },
        meta: { requestId: 'r-me', traceId: 't-me' },
      });
    }

    if (path === '/api/v2/settings') {
      return jsonRes(403, { code: 'FORBIDDEN', message: 'busbox.config.write required' });
    }

    if (path === '/api/v2/workspaces') {
      return jsonRes(200, {
        data: {
          items: [
            { id: 'ws-spring', name: '春季调线', effectiveDate: '2026-05-01', status: 'active' },
          ],
          totalCount: 1,
        },
        meta: { requestId: 'r-ws', traceId: 't-ws' },
      });
    }

    if (path === '/api/v2/master/regions' && method === 'GET') {
      return jsonRes(200, {
        data: { tree: buildRegionTree(), items: regions, totalCount: regions.length },
        meta: { requestId: 'r-reg', traceId: 't-reg' },
      });
    }

    if (path === '/api/v2/master/code-tables') {
      return jsonRes(200, {
        data: { items: codeTables, totalCount: codeTables.length },
        meta: { requestId: 'r-ct', traceId: 't-ct' },
      });
    }

    if (path === '/api/v2/master/custom-fields') {
      return jsonRes(200, {
        data: { items: customFields, totalCount: customFields.length },
        meta: { requestId: 'r-cf', traceId: 't-cf' },
      });
    }

    if (path === '/api/v2/geo/regeo') {
      regeoCalls += 1;
      if (regeoBehavior === 'network_error') {
        throw new Error('upstream timeout');
      }
      if (regeoBehavior === 'degraded') {
        return jsonRes(200, {
          data: {
            ok: false,
            degraded: true,
            reason: 'AMAP_REGEO_TIMEOUT',
            city: null,
            district: null,
            street: null,
            roadName: null,
            matchedRegionIds: { cityId: null, districtId: null, streetId: null },
          },
          meta: { requestId: 'r-regeo', traceId: 't-regeo' },
        });
      }
      const data: GeoRegeoData = {
        ok: true,
        degraded: false,
        source: 'amap_live',
        formattedAddress: '江苏省无锡市梁溪区崇安寺街道中山路',
        city: { adcode: '320200', name: '无锡市' },
        district: { adcode: '320213', name: '梁溪区' },
        street: { adcode: '320213001', name: '崇安寺街道' },
        roadName: '中山路',
        matchedRegionIds: { cityId: 'city-wx', districtId: 'dist-lx', streetId: 'st-cas' },
        ...options?.customRegeoResponse,
      };
      return jsonRes(200, { data, meta: { requestId: 'r-regeo', traceId: 't-regeo' } });
    }

    if (path === '/api/v2/master/landmarks/preview-snap' && method === 'POST') {
      snapCalls += 1;
      const lng = Number(body.lng);
      const lat = Number(body.lat);
      recordedSnapBodies.push({ lng, lat });
      return jsonRes(200, {
        data: computeSnap(lng, lat),
        meta: { requestId: 'r-snap', traceId: 't-snap' },
      });
    }

    if (path === '/api/v2/stops/viewport' && method === 'GET') {
      viewportCalls += 1;
      recordedViewportUrls.push(rawUrl);
      const minLng = Number(url.searchParams.get('minLng'));
      const minLat = Number(url.searchParams.get('minLat'));
      const maxLng = Number(url.searchParams.get('maxLng'));
      const maxLat = Number(url.searchParams.get('maxLat'));
      const zoom = Number(url.searchParams.get('zoom') ?? '12');

      const spWithBox = new URLSearchParams(url.searchParams);
      spWithBox.set('bbox', `${minLng},${minLat},${maxLng},${maxLat}`);
      const inBox = filterStops(spWithBox);

      if (zoom < 13) {
        const clusters: ViewportCluster[] =
          inBox.length > 0
            ? [
                {
                  clusterId: `g${Math.floor(zoom)}:1:1`,
                  cellX: 1,
                  cellY: 1,
                  lng: inBox.reduce((acc, s) => acc + (s.lng ?? 0), 0) / inBox.length,
                  lat: inBox.reduce((acc, s) => acc + (s.lat ?? 0), 0) / inBox.length,
                  count: inBox.length,
                  bounds: { minLng, minLat, maxLng, maxLat },
                  sampleStopIds: inBox.slice(0, 5).map(s => s.id),
                },
              ]
            : [];
        return jsonRes(200, {
          data: {
            mode: 'cluster',
            zoom,
            viewVersion: `v${stops.length}`,
            totalInViewport: inBox.length,
            clusters,
            points: [],
          },
          meta: { requestId: 'r-vp', traceId: 't-vp' },
        });
      }

      const points: ViewportPointSummary[] = inBox
        .filter(s => isValidGcj02Coord(s.lng, s.lat))
        .map(s => ({
          id: s.id,
          name: s.name,
          direction: s.direction,
          lng: s.lng!,
          lat: s.lat!,
          status: s.status,
          platformTypeCode: s.platformTypeCode,
          roadCode: s.roadCode,
          hasR13Warning: evaluateDraftStopR13(s).length > 0,
        }));

      return jsonRes(200, {
        data: {
          mode: 'points',
          zoom,
          viewVersion: `v${stops.length}`,
          totalInViewport: points.length,
          clusters: [],
          points,
        },
        meta: { requestId: 'r-vp', traceId: 't-vp' },
      });
    }

    if (path === '/api/v2/stops' && method === 'GET') {
      stopListCalls += 1;
      recordedListUrls.push(rawUrl);
      const filtered = filterStops(url.searchParams);
      const cursor = url.searchParams.get('cursor');
      const limit = Number(url.searchParams.get('limit') ?? '15');
      const afterCursor = cursor ? filtered.filter(s => s.id > cursor) : filtered;
      const hasMore = afterCursor.length > limit;
      const pageItems = afterCursor.slice(0, limit).map(s => ({
        ...s,
        r13Warnings: evaluateDraftStopR13(s),
      }));
      const nextCursor = hasMore ? (pageItems[pageItems.length - 1]?.id ?? null) : null;
      return jsonRes(200, {
        data: {
          displayRules: { directionMode },
          items: pageItems,
          totalCount: filtered.length,
          hasMore,
          nextCursor,
          viewVersion: `v${stops.length}`,
        },
        meta: { requestId: 'r-list', traceId: 't-list' },
      });
    }

    if (path === '/api/v2/stops' && method === 'POST') {
      const name = String(body.name ?? '').trim();
      const direction = String(body.direction ?? '').trim();
      if (!name || !direction) {
        return jsonRes(400, {
          code: 'VALIDATION_ERROR',
          message: 'name and direction are required',
          requestId: 'r-val',
          traceId: 't-val',
        });
      }
      if (
        stops.some(
          s =>
            normalizeNfkcQuery(s.name) === normalizeNfkcQuery(name) && s.direction === direction,
        )
      ) {
        return jsonRes(409, {
          code: 'STOP_NAME_DIRECTION_EXISTS',
          message: `stop '${name}' with direction '${direction}' already exists`,
          requestId: 'r-dup',
          traceId: 't-dup',
        });
      }
      const created: StopRecord = {
        id: `stop-new-${stops.length + 1}`,
        tenantId,
        name,
        normalizedName: normalizeNfkcQuery(name),
        enName: typeof body.enName === 'string' && body.enName.trim() ? body.enName.trim() : null,
        labels: {
          'zh-CN': name,
          ...(typeof body.enName === 'string' && body.enName.trim()
            ? { 'en-US': body.enName.trim() }
            : {}),
        },
        direction,
        platformTypeCode: typeof body.platformTypeCode === 'string' ? body.platformTypeCode : null,
        roadCode: typeof body.roadCode === 'string' ? body.roadCode : null,
        cityId: typeof body.cityId === 'string' ? body.cityId : null,
        districtId: typeof body.districtId === 'string' ? body.districtId : null,
        streetId: typeof body.streetId === 'string' ? body.streetId : null,
        adcode: typeof body.adcode === 'string' ? body.adcode : null,
        lng: typeof body.lng === 'number' ? body.lng : null,
        lat: typeof body.lat === 'number' ? body.lat : null,
        qrUrl: typeof body.qrUrl === 'string' ? body.qrUrl : null,
        remark: typeof body.remark === 'string' ? body.remark : null,
        status: typeof body.status === 'string' ? body.status : 'active',
        extraProperties:
          body.extraProperties && typeof body.extraProperties === 'object'
            ? (body.extraProperties as Record<string, unknown>)
            : {},
        rev: 1,
        createdAt: now,
        updatedAt: now,
      };
      stops = [...stops, created];
      const track = (body.track as { kind: 'live' } | { kind: 'workspace'; workspaceId: string }) ?? {
        kind: 'live',
      };
      return jsonRes(200, {
        data: { item: created },
        meta: {
          requestId: 'r-create',
          traceId: 't-create',
          rev: 1,
          dataChanged: { track, domains: ['stops'], entityIds: [created.id] },
        },
      });
    }

    const oppMatch = path.match(/^\/api\/v2\/stops\/([^/]+)\/opposite$/);
    if (oppMatch && method === 'GET') {
      oppositeCalls += 1;
      const stop = stops.find(s => s.id === oppMatch[1]);
      if (!stop) {
        return jsonRes(404, { code: 'NOT_FOUND', message: 'not found', requestId: 'r', traceId: 't' });
      }
      const opposite = computeOpposite(stop);
      return jsonRes(200, {
        data: {
          stopId: stop.id,
          directionMode,
          opposite,
          candidates: opposite ? [opposite] : [],
        },
        meta: { requestId: 'r-opp', traceId: 't-opp' },
      });
    }

    const stopMatch = path.match(/^\/api\/v2\/stops\/([^/]+)$/);
    if (stopMatch) {
      const stopId = stopMatch[1]!;
      const idx = stops.findIndex(s => s.id === stopId);
      if (idx < 0) {
        return jsonRes(404, { code: 'NOT_FOUND', message: 'stop not found', requestId: 'r', traceId: 't' });
      }
      const existing = stops[idx]!;

      if (method === 'GET') {
        const snap = isValidGcj02Coord(existing.lng, existing.lat)
          ? computeSnap(existing.lng, existing.lat!)
          : { snappedLandmarks: [], metroTransfers: [] };
        return jsonRes(200, {
          data: {
            item: existing,
            snappedLandmarks: snap.snappedLandmarks,
            metroTransfers: snap.metroTransfers,
            oppositeStop: computeOpposite(existing),
            r13Warnings: evaluateDraftStopR13(existing),
          },
          meta: { requestId: 'r-get', traceId: 't-get' },
        });
      }

      if (method === 'PATCH') {
        const baseRev = Number(body.baseRev);
        if (baseRev !== existing.rev) {
          return jsonRes(409, {
            code: 'REVISION_CONFLICT',
            message: `revision conflict: expected ${baseRev}, current is ${existing.rev}`,
            currentRev: existing.rev,
            requestId: 'r-rev',
            traceId: 't-rev',
          });
        }
        const nextName = typeof body.name === 'string' ? body.name.trim() : existing.name;
        const nextEnName =
          body.enName === null
            ? null
            : typeof body.enName === 'string'
              ? body.enName.trim() || null
              : existing.enName;
        const nextDir =
          typeof body.direction === 'string' ? body.direction.trim() : existing.direction;
        const nextStop: StopRecord = {
          ...existing,
          name: nextName,
          normalizedName: normalizeNfkcQuery(nextName),
          enName: nextEnName,
          labels: {
            'zh-CN': nextName,
            ...(nextEnName ? { 'en-US': nextEnName } : {}),
          },
          direction: nextDir,
          platformTypeCode:
            body.platformTypeCode !== undefined
              ? (body.platformTypeCode as string | null)
              : existing.platformTypeCode,
          roadCode: body.roadCode !== undefined ? (body.roadCode as string | null) : existing.roadCode,
          cityId: body.cityId !== undefined ? (body.cityId as string | null) : existing.cityId,
          districtId:
            body.districtId !== undefined ? (body.districtId as string | null) : existing.districtId,
          streetId: body.streetId !== undefined ? (body.streetId as string | null) : existing.streetId,
          lng: body.lng !== undefined ? (body.lng as number | null) : existing.lng,
          lat: body.lat !== undefined ? (body.lat as number | null) : existing.lat,
          qrUrl: body.qrUrl !== undefined ? (body.qrUrl as string | null) : existing.qrUrl,
          remark: body.remark !== undefined ? (body.remark as string | null) : existing.remark,
          status: typeof body.status === 'string' ? body.status : existing.status,
          extraProperties:
            body.extraProperties && typeof body.extraProperties === 'object'
              ? { ...existing.extraProperties, ...(body.extraProperties as Record<string, unknown>) }
              : existing.extraProperties,
          rev: existing.rev + 1,
        };
        stops = stops.map(s => (s.id === stopId ? nextStop : s));
        const track = (body.track as { kind: 'live' } | { kind: 'workspace'; workspaceId: string }) ?? {
          kind: 'live',
        };
        return jsonRes(200, {
          data: { item: nextStop },
          meta: {
            requestId: 'r-patch',
            traceId: 't-patch',
            rev: nextStop.rev,
            dataChanged: { track, domains: ['stops'], entityIds: [stopId] },
          },
        });
      }

      if (method === 'DELETE') {
        const refs = inUseStopIds[stopId];
        if (refs) {
          return jsonRes(409, {
            code: 'STOP_IN_USE',
            message: `stop '${existing.name}' is still referenced and cannot be deleted`,
            requestId: 'r-inuse',
            traceId: 't-inuse',
            references: refs,
          });
        }
        stops = stops.filter(s => s.id !== stopId);
        const track = (body.track as { kind: 'live' } | { kind: 'workspace'; workspaceId: string }) ?? {
          kind: 'live',
        };
        return jsonRes(200, {
          data: { deleted: true, item: existing },
          meta: {
            requestId: 'r-del',
            traceId: 't-del',
            dataChanged: { track, domains: ['stops'], entityIds: [stopId] },
          },
        });
      }
    }

    return jsonRes(404, { code: 'NOT_FOUND', message: path, requestId: 'r-404', traceId: 't-404' });
  });

  return {
    fetchMock,
    getStops: () => stops,
    bumpStopRevExternally: (stopId: string, patch?: Partial<StopRecord>) => {
      stops = stops.map(s => (s.id === stopId ? { ...s, ...patch, rev: s.rev + 1 } : s));
    },
    setDirectionMode: (mode: 'orientation' | 'code') => {
      directionMode = mode;
    },
    setRegeoBehavior: (behavior: 'ok' | 'degraded' | 'network_error') => {
      regeoBehavior = behavior;
    },
    getCounts: () => ({
      stopListCalls,
      viewportCalls,
      regeoCalls,
      snapCalls,
      oppositeCalls,
    }),
    recordedListUrls,
    recordedViewportUrls,
    recordedSnapBodies,
  };
}

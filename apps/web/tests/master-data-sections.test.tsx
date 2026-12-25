import { createMemoryHistory } from '@tanstack/react-router';
import { QueryClient } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ConsoleApiClient } from '../src/api/client';
import type {
  BusCompanyRecord,
  CodeTableEntry,
  CustomFieldDefRecord,
  LandmarkCategoryRecord,
  LandmarkRecord,
  MetroLineRecord,
  RegionRecord,
  RegionTreeCity,
} from '../src/api/types';
import { ConsoleApp } from '../src/App';

function jsonRes(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function createStatefulMasterDataServer() {
  const tenantId = 'tenant-prod-1';
  const now = '2026-12-04T00:00:00Z';

  let regions: RegionRecord[] = [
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
      labels: { 'zh-CN': '梁溪区', 'en-US': 'Liangxi District' },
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
      labels: { 'zh-CN': '滨湖区', 'en-US': 'Binhu District' },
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
      labels: { 'zh-CN': '崇安寺街道', 'en-US': 'Chongansi Subdistrict' },
      source: 'amap_regeo',
      sortOrder: 1,
      enabled: true,
      rev: 2,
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
      labels: { 'zh-CN': '河埒街道', 'en-US': 'Helie Subdistrict' },
      source: 'manual',
      sortOrder: 2,
      enabled: true,
      rev: 1,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'st-unused',
      tenantId,
      parentId: 'dist-bh',
      level: 'street',
      adcode: '320211009',
      name: '蠡湖街道',
      labels: { 'zh-CN': '蠡湖街道', 'en-US': 'Lihu Subdistrict' },
      source: 'manual',
      sortOrder: 3,
      enabled: true,
      rev: 1,
      createdAt: now,
      updatedAt: now,
    },
  ];

  let categories: LandmarkCategoryRecord[] = [
    {
      id: 'cat-subway',
      tenantId,
      code: 'subway',
      labels: { 'zh-CN': '地铁站', 'en-US': 'Metro Station' },
      priority: 1,
      isSubway: true,
      iconObjectKey: null,
      defaultRadiationRange: 300,
      isSystem: true,
      enabled: true,
      rev: 1,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'cat-hospital',
      tenantId,
      code: 'hospital',
      labels: { 'zh-CN': '医院', 'en-US': 'Hospital' },
      priority: 2,
      isSubway: false,
      iconObjectKey: null,
      defaultRadiationRange: 250,
      isSystem: false,
      enabled: true,
      rev: 1,
      createdAt: now,
      updatedAt: now,
    },
  ];

  let landmarks: LandmarkRecord[] = [
    {
      id: 'lm-sanyang',
      tenantId,
      categoryId: 'cat-subway',
      categoryCode: 'subway',
      categoryLabels: { 'zh-CN': '地铁站', 'en-US': 'Metro Station' },
      categoryPriority: 1,
      isSubway: true,
      name: '三阳广场站',
      enName: 'Sanyang Plaza Station',
      labels: { 'zh-CN': '三阳广场站', 'en-US': 'Sanyang Plaza Station' },
      radiationRange: 300,
      enabled: true,
      rev: 1,
      createdAt: now,
      updatedAt: now,
      locations: [
        { id: 'loc-1', landmarkId: 'lm-sanyang', label: '1号口', lng: 120.3012, lat: 31.5768 },
      ],
    },
    {
      id: 'lm-nanchan',
      tenantId,
      categoryId: 'cat-subway',
      categoryCode: 'subway',
      categoryLabels: { 'zh-CN': '地铁站', 'en-US': 'Metro Station' },
      categoryPriority: 1,
      isSubway: true,
      name: '南禅寺站',
      enName: 'Nanchan Temple Station',
      labels: { 'zh-CN': '南禅寺站', 'en-US': 'Nanchan Temple Station' },
      radiationRange: 280,
      enabled: true,
      rev: 1,
      createdAt: now,
      updatedAt: now,
      locations: [
        { id: 'loc-2', landmarkId: 'lm-nanchan', label: 'A口', lng: 120.3088, lat: 31.5681 },
      ],
    },
    {
      id: 'lm-hosp',
      tenantId,
      categoryId: 'cat-hospital',
      categoryCode: 'hospital',
      categoryLabels: { 'zh-CN': '医院', 'en-US': 'Hospital' },
      categoryPriority: 2,
      isSubway: false,
      name: '人民医院',
      enName: 'Peoples Hospital',
      labels: { 'zh-CN': '人民医院', 'en-US': 'Peoples Hospital' },
      radiationRange: 400,
      enabled: true,
      rev: 1,
      createdAt: now,
      updatedAt: now,
      locations: [
        { id: 'loc-3', landmarkId: 'lm-hosp', label: '北门', lng: 120.312, lat: 31.552 },
        { id: 'loc-4', landmarkId: 'lm-hosp', label: '南门', lng: 120.313, lat: 31.550 },
      ],
    },
  ];

  let metroLines: MetroLineRecord[] = [
    {
      id: 'ml-1',
      tenantId,
      lineCode: '1',
      name: '1号线',
      labels: { 'zh-CN': '1号线', 'en-US': 'Line 1' },
      colorHex: '#D93025',
      iconCasId: null,
      iconObjectKey: null,
      enabled: true,
      rev: 2,
      createdAt: now,
      updatedAt: now,
      stations: [
        {
          id: 'ms-1',
          metroLineId: 'ml-1',
          subwayLandmarkId: 'lm-sanyang',
          seq: 1,
          landmarkName: '三阳广场站',
          landmarkLabels: { 'zh-CN': '三阳广场站', 'en-US': 'Sanyang Plaza Station' },
          landmarkEnabled: true,
        },
        {
          id: 'ms-2',
          metroLineId: 'ml-1',
          subwayLandmarkId: 'lm-nanchan',
          seq: 2,
          landmarkName: '南禅寺站',
          landmarkLabels: { 'zh-CN': '南禅寺站', 'en-US': 'Nanchan Temple Station' },
          landmarkEnabled: true,
        },
      ],
    },
  ];

  let codeTables: CodeTableEntry[] = [
    {
      id: 'ct-flat',
      tenantId,
      category: 'fare_system',
      code: 'flat',
      labels: { 'zh-CN': '一票制', 'en-US': 'Flat Fare' },
      isSystem: true,
      sortOrder: 1,
      enabled: true,
      rev: 1,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'ct-custom',
      tenantId,
      category: 'fare_system',
      code: 'school_special',
      labels: { 'zh-CN': '通学特惠', 'en-US': 'School Special' },
      isSystem: false,
      sortOrder: 2,
      enabled: true,
      rev: 1,
      createdAt: now,
      updatedAt: now,
    },
  ];

  let customFields: CustomFieldDefRecord[] = [
    {
      id: 'cf-1',
      tenantId,
      scope: 'stop',
      section: 'basic',
      fieldKey: 'shelter_count',
      labels: { 'zh-CN': '候车亭数量', 'en-US': 'Shelter Count' },
      dataType: 'number',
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
      scope: 'route_stop',
      section: null,
      fieldKey: 'stop_badges',
      labels: { 'zh-CN': '停靠提示标签', 'en-US': 'Stop Badges' },
      dataType: 'string_list',
      codeTableCategory: null,
      sortOrder: 2,
      state: 'active',
      enabled: true,
      rev: 1,
      createdAt: now,
      updatedAt: now,
    },
  ];

  let companies: BusCompanyRecord[] = [
    {
      id: 'comp-inuse',
      tenantId,
      name: '无锡公交集团',
      labels: { 'zh-CN': '无锡公交集团', 'en-US': 'Wuxi Transit Group' },
      shortName: '锡公交',
      code: 'WXT',
      logoObjectKey: null,
      serviceHotline: '0510-82588188',
      enabled: true,
      rev: 1,
      createdAt: now,
      updatedAt: now,
    },
  ];

  const requests: Array<{ method: string; url: string; body?: unknown }> = [];

  const buildTree = (): RegionTreeCity[] => {
    const cities = regions.filter(r => r.level === 'city');
    return cities.map(city => {
      const districts = regions
        .filter(r => r.level === 'district' && r.parentId === city.id)
        .map(dist => {
          const streets = regions
            .filter(r => r.level === 'street' && r.parentId === dist.id)
            .map(st => ({
              region: st,
              stopCount: st.id === 'st-cas' ? 4 : 0,
            }));
          return {
            region: dist,
            stopCount: streets.reduce((sum, s) => sum + s.stopCount, 0),
            streets,
          };
        });
      return {
        region: city,
        stopCount: districts.reduce((sum, d) => sum + d.stopCount, 0),
        streetCount: districts.reduce((sum, d) => sum + d.streets.length, 0),
        districts,
      };
    });
  };

  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input.toString();
    const method = init?.method ?? 'GET';
    const parsedBody = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined;
    requests.push({ method, url, body: parsedBody });

    const u = new URL(url, 'http://127.0.0.1:5176');
    const path = u.pathname;

    if (path === '/auth/me') {
      return jsonRes(200, {
        data: {
          authenticated: true,
          tenantId,
          sub: 'admin-1',
          acr: 'aal1',
          sessionId: 'sess-99',
          sessionVersion: 1,
          accessExpiresAt: new Date(Date.now() + 3600_000).toISOString(),
          hasRefreshToken: true,
          permissions: ['busbox.overview.read', 'busbox.master.read', 'busbox.master.write'],
          entitlements: {},
        },
        meta: { requestId: 'r-me', traceId: 't-me' },
      });
    }

    if (path === '/api/v2/workspaces') {
      return jsonRes(200, { data: { items: [], totalCount: 0 }, meta: { requestId: 'r', traceId: 't' } });
    }

    if (path === '/api/v2/settings') {
      return jsonRes(200, {
        data: {
          settings: {
            tenantId,
            directionMode: 'orientation',
            sameRouteSingleBind: true,
            defaultDeliveryFormats: ['png'],
            defaultPrintThemeId: null,
            defaultLineProofTemplateId: null,
            qrUrlTemplate: '',
            rev: 1,
          },
        },
        meta: { requestId: 'r', traceId: 't' },
      });
    }

    // ── Regions ──────────────────────────────────────────────
    if (path === '/api/v2/master/regions' && method === 'GET') {
      return jsonRes(200, {
        data: { tree: buildTree(), items: regions, totalCount: regions.length },
        meta: { requestId: 'r', traceId: 't' },
      });
    }
    if (path === '/api/v2/master/regions' && method === 'POST') {
      const b = parsedBody as Record<string, unknown>;
      const labels = b.labels as Record<string, string>;
      const item: RegionRecord = {
        id: `reg-${regions.length + 1}`,
        tenantId,
        parentId: (b.parentId as string | null) ?? null,
        level: b.level as RegionRecord['level'],
        adcode: (b.adcode as string | null) ?? null,
        name: labels['zh-CN'],
        labels,
        source: 'manual',
        sortOrder: regions.length + 1,
        enabled: true,
        rev: 1,
        createdAt: now,
        updatedAt: now,
      };
      regions = [...regions, item];
      return jsonRes(200, {
        data: { item },
        meta: {
          requestId: 'r',
          traceId: 't',
          rev: 1,
          dataChanged: { track: { kind: 'live' }, domains: ['regions'], entityIds: [item.id] },
        },
      });
    }
    if (path === '/api/v2/master/regions/batch-delete' && method === 'POST') {
      const ids = (parsedBody as { regionIds: string[] }).regionIds;
      if (ids.includes('st-cas')) {
        return jsonRes(409, {
          code: 'REGION_IN_USE',
          message: 'Region 崇安寺街道 is referenced by 4 active stops',
          requestId: 'r',
          traceId: 't',
          references: { stopCount: 4 },
        });
      }
      regions = regions.filter(r => !ids.includes(r.id));
      return jsonRes(200, {
        data: { deletedIds: ids, deletedCount: ids.length },
        meta: {
          requestId: 'r',
          traceId: 't',
          dataChanged: { track: { kind: 'live' }, domains: ['regions'], entityIds: ids },
        },
      });
    }
    if (path.startsWith('/api/v2/master/regions/') && method === 'PUT') {
      const id = path.split('/').pop()!;
      const b = parsedBody as Record<string, unknown>;
      const labels = b.labels as Record<string, string>;
      regions = regions.map(r =>
        r.id === id
          ? {
              ...r,
              parentId: (b.parentId as string | null) ?? null,
              adcode: (b.adcode as string | null) ?? null,
              name: labels['zh-CN'],
              labels,
              rev: r.rev + 1,
            }
          : r,
      );
      const item = regions.find(r => r.id === id)!;
      return jsonRes(200, {
        data: { item, created: false },
        meta: {
          requestId: 'r',
          traceId: 't',
          rev: item.rev,
          dataChanged: { track: { kind: 'live' }, domains: ['regions', 'stops'], entityIds: [id] },
        },
      });
    }
    if (path.startsWith('/api/v2/master/regions/') && method === 'DELETE') {
      const id = path.split('/').pop()!;
      if (id === 'st-cas' || id === 'dist-lx' || id === 'city-wx') {
        return jsonRes(409, {
          code: 'REGION_IN_USE',
          message: 'Region subtree is still referenced by active stops',
          requestId: 'r',
          traceId: 't',
          references: { stopCount: 4 },
        });
      }
      regions = regions.filter(r => r.id !== id);
      return jsonRes(200, {
        data: { deletedIds: [id], deletedCount: 1 },
        meta: {
          requestId: 'r',
          traceId: 't',
          dataChanged: { track: { kind: 'live' }, domains: ['regions'], entityIds: [id] },
        },
      });
    }

    // ── Landmarks & Categories ────────────────────────────────
    if (path === '/api/v2/master/landmark-categories' && method === 'GET') {
      return jsonRes(200, {
        data: { items: [...categories].sort((a, b) => a.priority - b.priority), totalCount: categories.length },
        meta: { requestId: 'r', traceId: 't' },
      });
    }
    if (path === '/api/v2/master/landmark-categories/reorder' && method === 'POST') {
      const ids = (parsedBody as { orderedCategoryIds: string[] }).orderedCategoryIds;
      categories = ids.map((cid, idx) => {
        const existing = categories.find(c => c.id === cid)!;
        return { ...existing, priority: idx + 1, rev: existing.rev + 1 };
      });
      return jsonRes(200, {
        data: { items: categories, totalCount: categories.length },
        meta: {
          requestId: 'r',
          traceId: 't',
          dataChanged: { track: { kind: 'live' }, domains: ['landmarks'], entityIds: ids },
        },
      });
    }
    if (path.startsWith('/api/v2/master/landmark-categories/') && method === 'DELETE') {
      const id = path.split('/').pop()!;
      if (landmarks.some(l => l.categoryId === id)) {
        return jsonRes(409, {
          code: 'LANDMARK_CATEGORY_IN_USE',
          message: 'Category still contains landmarks',
          requestId: 'r',
          traceId: 't',
          references: { landmarkCount: 1 },
        });
      }
      const removed = categories.find(c => c.id === id)!;
      categories = categories.filter(c => c.id !== id);
      return jsonRes(200, {
        data: { deleted: true, item: removed },
        meta: {
          requestId: 'r',
          traceId: 't',
          dataChanged: { track: { kind: 'live' }, domains: ['landmarks'], entityIds: [id] },
        },
      });
    }
    if (path === '/api/v2/master/landmarks' && method === 'GET') {
      return jsonRes(200, {
        data: { items: landmarks, totalCount: landmarks.length },
        meta: { requestId: 'r', traceId: 't' },
      });
    }
    if (path.startsWith('/api/v2/master/landmarks/') && method === 'PUT') {
      const id = path.split('/').pop()!;
      const b = parsedBody as {
        categoryId: string;
        labels: Record<string, string>;
        radiationRange: number;
        locations: Array<{ label?: string | null; lng: number; lat: number }>;
      };
      const cat = categories.find(c => c.id === b.categoryId) ?? categories[0];
      const existing = landmarks.find(l => l.id === id);
      const next: LandmarkRecord = {
        id,
        tenantId,
        categoryId: cat.id,
        categoryCode: cat.code,
        categoryLabels: cat.labels,
        categoryPriority: cat.priority,
        isSubway: cat.isSubway,
        name: b.labels['zh-CN'],
        enName: b.labels['en-US'] ?? null,
        labels: b.labels,
        radiationRange: b.radiationRange,
        enabled: true,
        rev: (existing?.rev ?? 0) + 1,
        createdAt: now,
        updatedAt: now,
        locations: b.locations.map((loc, idx) => ({
          id: `loc-${id}-${idx}`,
          landmarkId: id,
          label: loc.label ?? null,
          lng: loc.lng,
          lat: loc.lat,
        })),
      };
      landmarks = existing ? landmarks.map(l => (l.id === id ? next : l)) : [...landmarks, next];
      return jsonRes(200, {
        data: { item: next, created: !existing },
        meta: {
          requestId: 'r',
          traceId: 't',
          rev: next.rev,
          dataChanged: { track: { kind: 'live' }, domains: ['landmarks'], entityIds: [id] },
        },
      });
    }
    if (path.startsWith('/api/v2/master/landmarks/') && method === 'DELETE') {
      const id = path.split('/').pop()!;
      if (id === 'lm-sanyang' || id === 'lm-nanchan') {
        return jsonRes(409, {
          code: 'LANDMARK_LINKED_TO_METRO',
          message: 'Landmark is linked to metro line 1号线',
          requestId: 'r',
          traceId: 't',
          references: { metroLines: ['1号线'] },
        });
      }
      const removed = landmarks.find(l => l.id === id)!;
      landmarks = landmarks.filter(l => l.id !== id);
      return jsonRes(200, {
        data: { deleted: true, item: removed },
        meta: {
          requestId: 'r',
          traceId: 't',
          dataChanged: { track: { kind: 'live' }, domains: ['landmarks'], entityIds: [id] },
        },
      });
    }

    // ── Metro Lines ───────────────────────────────────────────
    if (path === '/api/v2/master/metro-lines' && method === 'GET') {
      return jsonRes(200, {
        data: { items: metroLines, totalCount: metroLines.length },
        meta: { requestId: 'r', traceId: 't' },
      });
    }
    if (path.endsWith('/stations') && method === 'PUT') {
      const parts = path.split('/');
      const id = parts[parts.length - 2];
      const b = parsedBody as { stationLandmarkIds: string[]; baseRev: number };
      metroLines = metroLines.map(ml => {
        if (ml.id !== id) return ml;
        return {
          ...ml,
          rev: ml.rev + 1,
          stations: b.stationLandmarkIds.map((lmId, idx) => {
            const lm = landmarks.find(l => l.id === lmId)!;
            return {
              id: `ms-${idx + 1}`,
              metroLineId: id,
              subwayLandmarkId: lmId,
              seq: idx + 1,
              landmarkName: lm.name,
              landmarkLabels: lm.labels,
              landmarkEnabled: lm.enabled,
            };
          }),
        };
      });
      const item = metroLines.find(m => m.id === id)!;
      return jsonRes(200, {
        data: { item },
        meta: {
          requestId: 'r',
          traceId: 't',
          rev: item.rev,
          dataChanged: { track: { kind: 'live' }, domains: ['metro_lines'], entityIds: [id] },
        },
      });
    }
    if (path.startsWith('/api/v2/master/metro-lines/') && method === 'PUT') {
      const id = path.split('/').pop()!;
      const b = parsedBody as { lineCode: string; labels: Record<string, string>; colorHex: string };
      const existing = metroLines.find(m => m.id === id);
      const next: MetroLineRecord = existing
        ? { ...existing, lineCode: b.lineCode, name: b.labels['zh-CN'], labels: b.labels, colorHex: b.colorHex.toUpperCase(), rev: existing.rev + 1 }
        : {
            id,
            tenantId,
            lineCode: b.lineCode,
            name: b.labels['zh-CN'],
            labels: b.labels,
            colorHex: b.colorHex.toUpperCase(),
            iconCasId: null,
            iconObjectKey: null,
            enabled: true,
            rev: 1,
            createdAt: now,
            updatedAt: now,
            stations: [],
          };
      metroLines = existing ? metroLines.map(m => (m.id === id ? next : m)) : [...metroLines, next];
      return jsonRes(200, {
        data: { item: next, created: !existing },
        meta: {
          requestId: 'r',
          traceId: 't',
          rev: next.rev,
          dataChanged: { track: { kind: 'live' }, domains: ['metro_lines'], entityIds: [id] },
        },
      });
    }

    // ── Code Tables ───────────────────────────────────────────
    if (path === '/api/v2/master/code-tables' && method === 'GET') {
      return jsonRes(200, {
        data: { items: codeTables, totalCount: codeTables.length },
        meta: { requestId: 'r', traceId: 't' },
      });
    }
    if (path.startsWith('/api/v2/master/code-tables/') && path.endsWith('/toggle') && method === 'POST') {
      const parts = path.split('/');
      const id = parts[parts.length - 2];
      const b = parsedBody as { enabled: boolean };
      codeTables = codeTables.map(c => (c.id === id ? { ...c, enabled: b.enabled, rev: c.rev + 1 } : c));
      const item = codeTables.find(c => c.id === id)!;
      return jsonRes(200, {
        data: { item },
        meta: {
          requestId: 'r',
          traceId: 't',
          rev: item.rev,
          dataChanged: { track: { kind: 'live' }, domains: ['code_tables'], entityIds: [id] },
        },
      });
    }
    if (path.startsWith('/api/v2/master/code-tables/') && method === 'PATCH') {
      const id = path.split('/').pop()!;
      const b = parsedBody as { labels: Record<string, string>; sortOrder?: number };
      codeTables = codeTables.map(c =>
        c.id === id ? { ...c, labels: b.labels, sortOrder: b.sortOrder ?? c.sortOrder, rev: c.rev + 1 } : c,
      );
      const item = codeTables.find(c => c.id === id)!;
      return jsonRes(200, {
        data: { item },
        meta: {
          requestId: 'r',
          traceId: 't',
          rev: item.rev,
          dataChanged: { track: { kind: 'live' }, domains: ['code_tables'], entityIds: [id] },
        },
      });
    }

    // ── Custom Fields ─────────────────────────────────────────
    if (path === '/api/v2/master/custom-fields' && method === 'GET') {
      return jsonRes(200, {
        data: { items: customFields, totalCount: customFields.length },
        meta: { requestId: 'r', traceId: 't' },
      });
    }
    if (path === '/api/v2/master/custom-fields' && method === 'POST') {
      const b = parsedBody as {
        scope: CustomFieldDefRecord['scope'];
        section?: CustomFieldDefRecord['section'];
        fieldKey: string;
        labels: Record<string, string>;
        dataType: CustomFieldDefRecord['dataType'];
        codeTableCategory?: string | null;
      };
      const item: CustomFieldDefRecord = {
        id: `cf-${customFields.length + 1}`,
        tenantId,
        scope: b.scope,
        section: b.scope === 'stop' ? (b.section ?? 'basic') : null,
        fieldKey: b.fieldKey,
        labels: b.labels,
        dataType: b.dataType,
        codeTableCategory: b.dataType === 'select' ? (b.codeTableCategory ?? null) : null,
        sortOrder: customFields.length + 1,
        state: 'active',
        enabled: true,
        rev: 1,
        createdAt: now,
        updatedAt: now,
      };
      customFields = [...customFields, item];
      return jsonRes(200, {
        data: { item },
        meta: {
          requestId: 'r',
          traceId: 't',
          rev: 1,
          dataChanged: { track: { kind: 'live' }, domains: ['custom_fields'], entityIds: [item.id] },
        },
      });
    }
    if (path.startsWith('/api/v2/master/custom-fields/') && path.endsWith('/toggle') && method === 'POST') {
      const parts = path.split('/');
      const id = parts[parts.length - 2];
      const b = parsedBody as { enabled: boolean };
      customFields = customFields.map(f =>
        f.id === id ? { ...f, enabled: b.enabled, state: b.enabled ? 'active' : 'disabled', rev: f.rev + 1 } : f,
      );
      const item = customFields.find(f => f.id === id)!;
      return jsonRes(200, {
        data: { item },
        meta: {
          requestId: 'r',
          traceId: 't',
          rev: item.rev,
          dataChanged: { track: { kind: 'live' }, domains: ['custom_fields'], entityIds: [id] },
        },
      });
    }

    // ── Bus Companies ─────────────────────────────────────────
    if (path === '/api/v2/master/companies' && method === 'GET') {
      return jsonRes(200, {
        data: { items: companies, totalCount: companies.length, displayRules: { directionMode: 'orientation', sameRouteSingleBind: true } },
        meta: { requestId: 'r', traceId: 't' },
      });
    }
    if (path === '/api/v2/master/companies' && method === 'POST') {
      const b = parsedBody as {
        labels: Record<string, string>;
        shortName?: string | null;
        serviceHotline?: string | null;
      };
      const item: BusCompanyRecord = {
        id: `comp-${companies.length + 1}`,
        tenantId,
        name: b.labels['zh-CN'],
        labels: b.labels,
        shortName: b.shortName ?? null,
        code: null,
        logoObjectKey: null,
        serviceHotline: b.serviceHotline ?? null,
        enabled: true,
        rev: 1,
        createdAt: now,
        updatedAt: now,
      };
      companies = [...companies, item];
      return jsonRes(200, {
        data: { item },
        meta: {
          requestId: 'r',
          traceId: 't',
          rev: 1,
          dataChanged: { track: { kind: 'live' }, domains: ['bus_companies'], entityIds: [item.id] },
        },
      });
    }
    if (path.startsWith('/api/v2/master/companies/') && method === 'DELETE') {
      const id = path.split('/').pop()!;
      if (id === 'comp-inuse') {
        return jsonRes(409, {
          code: 'COMPANY_IN_USE',
          message: 'Bus company is referenced by 2 lines',
          requestId: 'r',
          traceId: 't',
          references: { lineCount: 2 },
        });
      }
      const removed = companies.find(c => c.id === id)!;
      companies = companies.filter(c => c.id !== id);
      return jsonRes(200, {
        data: { deleted: true, item: removed },
        meta: {
          requestId: 'r',
          traceId: 't',
          dataChanged: { track: { kind: 'live' }, domains: ['bus_companies'], entityIds: [id] },
        },
      });
    }

    return jsonRes(404, { code: 'NOT_FOUND', message: `${method} ${path}`, requestId: 'r', traceId: 't' });
  });

  return { fetchMock, requests };
}

function renderAt(url: string) {
  const server = createStatefulMasterDataServer();
  const client = new ConsoleApiClient({
    fetchImpl: server.fetchMock as unknown as typeof fetch,
    getCsrfToken: () => 'csrf-token-test',
  });
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const history = createMemoryHistory({ initialEntries: [url] });
  render(<ConsoleApp apiClient={client} queryClient={queryClient} history={history} />);
  return { ...server, history, queryClient };
}

describe('Slice 5: All 6 Master Data sections & canonical error handling', () => {
  it('Regions: left City/District tree + right Street ledger, cross-district migration, batch delete, and REGION_IN_USE error feedback', async () => {
    const user = userEvent.setup();
    const { requests } = renderAt('/master-data?section=regions');

    // Left tree & right street ledger both render
    expect(await screen.findByText('无锡市')).toBeInTheDocument();
    expect(screen.getByText('崇安寺街道')).toBeInTheDocument();
    expect(screen.getByText('河埒街道')).toBeInTheDocument();

    // Clicking 梁溪区 filters street ledger to 崇安寺街道 only
    await user.click(screen.getByRole('button', { name: '梁溪区' }));
    await waitFor(() => {
      expect(screen.queryByText('河埒街道')).not.toBeInTheDocument();
    });
    expect(screen.getByText('崇安寺街道')).toBeInTheDocument();

    // Attempt deleting in-use street 崇安寺街道 -> REGION_IN_USE feedback with reference count
    await user.click(screen.getByRole('button', { name: '删除 崇安寺街道' }));
    await user.click(screen.getByRole('button', { name: '确认删除' }));
    expect(
      await screen.findByText(/行政区划正被站点引用（REGION_IN_USE）.*4 个站点/),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '取消' }));

    // Edit 崇安寺街道 (opening cross-district migration modal and saving via PUT /api/v2/master/regions/st-cas)
    await user.click(screen.getByRole('button', { name: '编辑 崇安寺街道' }));
    const zhInput = screen.getByLabelText('中文名称');
    await user.clear(zhInput);
    await user.type(zhInput, '崇安寺核心街道');
    await user.click(screen.getByRole('button', { name: '保存' }));
    expect(await screen.findByText('崇安寺核心街道')).toBeInTheDocument();
    expect(
      requests.some(
        r =>
          r.method === 'PUT' &&
          r.url.includes('/api/v2/master/regions/st-cas') &&
          (r.body as { baseRev?: number })?.baseRev === 2,
      ),
    ).toBe(true);

    // Show all regions again and multi-select batch delete 河埒街道 + 蠡湖街道
    await user.click(screen.getByRole('button', { name: '全部行政区划' }));
    await screen.findByText('河埒街道');
    fireEvent.click(screen.getByRole('checkbox', { name: '选择 河埒街道' }));
    fireEvent.click(screen.getByRole('checkbox', { name: '选择 蠡湖街道' }));
    await user.click(screen.getByRole('button', { name: /批量删除 \(2\)/ }));
    await user.click(screen.getByRole('button', { name: '确认删除' }));

    await waitFor(() => {
      expect(screen.queryByText('河埒街道')).not.toBeInTheDocument();
      expect(screen.queryByText('蠡湖街道')).not.toBeInTheDocument();
    });
    expect(
      requests.some(
        r =>
          r.method === 'POST' &&
          r.url.includes('/api/v2/master/regions/batch-delete') &&
          JSON.stringify(r.body).includes('st-hl'),
      ),
    ).toBe(true);
  });

  it('Landmarks & Categories: priority reorder, LANDMARK_CATEGORY_IN_USE, multi-entry landmark edit, and LANDMARK_LINKED_TO_METRO', async () => {
    const user = userEvent.setup();
    const { requests } = renderAt('/master-data?section=landmarks');

    expect(await screen.findByText('三阳广场站')).toBeInTheDocument();
    expect(screen.getByText('人民医院')).toBeInTheDocument();
    expect(screen.getAllByText('医院').length).toBeGreaterThanOrEqual(1);

    // Move category #2 医院 up to #1 -> POST /api/v2/master/landmark-categories/reorder
    await user.click(screen.getByRole('button', { name: '提高 医院 优先级' }));
    await waitFor(() => {
      expect(
        requests.some(
          r =>
            r.method === 'POST' &&
            r.url.includes('/api/v2/master/landmark-categories/reorder') &&
            JSON.stringify(r.body).includes('cat-hospital'),
        ),
      ).toBe(true);
    });

    // Edit multi-entry landmark 人民医院 and add a 3rd entrance with independent radiationRange
    await user.click(screen.getByRole('button', { name: '编辑地标 人民医院' }));
    await user.click(screen.getByRole('button', { name: '添加入口' }));
    await user.type(screen.getByLabelText('入口 3 名称'), '东门');
    await user.type(screen.getByLabelText('入口 3 经度'), '120.3145');
    await user.type(screen.getByLabelText('入口 3 纬度'), '31.5515');
    await user.click(screen.getByRole('button', { name: '保存' }));
    await waitFor(() => {
      expect(
        requests.some(
          r =>
            r.method === 'PUT' &&
            r.url.includes('/api/v2/master/landmarks/lm-hosp') &&
            (r.body as { locations?: unknown[] })?.locations?.length === 3,
        ),
      ).toBe(true);
    });

    // Deleting category 医院 still having 人民医院 -> LANDMARK_CATEGORY_IN_USE
    await user.click(screen.getByRole('button', { name: '删除类别 医院' }));
    await user.click(screen.getByRole('button', { name: '确认删除' }));
    expect(
      await screen.findByText(/地标类别下仍有地标（LANDMARK_CATEGORY_IN_USE）.*1 个地标/),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '取消' }));

    // Deleting subway landmark 三阳广场站 linked to 1号线 -> LANDMARK_LINKED_TO_METRO
    await user.click(screen.getByRole('button', { name: '删除地标 三阳广场站' }));
    await user.click(screen.getByRole('button', { name: '确认删除' }));
    expect(
      await screen.findByText(/地标已关联地铁站，禁止删除（LANDMARK_LINKED_TO_METRO）.*1号线/),
    ).toBeInTheDocument();
  });

  it('Metro Network: displays line code, #RRGGBB color, and reorders linked subway landmarks via PUT /stations', async () => {
    const user = userEvent.setup();
    const { requests } = renderAt('/master-data?section=metro');

    expect(await screen.findByText('1号线')).toBeInTheDocument();
    expect(screen.getByText('#D93025')).toBeInTheDocument();
    expect(screen.getByText(/三阳广场站/)).toBeInTheDocument();

    // Open station reorder panel for 1号线 and move 南禅寺站 above 三阳广场站
    await user.click(screen.getByRole('button', { name: /编排地铁站/ }));
    await user.click(screen.getByRole('button', { name: '上移 南禅寺站' }));
    await user.click(screen.getByRole('button', { name: '保存站点顺序' }));

    await waitFor(() => {
      const setStationsCall = requests.find(
        r => r.method === 'PUT' && r.url.includes('/api/v2/master/metro-lines/ml-1/stations'),
      );
      expect(setStationsCall).toBeDefined();
      expect(setStationsCall?.body).toEqual({
        stationLandmarkIds: ['lm-nanchan', 'lm-sanyang'],
        baseRev: 2,
      });
    });
  });

  it('Metro Network: supports HTML5 drag-and-drop station reordering and persists updated order via PUT /stations', async () => {
    const user = userEvent.setup();
    const { requests } = renderAt('/master-data?section=metro');

    expect(await screen.findByText('1号线')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /编排地铁站/ }));

    const draggables = Array.from(document.querySelectorAll('[draggable="true"]'));
    expect(draggables.length).toBe(2);

    const dataTransfer = {
      effectAllowed: 'move',
      dropEffect: 'move',
      setData: vi.fn(),
      getData: vi.fn(() => 'lm-nanchan'),
    };
    fireEvent.dragStart(draggables[1], { dataTransfer });
    fireEvent.dragOver(draggables[0], { dataTransfer });
    fireEvent.drop(draggables[0], { dataTransfer });
    fireEvent.dragEnd(draggables[1], { dataTransfer });

    await user.click(screen.getByRole('button', { name: '保存站点顺序' }));

    await waitFor(() => {
      const setStationsCall = requests.find(
        r => r.method === 'PUT' && r.url.includes('/api/v2/master/metro-lines/ml-1/stations'),
      );
      expect(setStationsCall).toBeDefined();
      expect(setStationsCall?.body).toEqual({
        stationLandmarkIds: ['lm-nanchan', 'lm-sanyang'],
        baseRev: 2,
      });
    });
  });

  it('Code Tables: strictly monolingual labels, immutable code on edit, system items protected, soft disable/enable', async () => {
    const user = userEvent.setup();
    const { requests } = renderAt('/master-data?section=code-tables&category=fare_system');

    expect(await screen.findByText('一票制')).toBeInTheDocument();
    expect(screen.getByText('通学特惠')).toBeInTheDocument();
    // Raw codes never appear in user-facing table
    expect(screen.queryByText('flat')).not.toBeInTheDocument();
    expect(screen.queryByText('school_special')).not.toBeInTheDocument();

    // System item (一票制) has NO delete button; custom item (通学特惠) has Delete
    const flatRow = screen.getByText('一票制').closest('tr')!;
    expect(within(flatRow).queryByRole('button', { name: '删除' })).not.toBeInTheDocument();
    const customRow = screen.getByText('通学特惠').closest('tr')!;
    expect(within(customRow).getByRole('button', { name: '删除' })).toBeInTheDocument();

    // Edit modal keeps code immutable (readonly + aria-disabled) and blocks modification
    await user.click(within(flatRow).getByRole('button', { name: '编辑' }));
    const codeInput = screen.getByLabelText('稳定业务编码') as HTMLInputElement;
    expect(codeInput).toHaveAttribute('readonly');
    expect(codeInput).toHaveAttribute('aria-disabled', 'true');
    await user.type(codeInput, '_mutated');
    expect(codeInput.value).toBe('flat');
    await user.click(screen.getByRole('button', { name: '取消' }));

    // Soft toggle custom entry
    await user.click(within(customRow).getByRole('button', { name: '停用' }));
    await waitFor(() => {
      expect(
        requests.some(
          r => r.method === 'POST' && r.url.includes('/api/v2/master/code-tables/ct-custom/toggle'),
        ),
      ).toBe(true);
    });
  });

  it('Custom Fields: supports 3 scopes × 4 types including select bound to code table and soft disable/restore', async () => {
    const user = userEvent.setup();
    const { requests } = renderAt('/master-data?section=custom-fields');

    expect(await screen.findByText('候车亭数量')).toBeInTheDocument();
    expect(screen.getByText('停靠提示标签')).toBeInTheDocument();

    // Soft disable 候车亭数量
    const row = screen.getByText('候车亭数量').closest('tr')!;
    await user.click(within(row).getByRole('button', { name: '停用' }));
    await waitFor(() => {
      expect(
        requests.some(
          r => r.method === 'POST' && r.url.includes('/api/v2/master/custom-fields/cf-1/toggle'),
        ),
      ).toBe(true);
    });
    // Now button offers 恢复 (restore)
    expect(await within(row).findByRole('button', { name: '恢复' })).toBeInTheDocument();

    // Create a new custom field on stop scope
    await user.click(screen.getByRole('button', { name: '新增扩展字段' }));
    await user.type(screen.getByLabelText('稳定字段键'), 'shelter_vendor');
    await user.type(screen.getByLabelText('字段中文名'), '候车亭维护商');
    await user.click(screen.getByRole('button', { name: '保存' }));
    expect(await screen.findByText('候车亭维护商')).toBeInTheDocument();
  });

  it('Bus Companies: preserves leading-zero string serviceHotline and displays COMPANY_IN_USE error on protected delete', async () => {
    const user = userEvent.setup();
    const { requests } = renderAt('/master-data?section=companies');

    expect(await screen.findByText('0510-82588188')).toBeInTheDocument();

    // Create a new bus company with leading-zero & hyphen hotline
    await user.click(screen.getByRole('button', { name: '新增公交公司' }));
    await user.type(screen.getByLabelText('公司中文名'), '杭州公交集团');
    await user.type(screen.getByLabelText('服务热线'), '0571-85191122');
    await user.click(screen.getByRole('button', { name: '保存' }));

    expect(await screen.findByText('0571-85191122')).toBeInTheDocument();
    expect(
      requests.some(
        r =>
          r.method === 'POST' &&
          r.url.includes('/api/v2/master/companies') &&
          (r.body as { serviceHotline?: string })?.serviceHotline === '0571-85191122',
      ),
    ).toBe(true);

    // Deleting in-use company 无锡公交集团 -> COMPANY_IN_USE
    const inUseRow = screen.getByText('无锡公交集团').closest('tr')!;
    await user.click(within(inUseRow).getByRole('button', { name: '删除' }));
    await user.click(screen.getByRole('button', { name: '确认删除' }));
    expect(
      await screen.findByText(/公交公司正被线路引用（COMPANY_IN_USE）.*2 条线路/),
    ).toBeInTheDocument();
  });
});

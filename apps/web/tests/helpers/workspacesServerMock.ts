import { vi } from 'vitest';
import type {
  AutoMergedField,
  CandidateRegionPreviewItem,
  DeltaConflictItem,
  DeltaMergeStatusItem,
  ImpactBoardEntry,
  WorkspaceDeltaSummary,
  WorkspaceInvariantViolation,
  WorkspaceRecord,
} from '../../src/api/types';

function jsonRes(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

export interface StatefulWorkspacesServerOptions {
  initialAcr?: 'aal1' | 'aal2';
  requireStepUp?: boolean;
  permissions?: string[];
  includeBoardConflict?: boolean;
  includeInvariants?: boolean;
  removedVisits?: boolean;
}

export function createStatefulWorkspacesServer(options?: StatefulWorkspacesServerOptions) {
  let currentAcr: 'aal1' | 'aal2' = options?.initialAcr ?? 'aal1';
  const permissions = options?.permissions ?? [
    'busbox.overview.read',
    'busbox.stop.read',
    'busbox.stop.write',
    'busbox.line.read',
    'busbox.line.write',
    'busbox.master.read',
    'busbox.master.write',
    'busbox.workspace.read',
    'busbox.workspace.write',
    'busbox.workspace.publish',
  ];

  let reqSeq = 1;
  let chainRev = 4;
  let liveRev = 12;
  let digestCounter = 1;
  const stepUpCalls: Array<Record<string, unknown>> = [];
  const resolveCalls: Array<{ wsId: string; deltaId: string; body: Record<string, unknown> }> = [];
  const publishCalls: Array<{ wsId: string; body: Record<string, unknown> }> = [];
  const discardCalls: Array<{ wsId: string; body: Record<string, unknown> }> = [];
  const rescheduleCalls: Array<{ wsId: string; body: Record<string, unknown> }> = [];

  const nextMeta = (
    dataChanged?: {
      track: { kind: 'live' } | { kind: 'workspace'; workspaceId: string };
      domains: string[];
      entityIds: string[];
    },
  ) => {
    const id = `req-ws-${reqSeq++}`;
    return { requestId: id, traceId: `tr-${id}`, ...(dataChanged ? { dataChanged } : {}) };
  };

  const workspaces: WorkspaceRecord[] = [
    {
      tenantId: 't-1',
      id: 'ws-2',
      name: '9月1日第二批：园区支线微调',
      effectiveDate: '2026-09-01',
      sortOrder: 2,
      status: 'active',
      description: '同日第二目标：调整高新区微巴站序',
      publishedLiveRev: null,
      publishedAt: null,
      publishedBySub: null,
      discardedAt: null,
      discardedBySub: null,
      publishReceiptJson: null,
      discardReceiptJson: null,
      chainRev: 4,
      rev: 2,
      createdBySub: 'planner-1',
      createdAt: '2026-08-10T02:00:00Z',
      updatedAt: '2026-08-11T02:00:00Z',
    },
    {
      tenantId: 't-1',
      id: 'ws-1',
      name: '9月1日第一批：主干线秋季调线',
      effectiveDate: '2026-09-01',
      sortOrder: 1,
      status: 'active',
      description: '同日队首目标：1路增设清名桥站并修正站台备注',
      publishedLiveRev: null,
      publishedAt: null,
      publishedBySub: null,
      discardedAt: null,
      discardedBySub: null,
      publishReceiptJson: null,
      discardReceiptJson: null,
      chainRev: 4,
      rev: 3,
      createdBySub: 'planner-1',
      createdAt: '2026-08-09T02:00:00Z',
      updatedAt: '2026-08-11T01:00:00Z',
    },
    {
      tenantId: 't-1',
      id: 'ws-3',
      name: '9月15日：地铁接驳新线开通',
      effectiveDate: '2026-09-15',
      sortOrder: 1,
      status: 'active',
      description: '跨日后续空间',
      publishedLiveRev: null,
      publishedAt: null,
      publishedBySub: null,
      discardedAt: null,
      discardedBySub: null,
      publishReceiptJson: null,
      discardReceiptJson: null,
      chainRev: 4,
      rev: 1,
      createdBySub: 'planner-2',
      createdAt: '2026-08-12T02:00:00Z',
      updatedAt: '2026-08-12T02:00:00Z',
    },
    {
      tenantId: 't-1',
      id: 'ws-pub-0',
      name: '8月暑期既有已发布方案',
      effectiveDate: '2026-08-01',
      sortOrder: 1,
      status: 'published',
      description: '已发布并入正式态的只读归档',
      publishedLiveRev: 10,
      publishedAt: '2026-08-01T00:05:00Z',
      publishedBySub: 'chief-ops',
      discardedAt: null,
      discardedBySub: null,
      publishReceiptJson: {
        publishedLiveRev: 10,
        outboxEventType: 'm1.workspace.published',
        appliedDeltaCount: 5,
      },
      discardReceiptJson: null,
      chainRev: 2,
      rev: 4,
      createdBySub: 'planner-1',
      createdAt: '2026-07-20T00:00:00Z',
      updatedAt: '2026-08-01T00:05:00Z',
    },
    {
      tenantId: 't-1',
      id: 'ws-disc-0',
      name: '已取消临时演练方案',
      effectiveDate: '2026-08-15',
      sortOrder: 1,
      status: 'discarded',
      description: '临时取消的废弃空间',
      publishedLiveRev: null,
      publishedAt: null,
      publishedBySub: null,
      discardedAt: '2026-08-12T08:00:00Z',
      discardedBySub: 'chief-ops',
      publishReceiptJson: null,
      discardReceiptJson: {
        reason: '线路方案改期重编',
        voidedIntentCount: 2,
      },
      chainRev: 3,
      rev: 2,
      createdBySub: 'planner-2',
      createdAt: '2026-08-05T00:00:00Z',
      updatedAt: '2026-08-12T08:00:00Z',
    },
  ];

  const deltasByWs = new Map<string, WorkspaceDeltaSummary[]>([
    [
      'ws-1',
      [
        {
          id: 'delta-stop-1',
          workspaceId: 'ws-1',
          atomKind: 'stop_fields',
          entityId: 'stop-sanyang',
          op: 'upsert',
          baseSnapshot: { remark: '原站台备注' },
          deltaPayload: { remark: '秋季新候车亭改造' },
          conflictState: 'unresolved',
          resolvedPayload: null,
          rev: 2,
          updatedBySub: 'planner-1',
          updatedAt: '2026-08-11T01:00:00Z',
        },
        {
          id: 'delta-pat-1',
          workspaceId: 'ws-1',
          atomKind: 'pattern_stops',
          entityId: 'pat-1-up',
          op: 'upsert',
          baseSnapshot: {},
          deltaPayload: {},
          conflictState: 'unresolved',
          resolvedPayload: null,
          rev: 4,
          updatedBySub: 'planner-1',
          updatedAt: '2026-08-11T01:00:00Z',
        },
        ...(options?.includeBoardConflict
          ? [
              {
                id: 'delta-board-1',
                workspaceId: 'ws-1',
                atomKind: 'physical_board',
                entityId: 'board-101',
                op: 'upsert',
                baseSnapshot: {},
                deltaPayload: {},
                conflictState: 'unresolved',
                resolvedPayload: null,
                rev: 2,
                updatedBySub: 'planner-1',
                updatedAt: '2026-08-11T01:00:00Z',
              } as WorkspaceDeltaSummary,
            ]
          : []),
      ],
    ],
    [
      'ws-2',
      [
        {
          id: 'delta-ws2-1',
          workspaceId: 'ws-2',
          atomKind: 'line_common',
          entityId: 'line-micro-2',
          op: 'upsert',
          baseSnapshot: { fareMin: 1 },
          deltaPayload: { fareMin: 2 },
          conflictState: 'none',
          resolvedPayload: null,
          rev: 1,
          updatedBySub: 'planner-1',
          updatedAt: '2026-08-11T02:00:00Z',
        },
      ],
    ],
    ['ws-3', []],
  ]);

  const conflictsByWs = new Map<string, DeltaConflictItem[]>([
    [
      'ws-1',
      [
        {
          deltaId: 'delta-stop-1',
          deltaRev: 2,
          workspaceId: 'ws-1',
          atomKind: 'stop_fields',
          entityId: 'stop-sanyang',
          op: 'upsert',
          fields: [
            {
              field: 'remark',
              base: '原站台备注',
              ours: '秋季新候车亭改造',
              theirs: '正式库增设盲道提示',
            },
          ],
        },
        {
          deltaId: 'delta-pat-1',
          deltaRev: 4,
          workspaceId: 'ws-1',
          atomKind: 'pattern_stops',
          entityId: 'pat-1-up',
          op: 'upsert',
          fields: [
            {
              field: 'stops',
              base: [
                { routeStopId: 'rs-1', stopId: 's-1', stopName: '三阳广场', seq: 1, pass: 1 },
                { routeStopId: 'rs-2', stopId: 's-2', stopName: '南禅寺', seq: 2, pass: 1 },
              ],
              ours: [
                { routeStopId: 'rs-1', stopId: 's-1', stopName: '三阳广场', seq: 1, pass: 1 },
                { routeStopId: 'rs-new-qmq', stopId: 's-3', stopName: '清名桥', seq: 2, pass: 1 },
                { routeStopId: 'rs-2', stopId: 's-2', stopName: '南禅寺', seq: 3, pass: 1 },
              ],
              theirs: [
                { routeStopId: 'rs-1', stopId: 's-1', stopName: '三阳广场', seq: 1, pass: 1 },
                { routeStopId: 'rs-2', stopId: 's-2', stopName: '南禅寺', seq: 2, pass: 1 },
                { routeStopId: 'rs-new-rm', stopId: 's-4', stopName: '人民医院', seq: 3, pass: 1 },
              ],
            },
          ],
        },
        ...(options?.includeBoardConflict
          ? [
              {
                deltaId: 'delta-board-1',
                deltaRev: 2,
                workspaceId: 'ws-1',
                atomKind: 'physical_board',
                entityId: 'board-101',
                op: 'upsert',
                fields: [
                  {
                    field: 'placements',
                    base: [{ id: 'pl-1', routeStopId: 'rs-1', displayOrder: 1 }],
                    ours: [
                      { id: 'pl-1', routeStopId: 'rs-1', displayOrder: 1 },
                      { id: 'pl-2', routeStopId: 'rs-2', displayOrder: 2 },
                    ],
                    theirs: [
                      { id: 'pl-1', routeStopId: 'rs-1', displayOrder: 1 },
                      { id: 'pl-3', routeStopId: 'rs-3', displayOrder: 2 },
                    ],
                  },
                ],
              } as DeltaConflictItem,
            ]
          : []),
      ],
    ],
    ['ws-2', []],
    ['ws-3', []],
  ]);

  const autoMergedByWs = new Map<string, AutoMergedField[]>([
    [
      'ws-1',
      [
        {
          deltaId: 'delta-line-auto',
          atomKind: 'line_common',
          entityId: 'line-1',
          field: 'fareMin',
          base: 2,
          merged: 3,
        },
      ],
    ],
  ]);

  const invariantsByWs = new Map<string, WorkspaceInvariantViolation[]>([
    [
      'ws-1',
      options?.includeInvariants
        ? [
            {
              code: 'ACCIDENTAL_CROSS_BOARD_DUPLICATE',
              severity: 'error',
              entityType: 'route_stop',
              entityId: 'rs-dup-1',
              message: 'routeStopId rs-dup-1 appears across 2 physical boards after merge',
              details: {
                routeStopId: 'rs-dup-1',
                physicalBoardIds: ['board-101', 'board-102'],
              },
            },
          ]
        : [],
    ],
  ]);

  const candidateRegionsByWs = new Map<string, CandidateRegionPreviewItem[]>([
    [
      'ws-1',
      [
        {
          key: '320200/320213/新湖街道',
          status: 'pending_provision',
          city: { name: '无锡市', adcode: '320200', labels: { 'zh-CN': '无锡市' } },
          district: { name: '梁溪区', adcode: '320213', labels: { 'zh-CN': '梁溪区' } },
          street: { name: '新湖街道', adcode: '320213009', labels: { 'zh-CN': '新湖街道' } },
          matchedCityId: 'city-wx',
          matchedDistrictId: 'dist-lx',
          matchedStreetId: null,
          stopIds: ['stop-sanyang'],
          canCurrentPrincipalProvision: permissions.includes('busbox.master.write'),
        },
      ],
    ],
  ]);

  const impactedBoardsByWs = new Map<string, ImpactBoardEntry[]>([
    [
      'ws-1',
      [
        {
          physicalBoardId: 'board-101',
          stopId: 'stop-sanyang',
          stopName: '三阳广场',
          boardNum: 1,
          boardKind: 'SLOTTED',
          beforeRenderHash: '1111111111111111111111111111111111111111111111111111111111111111',
          afterRenderHash: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
          changed: true,
          reason: 'board_render_hash_changed',
        },
      ],
    ],
  ]);

  function sortedActive(): WorkspaceRecord[] {
    return workspaces
      .filter(w => w.status === 'active')
      .slice()
      .sort((a, b) => {
        const d = a.effectiveDate.localeCompare(b.effectiveDate);
        if (d !== 0) return d;
        const s = a.sortOrder - b.sortOrder;
        if (s !== 0) return s;
        return a.id.localeCompare(b.id);
      });
  }

  function queueInfoFor(wsId: string) {
    const active = sortedActive();
    const idx = active.findIndex(w => w.id === wsId);
    return {
      queuePosition: idx >= 0 ? idx + 1 : null,
      isQueueHead: idx === 0,
      queueHeadWorkspaceId: active[0]?.id ?? null,
    };
  }

  function currentPreviewDigest(wsId: string): string {
    const ws = workspaces.find(w => w.id === wsId);
    const conflictCount = (conflictsByWs.get(wsId) ?? []).length;
    return `digest-${wsId}-r${ws?.rev ?? 1}-c${conflictCount}-seq${digestCounter}`;
  }

  const review = removedVisitPreview();
  const referenceCalls: Record<string, unknown>[] = [];
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const rawUrl = typeof input === 'string' ? input : input.toString();
    const url = new URL(rawUrl, 'http://localhost');
    const path = url.pathname;
    const method = init?.method ?? 'GET';
    const body =
      typeof init?.body === 'string' && init.body.length > 0
        ? (JSON.parse(init.body) as Record<string, unknown>)
        : {};

    if (path === '/auth/me') {
      return jsonRes(200, {
        data: {
          authenticated: true,
          tenantId: 't-1',
          sub: 'ops-lead-1',
          acr: currentAcr,
          sessionId: 'sess-ws-1',
          sessionVersion: currentAcr === 'aal2' ? 2 : 1,
          accessExpiresAt: new Date(Date.now() + 3600_000).toISOString(),
          hasRefreshToken: true,
          permissions,
          entitlements: {},
        },
        meta: nextMeta(),
      });
    }

    if (path === '/auth/step-up' && method === 'POST') {
      stepUpCalls.push(body);
      return jsonRes(200, {
        data: {
          authorizeUrl: `https://auth.example.test/oauth2/authorize?acr_values=${encodeURIComponent(String(body.acrValues ?? 'aal2'))}`,
          acrValues: String(body.acrValues ?? 'aal2'),
        },
        meta: nextMeta(),
      });
    }

    if (path === '/api/v2/workspaces' && method === 'GET') {
      const statusFilter = url.searchParams.get('status');
      const active = sortedActive();
      const headId = active[0]?.id ?? null;
      const filtered = statusFilter
        ? workspaces.filter(w => w.status === statusFilter)
        : workspaces;
      const items = filtered.map(w => {
        const q = queueInfoFor(w.id);
        return {
          ...w,
          deltaCount: (deltasByWs.get(w.id) ?? []).length,
          queuePosition: q.queuePosition,
          isQueueHead: q.isQueueHead,
        };
      });
      return jsonRes(200, {
        data: {
          items,
          chainRev,
          liveRev,
          queueHeadWorkspaceId: headId,
        },
        meta: nextMeta(),
      });
    }

    if (path === '/api/v2/workspaces' && method === 'POST') {
      const effectiveDate = String(body.effectiveDate ?? '2026-10-01');
      const sameDayMax = workspaces
        .filter(w => w.status === 'active' && w.effectiveDate === effectiveDate)
        .reduce((m, w) => Math.max(m, w.sortOrder), 0);
      chainRev += 1;
      const created: WorkspaceRecord = {
        tenantId: 't-1',
        id: `ws-created-${workspaces.length + 1}`,
        name: String(body.name ?? '新建工作空间'),
        effectiveDate,
        sortOrder: typeof body.sortOrder === 'number' ? body.sortOrder : sameDayMax + 1,
        status: 'active',
        description: String(body.description ?? ''),
        publishedLiveRev: null,
        publishedAt: null,
        publishedBySub: null,
        discardedAt: null,
        discardedBySub: null,
        publishReceiptJson: null,
        discardReceiptJson: null,
        chainRev,
        rev: 1,
        createdBySub: 'ops-lead-1',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      workspaces.push(created);
      deltasByWs.set(created.id, []);
      conflictsByWs.set(created.id, []);
      return jsonRes(200, {
        data: {
          item: created,
          chainRev,
          liveRev,
          resolvedAliases: {},
          appliedDeltaCount: 0,
          prunedDeltaCount: 0,
          deltas: [],
        },
        meta: nextMeta({ track: { kind: 'live' }, domains: ['workspaces'], entityIds: [created.id] }),
      });
    }

    const detailMatch = path.match(/^\/api\/v2\/workspaces\/([^/]+)$/);
    if (detailMatch && method === 'GET') {
      const wsId = detailMatch[1];
      const ws = workspaces.find(w => w.id === wsId);
      if (!ws) return jsonRes(404, { code: 'NOT_FOUND', message: 'not found', requestId: 'r', traceId: 't' });
      const q = queueInfoFor(wsId);
      return jsonRes(200, {
        data: {
          item: ws,
          deltas: deltasByWs.get(wsId) ?? [],
          chainRev,
          liveRev,
          queuePosition: q.queuePosition,
          isQueueHead: q.isQueueHead,
        },
        meta: nextMeta(),
      });
    }

    if (detailMatch && method === 'PATCH') {
      const wsId = detailMatch[1];
      const ws = workspaces.find(w => w.id === wsId);
      if (!ws) return jsonRes(404, { code: 'NOT_FOUND', message: 'not found', requestId: 'r', traceId: 't' });
      if (ws.status !== 'active') {
        return jsonRes(409, { code: 'WORKSPACE_READ_ONLY', message: 'workspace is read-only', requestId: 'r', traceId: 't' });
      }
      ws.rev += 1;
      // Clear cross-board invariant if physical_board remediation deltas were pushed
      if (Array.isArray(body.deltas) && body.deltas.length > 0) {
        invariantsByWs.set(wsId, []);
      }
      return jsonRes(200, {
        data: {
          item: ws,
          chainRev,
          liveRev,
          resolvedAliases: {},
          appliedDeltaCount: Array.isArray(body.deltas) ? body.deltas.length : 0,
          prunedDeltaCount: 0,
          deltas: deltasByWs.get(wsId) ?? [],
        },
        meta: nextMeta({ track: { kind: 'workspace', workspaceId: wsId }, domains: ['workspaces'], entityIds: [wsId] }),
      });
    }

    if (path === '/api/v2/workspaces/ws-2/references/unlink' && method === 'POST') {
      referenceCalls.push(body);
      const clone = review.items.find(row => row.placementId === 'p3')!;
      review.items.push({ ...clone, placementId: 'p4', relationKey: 'placement:p4' } as typeof clone);
      review.digest = 'c'.repeat(64);
      return jsonRes(409, { code: 'WORKSPACE_DIGEST_MISMATCH', message: 'review required', requestId: 'r', traceId: 't' });
    }

    if (path === '/api/v2/workspaces/ws-2/references/restore' && method === 'POST') {
      referenceCalls.push(body);
      const ws = workspaces.find(w => w.id === 'ws-2')!;
      ws.rev++;
      review.items = review.items.filter(item => item.routeStopId !== 'visit-A');
      review.digest = 'b'.repeat(64);
      return jsonRes(200, {
        data: { workspaceId: ws.id, workspaceRev: ws.rev, remainingReferenceCount: review.items.length },
        meta: nextMeta({ track: { kind: 'workspace', workspaceId: ws.id }, domains: ['workspaces','lines'], entityIds: [ws.id] }),
      });
    }

    const mpMatch = path.match(/^\/api\/v2\/workspaces\/([^/]+)\/merge-preview$/);
    if (mpMatch && method === 'GET') {
      const wsId = mpMatch[1];
      const ws = workspaces.find(w => w.id === wsId);
      if (!ws) return jsonRes(404, { code: 'NOT_FOUND', message: 'not found', requestId: 'r', traceId: 't' });
      const q = queueInfoFor(wsId);
      const conflicts = conflictsByWs.get(wsId) ?? [];
      const invs = [...(invariantsByWs.get(wsId) ?? [])];
      const referencePreview = options?.removedVisits && wsId === 'ws-2' ? review : undefined;
      for (const item of referencePreview?.items ?? []) {
        invs.push({
          code: 'ORPHAN_ROUTE_STOP_REF', severity: 'error',
          entityType: item.kind === 'hidden' ? 'hidden_route_stops' : 'physical_board',
          entityId: item.physicalBoardId ?? item.stopId, message: 'orphan reference',
          details: { routeStopId: item.routeStopId, placementId: item.placementId, stopId: item.stopId },
        });
      }
      const autoMerged = autoMergedByWs.get(wsId) ?? [];
      const deltas: DeltaMergeStatusItem[] = (deltasByWs.get(wsId) ?? []).map(d => {
        const c = conflicts.find(x => x.deltaId === d.id);
        return {
          deltaId: d.id,
          deltaRev: d.rev,
          atomKind: d.atomKind,
          entityId: d.entityId,
          op: d.op,
          mergeStatus: c
            ? 'conflict'
            : d.conflictState === 'resolved'
              ? 'resolved'
              : 'clean',
          conflictCount: c ? c.fields.length : 0,
          autoMergedCount: 0,
        };
      });
      return jsonRes(200, {
        data: {
          workspace: ws,
          chainRev,
          liveRev,
          isQueueHead: q.isQueueHead,
          queueHeadWorkspaceId: q.queueHeadWorkspaceId,
          parentDigest: `parent-${liveRev}`,
          previewDigest: currentPreviewDigest(wsId),
          deltas,
          autoMergedFields: autoMerged,
          conflicts,
          invariantViolations: invs,
          referencePreview,
          candidateRegions: candidateRegionsByWs.get(wsId) ?? [],
          canPublish: ws.status === 'active' && q.isQueueHead && conflicts.length === 0 && invs.length === 0,
        },
        meta: nextMeta(),
      });
    }

    const impMatch = path.match(/^\/api\/v2\/workspaces\/([^/]+)\/impact-boards$/);
    if (impMatch && method === 'GET') {
      const wsId = impMatch[1];
      const impacted = impactedBoardsByWs.get(wsId) ?? [];
      return jsonRes(200, {
        data: {
          workspaceId: wsId,
          chainRev,
          liveRev,
          previewDigest: currentPreviewDigest(wsId),
          evaluatedBoardCount: impacted.length + 1,
          impactedBoardCount: impacted.length,
          zeroDiffBoardCount: 1,
          impactedBoards: impacted,
          zeroDiffBoards: [
            {
              physicalBoardId: 'board-zero-1',
              stopId: 'stop-nanchan',
              stopName: '南禅寺',
              boardNum: 2,
              boardKind: 'FULL',
              beforeRenderHash: '9999999999999999999999999999999999999999999999999999999999999999',
              afterRenderHash: '9999999999999999999999999999999999999999999999999999999999999999',
              changed: false,
              reason: 'board_render_hash_unchanged',
            },
          ],
          retiredBoards: [],
        },
        meta: nextMeta(),
      });
    }

    const resolveMatch = path.match(/^\/api\/v2\/workspaces\/([^/]+)\/conflicts\/([^/]+)\/resolve$/);
    if (resolveMatch && method === 'POST') {
      const [, wsId, deltaId] = resolveMatch;
      resolveCalls.push({ wsId, deltaId, body });
      const ws = workspaces.find(w => w.id === wsId);
      if (!ws) return jsonRes(404, { code: 'NOT_FOUND', message: 'not found', requestId: 'r', traceId: 't' });
      const prevConflicts = conflictsByWs.get(wsId) ?? [];
      const nextConflicts = prevConflicts.filter(c => c.deltaId !== deltaId);
      conflictsByWs.set(wsId, nextConflicts);
      const dList = deltasByWs.get(wsId) ?? [];
      const d = dList.find(x => x.id === deltaId);
      if (d) {
        d.conflictState = 'resolved';
        d.rev += 1;
      }
      ws.rev += 1;
      digestCounter += 1;
      return jsonRes(200, {
        data: {
          deltaId,
          pruned: false,
          delta: d ?? null,
          workspaceRev: ws.rev,
          remainingConflictCount: nextConflicts.length,
          previewDigest: currentPreviewDigest(wsId),
        },
        meta: nextMeta({
          track: { kind: 'workspace', workspaceId: wsId },
          domains: ['workspaces'],
          entityIds: [wsId, deltaId],
        }),
      });
    }

    const publishMatch = path.match(/^\/api\/v2\/workspaces\/([^/]+)\/publish$/);
    if (publishMatch && method === 'POST') {
      const wsId = publishMatch[1];
      publishCalls.push({ wsId, body });
      const ws = workspaces.find(w => w.id === wsId);
      if (!ws) return jsonRes(404, { code: 'NOT_FOUND', message: 'not found', requestId: 'r', traceId: 't' });
      const q = queueInfoFor(wsId);
      if (!q.isQueueHead) {
        return jsonRes(409, {
          code: 'WORKSPACE_ORDER_BLOCKED',
          message: `Only queue-head workspace ${q.queueHeadWorkspaceId} can be published first`,
          queueHeadWorkspaceId: q.queueHeadWorkspaceId,
          requestId: 'r-ord',
          traceId: 't-ord',
        });
      }
      if (options?.requireStepUp && currentAcr !== 'aal2') {
        return jsonRes(401, {
          code: 'INSUFFICIENT_USER_AUTHENTICATION',
          message: 'aal2 step-up authentication required for publish',
          requestId: 'r-aal2',
          traceId: 't-aal2',
        });
      }
      liveRev += 1;
      chainRev += 1;
      ws.status = 'published';
      ws.publishedLiveRev = liveRev;
      ws.publishedAt = '2026-09-01T00:01:00Z';
      ws.publishedBySub = 'ops-lead-1';
      ws.rev += 1;
      const receipt = {
        publishedLiveRev: liveRev,
        outboxEventType: 'm1.workspace.published',
        appliedDeltaCount: (deltasByWs.get(wsId) ?? []).length,
      };
      ws.publishReceiptJson = receipt;
      return jsonRes(200, {
        data: {
          item: ws,
          publishedLiveRev: liveRev,
          chainRev,
          previewDigest: currentPreviewDigest(wsId),
          receipt,
          outboxEventType: 'm1.workspace.published',
          provisionedRegions: [
            {
              id: 'reg-new-xinhu',
              level: 'street',
              parentId: 'dist-lx',
              adcode: '320213009',
              name: '新湖街道',
              source: 'amap_regeo',
            },
          ],
          reusedRegions: [],
          candidateBoardCount: (impactedBoardsByWs.get(wsId) ?? []).length,
        },
        meta: nextMeta({
          track: { kind: 'live' },
          domains: ['workspaces', 'stops', 'lines', 'regions'],
          entityIds: [wsId],
        }),
      });
    }

    const discardPrevMatch = path.match(/^\/api\/v2\/workspaces\/([^/]+)\/discard-preview$/);
    if (discardPrevMatch && method === 'GET') {
      const wsId = discardPrevMatch[1];
      const ws = workspaces.find(w => w.id === wsId);
      if (!ws) return jsonRes(404, { code: 'NOT_FOUND', message: 'not found', requestId: 'r', traceId: 't' });
      const active = sortedActive();
      const idx = active.findIndex(w => w.id === wsId);
      const downstream = idx >= 0 ? active.slice(idx + 1) : [];
      return jsonRes(200, {
        data: {
          workspaceId: wsId,
          status: ws.status,
          canDiscard: ws.status === 'active',
          chainRev,
          workspaceRev: ws.rev,
          discardPreviewDigest: `disc-prev-${wsId}`,
          downstreamWorkspaces: downstream.map(d => ({
            workspaceId: d.id,
            name: d.name,
            effectiveDate: d.effectiveDate,
            sortOrder: d.sortOrder,
            parentBaselineChanged: true,
            conflictsBeforeCount: 0,
            conflictsAfterCount: 0,
            invariantViolationCount: 0,
            newConflicts: [],
            previewDigest: currentPreviewDigest(d.id),
          })),
          affectedProductionIntents: [{ intentId: 'int-1', physicalBoardId: 'board-101', status: 'pending' }],
          affectedBatches: [],
          historicalDeliveries: [],
          candidateRegionsToDrop: candidateRegionsByWs.get(wsId) ?? [],
        },
        meta: nextMeta(),
      });
    }

    const discardMatch = path.match(/^\/api\/v2\/workspaces\/([^/]+)\/discard$/);
    if (discardMatch && method === 'POST') {
      const wsId = discardMatch[1];
      discardCalls.push({ wsId, body });
      const ws = workspaces.find(w => w.id === wsId);
      if (!ws) return jsonRes(404, { code: 'NOT_FOUND', message: 'not found', requestId: 'r', traceId: 't' });
      if (options?.requireStepUp && currentAcr !== 'aal2') {
        return jsonRes(401, {
          code: 'INSUFFICIENT_USER_AUTHENTICATION',
          message: 'aal2 required for discard',
          requestId: 'r-aal2-d',
          traceId: 't-aal2-d',
        });
      }
      chainRev += 1;
      ws.status = 'discarded';
      ws.discardedAt = '2026-08-25T10:00:00Z';
      ws.discardedBySub = 'ops-lead-1';
      ws.rev += 1;
      const receipt = { reason: String(body.reason ?? ''), voidedIntentCount: 1 };
      ws.discardReceiptJson = receipt;
      return jsonRes(200, {
        data: {
          item: ws,
          chainRev,
          receipt,
          voidedIntentCount: 1,
          cancelledBatchCount: 0,
          invalidatedApprovalIds: [],
          downstreamRecomputed: [],
        },
        meta: nextMeta({
          track: { kind: 'live' },
          domains: ['workspaces'],
          entityIds: [wsId],
        }),
      });
    }

    const reschedPrevMatch = path.match(/^\/api\/v2\/workspaces\/([^/]+)\/reschedule\/preview$/);
    if (reschedPrevMatch && method === 'POST') {
      const wsId = reschedPrevMatch[1];
      const ws = workspaces.find(w => w.id === wsId);
      if (!ws) return jsonRes(404, { code: 'NOT_FOUND', message: 'not found', requestId: 'r', traceId: 't' });
      const targetDate = String(body.effectiveDate ?? ws.effectiveDate);
      const targetSort = typeof body.sortOrder === 'number' ? body.sortOrder : ws.sortOrder;
      const before = sortedActive();
      const after = before
        .map(w => (w.id === wsId ? { ...w, effectiveDate: targetDate, sortOrder: targetSort } : w))
        .sort((a, b) => {
          const d = a.effectiveDate.localeCompare(b.effectiveDate);
          if (d !== 0) return d;
          const s = a.sortOrder - b.sortOrder;
          if (s !== 0) return s;
          return a.id.localeCompare(b.id);
        });
      return jsonRes(200, {
        data: {
          workspaceId: wsId,
          chainRev,
          workspaceRev: ws.rev,
          reschedulePreviewDigest: `resched-${wsId}-${targetDate}-${targetSort}`,
          beforeOrder: before.map((w, i) => ({
            workspaceId: w.id,
            name: w.name,
            effectiveDate: w.effectiveDate,
            sortOrder: w.sortOrder,
            position: i + 1,
          })),
          afterOrder: after.map((w, i) => ({
            workspaceId: w.id,
            name: w.name,
            effectiveDate: w.effectiveDate,
            sortOrder: w.sortOrder,
            position: i + 1,
          })),
          affectedWorkspaces: after
            .filter(w => w.id !== wsId)
            .map(w => ({
              workspaceId: w.id,
              name: w.name,
              effectiveDate: w.effectiveDate,
              sortOrder: w.sortOrder,
              parentBaselineChanged: true,
              conflictsBeforeCount: 0,
              conflictsAfterCount: 0,
              invariantViolationCount: 0,
              newConflicts: [],
              previewDigest: currentPreviewDigest(w.id),
            })),
          prebuiltBoardDrift: [
            {
              workspaceId: wsId,
              intentId: 'intent-pre-1',
              stopId: 'stop-sanyang',
              physicalBoardId: 'board-101',
              status: 'pending',
              previousRenderHash: '1111111111111111111111111111111111111111111111111111111111111111',
              projectedRenderHash: 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
              drifted: true,
            },
          ],
          approvalsToInvalidate: [],
        },
        meta: nextMeta(),
      });
    }

    const reschedMatch = path.match(/^\/api\/v2\/workspaces\/([^/]+)\/reschedule$/);
    if (reschedMatch && method === 'POST') {
      const wsId = reschedMatch[1];
      rescheduleCalls.push({ wsId, body });
      const ws = workspaces.find(w => w.id === wsId);
      if (!ws) return jsonRes(404, { code: 'NOT_FOUND', message: 'not found', requestId: 'r', traceId: 't' });
      if (Number(body.expectedChainRev) !== chainRev) {
        return jsonRes(409, {
          code: 'WORKSPACE_CHAIN_CONFLICT',
          message: 'chainRev mismatch',
          currentChainRev: chainRev,
          requestId: 'r-cc',
          traceId: 't-cc',
        });
      }
      const prevDate = ws.effectiveDate;
      const prevSort = ws.sortOrder;
      ws.effectiveDate = String(body.effectiveDate ?? ws.effectiveDate);
      if (typeof body.sortOrder === 'number') {
        ws.sortOrder = body.sortOrder;
      }
      ws.rev += 1;
      chainRev += 1;
      ws.chainRev = chainRev;
      const queueOrder = sortedActive().map((w, i) => ({
        workspaceId: w.id,
        name: w.name,
        effectiveDate: w.effectiveDate,
        sortOrder: w.sortOrder,
        position: i + 1,
      }));
      return jsonRes(200, {
        data: {
          item: ws,
          previousEffectiveDate: prevDate,
          previousSortOrder: prevSort,
          chainRev,
          queueOrder,
          affectedWorkspaces: [],
          invalidatedApprovalIds: [],
        },
        meta: nextMeta({
          track: { kind: 'live' },
          domains: ['workspaces'],
          entityIds: [wsId],
        }),
      });
    }

    return jsonRes(404, { code: 'NOT_FOUND', message: path, requestId: 'r-404', traceId: 't-404' });
  });

  return {
    fetchMock,
    setAcr: (next: 'aal1' | 'aal2') => {
      currentAcr = next;
    },
    getStepUpCalls: () => stepUpCalls,
    getReferenceCalls: () => referenceCalls,
    getResolveCalls: () => resolveCalls,
    getPublishCalls: () => publishCalls,
    getDiscardCalls: () => discardCalls,
    getRescheduleCalls: () => rescheduleCalls,
  };
}

function removedVisitPreview() {
  const line = { lineId: 'line-1', lineName: 'M402环线', routePatternId: 'pattern-1', patternName: '上行内环' };
  const visible = {
    ...line, kind: 'placement', stopId: 's1', stopName: '科技园枢纽站', routeStopId: 'visit-A',
    seq: 4, pass: 2, stopShelfId: 'shelf-1', shelfNumber: 1,
  };
  return {
    digest: 'a'.repeat(64),
    items: [
      { ...visible, relationKey: 'placement:p1', placementId: 'p1', boardKind: 'SLOTTED', physicalBoardId: 'board-1',
        boardNum: 1, boardSlotId: 'slot-1', slotNum: 1, displayOrder: 1, intentionalClone: false },
      ...[2, 3].map(i => ({
        ...visible, relationKey: 'placement:p' + i, placementId: 'p' + i, boardKind: 'FULL',
        physicalBoardId: 'board-2', boardNum: 2, displayOrder: i - 1, intentionalClone: true,
      })),
      { ...line, kind: 'hidden', stopId: 's2', stopName: '深大北门', seq: 2, pass: 1,
        routeStopId: 'visit-B', relationKey: 'hidden:s2:visit-B', placementId: undefined, physicalBoardId: undefined },
    ],
  };
}

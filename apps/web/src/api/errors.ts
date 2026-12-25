import { BusboxApiError } from '@hbads-busbox/api-client';
import type { AppLocale } from '../i18n/locale';
import type { ShelfSpecReferencingStop } from './m2Types';
import type { SupersededBatchConflict } from './m4Types';

export interface FormattedProblem {
  code: string;
  title: string;
  description: string;
  currentRev?: number;
  referenceItems?: string[];
}

function extractReferenceItems(raw: unknown, locale: AppLocale): string[] {
  if (!raw || typeof raw !== 'object') {
    return [];
  }
  const refs = raw as Record<string, unknown>;
  const items: string[] = [];

  if (Array.isArray(refs.routeStops)) {
    for (const entry of refs.routeStops) {
      if (!entry || typeof entry !== 'object') continue;
      const r = entry as Record<string, unknown>;
      const lineName = typeof r.lineName === 'string' ? r.lineName : null;
      const patternName = typeof r.patternName === 'string' ? r.patternName : null;
      const seq = typeof r.seq === 'number' ? r.seq : null;
      const patId = typeof r.patternId === 'string' ? r.patternId : null;
      if (lineName && patternName) {
        items.push(
          locale === 'en-US'
            ? `Route: ${lineName} · ${patternName}${seq ? ` (stop #${seq})` : ''}`
            : `途经走向：${lineName} · ${patternName}${seq ? `（第 ${seq} 站）` : ''}`,
        );
      } else if (patId) {
        items.push(
          locale === 'en-US'
            ? `Workspace Pattern: ${patId}${seq ? ` (stop #${seq})` : ''}`
            : `工作空间走向：${patId}${seq ? `（第 ${seq} 站）` : ''}`,
        );
      }
    }
  }

  if (Array.isArray(refs.shelves)) {
    for (const entry of refs.shelves) {
      if (!entry || typeof entry !== 'object') continue;
      const s = entry as Record<string, unknown>;
      if (typeof s.boardNum === 'number') {
        items.push(
          locale === 'en-US' ? `Physical Board #${s.boardNum}` : `物理站牌：#${s.boardNum} 号牌`,
        );
      } else if (typeof s.shelfId === 'string') {
        items.push(
          locale === 'en-US' ? `Stop Shelf ${s.shelfId}` : `站架实例：${s.shelfId}`,
        );
      }
    }
  }

  if (Array.isArray(refs.placements)) {
    for (const entry of refs.placements) {
      if (!entry || typeof entry !== 'object') continue;
      const p = entry as Record<string, unknown>;
      const stopName = typeof p.stopName === 'string' && p.stopName.trim() ? p.stopName : null;
      const boardNum = typeof p.boardNum === 'number' ? p.boardNum : null;
      const slotNum = typeof p.slotNum === 'number' ? p.slotNum : null;
      const boardKind = typeof p.boardKind === 'string' ? p.boardKind : null;
      if (stopName || boardNum !== null) {
        const stopPart = stopName ?? (locale === 'en-US' ? 'Stop' : '站点');
        const boardPart = boardNum !== null ? `#${boardNum}` : '';
        const slotPart = slotNum !== null ? (locale === 'en-US' ? ` Slot ${slotNum}` : ` 槽位 ${slotNum}`) : '';
        const kindPart = boardKind === 'SLOTTED' ? (locale === 'en-US' ? ' [Slotted]' : '（分片）') : '';
        items.push(
          locale === 'en-US'
            ? `Sign Placement: ${stopPart} Board ${boardPart}${slotPart}${kindPart}`
            : `站牌排位：${stopPart} ${boardPart} 号牌${slotPart}${kindPart}`,
        );
      }
    }
  }

  if (Array.isArray(refs.hiddenRouteStops)) {
    for (const entry of refs.hiddenRouteStops) {
      if (!entry || typeof entry !== 'object') continue;
      const h = entry as Record<string, unknown>;
      const stopName = typeof h.stopName === 'string' && h.stopName.trim() ? h.stopName : null;
      if (stopName) {
        items.push(
          locale === 'en-US'
            ? `Hidden Stop Entry: ${stopName}`
            : `站牌隐藏停靠：${stopName}`,
        );
      }
    }
  }

  if (Array.isArray(refs.workspaces)) {
    for (const entry of refs.workspaces) {
      if (!entry || typeof entry !== 'object') continue;
      const w = entry as Record<string, unknown>;
      const wsName =
        typeof w.workspaceName === 'string' && w.workspaceName.trim()
          ? w.workspaceName
          : typeof w.workspaceId === 'string'
            ? w.workspaceId
            : null;
      const atomKind = typeof w.atomKind === 'string' ? w.atomKind : null;
      if (wsName) {
        items.push(
          locale === 'en-US'
            ? `Active Workspace: ${wsName}${atomKind ? ` (${atomKind})` : ''}`
            : `活跃工作空间：${wsName}${atomKind ? `（${atomKind}）` : ''}`,
        );
      }
    }
  }

  if (Array.isArray(refs.templateRefs)) {
    for (const entry of refs.templateRefs) {
      if (!entry || typeof entry !== 'object') continue;
      const t = entry as Record<string, unknown>;
      const tplName = typeof t.templateName === 'string' && t.templateName.trim() ? t.templateName : null;
      const nodePath = typeof t.nodePath === 'string' && t.nodePath.trim() ? t.nodePath : null;
      const graphKind = typeof t.graphKind === 'string' ? t.graphKind : null;
      if (tplName) {
        const graphLabel =
          graphKind === 'published'
            ? locale === 'en-US'
              ? 'Published'
              : '已发布'
            : graphKind === 'draft'
              ? locale === 'en-US'
                ? 'Draft'
                : '草稿'
              : '';
        items.push(
          locale === 'en-US'
            ? `Template: ${tplName}${graphLabel ? ` [${graphLabel}]` : ''}${nodePath ? ` (${nodePath})` : ''}`
            : `引用模板：${tplName}${graphLabel ? `（${graphLabel}）` : ''}${nodePath ? ` · ${nodePath}` : ''}`,
        );
      }
    }
  }

  if (Array.isArray(refs.shelfRefs)) {
    for (const entry of refs.shelfRefs) {
      if (!entry || typeof entry !== 'object') continue;
      const s = entry as Record<string, unknown>;
      const specName = typeof s.shelfSpecName === 'string' && s.shelfSpecName.trim() ? s.shelfSpecName : null;
      if (specName) {
        items.push(locale === 'en-US' ? `Shelf Spec: ${specName}` : `站架规格：${specName}`);
      }
    }
  }

  if (Array.isArray(refs.boardSlotRefs)) {
    for (const entry of refs.boardSlotRefs) {
      if (!entry || typeof entry !== 'object') continue;
      const b = entry as Record<string, unknown>;
      const slotId = typeof b.sourceSlotId === 'string' ? b.sourceSlotId : null;
      if (slotId) {
        items.push(locale === 'en-US' ? `Board Slot: ${slotId}` : `站牌插槽：${slotId}`);
      }
    }
  }

  if (Array.isArray(refs.masterDataRefs)) {
    for (const entry of refs.masterDataRefs) {
      if (!entry || typeof entry !== 'object') continue;
      const m = entry as Record<string, unknown>;
      const name = typeof m.entityName === 'string' && m.entityName.trim() ? m.entityName : null;
      if (name) {
        items.push(locale === 'en-US' ? `Master Data: ${name}` : `主数据引用：${name}`);
      }
    }
  }

  // M3 `TEMPLATE_IN_USE` structured references
  if (Array.isArray(refs.shelfSpecs)) {
    for (const entry of refs.shelfSpecs) {
      if (!entry || typeof entry !== 'object') continue;
      const s = entry as Record<string, unknown>;
      const name = typeof s.shelfSpecName === 'string' ? s.shelfSpecName : String(s.shelfSpecId ?? '');
      if (name) {
        items.push(locale === 'en-US' ? `Shelf Spec: ${name}` : `站架规格：${name}`);
      }
    }
  }

  if (Array.isArray(refs.physicalBoards)) {
    for (const entry of refs.physicalBoards) {
      if (!entry || typeof entry !== 'object') continue;
      const b = entry as Record<string, unknown>;
      const num = typeof b.boardNum === 'number' ? `#${b.boardNum}` : String(b.physicalBoardId ?? '');
      items.push(locale === 'en-US' ? `Physical Board: ${num}` : `物理站牌：${num} 号牌`);
    }
  }

  if (Array.isArray(refs.boardSlots)) {
    for (const entry of refs.boardSlots) {
      if (!entry || typeof entry !== 'object') continue;
      const s = entry as Record<string, unknown>;
      const slotId = typeof s.sourceSlotId === 'string' ? s.sourceSlotId : String(s.boardSlotId ?? '');
      items.push(locale === 'en-US' ? `Board Slot: ${slotId}` : `站牌插槽：${slotId}`);
    }
  }

  for (const key of ['parentTemplatesPublished', 'parentTemplatesDraft'] as const) {
    const arr = refs[key];
    if (Array.isArray(arr)) {
      for (const entry of arr) {
        if (!entry || typeof entry !== 'object') continue;
        const p = entry as Record<string, unknown>;
        const tplName = typeof p.templateName === 'string' ? p.templateName : String(p.templateId ?? '');
        const tag =
          key === 'parentTemplatesPublished'
            ? locale === 'en-US'
              ? 'Published Parent'
              : '已发布父模板'
            : locale === 'en-US'
              ? 'Draft Parent'
              : '草稿父模板';
        if (tplName) {
          items.push(`${tag}: ${tplName}`);
        }
      }
    }
  }

  const frozenArr = Array.isArray(refs.frozenSnapshots)
    ? refs.frozenSnapshots
    : Array.isArray(refs.frozenBoardSnapshots)
      ? refs.frozenBoardSnapshots
      : null;
  if (frozenArr && frozenArr.length > 0) {
    items.push(
      locale === 'en-US'
        ? `Frozen Production Snapshots: ${frozenArr.length}`
        : `冻结制版快照：${frozenArr.length} 条`,
    );
  }

  if (Array.isArray(refs.publishedReleases) && refs.publishedReleases.length > 0) {
    items.push(
      locale === 'en-US'
        ? `Published Releases: ${refs.publishedReleases.length}`
        : `已发布不可变版本：${refs.publishedReleases.length} 个`,
    );
  }

  if (Array.isArray(refs.referencingStops)) {
    for (const entry of refs.referencingStops) {
      if (!entry || typeof entry !== 'object') continue;
      const rs = entry as Record<string, unknown>;
      const stopName =
        typeof rs.stopName === 'string' && rs.stopName.trim()
          ? rs.stopName.trim()
          : typeof rs.stopId === 'string'
            ? rs.stopId
            : null;
      const trackKind = typeof rs.trackKind === 'string' ? rs.trackKind : 'live';
      const wsName =
        typeof rs.workspaceName === 'string' && rs.workspaceName.trim()
          ? rs.workspaceName.trim()
          : null;
      if (stopName) {
        const trackPart =
          trackKind === 'workspace'
            ? locale === 'en-US'
              ? ` [Workspace${wsName ? `: ${wsName}` : ''}]`
              : `（工作空间${wsName ? `：${wsName}` : ''}）`
            : locale === 'en-US'
              ? ' [Live]'
              : '（Live 正式库）';
        items.push(
          locale === 'en-US'
            ? `Referencing Stop: ${stopName}${trackPart}`
            : `引用站点：${stopName}${trackPart}`,
        );
      }
    }
  }

  if (Array.isArray(refs.conflicts)) {
    for (const entry of refs.conflicts) {
      if (!entry || typeof entry !== 'object') continue;
      const c = entry as Record<string, unknown>;
      const batchNo =
        typeof c.supersededByBatchNo === 'string' && c.supersededByBatchNo.trim()
          ? c.supersededByBatchNo.trim()
          : typeof c.supersededByBatchId === 'string'
            ? c.supersededByBatchId
            : null;
      const boardId =
        typeof c.physicalBoardId === 'string' && c.physicalBoardId.trim()
          ? c.physicalBoardId.trim()
          : null;
      if (batchNo || boardId) {
        items.push(
          locale === 'en-US'
            ? `Superseded by ${batchNo ?? 'newer batch'}${boardId ? ` (board ${boardId.slice(0, 8)})` : ''}`
            : `已被后续批次 ${batchNo ?? '较新批次'} 取代${boardId ? `（站牌 ${boardId.slice(0, 8)}）` : ''}`,
        );
      }
    }
  }

  return items;
}

function summarizeReferences(raw: unknown, locale: AppLocale): string | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }
  const refs = raw as Record<string, unknown>;
  const parts: string[] = [];

  const structuredItems = extractReferenceItems(raw, locale);
  if (structuredItems.length > 0) {
    parts.push(...structuredItems.slice(0, 6));
    if (structuredItems.length > 6) {
      parts.push(
        locale === 'en-US'
          ? `+${structuredItems.length - 6} more`
          : `等共 ${structuredItems.length} 项引用`,
      );
    }
  }

  if (typeof refs.stopCount === 'number' && refs.stopCount > 0) {
    parts.push(locale === 'en-US' ? `${refs.stopCount} stops` : `${refs.stopCount} 个站点`);
  }
  if (typeof refs.liveStopCount === 'number' && refs.liveStopCount > 0) {
    parts.push(locale === 'en-US' ? `${refs.liveStopCount} live stops` : `${refs.liveStopCount} 个正式站点`);
  }
  if (typeof refs.workspaceStopCount === 'number' && refs.workspaceStopCount > 0) {
    parts.push(
      locale === 'en-US'
        ? `${refs.workspaceStopCount} workspace stops`
        : `${refs.workspaceStopCount} 个工作空间站点`,
    );
  }
  if (typeof refs.lineCount === 'number' && refs.lineCount > 0) {
    parts.push(locale === 'en-US' ? `${refs.lineCount} lines` : `${refs.lineCount} 条线路`);
  }
  if (typeof refs.landmarkCount === 'number' && refs.landmarkCount > 0) {
    parts.push(locale === 'en-US' ? `${refs.landmarkCount} landmarks` : `${refs.landmarkCount} 个地标`);
  }
  if (typeof refs.metroLineCount === 'number' && refs.metroLineCount > 0) {
    parts.push(locale === 'en-US' ? `${refs.metroLineCount} metro lines` : `${refs.metroLineCount} 条地铁线`);
  }
  if (Array.isArray(refs.sampleNames) && refs.sampleNames.length > 0) {
    const names = refs.sampleNames.filter((s): s is string => typeof s === 'string').slice(0, 5);
    if (names.length > 0) {
      parts.push(names.join(locale === 'en-US' ? ', ' : '、'));
    }
  }
  if (Array.isArray(refs.metroLines) && refs.metroLines.length > 0) {
    const names = refs.metroLines
      .map(item => {
        if (typeof item === 'string') return item;
        if (item && typeof item === 'object' && 'name' in item && typeof item.name === 'string') {
          return item.name;
        }
        return null;
      })
      .filter((s): s is string => Boolean(s))
      .slice(0, 5);
    if (names.length > 0) {
      parts.push(names.join(locale === 'en-US' ? ', ' : '、'));
    }
  }

  return parts.length > 0 ? parts.join(locale === 'en-US' ? ' · ' : ' · ') : null;
}

const CODE_TITLES: Readonly<Record<string, Readonly<Record<AppLocale, string>>>> = {
  STOP_IN_USE: {
    'zh-CN': '站点正被引用，无法删除（STOP_IN_USE）',
    'en-US': 'Stop is referenced and cannot be deleted (STOP_IN_USE)',
  },
  LINE_NAME_EXISTS: {
    'zh-CN': '线路名称已存在（LINE_NAME_EXISTS）',
    'en-US': 'Line name already exists (LINE_NAME_EXISTS)',
  },
  LINE_NUMBER_EXISTS: {
    'zh-CN': '内部管理编号已存在（LINE_NUMBER_EXISTS）',
    'en-US': 'Line manage code already exists (LINE_NUMBER_EXISTS)',
  },
  LINE_SUSPENDED: {
    'zh-CN': '整线已停运，常规编辑已锁定（LINE_SUSPENDED）',
    'en-US': 'Line is suspended; editing is read-only until resumed (LINE_SUSPENDED)',
  },
  LINE_IN_USE: {
    'zh-CN': '线路正被站牌排位引用，无法删除（LINE_IN_USE）',
    'en-US': 'Line is referenced by sign placements and cannot be deleted (LINE_IN_USE)',
  },
  PATTERN_IN_USE: {
    'zh-CN': '走向或停靠正被站牌排位引用，无法删除（PATTERN_IN_USE）',
    'en-US': 'Route pattern or stop is referenced by sign placements (PATTERN_IN_USE)',
  },
  LAST_PATTERN_PROTECTED: {
    'zh-CN': '线路至少需保留一条运行走向（LAST_PATTERN_PROTECTED）',
    'en-US': 'A line must retain at least one route pattern (LAST_PATTERN_PROTECTED)',
  },
  STOP_NAME_DIRECTION_EXISTS: {
    'zh-CN': '同站名与方位组合已存在（STOP_NAME_DIRECTION_EXISTS）',
    'en-US': 'Stop name and direction combination already exists (STOP_NAME_DIRECTION_EXISTS)',
  },
  QUOTA_EXCEEDED: {
    'zh-CN': '站点数量已达租户商业权益上限（QUOTA_EXCEEDED）',
    'en-US': 'Tenant stop quota exceeded (QUOTA_EXCEEDED)',
  },
  WORKSPACE_READ_ONLY: {
    'zh-CN': '当前工作空间已处于只读终态（WORKSPACE_READ_ONLY）',
    'en-US': 'Workspace is read-only (WORKSPACE_READ_ONLY)',
  },
  WORKSPACE_ORDER_BLOCKED: {
    'zh-CN': '仅允许发布时间轴队首工作空间（WORKSPACE_ORDER_BLOCKED）',
    'en-US': 'Only the queue-head workspace may be published (WORKSPACE_ORDER_BLOCKED)',
  },
  WORKSPACE_CONFLICT: {
    'zh-CN': '工作空间仍存在未裁决三方冲突（WORKSPACE_CONFLICT）',
    'en-US': 'Workspace still has unresolved 3-way conflicts (WORKSPACE_CONFLICT)',
  },
  WORKSPACE_DIGEST_MISMATCH: {
    'zh-CN': '工作空间预演已变化，请重新核对后确认（WORKSPACE_DIGEST_MISMATCH）',
    'en-US': 'Workspace preview changed. Review the updated details before confirming (WORKSPACE_DIGEST_MISMATCH)',
  },
  WORKSPACE_CHAIN_CONFLICT: {
    'zh-CN': '工作空间队列顺序已变动，请刷新重新预览（WORKSPACE_CHAIN_CONFLICT）',
    'en-US': 'Workspace chain order changed; refresh preview and retry (WORKSPACE_CHAIN_CONFLICT)',
  },
  WORKSPACE_INVARIANT_VIOLATION: {
    'zh-CN': '工作空间存在跨实体不变量异常，阻断发布（WORKSPACE_INVARIANT_VIOLATION）',
    'en-US': 'Workspace failed cross-entity invariant checks (WORKSPACE_INVARIANT_VIOLATION)',
  },
  CANDIDATE_REGION_PERMISSION_REQUIRED: {
    'zh-CN': '在正式库导入或发布时新增区划需具备 busbox.master.write 权限（CANDIDATE_REGION_PERMISSION_REQUIRED）',
    'en-US': 'Provisioning draft candidate regions requires busbox.master.write (CANDIDATE_REGION_PERMISSION_REQUIRED)',
  },
  INSUFFICIENT_USER_AUTHENTICATION: {
    'zh-CN': '高危操作需完成 aal2 阶梯认证（INSUFFICIENT_USER_AUTHENTICATION）',
    'en-US': 'High-risk operation requires aal2 step-up authentication (INSUFFICIENT_USER_AUTHENTICATION)',
  },
  AAL2_REQUIRED: {
    'zh-CN': '高危操作需完成 aal2 阶梯认证（AAL2_REQUIRED）',
    'en-US': 'High-risk operation requires aal2 step-up authentication (AAL2_REQUIRED)',
  },
  STEP_UP_REQUIRED: {
    'zh-CN': '请先完成 MFA 阶梯认证后再重试（STEP_UP_REQUIRED）',
    'en-US': 'Please complete MFA step-up authentication before retrying (STEP_UP_REQUIRED)',
  },
  CONFIG_REV_CONFLICT: {
    'zh-CN': '租户配置版本已由其他会话更新，请刷新后重试（CONFIG_REV_CONFLICT）',
    'en-US': 'Tenant configuration revision changed elsewhere; refresh and retry (CONFIG_REV_CONFLICT)',
  },
  DIRECTION_MODE_MIGRATION_REQUIRED: {
    'zh-CN': '当前租户存在既有站点或活跃空间增量，须先完成方位模式预检与原子迁移（DIRECTION_MODE_MIGRATION_REQUIRED）',
    'en-US': 'Existing stops or active workspace deltas require preflight and atomic direction migration (DIRECTION_MODE_MIGRATION_REQUIRED)',
  },
  DIRECTION_MODE_MIGRATION_CONFLICT: {
    'zh-CN': '方位映射存在同站名方位冲突、无效编码或未裁决工作空间冲突（DIRECTION_MODE_MIGRATION_CONFLICT）',
    'en-US': 'Direction migration blocked by duplicate (name, direction) collisions, invalid mappings, or unresolved workspace conflicts (DIRECTION_MODE_MIGRATION_CONFLICT)',
  },
  DIRECTION_MIGRATION_MAPPING_INCOMPLETE: {
    'zh-CN': '仍有站点方位未指定目标映射，请补全后提交（DIRECTION_MIGRATION_MAPPING_INCOMPLETE）',
    'en-US': 'Some stop directions are missing explicit target mappings; complete all mappings before committing (DIRECTION_MIGRATION_MAPPING_INCOMPLETE)',
  },
  DIRECTION_MODE_PREFLIGHT_STALE: {
    'zh-CN': '预检后站点或活跃工作空间已发生变化，请重新执行预检（DIRECTION_MODE_PREFLIGHT_STALE）',
    'en-US': 'Stops or active workspaces changed since preflight; please re-run preflight (DIRECTION_MODE_PREFLIGHT_STALE)',
  },
  WORKSPACE_CHAIN_STALE: {
    'zh-CN': '活跃工作空间队列链已变动，请重新预检后再提交（WORKSPACE_CHAIN_STALE）',
    'en-US': 'Workspace chain revision is stale; re-run preflight and retry (WORKSPACE_CHAIN_STALE)',
  },
  PDP_DENIED: {
    'zh-CN': '实时策略决策点（AuthZEN PDP）拒绝本次访问（PDP_DENIED）',
    'en-US': 'Real-time Policy Decision Point (AuthZEN PDP) denied this request (PDP_DENIED)',
  },
  IMPORT_PREVIEW_EXPIRED: {
    'zh-CN': '导入预检已超过 15 分钟有效期，请重新预检（IMPORT_PREVIEW_EXPIRED）',
    'en-US': 'Import preview expired (15-min TTL); please preview again (IMPORT_PREVIEW_EXPIRED)',
  },
  IMPORT_PREVIEW_CONSUMED: {
    'zh-CN': '该导入预检单已提交消耗，请勿重复提交（IMPORT_PREVIEW_CONSUMED）',
    'en-US': 'Import preview has already been committed (IMPORT_PREVIEW_CONSUMED)',
  },
  IMPORT_PREVIEW_HAS_ERRORS: {
    'zh-CN': '导入文件存在校验错误，已阻断整批提交（IMPORT_PREVIEW_HAS_ERRORS）',
    'en-US': 'Import preview contains errors; commit blocked (IMPORT_PREVIEW_HAS_ERRORS)',
  },
  IMPORT_DIGEST_MISMATCH: {
    'zh-CN': '轨道、文件或区划结果已变化，请重新预检（IMPORT_DIGEST_MISMATCH）',
    'en-US': 'The track, file or regions have changed. Run the preview again (IMPORT_DIGEST_MISMATCH)',
  },
  CHECKSUM_MISMATCH: {
    'zh-CN': '文件 SHA-256 校验不一致（CHECKSUM_MISMATCH）',
    'en-US': 'File SHA-256 checksum mismatch (CHECKSUM_MISMATCH)',
  },
  PAYLOAD_TOO_LARGE: {
    'zh-CN': '上传文件超出体积上限（PAYLOAD_TOO_LARGE）',
    'en-US': 'Uploaded file exceeds size limit (PAYLOAD_TOO_LARGE)',
  },
  REGION_IN_USE: {
    'zh-CN': '行政区划正被站点引用（REGION_IN_USE）',
    'en-US': 'Region is referenced by stops (REGION_IN_USE)',
  },
  COMPANY_IN_USE: {
    'zh-CN': '公交公司正被线路引用（COMPANY_IN_USE）',
    'en-US': 'Bus company is referenced by lines (COMPANY_IN_USE)',
  },
  LANDMARK_CATEGORY_IN_USE: {
    'zh-CN': '地标类别下仍有地标（LANDMARK_CATEGORY_IN_USE）',
    'en-US': 'Landmark category still has landmarks (LANDMARK_CATEGORY_IN_USE)',
  },
  LANDMARK_CATEGORY_LIMIT_EXCEEDED: {
    'zh-CN': '地标类别已达上限 20 个（LANDMARK_CATEGORY_LIMIT_EXCEEDED）',
    'en-US': 'Maximum of 20 landmark categories reached (LANDMARK_CATEGORY_LIMIT_EXCEEDED)',
  },
  LANDMARK_LINKED_TO_METRO: {
    'zh-CN': '地标已关联地铁站，禁止删除（LANDMARK_LINKED_TO_METRO）',
    'en-US': 'Landmark is linked to a metro station (LANDMARK_LINKED_TO_METRO)',
  },
  CODE_TABLE_IN_USE: {
    'zh-CN': '码表项正在使用中，无法删除（CODE_TABLE_IN_USE）',
    'en-US': 'Code table entry is in use (CODE_TABLE_IN_USE)',
  },
  INVALID_CODE_TABLE_VALUE: {
    'zh-CN': '码表编码格式或取值无效（INVALID_CODE_TABLE_VALUE）',
    'en-US': 'Invalid code table value (INVALID_CODE_TABLE_VALUE)',
  },
  REVISION_CONFLICT: {
    'zh-CN': '数据已被其他会话更新，请刷新后重试（REVISION_CONFLICT）',
    'en-US': 'Record was modified elsewhere; refresh and retry (REVISION_CONFLICT)',
  },
  IDEMPOTENCY_CONFLICT: {
    'zh-CN': '幂等请求冲突（IDEMPOTENCY_CONFLICT）',
    'en-US': 'Idempotency key conflict (IDEMPOTENCY_CONFLICT)',
  },
  STOP_EXPORT_CHANGED: {
    'zh-CN': '导出期间站点或目录已变更，请重新导出',
    'en-US': 'Stops or the directory changed during export. Export again.',
  },
  FORBIDDEN: {
    'zh-CN': '当前账号缺少所需操作权限（FORBIDDEN）',
    'en-US': 'Missing required permission (FORBIDDEN)',
  },
  UNAUTHENTICATED: {
    'zh-CN': '会话已失效，请重新登录（UNAUTHENTICATED）',
    'en-US': 'Session expired; please sign in again (UNAUTHENTICATED)',
  },
  VALIDATION_ERROR: {
    'zh-CN': '表单校验未通过（VALIDATION_ERROR）',
    'en-US': 'Validation failed (VALIDATION_ERROR)',
  },
  RESOURCE_IN_USE: {
    'zh-CN': '资源正被模板或站牌引用，无法物理删除',
    'en-US': 'Resource is referenced and cannot be deleted',
  },
  TEMPLATE_IN_USE: {
    'zh-CN': '模板正被引用，无法物理删除',
    'en-US': 'Template is in use and cannot be deleted',
  },
  SCHEMA_FIELD_MISSING: {
    'zh-CN': '表达式引用了不存在的数据字段',
    'en-US': 'Expression references a missing schema field',
  },
  CEL_SYNTAX_ERROR: {
    'zh-CN': '表达式语法错误',
    'en-US': 'Expression syntax error',
  },
  CYCLIC_TEMPLATE_REF: {
    'zh-CN': '模板引用存在循环依赖',
    'en-US': 'Cyclic template dependency detected',
  },
  TEMPLATE_REV_CONFLICT: {
    'zh-CN': '模板草稿版本已变动，请刷新后重试',
    'en-US': 'Template draft revision changed; refresh and retry',
  },
  DIMENSION_PRECISION_EXCEEDED: {
    'zh-CN': '物理毫米尺寸最多支持 3 位小数',
    'en-US': 'Dimension exceeds 3-decimal millimeter precision',
  },
  FONT_GLYPH_FALLBACK: {
    'zh-CN': '字体存在生僻字缺字或兜底回退',
    'en-US': 'Font glyph fallback or missing glyphs detected',
  },
  SUBTEMPLATE_NOT_FOUND: {
    'zh-CN': '引用的子组件不存在',
    'en-US': 'Referenced subcomponent not found',
  },
  SUBTEMPLATE_UNPUBLISHED: {
    'zh-CN': '引用的子组件尚未发布',
    'en-US': 'Referenced subcomponent has no published release',
  },
  SUBTEMPLATE_ARCHIVED: {
    'zh-CN': '引用的子组件已归档',
    'en-US': 'Referenced subcomponent is archived',
  },
  SUBTEMPLATE_PENDING_ADAPTATION: {
    'zh-CN': '引用的子组件待字段适配',
    'en-US': 'Referenced subcomponent requires schema adaptation',
  },
  DERIVED_CYCLE: {
    'zh-CN': '派生公式存在循环依赖',
    'en-US': 'Derived formulas contain a circular reference',
  },
  DERIVED_SCOPE_VIOLATION: {
    'zh-CN': '派生公式作用域越界',
    'en-US': 'Derived formula accesses out-of-scope data',
  },
  SHELF_SPEC_IN_USE: {
    'zh-CN': '站架规格正被站点引用，无法物理删除（SHELF_SPEC_IN_USE）',
    'en-US': 'Shelf specification is referenced by stops and cannot be deleted (SHELF_SPEC_IN_USE)',
  },
  SHELF_SPEC_NAME_EXISTS: {
    'zh-CN': '站架规格名称已存在（SHELF_SPEC_NAME_EXISTS）',
    'en-US': 'Shelf specification name already exists (SHELF_SPEC_NAME_EXISTS)',
  },
  SHELF_SPEC_DISABLED: {
    'zh-CN': '站架规格已软停用，无法新挂载或切换（SHELF_SPEC_DISABLED）',
    'en-US': 'Shelf specification is disabled and cannot be mounted or applied (SHELF_SPEC_DISABLED)',
  },
  SHELF_LIMIT_EXCEEDED: {
    'zh-CN': '站架、牌面或插槽数量超出结构上限（SHELF_LIMIT_EXCEEDED）',
    'en-US': 'Shelf, board, or slot structural limit exceeded (SHELF_LIMIT_EXCEEDED)',
  },
  PLACEMENT_ID_DUPLICATE: {
    'zh-CN': '存在重复或无效的物理排位 ID（PLACEMENT_ID_DUPLICATE）',
    'en-US': 'Duplicate or invalid physical placement ID (PLACEMENT_ID_DUPLICATE)',
  },
  VISIBLE_HIDDEN_CONFLICT: {
    'zh-CN': '同一走向同时出现在在版排位与隐藏池（VISIBLE_HIDDEN_CONFLICT）',
    'en-US': 'Route stop cannot appear in both visible board placements and hidden pool (VISIBLE_HIDDEN_CONFLICT)',
  },
  HIDDEN_DUPLICATE: {
    'zh-CN': '隐藏池存在重复停靠引用（HIDDEN_DUPLICATE）',
    'en-US': 'Duplicate route stop in hidden pool (HIDDEN_DUPLICATE)',
  },
  NO_PHYSICAL_SHELF_FORBIDDEN: {
    'zh-CN': '无实体架站架禁止关联可见线路排位（NO_PHYSICAL_SHELF_FORBIDDEN）',
    'en-US': 'No-physical-shelf unit cannot hold visible route placements (NO_PHYSICAL_SHELF_FORBIDDEN)',
  },
  SLOT_TYPE_MISMATCH: {
    'zh-CN': '插槽类型不匹配，静态插片槽禁止放入线路（SLOT_TYPE_MISMATCH）',
    'en-US': 'Slot type mismatch: static insert slots cannot host routes (SLOT_TYPE_MISMATCH)',
  },
  SLOT_OCCUPIED: {
    'zh-CN': '目标线路插槽已被占用（SLOT_OCCUPIED）',
    'en-US': 'Target route slot is already occupied (SLOT_OCCUPIED)',
  },
  SIGNAGE_REV_CONFLICT: {
    'zh-CN': '站点排线版本已变动，请刷新最新排线后重试（SIGNAGE_REV_CONFLICT）',
    'en-US': 'Stop signage revision changed elsewhere; refresh latest layout and retry (SIGNAGE_REV_CONFLICT)',
  },
  TEMPLATE_ADAPTATION_PENDING: {
    'zh-CN': '模板处于待字段适配暂停态，禁止新绑定（TEMPLATE_ADAPTATION_PENDING）',
    'en-US': 'Template is paused pending schema adaptation and cannot be newly bound (TEMPLATE_ADAPTATION_PENDING)',
  },
  TEMPLATE_NOT_FOUND: {
    'zh-CN': '引用的 M3 模板不存在（TEMPLATE_NOT_FOUND）',
    'en-US': 'Referenced M3 template does not exist (TEMPLATE_NOT_FOUND)',
  },
  TEMPLATE_ARCHIVED: {
    'zh-CN': '已归档 M3 模板禁止新绑定（TEMPLATE_ARCHIVED）',
    'en-US': 'Archived M3 template cannot be newly bound (TEMPLATE_ARCHIVED)',
  },
  FORCE_WORKSPACE_REQUIRED: {
    'zh-CN': '跨多站批量排线必须先切换至活跃变更工作空间（FORCE_WORKSPACE_REQUIRED）',
    'en-US': 'Multi-stop batch auto-arrange requires an active Change Workspace (FORCE_WORKSPACE_REQUIRED)',
  },
  OVER_CAPACITY: {
    'zh-CN': '在运线路占用超出站牌容量上限（OVER_CAPACITY）',
    'en-US': 'Active running placements exceed board capacity limit (OVER_CAPACITY)',
  },
  BOARD_CAPACITY_EXCEEDED: {
    'zh-CN': '在运线路占用超出站牌容量上限（BOARD_CAPACITY_EXCEEDED）',
    'en-US': 'Active running placements exceed board capacity limit (BOARD_CAPACITY_EXCEEDED)',
  },
  ROUTE_STOP_NOT_FOUND: {
    'zh-CN': '引用的路径停靠已不经过当前站点（ROUTE_STOP_NOT_FOUND）',
    'en-US': 'Referenced route stop no longer passes through this stop (ROUTE_STOP_NOT_FOUND)',
  },
  SUSPENDED_ROUTE_CLONE_FORBIDDEN: {
    'zh-CN': '停运线路禁止克隆，请直接从站牌移除（SUSPENDED_ROUTE_CLONE_FORBIDDEN）',
    'en-US': 'Suspended routes cannot be cloned; remove them directly from boards (SUSPENDED_ROUTE_CLONE_FORBIDDEN)',
  },
  SUSPENDED_ROUTE_HIDE_FORBIDDEN: {
    'zh-CN': '停运线路禁止移入隐藏池，请直接从站牌移除（SUSPENDED_ROUTE_HIDE_FORBIDDEN）',
    'en-US': 'Suspended routes cannot be moved to the hidden pool; remove them directly from boards (SUSPENDED_ROUTE_HIDE_FORBIDDEN)',
  },
  BATCH_ARCHIVED_BLOCKS_ROLLBACK: {
    'zh-CN': '已归档批次禁止直接回滚，请先取消归档后再发起安全回滚（BATCH_ARCHIVED_BLOCKS_ROLLBACK）',
    'en-US': 'Archived batches cannot be rolled back directly; unarchive the batch first (BATCH_ARCHIVED_BLOCKS_ROLLBACK)',
  },
  BATCH_NOT_TERMINAL: {
    'zh-CN': '仅已交付或已回滚的终态批次允许归档或取消归档（BATCH_NOT_TERMINAL）',
    'en-US': 'Only terminal delivered or rolled-back batches can be archived or unarchived (BATCH_NOT_TERMINAL)',
  },
  BATCH_STATUS_INVALID: {
    'zh-CN': '当前批次状态不允许执行该操作（BATCH_STATUS_INVALID）',
    'en-US': 'This action is not permitted in the batch current status (BATCH_STATUS_INVALID)',
  },
  SUPERSEDED_BY_NEWER_BATCH: {
    'zh-CN': '部分物理站牌已被同目标更新批次正式交付取代，安全回滚已拦截（SUPERSEDED_BY_NEWER_BATCH）',
    'en-US': 'Rollback blocked because one or more boards have been superseded by a newer delivered batch (SUPERSEDED_BY_NEWER_BATCH)',
  },
  ROLLBACK_CONFIRM_REQUIRED: {
    'zh-CN': '安全回滚必须填写回滚原因并勾选「尚未交付印刷或张贴」确认（ROLLBACK_CONFIRM_REQUIRED）',
    'en-US': 'Safe rollback requires a non-empty reason and explicit unprinted confirmation (ROLLBACK_CONFIRM_REQUIRED)',
  },
  TARGET_MIX_FORBIDDEN: {
    'zh-CN': '禁止跨制版目标版本混批，请按目标版本分别建批（TARGET_MIX_FORBIDDEN）',
    'en-US': 'Mixing items from different target versions in one batch is forbidden; split batches by target version (TARGET_MIX_FORBIDDEN)',
  },
  MIXED_TARGET_VERSION: {
    'zh-CN': '批次内混有不同目标版本，请拆分后重新前检（MIXED_TARGET_VERSION）',
    'en-US': 'Batch contains items targeting different versions; split by target version before locking (MIXED_TARGET_VERSION)',
  },
  TARGET_REV_CHANGED: {
    'zh-CN': '所选站牌的目标输入修订或画面指纹已漂移，请先刷新草稿输入后再锁批（TARGET_REV_CHANGED）',
    'en-US': 'Target input revision or board render hash drifted; refresh draft inputs before locking (TARGET_REV_CHANGED)',
  },
  TARGET_VOIDED: {
    'zh-CN': '目标版本已作废或物理站牌已撤牌，不可恢复、建批或交付（TARGET_VOIDED）',
    'en-US': 'Target version or production intent is voided and cannot be restored, batched, or delivered (TARGET_VOIDED)',
  },
  PREFLIGHT_HARD_BLOCKED: {
    'zh-CN': '批次存在前检硬阻断项，请修复全部阻断问题后再锁批（PREFLIGHT_HARD_BLOCKED）',
    'en-US': 'Batch failed preflight with hard-blocking issues; resolve all hard blocks before locking (PREFLIGHT_HARD_BLOCKED)',
  },
  ARTIFACT_INCOMPLETE: {
    'zh-CN': '正式交付成品不完整或校验缺失，无法封包或替换（ARTIFACT_INCOMPLETE）',
    'en-US': 'Committed output artifacts are incomplete or missing verification; packaging blocked (ARTIFACT_INCOMPLETE)',
  },
  AUTH_RECHECK_FAILED: {
    'zh-CN': '长批次授权复核失败或权限已被撤销，出图已安全暂停，须原发起人重新授权后显式续跑（AUTH_RECHECK_FAILED）',
    'en-US': 'Authorization recheck failed or access was revoked; batch paused safely and must be resumed by the original initiator (AUTH_RECHECK_FAILED)',
  },
  EMPTY_BATCH: {
    'zh-CN': '批次尚未包含任何物理站牌（EMPTY_BATCH）',
    'en-US': 'Batch contains zero physical boards (EMPTY_BATCH)',
  },
  NO_PRINTABLE_UNITS: {
    'zh-CN': '站牌无可印单元，无法锁批（NO_PRINTABLE_UNITS）',
    'en-US': 'Board evaluated to zero printable units (NO_PRINTABLE_UNITS)',
  },
  TEMPLATE_NOT_READY: {
    'zh-CN': '站牌或插槽模板未就绪（TEMPLATE_NOT_READY）',
    'en-US': 'Board or slot template is not ready for production (TEMPLATE_NOT_READY)',
  },
  DISORDERED_BOARD_NUM: {
    'zh-CN': '站架物理牌号存在跳号（DISORDERED_BOARD_NUM）',
    'en-US': 'Shelf board numbers are not contiguous (DISORDERED_BOARD_NUM)',
  },
  NON_SEQUENTIAL_FULLNESS: {
    'zh-CN': '前序整版未满而后续牌面已排线路（NON_SEQUENTIAL_FULLNESS）',
    'en-US': 'Earlier full board is underfilled while a later board has routes (NON_SEQUENTIAL_FULLNESS)',
  },
  EMPTY_OR_SUSPENDED_BOARD: {
    'zh-CN': '空牌或牌面线路均已停运（EMPTY_OR_SUSPENDED_BOARD）',
    'en-US': 'Board has zero active running routes (EMPTY_OR_SUSPENDED_BOARD)',
  },
};

export function formatDiagnosticCodeLabel(
  code: string | undefined,
  locale: AppLocale,
): string {
  if (!code) {
    return locale === 'en-US' ? 'Validation notice' : '校验提示';
  }
  const known = CODE_TITLES[code];
  if (known) {
    return known[locale];
  }
  return locale === 'en-US' ? 'Validation notice' : '校验提示';
}

export function formatApiProblemMessage(error: unknown, locale: AppLocale): FormattedProblem {
  if (error instanceof BusboxApiError) {
    const code = error.problem.code || 'API_ERROR';
    if (code === 'PRINT_PDFX4_REQUIRED') {
      const en = locale === 'en-US';
      return {
        code,
        title: en ? 'Your plan does not include PDF/X-4' : '当前套餐未开通 PDF/X-4 印刷',
        description: en
          ? 'Available formats are PNG, JPEG and SVG. If PDF/X-4 is required, enable it and try again.'
          : '可选格式为 PNG、JPEG 和 SVG。若必须交付 PDF/X-4，请开通后重试。',
      };
    }
    const known = CODE_TITLES[code];
    const title = known
      ? known[locale]
      : locale === 'en-US'
        ? `Operation failed (${code})`
        : `操作失败（${code}）`;
    const rawRefs =
      error.problem.references ??
      (error.problem.details && typeof error.problem.details === 'object'
        ? (error.problem.details as Record<string, unknown>).references ?? error.problem.details
        : undefined);
    const refSummary = summarizeReferences(rawRefs, locale);
    const referenceItems = extractReferenceItems(rawRefs, locale);
    const baseMsg = error.problem.message || title;
    const description = refSummary
      ? `${baseMsg} (${refSummary})`
      : error.problem.currentRev !== undefined
        ? `${baseMsg} (rev ${error.problem.currentRev})`
        : baseMsg;
    return {
      code,
      title,
      description,
      currentRev: error.problem.currentRev,
      ...(referenceItems.length > 0 ? { referenceItems } : {}),
    };
  }

  const fallbackMsg = error instanceof Error ? error.message : String(error);
  return {
    code: 'UNEXPECTED_ERROR',
    title: locale === 'en-US' ? 'Request failed' : '请求失败',
    description: fallbackMsg,
  };
}

export function isStepUpRequiredError(error: unknown): boolean {
  if (!(error instanceof BusboxApiError)) return false;
  const code = error.problem?.code?.toUpperCase();
  return (
    code === 'INSUFFICIENT_USER_AUTHENTICATION' ||
    code === 'AAL2_REQUIRED' ||
    code === 'STEP_UP_REQUIRED'
  );
}

export function isConfigRevConflictError(error: unknown): boolean {
  if (!(error instanceof BusboxApiError)) return false;
  const code = (error.problem.code || '').toUpperCase();
  return code === 'REVISION_CONFLICT' || code === 'CONFIG_REV_CONFLICT';
}

export function isDirectionPreflightStaleError(error: unknown): boolean {
  if (!(error instanceof BusboxApiError)) return false;
  const code = (error.problem.code || '').toUpperCase();
  return (
    code === 'DIRECTION_MODE_PREFLIGHT_STALE' ||
    code === 'WORKSPACE_CHAIN_STALE' ||
    code === 'WORKSPACE_CHAIN_CONFLICT'
  );
}

export function isPdpDeniedError(error: unknown): boolean {
  if (!(error instanceof BusboxApiError)) return false;
  const code = (error.problem.code || '').toUpperCase();
  return error.status === 403 || code === 'PDP_DENIED' || code === 'FORBIDDEN';
}

export function extractShelfSpecReferencingStops(error: unknown): ShelfSpecReferencingStop[] {
  if (!(error instanceof BusboxApiError)) return [];
  const details =
    error.problem.details && typeof error.problem.details === 'object'
      ? (error.problem.details as Record<string, unknown>)
      : (error.problem as Record<string, unknown>);
  const rawList = Array.isArray(details.referencingStops)
    ? details.referencingStops
    : Array.isArray(details.references)
      ? details.references
      : Array.isArray(error.problem.references)
        ? error.problem.references
        : [];
  const out: ShelfSpecReferencingStop[] = [];
  for (const item of rawList) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    if (typeof rec.stopId !== 'string') continue;
    out.push({
      stopId: rec.stopId,
      stopName: typeof rec.stopName === 'string' && rec.stopName.trim() ? rec.stopName : rec.stopId,
      shelfId: typeof rec.shelfId === 'string' ? rec.shelfId : '',
      trackKind: typeof rec.trackKind === 'string' ? rec.trackKind : 'live',
      workspaceId: typeof rec.workspaceId === 'string' ? rec.workspaceId : null,
      workspaceName: typeof rec.workspaceName === 'string' ? rec.workspaceName : null,
    });
  }
  return out;
}

export function extractSupersededConflicts(error: unknown): SupersededBatchConflict[] {
  if (!(error instanceof BusboxApiError)) return [];
  const details =
    error.problem.details && typeof error.problem.details === 'object'
      ? (error.problem.details as Record<string, unknown>)
      : (error.problem as Record<string, unknown>);
  const rawList = Array.isArray(details.conflicts)
    ? details.conflicts
    : Array.isArray(error.problem.conflicts)
      ? error.problem.conflicts
      : [];
  const out: SupersededBatchConflict[] = [];
  for (const item of rawList) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    out.push({
      physicalBoardId: typeof rec.physicalBoardId === 'string' ? rec.physicalBoardId : undefined,
      supersededByBatchId:
        typeof rec.supersededByBatchId === 'string' ? rec.supersededByBatchId : undefined,
      supersededByBatchNo:
        typeof rec.supersededByBatchNo === 'string' ? rec.supersededByBatchNo : undefined,
      supersededTargetVersionId:
        typeof rec.supersededTargetVersionId === 'string'
          ? rec.supersededTargetVersionId
          : undefined,
      reason: typeof rec.reason === 'string' ? rec.reason : undefined,
    });
  }
  return out;
}

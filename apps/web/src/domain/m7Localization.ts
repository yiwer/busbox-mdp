import type {
  OverviewActionTodo,
  PermissionCatalogItemRecord,
  RoleTemplateProjection,
  SodRuleProjection,
} from '../api/m7Types';
import type { AppLocale } from '../i18n/locale';

type Bilingual = Readonly<{ 'zh-CN': string; 'en-US': string }>;

const HAN_REGEX = /[\u4e00-\u9fff]/;

export function containsHan(text: string): boolean {
  return HAN_REGEX.test(text);
}

export function formatStopQrUrl(template: string, stopId: string, tenantId: string): string {
  const effective = (template || '').trim() || 'https://bus.example.com/s/{stopId}';
  return effective
    .replace(/\{stopId\}/g, encodeURIComponent(stopId))
    .replace(/\{tenantId\}/g, encodeURIComponent(tenantId));
}

export function formatOrientationLabel(
  code: string,
  labels: Record<string, string> | undefined,
  locale: AppLocale,
): string {
  const direct = labels?.[locale];
  if (direct && (locale === 'zh-CN' || !containsHan(direct))) {
    return direct;
  }
  const fallback: Record<string, Bilingual> = {
    east: { 'zh-CN': '东', 'en-US': 'East' },
    west: { 'zh-CN': '西', 'en-US': 'West' },
    south: { 'zh-CN': '南', 'en-US': 'South' },
    north: { 'zh-CN': '北', 'en-US': 'North' },
    none: { 'zh-CN': '无', 'en-US': 'None' },
    depot: { 'zh-CN': '场站', 'en-US': 'Depot' },
  };
  return fallback[code.toLowerCase()]?.[locale] ?? code;
}

const R13_RULE_LABELS: Readonly<Record<string, Bilingual>> = {
  R13_MISSING_COORD: { 'zh-CN': '缺少经纬度坐标', 'en-US': 'Missing Coordinates' },
  R13_MISSING_EN_NAME: { 'zh-CN': '缺少英文站名', 'en-US': 'Missing English Name' },
  R13_MISSING_REGION: { 'zh-CN': '缺少行政区划', 'en-US': 'Missing Region' },
  R13_LONG_HOP: { 'zh-CN': '相邻站距过长', 'en-US': 'Long Inter-Stop Hop' },
  R13_SHORT_ROUTE: { 'zh-CN': '停靠站数过短', 'en-US': 'Short Route Pattern' },
  R13_RHD_DIRECTION_SUSPECT: { 'zh-CN': '右行方向疑似异常', 'en-US': 'Suspect RHD Direction' },
};

export function formatR13RuleLabel(ruleCode: string, locale: AppLocale): string {
  return R13_RULE_LABELS[ruleCode]?.[locale] ?? ruleCode;
}

export function formatOverviewActionTodo(
  item: OverviewActionTodo,
  locale: AppLocale,
): { title: string; detail: string; ctaLabel: string } {
  const isEn = locale === 'en-US';
  switch (item.code) {
    case 'WORKSPACE_UNRESOLVED_CONFLICTS':
      return {
        title: isEn ? 'Unresolved Workspace Conflicts' : '工作空间存在未裁决冲突',
        detail: isEn
          ? `${item.count} unresolved merge conflict(s) block workspace publishing.`
          : `共有 ${item.count} 项三方冲突待裁决，需处理完成后方可发布工作空间。`,
        ctaLabel: isEn ? 'Resolve Conflicts' : '前往裁决',
      };
    case 'M4_EVAL_ANOMALIES_OPEN':
      return {
        title: isEn ? 'Open Board Evaluation Anomalies' : '待核实制版影响异常',
        detail: isEn
          ? `${item.count} board impact evaluation anomaly(ies) require operator review.`
          : `发现 ${item.count} 条牌面求值异常待认领核实。`,
        ctaLabel: isEn ? 'Inspect Queue' : '核实异常',
      };
    case 'M3_TEMPLATES_PENDING_ADAPTATION':
      return {
        title: isEn ? 'Templates Pending Schema Adaptation' : '模板待字段适配（已暂停制版）',
        detail: isEn
          ? `${item.count} template(s) are suspended until adapted to the latest schema.`
          : `有 ${item.count} 套模板因 Schema 变更暂挂，需在工作室适配后恢复制版。`,
        ctaLabel: isEn ? 'Open Templates' : '前往适配',
      };
    case 'M4_PENDING_PRODUCTION_INTENTS':
      return {
        title: isEn ? 'Pending Board Production Intents' : '待制版池存在积压站牌',
        detail: isEn
          ? `${item.count} physical board(s) have visual changes waiting for batching.`
          : `共有 ${item.count} 块发生视觉变化的物理站牌待纳入制版批次。`,
        ctaLabel: isEn ? 'Open Queue' : '去建批次',
      };
    case 'M2_UNARRANGED_STOPS':
      return {
        title: isEn ? 'Stops With Unplaced Running Routes' : '存在待排线路站点',
        detail: isEn
          ? `${item.count} active stop(s) have running route stops not yet placed on signs.`
          : `有 ${item.count} 座在运站点存在尚未上牌或隐藏的运营线路停靠。`,
        ctaLabel: isEn ? 'Arrange Signs' : '去排线',
      };
    case 'M1_R13_QUALITY_FINDINGS':
      return {
        title: isEn ? 'Master Data R13 Quality Findings' : '主数据 R13 体检提醒',
        detail: isEn
          ? `${item.count} non-blocking data quality finding(s) detected across stops and patterns.`
          : `检测到 ${item.count} 处非阻断主数据可补全项（坐标、英文名、区划或站距）。`,
        ctaLabel: isEn ? 'Review Stops' : '前往补全',
      };
    default:
      return {
        title: item.code,
        detail: isEn && containsHan(item.message) ? `${item.count} item(s) pending` : item.message,
        ctaLabel: isEn ? 'Open' : '前往处理',
      };
  }
}

export { formatBatchStatusLabel } from '../api/m4Types';

// ── Permission Catalog & Identity Localization (Zero-Han in en-US) ─────────

const PERMISSION_META_EN: Readonly<Record<string, { name: string; description: string }>> = {
  'busbox.overview.read': {
    name: 'View Operations Overview',
    description: 'View tenant asset summary, action center, and master-data health score.',
  },
  'busbox.stop.read': {
    name: 'View Stops',
    description: 'Search stop ledger, map coordinates, and snapped landmarks.',
  },
  'busbox.stop.write': {
    name: 'Manage Stops',
    description: 'Create, edit, import/export, and delete physical transit stops.',
  },
  'busbox.line.read': {
    name: 'View Lines & Patterns',
    description: 'Inspect transit lines, multi-pattern stop sequences, and route polylines.',
  },
  'busbox.line.write': {
    name: 'Manage Lines & Patterns',
    description: 'Edit lines, ordered pattern stops, independent suspension, and batch paste.',
  },
  'busbox.master.read': {
    name: 'View Master Data',
    description: 'Read code tables, regions, bus companies, landmarks, metro lines, and custom fields.',
  },
  'busbox.master.write': {
    name: 'Manage Master Data',
    description: 'Maintain multilingual code tables, spatial landmarks/metro, and custom field definitions.',
  },
  'busbox.workspace.read': {
    name: 'View Change Workspaces',
    description: 'Inspect stacked timeline, 7-atom net diffs, and projected board impact.',
  },
  'busbox.workspace.write': {
    name: 'Edit Workspaces & Resolve Conflicts',
    description: 'Create workspaces, stage M1/M2 edits, resolve 3-way conflicts, and reschedule.',
  },
  'busbox.workspace.publish': {
    name: 'Publish & Discard Workspaces',
    description: 'Atomically publish queue-head workspaces to Live or discard active workspaces.',
  },
  'busbox.sign.read': {
    name: 'View Sign Layouts',
    description: 'Inspect stop shelves, physical boards, placements, and waiting route pool.',
  },
  'busbox.sign.write': {
    name: 'Arrange Sign Layouts',
    description: 'Drag-and-drop route placements, cross-board clones, auto-arrange, and hidden stops.',
  },
  'busbox.shelf.write': {
    name: 'Manage Shelf Specs',
    description: 'Create, edit, disable, and delete unreferenced physical shelf specifications.',
  },
  'busbox.schema.read': {
    name: 'View Data Schemas',
    description: 'Inspect built-in authoritative and custom StaticSchema contracts.',
  },
  'busbox.schema.write': {
    name: 'Sync & Manage Schemas',
    description: 'Sync M1 custom field projections and create custom StaticSchema contracts.',
  },
  'busbox.template.read': {
    name: 'View Templates, Tokens & Resources',
    description: 'Browse template library, DTCG design tokens, and CAS resource library.',
  },
  'busbox.template.write': {
    name: 'Author Template Drafts & Tokens',
    description: 'Edit DSL 2.1 template drafts, CEL derived variables, and design tokens.',
  },
  'busbox.template.publish': {
    name: 'Publish Immutable Templates',
    description: 'Publish immutable template versions and emit M4 upgrade notices.',
  },
  'busbox.resource.write': {
    name: 'Manage CAS Resources',
    description: 'Upload fonts, images, and pin icons, and atomically replace CAS bytes.',
  },
  'busbox.production.read': {
    name: 'View Production & Deliveries',
    description: 'View pending queue, production batches, visual diffs, and immutable outputs.',
  },
  'busbox.production.write': {
    name: 'Manage Queue & Batch Preflight',
    description: 'Manually queue boards, build batches, ignore soft checks, and lock batches.',
  },
  'busbox.production.deliver': {
    name: 'Execute Production Delivery',
    description: 'Trigger server-side multi-format rendering and freeze immutable OutputRecords.',
  },
  'busbox.production.rollback': {
    name: 'Rollback Production Batches',
    description: 'Safely rollback non-superseded locked or delivered production batches.',
  },
  'busbox.config.write': {
    name: 'Manage Tenant Configuration',
    description: 'Update direction mode, default delivery formats/theme, proof template, and QR URL rule.',
  },
  'busbox.audit.read': {
    name: 'View & Export Dual-Subject Audit',
    description: 'Query immutable dual-subject audit logs, structured diffs, and formula-safe CSV exports.',
  },
  'busbox.agent.use': {
    name: 'Use AI Copilot Agent',
    description: 'Run delegated Agent analysis and approval-gated write proposals within caller scope.',
  },
  'busbox.approval.decide': {
    name: 'Decide Agent Write Approvals',
    description: 'Approve or reject L1/L2 Agent write tickets and manage RunGate governance policies.',
  },
  'busbox.survey.submit': {
    name: 'Mobile Field Survey Submit (Deferred)',
    description: 'Reserved for deferred mobile field survey submission.',
  },
  'busbox.survey.review': {
    name: 'Field Survey Review (Deferred)',
    description: 'Reserved for deferred field survey approval into stop master data.',
  },
  'busbox.survey.stats': {
    name: 'Field Survey Stats (Deferred)',
    description: 'Reserved for deferred field survey team leaderboard and coverage analytics.',
  },
};

const MODULE_LABELS_BY_KEY: Readonly<Record<string, Bilingual>> = {
  m7_overview: { 'zh-CN': 'M7 总览', 'en-US': 'M7 Overview' },
  m1_master: { 'zh-CN': 'M1 主数据', 'en-US': 'M1 Master Data' },
  m1_workspace: { 'zh-CN': 'M1/M2 工作空间', 'en-US': 'M1/M2 Workspaces' },
  m2_signage: { 'zh-CN': 'M2 站牌站架', 'en-US': 'M2 Signage' },
  m3_design: { 'zh-CN': 'M3 模板设计', 'en-US': 'M3 Design Studio' },
  m4_production: { 'zh-CN': 'M4 智能制版', 'en-US': 'M4 Production' },
  m7_governance: { 'zh-CN': 'M7/M8 治理审计', 'en-US': 'M7/M8 Governance' },
  m8_agent: { 'zh-CN': 'M7/M8 治理审计', 'en-US': 'M7/M8 Governance' },
  deferred_survey: { 'zh-CN': '执行·外业踩点（暂挂）', 'en-US': 'Field Survey (Deferred)' },
  M1: { 'zh-CN': 'M1 主数据/空间', 'en-US': 'M1 Master & Workspaces' },
  M2: { 'zh-CN': 'M2 站牌排线', 'en-US': 'M2 Signage' },
  M3: { 'zh-CN': 'M3 模板设计', 'en-US': 'M3 Templates' },
  M4: { 'zh-CN': 'M4 智能制版', 'en-US': 'M4 Production' },
  M7: { 'zh-CN': 'M7 系统治理', 'en-US': 'M7 Governance' },
  M8: { 'zh-CN': 'M8 Agent 治理', 'en-US': 'M8 Agent Governance' },
};

export function formatPermissionModuleLabel(
  moduleKey: string,
  backendModuleName: string | undefined,
  locale: AppLocale,
): string {
  const mapped = MODULE_LABELS_BY_KEY[moduleKey] ?? MODULE_LABELS_BY_KEY[moduleKey.toUpperCase()];
  if (mapped) return mapped[locale];
  if (backendModuleName && (locale === 'zh-CN' || !containsHan(backendModuleName))) {
    return backendModuleName;
  }
  return moduleKey;
}

export function formatPermissionCatalogEntry(
  item: PermissionCatalogItemRecord,
  locale: AppLocale,
): { name: string; description: string; moduleName: string } {
  const moduleName = formatPermissionModuleLabel(item.moduleKey, item.moduleName, locale);
  if (locale === 'en-US') {
    const en = PERMISSION_META_EN[item.key];
    return {
      name: en?.name ?? (!containsHan(item.name) ? item.name : item.key),
      description:
        en?.description ?? (!containsHan(item.description) ? item.description : item.key),
      moduleName,
    };
  }
  return {
    name: item.name,
    description: item.description,
    moduleName,
  };
}

const ROLE_TEMPLATE_EN: Readonly<Record<string, { name: string; description: string }>> = {
  busbox_tenant_admin: {
    name: 'Tenant Administrator',
    description: 'Full tenant governance, configuration, workspace publishing, and audit access.',
  },
  busbox_transit_operator: {
    name: 'Transit Network Operator',
    description: 'Maintains stops, lines, sign layouts, and change workspace edits.',
  },
  busbox_template_designer: {
    name: 'Template Designer',
    description: 'Authors schemas, DSL templates, design tokens, and CAS resources.',
  },
  busbox_production_specialist: {
    name: 'Production Specialist',
    description: 'Manages pending production queue, batches, and official deliveries.',
  },
  busbox_compliance_auditor: {
    name: 'Compliance Auditor',
    description: 'Read-only access to operations overview and dual-subject audit exports.',
  },
};

export function formatRoleTemplate(
  tpl: RoleTemplateProjection,
  locale: AppLocale,
): { name: string; description: string } {
  if (locale === 'en-US') {
    const en = ROLE_TEMPLATE_EN[tpl.templateKey];
    return {
      name: en?.name ?? (!containsHan(tpl.name) ? tpl.name : tpl.templateKey),
      description:
        en?.description ?? (!containsHan(tpl.description) ? tpl.description : tpl.templateKey),
    };
  }
  return { name: tpl.name, description: tpl.description };
}

export function formatSodRule(
  rule: SodRuleProjection,
  locale: AppLocale,
): { name: string; description: string } {
  if (locale === 'en-US') {
    return {
      name: !containsHan(rule.name) ? rule.name : `${rule.leftKey} vs ${rule.rightKey}`,
      description: !containsHan(rule.description)
        ? rule.description
        : `Separation-of-duties guard between ${rule.leftKey} and ${rule.rightKey}.`,
    };
  }
  return { name: rule.name, description: rule.description };
}

const ENTITLEMENT_LABELS: Readonly<Record<string, Bilingual>> = {
  'busbox.feature.agent': {
    'zh-CN': '内置 AI 协同助手 (bb-agent)',
    'en-US': 'Built-in AI Copilot (bb-agent)',
  },
  'busbox.feature.external_mcp': {
    'zh-CN': '外部受控 MCP 接入 (POST /mcp)',
    'en-US': 'External Managed MCP Access (POST /mcp)',
  },
  'busbox.quota.max_stops': {
    'zh-CN': '在运物理站点上限',
    'en-US': 'Maximum Physical Stops Quota',
  },
  'busbox.feature.print_pdfx4': {
    'zh-CN': 'PDF/X-4 印刷输出',
    'en-US': 'PDF/X-4 Print Output',
  },
  'busbox.quota.agent_credits_24h': {
    'zh-CN': '本地助手近 24 小时用量 / 生效上限',
    'en-US': 'Local Assistant · 24h Usage / Effective Limit',
  },
  'busbox.quota.credits_24h': {
    'zh-CN': '旧版 24 小时配额（本地助手未使用）',
    'en-US': 'Legacy 24h Quota (Unused by Local Assistant)',
  },
  'busbox.quota.agent_max_concurrency': {
    'zh-CN': '助手并发运行数',
    'en-US': 'Concurrent Agent Runs',
  },
};

export function formatEntitlementLabel(key: string, locale: AppLocale): string {
  return ENTITLEMENT_LABELS[key]?.[locale] ?? key;
}

export function formatAuditTrackLabel(trackKind: string, locale: AppLocale): string {
  const isEn = locale === 'en-US';
  switch (trackKind.toLowerCase()) {
    case 'live':
      return isEn ? 'Live Production' : 'Live 正式态';
    case 'workspace':
      return isEn ? 'Change Workspace' : '变更工作空间';
    case 'global':
      return isEn ? 'Tenant Global' : '租户全局';
    default:
      return trackKind;
  }
}

export function formatAuditModuleLabel(moduleKey: string, locale: AppLocale): string {
  const norm = moduleKey.trim().toUpperCase();
  return MODULE_LABELS_BY_KEY[norm]?.[locale] ?? MODULE_LABELS_BY_KEY[moduleKey]?.[locale] ?? moduleKey;
}

export function formatQuotaLimits(
  row: import('../api/m7Types').EntitlementProjectionItem,
  locale: AppLocale,
): string {
  const unknown = locale === 'en-US' ? 'unverified' : '未核实';
  const cap = row.limit ?? unknown;
  const soft = row.softLimit;
  const effective = row.effectiveLimit ?? unknown;
  const remaining = row.remaining ?? unknown;
  if (locale === 'en-US') {
    return `Purchased ${cap}${soft == null ? '' : ` · Tenant limit ${soft}`} · Effective ${effective}${row.reserved ? ` · Pending ${row.reserved}` : ''} · Remaining ${remaining}`;
  }
  return `已购上限 ${cap}${soft == null ? '' : ` · 租户设置 ${soft}`} · 生效上限 ${effective}${row.reserved ? ` · 待核额度 ${row.reserved}` : ''} · 剩余 ${remaining}`;
}

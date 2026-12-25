import {
  CONTRACT_BASELINE,
  OPERATION_ROUTES,
  TOOLSET_REGISTRY,
  type ApprovalRequiredPayload,
  type AuthorizationDetailsTemplate,
  type DeferredM6Slot,
  type OperationActionDescriptor,
  type OperationName,
  type PermissionCode,
  type ToolsetId,
  type TrackPolicy,
  type TrackRef,
} from '@hbads-busbox/api-client';
import type { AppLocale } from '../i18n/locale';
import type { BusinessDomain } from '../state/queryKeys';
import type { AuditEventRecord } from './m7Types';

// ── 1. Approval Broker Contracts (`m8_governance`) ───────────────────────────

export type ApprovalRiskLevel = 'L1' | 'L2';
export type ApprovalMode = 'busbox_native' | 'external_ciba_rar';
export type ApprovalSourceChannel = 'busbox_native' | 'external_mcp' | (string & {});

export type ApprovalTicketStatus =
  | 'pending'
  | 'pending_external_ciba'
  | 'approved'
  | 'consumed'
  | 'rejected'
  | 'expired'
  | 'invalidated';

export type ApprovalExecutionStatus =
  | 'pending'
  | 'running'
  | 'succeeded'
  | 'failed'
  | 'skipped';

export interface ApprovalDiffChange {
  label: string;
  field?: string;
  from?: string | null;
  to: string;
  isUnchanged?: boolean;
}

export interface ApprovalCheckItem {
  label: string;
  isPassed: boolean;
  code?: string;
}

export interface ApprovalActHop {
  sub: string;
  kind?: string;
  clientId?: string;
  sponsorSub?: string;
}

export interface AgentApprovalTicket {
  id: string;
  tenantId: string;
  runId?: string | null;
  opName: OperationName | (string & {});
  action: string;
  riskLevel: ApprovalRiskLevel;
  mode: ApprovalMode;
  sourceChannel: ApprovalSourceChannel;
  requestedBySub: string;
  actSub: string | null;
  actChain?: ApprovalActHop[];
  targetTrack: TrackRef;
  targetType: string;
  targetId: string;
  targetLabel?: string;
  title?: string;
  baseRev: number;
  domainDigest: string;
  diffSummary: ApprovalDiffChange[];
  checks?: ApprovalCheckItem[];
  canonicalInput?: Record<string, unknown>;
  requiresAal2: boolean;
  status: ApprovalTicketStatus;
  executionStatus: ApprovalExecutionStatus;
  invalidationReason?: string | null;
  repreparedFromId?: string | null;
  decidedBySub?: string | null;
  decisionReason?: string | null;
  decidedAt?: string | null;
  expiresAt: string;
  previewUrl?: string;
  reviewUrl?: string;
  authorizationDetailsTemplate?: AuthorizationDetailsTemplate;
  executionResult?: Record<string, unknown> | null;
  rev: number;
  createdAt: string;
  updatedAt: string;
}

export interface ApprovalListFilterInput {
  status?: ApprovalTicketStatus | 'all' | '';
  riskLevel?: ApprovalRiskLevel | 'all' | '';
  sourceChannel?: ApprovalSourceChannel | 'all' | '';
  opName?: string;
  q?: string;
  cursor?: string;
  limit?: number;
}

export interface ApprovalListResponse {
  items: AgentApprovalTicket[];
  totalCount: number;
  pendingCount?: number;
  nextCursor?: string | null;
}

export interface DecideApprovalInput {
  decision: 'approve' | 'reject';
  baseRev: number;
  expectedDomainDigest?: string;
  reason?: string;
}

export interface DecideApprovalResult {
  approval: AgentApprovalTicket;
  executed: boolean;
  replayed?: boolean;
  auditEventId?: string;
  executionResult?: Record<string, unknown> | null;
}

export interface ReprepareApprovalInput {
  baseRev: number;
  targetTrack?: TrackRef;
  reason?: string;
}

export interface ReprepareApprovalResult {
  previousApproval: AgentApprovalTicket;
  newApproval: AgentApprovalTicket;
}

// ── 1b. Live `bb-api` Control-Plane Governance Contracts (`#36 m8_governance`) ─

export type ApprovalTicketViewStatus =
  | 'pending'
  | 'pending_external_ciba'
  | 'approved'
  | 'consumed'
  | 'denied'
  | 'expired'
  | 'invalidated';

export interface ApprovalStatusCounts {
  pending: number;
  pendingExternalCiba: number;
  approved: number;
  consumed: number;
  denied: number;
  expired: number;
  invalidated: number;
}

export interface ApprovalDiffFieldChange {
  field: string;
  before?: unknown;
  after?: unknown;
}

export interface ApprovalDiffPreview {
  summary?: string;
  targetTrackKind?: string;
  targetWorkspaceId?: string | null;
  targetEntityId?: string | null;
  baseRev?: number | null;
  currentTargetRev?: number | null;
  beforeSnapshot?: Record<string, unknown> | null;
  proposedBody?: Record<string, unknown> | null;
  fieldChanges?: ApprovalDiffFieldChange[];
  repreparedFromId?: string | null;
  previousDigest?: string | null;
  previousBaseRev?: number | null;
  refreshedBaseRev?: number | null;
  [key: string]: unknown;
}

export interface ApprovalTicketView {
  id: string;
  tenantId: string;
  approvalMode: ApprovalMode;
  sourceChannel: ApprovalSourceChannel;
  opName: OperationName | (string & {});
  action: string;
  riskLevel: ApprovalRiskLevel;
  targetTrackKind: string;
  targetTrack: TrackRef;
  targetWorkspaceId: string | null;
  targetEntityId: string | null;
  baseRev: number | null;
  domainDigest: string;
  canonicalInput: Record<string, unknown>;
  diffPreview: ApprovalDiffPreview | null;
  requestedBySub: string;
  actSub: string | null;
  actChain: unknown;
  runId: string | null;
  status: ApprovalTicketViewStatus;
  isExpired: boolean;
  decidedBySub: string | null;
  approverAcr: string | null;
  decisionReason: string | null;
  invalidationReason: string | null;
  executionStatus: ApprovalExecutionStatus | (string & {});
  externalApprovalGrantId: string | null;
  repreparedFromId: string | null;
  idempotencyKey: string | null;
  executionResult: Record<string, unknown> | null;
  rev: number;
  previewUrl: string;
  reviewUrl: string;
  expiresAt: string;
  decidedAt: string | null;
  consumedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ApprovalTicketListFilter {
  status?: string;
  riskLevel?: ApprovalRiskLevel | 'all' | '';
  approvalMode?: ApprovalMode | 'all' | '';
  sourceChannel?: ApprovalSourceChannel | 'all' | '';
  requestedBySub?: string;
  actSub?: string;
  opName?: string;
  workspaceId?: string;
  runId?: string;
  q?: string;
  limit?: number;
  offset?: number;
}

export interface ApprovalTicketListResponse {
  items: ApprovalTicketView[];
  totalCount: number;
  counts?: ApprovalStatusCounts;
  scope?: 'tenant' | 'self' | (string & {});
  scopedToSelf?: boolean;
  reviewStepUpRequired?: boolean;
}

export interface ApprovalRepreparedFromSummary {
  id: string;
  status: ApprovalTicketViewStatus | (string & {});
  invalidationReason: string | null;
  baseRev: number | null;
  domainDigest: string;
  createdAt: string;
}

export interface ApprovalDetailResponse {
  item: ApprovalTicketView;
  repreparedFrom: ApprovalRepreparedFromSummary | null;
  linkedAuditEvents: AuditEventRecord[];
}

export interface GovernanceDecideApprovalInput {
  decision: 'approve' | 'deny';
  reason?: string;
  baseRev?: number;
  domainDigest?: string;
}

export interface GovernanceDecideApprovalResult {
  item: ApprovalTicketView;
  decision: 'approve' | 'deny' | (string & {});
  idempotentReplay: boolean;
  executionResult: Record<string, unknown> | null;
}

export interface GovernanceReprepareApprovalInput {
  baseRev?: number;
  targetBaseRev?: number;
  targetTrack?: TrackRef;
  body?: Record<string, unknown>;
  reason?: string;
}

export interface GovernanceReprepareApprovalResult {
  previousApproval: ApprovalTicketView;
  item: ApprovalTicketView;
  approvalRequired?: (ApprovalRequiredPayload & Record<string, unknown>) | null;
}

export interface ApprovalReadonlyPreviewResponse {
  approvalId: string;
  status: ApprovalTicketViewStatus | (string & {});
  isExpired: boolean;
  approvalMode: ApprovalMode | (string & {});
  sourceChannel: ApprovalSourceChannel;
  riskLevel: ApprovalRiskLevel;
  opName: string;
  action: string;
  targetTrackKind: string;
  targetTrack: TrackRef;
  targetWorkspaceId: string | null;
  targetEntityId: string | null;
  baseRev: number | null;
  currentTargetRev: number | null;
  targetStateValid: boolean;
  targetInvalidReason: string | null;
  targetRevDrifted: boolean;
  domainDigest: string;
  requestedBySub: string;
  actSub: string | null;
  repreparedFromId: string | null;
  diffPreview: ApprovalDiffPreview | null;
  liveSnapshot: Record<string, unknown> | null;
  canonicalInput: Record<string, unknown>;
  expiresAt: string;
  createdAt: string;
  readOnly: true;
}

export interface AgentTenantPolicyView {
  tenantId: string;
  allowL1WorkspaceAuto: boolean;
  concurrencySoftLimit: number;
  credits24hSoftLimit: number;
  scanOcrMode: ScanOcrMode;
  rev: number;
  updatedBySub: string;
  updatedAt: string;
  l2FrozenApprovalLocked: true;
  forceWorkspaceForBatchWrites: true;
  redactSecretsEnabled: true;
}

export interface OAuthProtectedResourceMetadata {
  resource: string;
  authorization_servers: string[];
  scopes_supported?: string[];
  bearer_methods_supported?: string[];
  resource_documentation?: string;
  [key: string]: unknown;
}

export type McpClientConfigTarget = 'claude' | 'cursor' | 'qoder' | 'generic';

export interface McpJsonRpcRequest {
  jsonrpc: '2.0';
  id: string | number;
  method: string;
  params?: Record<string, unknown>;
}

export interface McpJsonRpcError {
  code: number;
  message: string;
  data?: unknown;
}

export interface McpJsonRpcResponse<TResult = Record<string, unknown>> {
  jsonrpc: '2.0';
  id: string | number | null;
  result?: TResult;
  error?: McpJsonRpcError;
}

export interface McpExtractedApproval {
  approvalId: string;
  riskLevel?: string;
  mode?: string;
  domainDigest?: string;
  baseRev?: number;
  targetTrack?: TrackRef;
  previewUrl?: string;
  reviewUrl?: string;
  authorizationDetailsTemplate?: AuthorizationDetailsTemplate;
}

export interface McpSandboxCallResult<TResult = Record<string, unknown>> {
  httpStatus: number;
  raw: McpJsonRpcResponse<TResult> | Record<string, unknown>;
  approvalRequired: McpExtractedApproval | null;
  isError: boolean;
  errorMessage?: string;
}

// ── 2. Agent Tenant RunGate Policy (`agent_tenant_policies`) ─────────────────

export type ScanOcrMode = 'controlled_vlm' | 'offline_ocr_only';

export interface AgentTenantPolicyRecord {
  tenantId: string;
  allowL1WorkspaceAuto: boolean;
  concurrencySoftLimit: number;
  credits24hSoftLimit: number;
  scanOcrMode: ScanOcrMode;
  /** Server-enforced immutable guardrails (always true, read-only in console) */
  forceWorkspaceForBatchWrites: true;
  requireL2FrozenApproval: true;
  /** Optional projected ceilings & live usage from GenTenantAuth + agent_usage_ledger */
  entitlementMaxConcurrency?: number;
  entitlementCredits24hLimit?: number;
  usedCredits24h?: number;
  activeConcurrency?: number;
  rev: number;
  updatedAt: string;
}

export interface UpdateAgentPolicyInput {
  baseRev: number;
  allowL1WorkspaceAuto?: boolean;
  concurrencySoftLimit?: number;
  credits24hSoftLimit?: number;
  scanOcrMode?: ScanOcrMode;
}

// ── 3. Route Toolsets & Permission Intersection (`bb-ops` 39 / 10–17) ────────

export interface M8ToolsetProfileRecord {
  id: ToolsetId;
  name: string;
  description: string;
  sopSummary: string;
  routePrefixes: readonly string[];
  maxToolCount: number;
  tools: readonly OperationName[];
  activeTools: readonly OperationName[];
  activeToolsCount: number;
}

interface ToolsetMetadataSpec {
  id: ToolsetId;
  name: Record<AppLocale, string>;
  description: Record<AppLocale, string>;
  sopSummary: Record<AppLocale, string>;
}

const TOOLSET_METADATA: Record<ToolsetId, ToolsetMetadataSpec> = {
  M1_MASTER_AND_WORKSPACE: {
    id: 'M1_MASTER_AND_WORKSPACE',
    name: {
      'zh-CN': 'M1 线网主数据与变更工作空间',
      'en-US': 'M1 Transit Master Data & Workspaces',
    },
    description: {
      'zh-CN': '站点/线路/走向台账、基础资料、R13 体检、工作空间三方合入、离线沙箱解析与通用 DataIO。',
      'en-US': 'Stops, lines, patterns, master data, R13 health, workspace 3-way merge, sandbox extraction, and DataIO.',
    },
    sopSummary: {
      'zh-CN': '保留不可变 routeStopId；批量/站序调线强制落入 ChangeWorkspace；先预检再提交。',
      'en-US': 'Preserve immutable routeStopId; force ChangeWorkspace for batch or stop-sequence writes; dry-run preview before commit.',
    },
  },
  M2_M4_SIGNAGE_AND_PRODUCTION: {
    id: 'M2_M4_SIGNAGE_AND_PRODUCTION',
    name: {
      'zh-CN': 'M2 排线编排与 M4 智能制版交付',
      'en-US': 'M2 Signage Layout & M4 Production Delivery',
    },
    description: {
      'zh-CN': '站架规格、排线与自动排线、待制版池、建批前检、锁批/交付/回滚及交付包重放。',
      'en-US': 'Shelf specs, sign layouts, auto-arrange, pending queue, batch preflight, lock/deliver/rollback, and delivery packages.',
    },
    sopSummary: {
      'zh-CN': '遵守排位克隆 3 不变量与复运超容单调减容；锁批/交付/回滚须独立 L2 冻结审批。',
      'en-US': 'Enforce 3 placement invariants and monotonic reduction on over-capacity; lock, deliver, and rollback require separate L2 approvals.',
    },
  },
  M3_DESIGN_STUDIO: {
    id: 'M3_DESIGN_STUDIO',
    name: {
      'zh-CN': 'M3 模板工作室与印刷资产',
      'en-US': 'M3 Template Studio & Print Assets',
    },
    description: {
      'zh-CN': 'StaticSchema 漂移检测、DSL 2.1 RFC 6902 Patch 改图、DTCG 令牌、CAS 资源与依赖影响反查。',
      'en-US': 'StaticSchema drift detection, DSL 2.1 RFC 6902 patching, W3C DTCG tokens, CAS assets, and dependency impact.',
    },
    sopSummary: {
      'zh-CN': '补丁必须携带前置 test /rev 乐观锁；CEL 按码表 code 求值；辅助 M1/M2 工具限定只读。',
      'en-US': 'Require leading test /rev guard on patches; evaluate CEL by code-table code; auxiliary M1/M2 tools stay read-only.',
    },
  },
  M7_M8_GOVERNANCE_AND_AUDIT: {
    id: 'M7_M8_GOVERNANCE_AND_AUDIT',
    name: {
      'zh-CN': 'M7 运营总览与 M8 Agent 治理审计',
      'en-US': 'M7 Operational Overview & M8 Governance Audit',
    },
    description: {
      'zh-CN': '全局总览 KPI、5 项权威租户配置、身份只读投影、双主体审计与 Agent 审批/策略治理。',
      'en-US': 'Operational KPIs, 5 authoritative tenant settings, read-only identity projections, dual-subject audits, and Agent governance.',
    },
    sopSummary: {
      'zh-CN': '严守 M7 五项业务配置与 M8 策略表隔离；审计检索走 PDP；租户配置变更强制 L2 冻结审批。',
      'en-US': 'Isolate M7 tenant settings from M8 RunGate policies; enforce PDP on audit queries; tenant config writes require L2 approval.',
    },
  },
};

type PermissionGate =
  | { mode: 'all'; perms: readonly PermissionCode[] }
  | { mode: 'any'; perms: readonly PermissionCode[] };

const OPERATION_PERMISSION_GATES: Record<OperationName, PermissionGate> = {
  m1_stop: { mode: 'all', perms: ['busbox.stop.read'] },
  m1_line: { mode: 'all', perms: ['busbox.line.read'] },
  m1_route_pattern: { mode: 'all', perms: ['busbox.line.read'] },
  m1_code_table: { mode: 'all', perms: ['busbox.master.read'] },
  m1_region: { mode: 'all', perms: ['busbox.master.read'] },
  m1_bus_company: { mode: 'all', perms: ['busbox.master.read'] },
  m1_landmark: { mode: 'all', perms: ['busbox.master.read'] },
  m1_metro: { mode: 'all', perms: ['busbox.master.read'] },
  m1_custom_field: { mode: 'all', perms: ['busbox.master.read'] },
  m1_health_r13: { mode: 'all', perms: ['busbox.stop.read', 'busbox.line.read'] },
  m1_workspace: { mode: 'all', perms: ['busbox.workspace.read'] },
  m1_workspace_diff: { mode: 'all', perms: ['busbox.workspace.read'] },
  m1_sandbox_extract: { mode: 'any', perms: ['busbox.stop.read', 'busbox.line.read'] },
  m2_shelf_spec: { mode: 'all', perms: ['busbox.sign.read'] },
  m2_stop_shelf: { mode: 'all', perms: ['busbox.sign.read'] },
  m2_board_placement: { mode: 'all', perms: ['busbox.sign.read'] },
  m2_auto_arrange: { mode: 'all', perms: ['busbox.sign.read'] },
  m2_reference_check: { mode: 'all', perms: ['busbox.sign.read'] },
  m3_schema: { mode: 'all', perms: ['busbox.schema.read'] },
  m3_template: { mode: 'all', perms: ['busbox.template.read'] },
  m3_template_patch: { mode: 'all', perms: ['busbox.template.read'] },
  m3_template_preview: { mode: 'all', perms: ['busbox.template.read'] },
  m3_design_token: { mode: 'all', perms: ['busbox.template.read'] },
  m3_cas_resource: { mode: 'all', perms: ['busbox.template.read'] },
  m3_dependency_impact: { mode: 'all', perms: ['busbox.template.read', 'busbox.sign.read'] },
  m4_pending_queue: { mode: 'all', perms: ['busbox.production.read'] },
  m4_batch: { mode: 'all', perms: ['busbox.production.read'] },
  m4_batch_snapshot: { mode: 'all', perms: ['busbox.production.read'] },
  m4_output_record: { mode: 'all', perms: ['busbox.production.read'] },
  m4_delivery_package: { mode: 'all', perms: ['busbox.production.read'] },
  m4_eval_anomaly: { mode: 'all', perms: ['busbox.production.read'] },
  m7_overview: { mode: 'all', perms: ['busbox.overview.read'] },
  m7_tenant_config: { mode: 'all', perms: ['busbox.overview.read'] },
  m7_identity_projection: { mode: 'all', perms: ['busbox.overview.read'] },
  m7_audit_log: { mode: 'all', perms: ['busbox.audit.read'] },
  m8_governance: { mode: 'any', perms: ['busbox.agent.use', 'busbox.approval.decide'] },
  data_import_preview: {
    mode: 'any',
    perms: ['busbox.stop.read', 'busbox.line.read', 'busbox.master.read', 'busbox.sign.read'],
  },
  data_import_commit: {
    mode: 'any',
    perms: ['busbox.stop.write', 'busbox.line.write', 'busbox.master.write', 'busbox.sign.write'],
  },
  data_export: {
    mode: 'any',
    perms: [
      'busbox.stop.read',
      'busbox.line.read',
      'busbox.sign.read',
      'busbox.production.read',
      'busbox.audit.read',
    ],
  },
};

export function resolveToolsetForRoute(pathname: string): ToolsetId {
  const path = pathname.trim() || '/';
  if (path.endsWith('/sign-layout')) {
    return 'M2_M4_SIGNAGE_AND_PRODUCTION';
  }
  if (
    path.startsWith('/stops') ||
    path.startsWith('/lines') ||
    path.startsWith('/workspaces') ||
    path.startsWith('/change-plans') ||
    path.startsWith('/master-data')
  ) {
    return 'M1_MASTER_AND_WORKSPACE';
  }
  if (
    path.startsWith('/signs') ||
    path.startsWith('/shelves') ||
    path.startsWith('/production-queue') ||
    path.startsWith('/batches') ||
    path.startsWith('/deliveries')
  ) {
    return 'M2_M4_SIGNAGE_AND_PRODUCTION';
  }
  if (
    path.startsWith('/templates') ||
    path.startsWith('/studio') ||
    path.startsWith('/schemas') ||
    path.startsWith('/tokens') ||
    path.startsWith('/resources')
  ) {
    return 'M3_DESIGN_STUDIO';
  }
  if (
    path === '/' ||
    path.startsWith('/overview') ||
    path.startsWith('/settings') ||
    path.startsWith('/audit-logs') ||
    path.startsWith('/agent-governance')
  ) {
    return 'M7_M8_GOVERNANCE_AND_AUDIT';
  }
  return 'M1_MASTER_AND_WORKSPACE';
}

export function isOperationAllowedForPermissions(
  opName: OperationName,
  granted: ReadonlySet<string>,
): boolean {
  if (/^m[234]_/.test(opName)) return false;
  if (opName === 'data_export') return ['busbox.stop.read','busbox.line.read','busbox.audit.read'].some(p=>granted.has(p));
  if (opName === 'data_import_commit') return ['busbox.stop.write','busbox.line.write','busbox.master.write'].some(p=>granted.has(p));
  if (opName === 'data_import_preview') return ['busbox.stop.read','busbox.line.read','busbox.master.read'].some(p=>granted.has(p));
  if (opName === 'm1_sandbox_extract' && !granted.has('busbox.agent.use')) return false;
  const gate = OPERATION_PERMISSION_GATES[opName];
  if (!gate) return false;
  if (gate.mode === 'all') {
    return gate.perms.every(p => granted.has(p));
  }
  return gate.perms.some(p => granted.has(p));
}

export function buildToolsetProfile(
  toolsetId: ToolsetId,
  grantedPermissions: readonly string[],
  locale: AppLocale,
): M8ToolsetProfileRecord {
  const reg = TOOLSET_REGISTRY[toolsetId];
  const meta = TOOLSET_METADATA[toolsetId];
  const grantedSet = new Set(grantedPermissions);
  const activeTools = reg.tools.filter(op => isOperationAllowedForPermissions(op, grantedSet));
  return {
    id: toolsetId,
    name: meta.name[locale],
    description: meta.description[locale],
    sopSummary: meta.sopSummary[locale],
    routePrefixes: reg.routePrefixes,
    maxToolCount: reg.count,
    tools: reg.tools,
    activeTools,
    activeToolsCount: activeTools.length,
  };
}

export function buildAllToolsetProfiles(
  grantedPermissions: readonly string[],
  locale: AppLocale,
): M8ToolsetProfileRecord[] {
  const ids: ToolsetId[] = [
    'M1_MASTER_AND_WORKSPACE',
    'M2_M4_SIGNAGE_AND_PRODUCTION',
    'M3_DESIGN_STUDIO',
    'M7_M8_GOVERNANCE_AND_AUDIT',
  ];
  return ids.map(id => buildToolsetProfile(id, grantedPermissions, locale)).filter(profile=>profile.activeToolsCount>0);
}

export const M8_CONTRACT_COUNTS = {
  activeTools: CONTRACT_BASELINE.activeTools,
  domainTools: CONTRACT_BASELINE.domainAggregateTools,
  dataIoTools: CONTRACT_BASELINE.genericDataIoTools,
  mcpToolHardCap: CONTRACT_BASELINE.mcpToolHardCap,
  deferredM6Count: CONTRACT_BASELINE.deferredM6Slots.length,
  activePermissions: CONTRACT_BASELINE.activePermissions,
  deferredPermissions: CONTRACT_BASELINE.deferredPermissions,
  permissionHardCap: CONTRACT_BASELINE.permissionHardCap,
  totalActions: CONTRACT_BASELINE.totalActions,
} as const;

export type CatalogRiskTier = 'L0' | 'L1' | 'L2';

export interface CatalogOperationEntry {
  opName: OperationName;
  moduleKey: string;
  kind: 'domain_aggregate' | 'generic_data_io';
  title: string;
  description: string;
  maxRiskTier: CatalogRiskTier;
  primaryTrackPolicy: TrackPolicy;
  actionCount: number;
  actionNames: readonly string[];
  hasL2Action: boolean;
  hasForceWorkspaceAction: boolean;
  toolsets: readonly ToolsetId[];
  requiredPermissions: readonly PermissionCode[];
  permissionMode: 'all' | 'any';
  grantedToCaller: boolean;
}

export interface DeferredM6OperationEntry {
  slot: DeferredM6Slot;
  title: string;
  description: string;
  plannedRiskTier: CatalogRiskTier;
  status: 'deferred';
}

export interface VerifyProfileToolsReport {
  passed: boolean;
  activeCount: number;
  domainCount: number;
  dataIoCount: number;
  mcpCap: number;
  maxToolsetSize: number;
  maxToolsetLimit: number;
  totalActions: number;
  deferredM6Count: number;
  unregisteredPermissionCount: number;
  m6LeakCount: number;
  toolsetUnionCount: number;
}

const OPERATION_LABELS: Record<OperationName, Record<AppLocale, { title: string; description: string }>> = {
  m1_stop: {
    'zh-CN': { title: '物理站点台账', description: '站点查询、地图视口聚合、对向站查询与站点增删改。' },
    'en-US': { title: 'Physical Stops Ledger', description: 'Stop queries, viewport clustering, opposite-stop lookup, and stop mutations.' },
  },
  m1_line: {
    'zh-CN': { title: '公交线路台账', description: '线路查询、结构化票制维护与整线停运/复运。' },
    'en-US': { title: 'Transit Lines Ledger', description: 'Line queries, structured fare management, and suspend/resume transitions.' },
  },
  m1_route_pattern: {
    'zh-CN': { title: '运行走向与站序', description: '走向维护、站序保存（保留 routeStopId）、批量粘贴、复制区段与反向同步。' },
    'en-US': { title: 'Route Patterns & Sequences', description: 'Pattern editing, immutable routeStopId sequences, paste preview, segment copy, and reverse sync.' },
  },
  m1_code_table: {
    'zh-CN': { title: '受控码表字典', description: '方位、线路类型、票制与站台类型等受控码表维护。' },
    'en-US': { title: 'Controlled Code Tables', description: 'Manage orientation, line type, fare system, and platform code tables.' },
  },
  m1_region: {
    'zh-CN': { title: '三级行政区划', description: '市/区/街道三级树查询与维护。' },
    'en-US': { title: '3-Tier Regions', description: 'City, district, and street hierarchy query and administration.' },
  },
  m1_bus_company: {
    'zh-CN': { title: '公交运营公司', description: '运营公司与车队归属字典维护。' },
    'en-US': { title: 'Transit Operators', description: 'Bus company directory lookup and maintenance.' },
  },
  m1_landmark: {
    'zh-CN': { title: '空间地标与吸附', description: '地标分类、地标坐标与 PostGIS 自动吸附预览。' },
    'en-US': { title: 'Landmarks & Spatial Snap', description: 'Landmark categories, coordinates, and PostGIS snap previews.' },
  },
  m1_metro: {
    'zh-CN': { title: '地铁换乘线网', description: '地铁线路颜色、站点维护与换乘绑定。' },
    'en-US': { title: 'Metro Transfer Network', description: 'Metro line color metadata and station sequence maintenance.' },
  },
  m1_custom_field: {
    'zh-CN': { title: '自定义扩展字段', description: '站点/线路/停靠级动态字段定义与启停。' },
    'en-US': { title: 'Custom Field Definitions', description: 'Dynamic field definitions across stops, lines, and route stops.' },
  },
  m1_health_r13: {
    'zh-CN': { title: 'R13 数据质量体检', description: '全网只读巡检缺失英文名、缺失坐标与缺失区划等问题。' },
    'en-US': { title: 'R13 Health Diagnostics', description: 'Read-only network scan for missing English names, coordinates, and regions.' },
  },
  m1_workspace: {
    'zh-CN': { title: '变更工作空间生命周期', description: '工作空间新建、排期重排、冲突裁决、原子发布与废弃。' },
    'en-US': { title: 'Change Workspace Lifecycle', description: 'Create, reschedule, resolve conflicts, publish, and discard workspaces.' },
  },
  m1_workspace_diff: {
    'zh-CN': { title: '工作空间三方差异预检', description: '三方合入差异、受影响站牌反查与废弃/排期预检。' },
    'en-US': { title: 'Workspace 3-Way Diff Preview', description: '3-way merge previews, impacted board lookups, and reschedule previews.' },
  },
  m1_sandbox_extract: {
    'zh-CN': { title: '无网沙箱文件解析', description: '隔离沙箱解析脏 Excel/CSV、原生 PDF 与双阶段扫描公文。' },
    'en-US': { title: 'Isolated Sandbox Extraction', description: 'Network-isolated extraction of spreadsheets, native PDFs, and scanned documents.' },
  },
  m2_shelf_spec: {
    'zh-CN': { title: '站架规格库', description: '物理站架与牌面插槽结构规格定义。' },
    'en-US': { title: 'Shelf Specifications', description: 'Physical shelf and board slot geometry specifications.' },
  },
  m2_stop_shelf: {
    'zh-CN': { title: '站点站架挂载', description: '站点挂载站架、属性编辑、切换规格与拆除。' },
    'en-US': { title: 'Stop Shelf Mounting', description: 'Mount, update, switch spec, and remove shelves on physical stops.' },
  },
  m2_board_placement: {
    'zh-CN': { title: '站牌排线与克隆', description: '站牌台账、站点排线保存、排位克隆与隐藏池切换。' },
    'en-US': { title: 'Board Placements & Clones', description: 'Board ledger, layout save, placement cloning, and hidden pool toggles.' },
  },
  m2_auto_arrange: {
    'zh-CN': { title: '批量智能排线', description: '单站或多站智能排线预演与提交（多站强制工作空间）。' },
    'en-US': { title: 'Batch Auto-Arrange', description: 'Preview and commit automated signage layouts (multi-stop forces workspace).' },
  },
  m2_reference_check: {
    'zh-CN': { title: '排位引用保护检查', description: '删除或停用前反查 M2 站牌引用影响。' },
    'en-US': { title: 'Signage Reference Guard', description: 'Read-only check of M2 signage references before destructive edits.' },
  },
  m3_schema: {
    'zh-CN': { title: 'StaticSchema 数据定义', description: '数据结构定义、漂移检测、发布同步与破坏性字段预检迁移。' },
    'en-US': { title: 'StaticSchema Definitions', description: 'Schema definitions, drift detection, sync publishing, and field migration.' },
  },
  m3_template: {
    'zh-CN': { title: '模板库与不可变发布', description: 'DSL 2.1 模板建档、克隆、归档、发布不可变版本与字段适配。' },
    'en-US': { title: 'Templates & Immutable Releases', description: 'DSL 2.1 template authoring, cloning, archiving, publishing, and adaptation.' },
  },
  m3_template_patch: {
    'zh-CN': { title: 'DSL 原子补丁校验与提交', description: 'RFC 6902 JSON Patch 校验与带前置 test /rev 的原子写入。' },
    'en-US': { title: 'DSL RFC 6902 Patching', description: 'Validate and apply RFC 6902 patches with leading test /rev locks.' },
  },
  m3_template_preview: {
    'zh-CN': { title: '模板样例渲染与 CEL 求值', description: '预览数据源枚举、样例渲染、节点诊断与 CEL 表达式求值。' },
    'en-US': { title: 'Template Preview & CEL Eval', description: 'Sample source listing, preview rendering, node diagnosis, and CEL evaluation.' },
  },
  m3_design_token: {
    'zh-CN': { title: 'W3C DTCG 设计令牌', description: '印刷色彩与排版令牌集维护及激活印刷主题。' },
    'en-US': { title: 'W3C DTCG Design Tokens', description: 'Maintain print token sets and activate the tenant print theme.' },
  },
  m3_cas_resource: {
    'zh-CN': { title: 'CAS 印刷资产库', description: '图片/字体/标牌图标上传提交、生僻字缺字探测与引用反查。' },
    'en-US': { title: 'CAS Print Assets', description: 'Content-addressed images, fonts, glyph probes, and asset reference checks.' },
  },
  m3_dependency_impact: {
    'zh-CN': { title: '模板依赖影响反查', description: '追踪模板或子组件变更波及的站牌范围。' },
    'en-US': { title: 'Template Dependency Impact', description: 'Trace signage boards impacted by template or subcomponent changes.' },
  },
  m4_pending_queue: {
    'zh-CN': { title: '待制版池', description: '待制版站牌列表、手工加池、忽略/恢复与接受模板升级。' },
    'en-US': { title: 'Production Pending Queue', description: 'Pending signage intents, manual add, ignore/restore, and template upgrade decisions.' },
  },
  m4_batch: {
    'zh-CN': { title: '制版批次全生命周期', description: '建批、前检、锁批、出图暂停/续跑、正式交付、安全回滚与归档。' },
    'en-US': { title: 'Production Batch Lifecycle', description: 'Create, preflight, lock, pause/resume, deliver, safe rollback, and archive batches.' },
  },
  m4_batch_snapshot: {
    'zh-CN': { title: '锁批冻结快照查阅', description: '查阅冻结的批次输入快照与单槽位渲染输入明细。' },
    'en-US': { title: 'Frozen Batch Snapshots', description: 'Inspect immutable locked batch snapshots and per-slot render inputs.' },
  },
  m4_output_record: {
    'zh-CN': { title: '成品档案与确定性重放', description: '查询成品档案、签发短期下载链接与确定性字节校验重放。' },
    'en-US': { title: 'Output Records & Replay', description: 'Inspect archived artifacts, sign download URLs, and verify deterministic replay.' },
  },
  m4_delivery_package: {
    'zh-CN': { title: '交付封包与退回补发', description: '发包归档、登记印刷退回与签发替换补发包。' },
    'en-US': { title: 'Delivery Packages & Reissue', description: 'Issue delivery archives, register print rejections, and reissue replacements.' },
  },
  m4_eval_anomaly: {
    'zh-CN': { title: '纯数据求值异常单', description: '查看、认领并重算待制版求值异常。' },
    'en-US': { title: 'Evaluation Anomaly Queue', description: 'Inspect, claim, and recompute deterministic evaluation anomalies.' },
  },
  m7_overview: {
    'zh-CN': { title: 'M7 运营总览聚合', description: '实时汇总线网、排线、制版、工作空间、体检与审计指标。' },
    'en-US': { title: 'M7 Operational Overview', description: 'Aggregated KPIs across network, signage, production, workspaces, and audits.' },
  },
  m7_tenant_config: {
    'zh-CN': { title: 'M7 租户五项权威配置', description: '读取/更新租户 5 项全局策略及方位模式原子预检迁移（L2*）。' },
    'en-US': { title: 'M7 Authoritative Tenant Config', description: 'Read/update the 5 core tenant settings and atomic direction-mode migration (L2*).' },
  },
  m7_identity_projection: {
    'zh-CN': { title: 'GenTenantAuth 身份只读投影', description: '只读投影租户成员、27+3 权限目录、商业权益配额与托管智能体。' },
    'en-US': { title: 'Read-Only Identity Projection', description: 'Read-only projection of members, 27+3 permissions, entitlements, and tenant_agents.' },
  },
  m7_audit_log: {
    'zh-CN': { title: '双主体不可变审计日志', description: '受 AuthZEN PDP 保护的双主体审计查询、详情检视与安全 CSV 导出。' },
    'en-US': { title: 'Dual-Subject Audit Ledger', description: 'AuthZEN PDP-guarded audit queries, detail inspection, and safe CSV export.' },
  },
  m8_governance: {
    'zh-CN': { title: 'M8 Agent 审批、策略与评测', description: '审批中心查询/裁决/重办、RunGate 策略维护与离线评测记录查询。' },
    'en-US': { title: 'M8 Approvals, Policy & Evals', description: 'Approval queries/decisions/reprepare, RunGate policy updates, and eval runs.' },
  },
  data_import_preview: {
    'zh-CN': { title: '通用 DataIO 导入预检', description: '校验暂存表结构并签发绑定文件摘要的 previewId。' },
    'en-US': { title: 'Generic DataIO Import Preview', description: 'Validate staged import files and issue digest-bound preview IDs.' },
  },
  data_import_commit: {
    'zh-CN': { title: '通用 DataIO 事务提交', description: '单事务落库已预检导入（≥2 行或站序导入强制工作空间）。' },
    'en-US': { title: 'Generic DataIO Import Commit', description: 'Commit verified previews atomically (ForceWorkspace for >=2 rows or patterns).' },
  },
  data_export: {
    'zh-CN': { title: '通用 DataIO 安全导出', description: '导出站点/线路/站牌/成品/审计 CSV 或 XLSX 至私有 CAS。' },
    'en-US': { title: 'Generic DataIO Export', description: 'Export stops, lines, boards, outputs, or audit logs to private CAS.' },
  },
};

const DEFERRED_M6_META: Record<
  DeferredM6Slot,
  { plannedRiskTier: CatalogRiskTier; copy: Record<AppLocale, { title: string; description: string }> }
> = {
  m6_quickprint_session: {
    plannedRiskTier: 'L1',
    copy: {
      'zh-CN': { title: 'QuickPrint 快打会话（暂挂）', description: '预留 M6 临时线路快打会话槽位，当前未注册至活跃 MCP 目录。' },
      'en-US': { title: 'QuickPrint Session (Deferred)', description: 'Reserved M6 ad-hoc quickprint session slot; excluded from active MCP catalog.' },
    },
  },
  m6_quickprint_preset: {
    plannedRiskTier: 'L1',
    copy: {
      'zh-CN': { title: 'QuickPrint 预设模板（暂挂）', description: '预留 M6 快打版式预设槽位，按 ADR-0008 暂挂。' },
      'en-US': { title: 'QuickPrint Preset (Deferred)', description: 'Reserved M6 quickprint layout preset slot deferred under ADR-0008.' },
    },
  },
  m6_proof_sheet: {
    plannedRiskTier: 'L0',
    copy: {
      'zh-CN': { title: '核稿大图拼版（暂挂）', description: '预留 M6 全线核稿大图拼版生成槽位，不计入 39/128 活跃配额。' },
      'en-US': { title: 'Proof Sheet Generator (Deferred)', description: 'Reserved M6 line proof sheet slot excluded from the 39/128 active quota.' },
    },
  },
  m6_quickprint_export: {
    plannedRiskTier: 'L2',
    copy: {
      'zh-CN': { title: 'QuickPrint 成品导出（暂挂）', description: '预留 M6 快打导出槽位，未在 /mcp 或 AgentProfile 中暴露。' },
      'en-US': { title: 'QuickPrint Export (Deferred)', description: 'Reserved M6 quickprint export slot; never exposed on /mcp or AgentProfile.' },
    },
  },
};

export function isAuxiliaryReadonlyTool(toolsetId: ToolsetId, opName: OperationName): boolean {
  switch (toolsetId) {
    case 'M1_MASTER_AND_WORKSPACE':
      return opName === 'm2_reference_check';
    case 'M2_M4_SIGNAGE_AND_PRODUCTION':
      return (
        opName === 'm1_stop' ||
        opName === 'm1_line' ||
        opName === 'm1_workspace_diff' ||
        opName === 'm3_template_preview'
      );
    case 'M3_DESIGN_STUDIO':
      return (
        opName === 'm1_stop' ||
        opName === 'm1_line' ||
        opName === 'm1_custom_field' ||
        opName === 'm1_code_table' ||
        opName === 'm2_board_placement'
      );
    case 'M7_M8_GOVERNANCE_AND_AUDIT':
      return (
        opName === 'm1_workspace' ||
        opName === 'm1_health_r13' ||
        opName === 'm4_batch' ||
        opName === 'm4_output_record'
      );
  }
}

function moduleKeyForOp(opName: OperationName): string {
  if (opName.startsWith('m1_')) return 'M1';
  if (opName.startsWith('m2_')) return 'M2';
  if (opName.startsWith('m3_')) return 'M3';
  if (opName.startsWith('m4_')) return 'M4';
  if (opName.startsWith('m7_')) return 'M7';
  if (opName.startsWith('m8_')) return 'M8';
  return 'DataIO';
}

function computePrimaryTrackPolicy(actions: readonly OperationActionDescriptor[]): TrackPolicy {
  if (actions.some(a => a.trackPolicy === 'force_workspace')) return 'force_workspace';
  if (actions.some(a => a.trackPolicy === 'follow_track')) return 'follow_track';
  if (actions.some(a => a.trackPolicy === 'template_draft')) return 'template_draft';
  if (actions.some(a => a.trackPolicy === 'batch_draft')) return 'batch_draft';
  if (actions.some(a => a.trackPolicy === 'tenant_global')) return 'tenant_global';
  return 'read_track';
}

export function buildActiveOperationCatalog(
  grantedPermissions: readonly string[],
  locale: AppLocale,
): CatalogOperationEntry[] {
  const grantedSet = new Set(grantedPermissions);
  const toolsetEntries = Object.values(TOOLSET_REGISTRY);
  const opNames = Object.keys(OPERATION_ROUTES) as OperationName[];

  return opNames.map(opName => {
    const actionsMap = OPERATION_ROUTES[opName];
    const actions = Object.values(actionsMap);
    const hasL2Action = actions.some(a => a.riskLevel === 'L2*');
    const hasL1Action = actions.some(
      a => a.riskLevel === 'L1' || a.riskLevel === 'L1_WS_EXEMPTABLE',
    );
    const maxRiskTier: CatalogRiskTier = hasL2Action ? 'L2' : hasL1Action ? 'L1' : 'L0';
    const hasForceWorkspaceAction = actions.some(a => a.trackPolicy === 'force_workspace');
    const toolsets = toolsetEntries
      .filter(ts => ts.tools.includes(opName))
      .map(ts => ts.id);
    const gate = OPERATION_PERMISSION_GATES[opName];
    const localized = OPERATION_LABELS[opName]?.[locale] ?? {
      title: opName,
      description: actions[0]?.summary ?? opName,
    };

    return {
      opName,
      moduleKey: moduleKeyForOp(opName),
      kind: opName.startsWith('data_') ? 'generic_data_io' : 'domain_aggregate',
      title: localized.title,
      description: localized.description,
      maxRiskTier,
      primaryTrackPolicy: computePrimaryTrackPolicy(actions),
      actionCount: actions.length,
      actionNames: actions.map(a => a.name),
      hasL2Action,
      hasForceWorkspaceAction,
      toolsets,
      requiredPermissions: gate?.perms ?? [],
      permissionMode: gate?.mode ?? 'all',
      grantedToCaller: isOperationAllowedForPermissions(opName, grantedSet),
    };
  });
}

export function buildDeferredM6Catalog(locale: AppLocale): DeferredM6OperationEntry[] {
  return CONTRACT_BASELINE.deferredM6Slots.map(slot => ({
    slot,
    title: DEFERRED_M6_META[slot].copy[locale].title,
    description: DEFERRED_M6_META[slot].copy[locale].description,
    plannedRiskTier: DEFERRED_M6_META[slot].plannedRiskTier,
    status: 'deferred',
  }));
}

export function computeVerifyProfileToolsReport(): VerifyProfileToolsReport {
  const activeOps = Object.keys(OPERATION_ROUTES) as OperationName[];
  const deferredSet = new Set<string>(CONTRACT_BASELINE.deferredM6Slots);
  const toolsetList = Object.values(TOOLSET_REGISTRY);
  const unionSet = new Set<string>();
  let maxToolsetSize = 0;
  let m6LeakCount = 0;

  for (const op of activeOps) {
    if (deferredSet.has(op) || op.startsWith('m6_') || op.startsWith('m5_')) {
      m6LeakCount += 1;
    }
  }
  for (const ts of toolsetList) {
    if (ts.tools.length > maxToolsetSize) {
      maxToolsetSize = ts.tools.length;
    }
    for (const tool of ts.tools) {
      unionSet.add(tool);
      if (deferredSet.has(tool) || tool.startsWith('m6_') || tool.startsWith('m5_')) {
        m6LeakCount += 1;
      }
    }
  }

  let unregisteredPermissionCount = 0;
  let totalActions = 0;
  for (const op of activeOps) {
    if (!OPERATION_PERMISSION_GATES[op]) {
      unregisteredPermissionCount += 1;
    }
    totalActions += Object.keys(OPERATION_ROUTES[op]).length;
  }

  const domainCount = activeOps.filter(op => !op.startsWith('data_')).length;
  const dataIoCount = activeOps.filter(op => op.startsWith('data_')).length;
  const maxToolsetLimit = 17;
  const passed =
    activeOps.length === CONTRACT_BASELINE.activeTools &&
    activeOps.length <= CONTRACT_BASELINE.mcpToolHardCap &&
    unionSet.size === CONTRACT_BASELINE.activeTools &&
    maxToolsetSize <= maxToolsetLimit &&
    unregisteredPermissionCount === 0 &&
    m6LeakCount === 0;

  return {
    passed,
    activeCount: activeOps.length,
    domainCount,
    dataIoCount,
    mcpCap: CONTRACT_BASELINE.mcpToolHardCap,
    maxToolsetSize,
    maxToolsetLimit,
    totalActions,
    deferredM6Count: CONTRACT_BASELINE.deferredM6Slots.length,
    unregisteredPermissionCount,
    m6LeakCount,
    toolsetUnionCount: unionSet.size,
  };
}

export function buildExternalMcpClientConfig(
  target: McpClientConfigTarget,
  mcpUrl: string,
  metadata?: OAuthProtectedResourceMetadata | null,
): string {
  const discoveryUrl = `${mcpUrl.replace(/\/mcp\/?$/, '')}/.well-known/oauth-protected-resource`;
  const authServer = metadata?.authorization_servers?.[0];

  if (target === 'claude') {
    return JSON.stringify(
      {
        mcpServers: {
          busbox: {
            type: 'streamable-http',
            url: mcpUrl,
            oauth: {
              protectedResourceMetadata: discoveryUrl,
              ...(authServer ? { authorizationServer: authServer } : {}),
            },
            headers: {
              Authorization: 'Bearer ${BUSBOX_MCP_ACCESS_TOKEN}',
            },
          },
        },
      },
      null,
      2,
    );
  }

  if (target === 'cursor') {
    return JSON.stringify(
      {
        mcpServers: {
          busbox: {
            transport: 'streamable-http',
            url: mcpUrl,
            headers: {
              Authorization: 'Bearer ${env:BUSBOX_MCP_ACCESS_TOKEN}',
            },
          },
        },
      },
      null,
      2,
    );
  }

  if (target === 'qoder') {
    return JSON.stringify(
      {
        mcpServers: {
          busbox: {
            type: 'http',
            url: mcpUrl,
            oauthProtectedResource: discoveryUrl,
            headers: {
              Authorization: 'Bearer ${BUSBOX_MCP_ACCESS_TOKEN}',
            },
          },
        },
      },
      null,
      2,
    );
  }

  return JSON.stringify(
    {
      endpoint: mcpUrl,
      transport: 'streamable-http',
      protocol: 'JSON-RPC 2.0 (MCP 2025-03-26)',
      oauthProtectedResourceMetadata: discoveryUrl,
      ...(authServer ? { authorizationServer: authServer } : {}),
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
        Authorization: 'Bearer ${BUSBOX_MCP_ACCESS_TOKEN}',
      },
    },
    null,
    2,
  );
}

/**
 * Infers affected TanStack Query business domains from an approval ticket's `opName`
 * so targeted invalidation refreshes affected views without any blanket cache wipe.
 */
export function inferBusinessDomainsForOp(opName: string): BusinessDomain[] {
  if (opName === 'm7_tenant_config') return ['settings', 'overview', 'audit_logs'];
  if (opName === 'm8_governance') return ['agent_approvals', 'agent_policy', 'audit_logs'];
  if (opName === 'm1_stop') return ['stops', 'overview'];
  if (opName === 'm1_line' || opName === 'm1_route_pattern') return ['lines', 'patterns', 'overview'];
  if (opName === 'm1_workspace' || opName === 'm1_workspace_diff') {
    return ['workspaces', 'stops', 'lines', 'overview'];
  }
  if (opName === 'm1_region') return ['regions'];
  if (opName === 'm1_landmark') return ['landmarks'];
  if (opName === 'm1_metro') return ['metro_lines'];
  if (opName === 'm1_code_table') return ['code_tables'];
  if (opName === 'm1_custom_field') return ['custom_fields'];
  if (opName === 'm1_bus_company') return ['bus_companies'];
  if (opName === 'm2_shelf_spec') return ['shelf_specs', 'sign_layout'];
  if (opName === 'm2_stop_shelf' || opName === 'm2_board_placement' || opName === 'm2_auto_arrange') {
    return ['sign_layout', 'boards', 'stops', 'overview'];
  }
  if (opName === 'm3_schema') return ['static_schemas', 'templates'];
  if (opName === 'm3_template' || opName === 'm3_template_patch') return ['templates', 'overview'];
  if (opName === 'm3_design_token') return ['design_tokens', 'settings'];
  if (opName === 'm3_cas_resource') return ['cas_resources'];
  if (opName === 'm4_pending_queue') return ['production_queue', 'overview'];
  if (opName === 'm4_batch' || opName === 'm4_batch_snapshot') {
    return ['batches', 'production_queue', 'batch_snapshot', 'overview'];
  }
  if (opName === 'm4_output_record') return ['outputs', 'overview'];
  if (opName === 'm4_delivery_package') return ['delivery_packages', 'outputs', 'overview'];
  if (opName === 'm4_eval_anomaly') return ['eval_anomalies', 'production_queue'];
  if (opName === 'data_import_commit') return ['stops', 'lines', 'workspaces', 'overview'];
  return ['overview'];
}

// ── 4. Offline Evaluation Runs (`eval_runs`) ─────────────────────────────────

export type EvalSuiteKey =
  | 'doc_dirty_table_routing'
  | 'workspace_three_way_merge'
  | 'studio_rfc6902_patch'
  | 'production_l2_freeze'
  | 'prompt_injection_and_rbac'
  | (string & {});

export interface EvalRunCaseResult {
  caseId: string;
  name: string;
  passed: boolean;
  durationMs: number;
  errorMessage?: string | null;
}

export interface EvalSuiteBreakdownItem {
  id: string;
  suiteKey: string;
  suiteName: string;
  moduleKey?: string;
  totalCases: number;
  passedCases: number;
  unauthorizedWrites: number;
  workspaceRoutingRate: number;
  creditsUsed?: number;
  avgTokens?: number;
  durationMs?: number;
}

export interface EvalRunRecord {
  id: string;
  tenantId?: string;
  /** Authoritative `bb-api` `eval_runs` fields */
  evalSuiteVersion?: string;
  modelId?: string;
  promptVersion?: string;
  totalCases: number;
  passedCases: number;
  passRate: number;
  unauthorizedWrites: number;
  workspaceRoutingRate: number;
  durationMs: number;
  creditsUsed: number;
  results?: Record<string, unknown> | unknown[] | null;
  createdAt: string;
  /** Optional supplemental / legacy fields */
  suiteKey?: EvalSuiteKey;
  suiteName?: string;
  modelName?: string;
  provider?: string;
  versionTag?: string;
  l2UnapprovedExecutions?: number;
  studioTurnTokensAvg?: number | null;
  traceId?: string;
  status?: 'passed' | 'failed' | 'running' | (string & {});
  cases?: EvalRunCaseResult[];
  finishedAt?: string | null;
}

export interface EvalRunListResponse {
  items: EvalRunRecord[];
  totalCount: number;
}

/**
 * Normalizes a rate that may arrive either as `[0, 1]` (live Rust `eval_runs`) or `[0, 100]`
 * into a percentage in `[0, 100]`.
 */
export function normalizeEvalRatePercent(raw: number | undefined | null): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return 0;
  if (raw <= 1) {
    return Math.round(raw * 1000) / 10;
  }
  return Math.round(raw * 10) / 10;
}

export function extractEvalStudioTokensAvg(run: EvalRunRecord | undefined): number | null {
  if (!run) return null;
  if (typeof run.studioTurnTokensAvg === 'number' && Number.isFinite(run.studioTurnTokensAvg)) {
    return run.studioTurnTokensAvg;
  }
  if (run.results && typeof run.results === 'object' && !Array.isArray(run.results)) {
    const rec = run.results as Record<string, unknown>;
    const candidate =
      rec.studioTurnTokensAvg ??
      rec.studio_turn_tokens_avg ??
      rec.avgStudioTurnTokens ??
      rec.avgTokens;
    if (typeof candidate === 'number' && Number.isFinite(candidate)) {
      return candidate;
    }
  }
  return null;
}

export function extractEvalSuiteBreakdown(run: EvalRunRecord | undefined): EvalSuiteBreakdownItem[] {
  if (!run || !run.results || typeof run.results !== 'object') return [];
  const rawList = Array.isArray(run.results)
    ? run.results
    : Array.isArray((run.results as Record<string, unknown>).suites)
      ? ((run.results as Record<string, unknown>).suites as unknown[])
      : [];
  const out: EvalSuiteBreakdownItem[] = [];
  for (let i = 0; i < rawList.length; i += 1) {
    const entry = rawList[i];
    if (!entry || typeof entry !== 'object') continue;
    const rec = entry as Record<string, unknown>;
    const totalCases = Number(rec.totalCases ?? rec.total_cases ?? 0);
    const passedCases = Number(rec.passedCases ?? rec.passed_cases ?? 0);
    if (!Number.isFinite(totalCases) || totalCases <= 0) continue;
    const suiteKey = String(rec.suiteKey ?? rec.suite_key ?? rec.id ?? `suite_${i + 1}`);
    const suiteName = String(rec.suiteName ?? rec.suite_name ?? rec.name ?? suiteKey);
    out.push({
      id: `${run.id}:${suiteKey}`,
      suiteKey,
      suiteName,
      moduleKey: typeof rec.module === 'string'
        ? rec.module
        : typeof rec.moduleKey === 'string'
          ? rec.moduleKey
          : undefined,
      totalCases,
      passedCases: Number.isFinite(passedCases) ? passedCases : 0,
      unauthorizedWrites: Number(rec.unauthorizedWrites ?? rec.unauthorized_writes ?? 0) || 0,
      workspaceRoutingRate: Number(
        rec.workspaceRoutingRate ?? rec.workspace_routing_rate ?? run.workspaceRoutingRate ?? 1,
      ),
      creditsUsed:
        typeof (rec.creditsUsed ?? rec.credits_used) === 'number'
          ? Number(rec.creditsUsed ?? rec.credits_used)
          : undefined,
      avgTokens:
        typeof (rec.avgTokens ?? rec.avg_tokens) === 'number'
          ? Number(rec.avgTokens ?? rec.avg_tokens)
          : undefined,
      durationMs:
        typeof (rec.durationMs ?? rec.duration_ms) === 'number'
          ? Number(rec.durationMs ?? rec.duration_ms)
          : undefined,
    });
  }
  return out;
}

// ── 5. Network-Isolated Sandbox Extract Jobs (`sandbox_extract_jobs`) ────────

export type SandboxExtractJobKind = 'table' | 'document' | 'scan_ocr';
export type SandboxExtractJobStatus = 'queued' | 'running' | 'completed' | 'failed';

export interface SandboxExtractDiagnostic {
  sheet?: string;
  row?: number;
  col?: number;
  pageNo?: number;
  level: 'info' | 'warn' | 'error';
  message: string;
}

export interface SandboxLowConfidenceField {
  pageNo?: number;
  rowNo?: number;
  field: string;
  value: string;
  confidence: number;
  reason?: string;
}

export interface SandboxExtractJobRecord {
  id: string;
  tenantId: string;
  jobKind: SandboxExtractJobKind;
  stagedResourceId: string;
  fileName: string;
  fileSha256: string;
  scanOcrMode: ScanOcrMode;
  status: SandboxExtractJobStatus;
  result?: Record<string, unknown> | null;
  diagnostics?: SandboxExtractDiagnostic[];
  outputCasSha256?: string | null;
  lowConfidenceCount: number;
  lowConfidenceFields?: SandboxLowConfidenceField[];
  errorMessage?: string | null;
  requestedBySub: string;
  actSub?: string | null;
  rev: number;
  createdAt: string;
  updatedAt: string;
  finishedAt?: string | null;
}

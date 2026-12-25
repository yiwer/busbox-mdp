import type { R13Finding, TenantSettingsRecord } from './types';

// ── 1. M7 Operational Overview (`m7_overview.summary`) ─────────────────────

export interface OverviewWorkspaceTimelineItem {
  id: string;
  name: string;
  effectiveDate: string;
  sortOrder: number;
  deltaCount: number;
  unresolvedConflictCount: number;
  isQueueHead: boolean;
}

export interface OverviewWorkspacesSummary {
  activeCount: number;
  publishedCount: number;
  discardedCount: number;
  unresolvedConflictCount: number;
  chainRev?: number;
  liveRev?: number;
  activeTimeline?: OverviewWorkspaceTimelineItem[];
}

export interface OverviewStopCoverage {
  total: number;
  active: number;
  disabled: number;
  withShelves: number;
  withoutShelves: number;
  unarrangedStopCount: number;
}

export interface OverviewLineCoverage {
  total: number;
  running: number;
  suspended: number;
  patternCount: number;
  routeStopCount: number;
  placedRouteStopCount: number;
  placementCoverageRate: number;
}

export interface OverviewBoardCoverage {
  shelfSpecCount: number;
  activeShelfSpecCount: number;
  mountedShelfCount: number;
  totalBoards: number;
  fullBoards: number;
  slottedBoards: number;
  placedBoards: number;
  unplacedBoards: number;
  totalPlacements: number;
  boardPlacementCoverageRate: number;
}

export interface OverviewTemplateSummary {
  total: number;
  archived: number;
  published: number;
  pendingAdaptation: number;
  byKind: Record<string, number>;
}

export interface OverviewRecentBatch {
  id: string;
  publicBatchNo: string;
  status: string;
  targetVersionId: string;
  formats: string[];
  itemCount: number;
  createdAt: string;
  updatedAt: string;
  deliveredAt: string | null;
}

export interface OverviewPipelineStages {
  activeWorkspaces: number;
  unarrangedStops: number;
  pendingIntents: number;
  activeBatches: number;
  archivedOutputs: number;
}

export interface OverviewProductionSummary {
  pendingIntentsCount: number;
  ignoredIntentsCount: number;
  batchedIntentsCount: number;
  fulfilledIntentsCount: number;
  openAnomaliesCount: number;
  activeBatchesCount: number;
  deliveredBatchesCount: number;
  totalBatchesCount: number;
  outputRecordsCount: number;
  deliveryPackagesCount: number;
  pipelineStages: OverviewPipelineStages;
  recentBatches?: OverviewRecentBatch[];
}

export interface R13RuleSummary {
  ruleCode: string;
  severity: 'info' | 'warn' | string;
  entityScope: 'stop' | 'route_pattern' | string;
  count: number;
}

export interface OverviewHealthR13Summary {
  score: number;
  totalFindings: number;
  rules: R13RuleSummary[];
  sampleFindings?: R13Finding[];
}

export interface OverviewActionTodo {
  code: string;
  severity: 'high' | 'medium' | 'info' | string;
  moduleKey: string;
  count: number;
  targetRoute: string;
  message: string;
}

export interface OverviewAuditSection {
  canReadAudit: boolean;
  totalCount: number | null;
  recentEvents: AuditEventRecord[];
}

export interface M7OverviewSummary {
  workspaces: OverviewWorkspacesSummary;
  stops: OverviewStopCoverage;
  lines: OverviewLineCoverage;
  boards: OverviewBoardCoverage;
  templates: OverviewTemplateSummary;
  production: OverviewProductionSummary;
  healthR13: OverviewHealthR13Summary;
  actionCenter?: OverviewActionTodo[];
  audit?: OverviewAuditSection;
}

// ── 2. M7 Tenant Config & Atomic Direction-Mode Migration ──────────────────

export type DeliveryFormatCode = 'pdf_x4' | 'png' | 'jpeg' | 'svg';
export type DirectionMode = 'orientation' | 'code';

export const CANONICAL_DELIVERY_FORMATS: readonly DeliveryFormatCode[] = [
  'pdf_x4',
  'png',
  'jpeg',
  'svg',
];

export function normalizeDeliveryFormats(raw: readonly string[] | undefined): DeliveryFormatCode[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return ['pdf_x4', 'png'];
  }
  const out: DeliveryFormatCode[] = [];
  for (const item of raw) {
    const trimmed = String(item).trim().toLowerCase();
    const mapped = trimmed === 'jpg' ? 'jpeg' : trimmed;
    if (
      (mapped === 'pdf_x4' || mapped === 'png' || mapped === 'jpeg' || mapped === 'svg') &&
      !out.includes(mapped)
    ) {
      out.push(mapped);
    }
  }
  return out.length > 0 ? out : ['pdf_x4', 'png'];
}

export interface TenantSettingsWithChainMeta {
  settings: TenantSettingsRecord;
  configRev?: number;
  chainRev?: number;
  liveRev?: number;
  activeWorkspaceCount?: number;
}

export interface OrientationOption {
  code: string;
  labels: Record<string, string>;
}

export interface DirectionMigrationWorkspaceRef {
  id: string;
  name: string;
  effectiveDate: string;
}

export interface DirectionMigrationItem {
  key: string;
  stopId: string;
  stopName: string;
  normalizedName: string;
  currentDirection: string;
  proposedDirection: string;
  resolvedDirection: string;
  requiresMapping: boolean;
  inLive: boolean;
  workspaceIds: string[];
  workspaces: DirectionMigrationWorkspaceRef[];
}

export interface DirectionMigrationConflict {
  viewKind: 'live' | 'workspace' | string;
  workspaceId: string | null;
  workspaceName: string | null;
  normalizedName: string;
  targetDirection: string;
  conflictingStopIds: string[];
  message: string;
}

export interface UnresolvedWorkspaceStopConflict {
  workspaceId: string;
  workspaceName: string;
  deltaId: string;
  stopId: string;
  message: string;
}

export interface DirectionMigrationPreflightInput {
  targetDirectionMode: DirectionMode;
  mappings?: Record<string, string>;
}

export interface DirectionMigrationPreflightResult {
  currentMode: DirectionMode | string;
  targetMode: DirectionMode | string;
  configRev: number;
  chainRev: number;
  liveRev: number;
  activeWorkspaceCount: number;
  liveStopCount: number;
  workspaceOnlyStopCount: number;
  affectedStopCount: number;
  affectedWorkspaceDeltaCount: number;
  preflightDigest: string;
  canApply: boolean;
  allowedOrientations: OrientationOption[];
  defaultMappings: Record<string, string>;
  items: DirectionMigrationItem[];
  conflicts: DirectionMigrationConflict[];
  unresolvedWorkspaceConflicts: UnresolvedWorkspaceStopConflict[];
  unmappedKeys: string[];
  invalidMappingIssues: string[];
}

export interface DirectionMigrationApplyPayload {
  preflightDigest?: string;
  expectedChainRev?: number;
  mappings?: Record<string, string>;
  useDefaultMapping?: boolean;
}

export interface UpdateTenantSettingsPayload {
  baseRev: number;
  directionMode?: DirectionMode;
  sameRouteSingleBind?: boolean;
  defaultDeliveryFormats?: DeliveryFormatCode[];
  defaultPrintThemeId?: string | null;
  defaultLineProofTemplateId?: string | null;
  qrUrlTemplate?: string;
  directionMigration?: DirectionMigrationApplyPayload;
}

export interface AppliedDirectionMappingRecord {
  stopId: string;
  stopName: string;
  from: string;
  to: string;
  inLive: boolean;
  workspaceIds: string[];
}

export interface DirectionMigrationOutcome {
  fromMode: string;
  toMode: string;
  migratedLiveStopCount: number;
  migratedWorkspaceDeltaCount: number;
  affectedWorkspaceCount: number;
  chainRev: number;
  liveRev: number;
  appliedMappings: AppliedDirectionMappingRecord[];
}

export interface UpdateTenantSettingsResult {
  settings: TenantSettingsRecord;
  configRev: number;
  directionMigration: DirectionMigrationOutcome | null;
}

// ── 3. M7 Read-Only Identity Projection (`m7_identity_projection`) ─────────

export interface PrincipalProjectionSummary {
  tenantId: string;
  sub: string;
  actSub: string | null;
  acr: string;
  issuer: string;
  permissions: string[];
}

export interface TenantMemberProjectionItem {
  sub: string;
  tenantId?: string | null;
  email: string | null;
  displayName: string | null;
  status: string;
  roles: string[];
  permissions: string[];
}

export interface IdentityMembersQueryParams {
  permission?: string;
  keyword?: string;
  status?: string;
}

export interface IdentityMembersResponse {
  tenantId: string;
  readOnly: true;
  source: string;
  directoryConfigured: boolean;
  currentPrincipal: PrincipalProjectionSummary;
  items: TenantMemberProjectionItem[];
  totalCount: number;
}

export interface PermissionCatalogQueryParams {
  moduleKey?: string;
  status?: string;
  keyword?: string;
}

export interface PermissionCatalogItemRecord {
  key: string;
  name: string;
  description: string;
  status: 'active' | 'inactive' | string;
  deferred: boolean;
  moduleKey: string;
  moduleName: string;
  actionType: string;
  riskLevel: 'low' | 'medium' | 'high' | string;
  enforcementMode: 'token' | 'pdp_required' | string;
  requiredAcr: string | null;
  requiredEntitlement: string | null;
  grantedToCaller: boolean;
}

export interface RoleTemplateProjection {
  templateKey: string;
  name: string;
  description: string;
  autoProvisionOnEnable: boolean;
  defaultSyncMode: string;
  status: string;
  permissions: string[];
}

export interface SodRuleProjection {
  name: string;
  description: string;
  leftKey: string;
  rightKey: string;
  severity: string;
  status: string;
}

export interface IdentityPermissionCatalogResponse {
  title: string;
  readOnly: true;
  activeCount: number;
  deferredCount: number;
  totalCount: number;
  filteredCount: number;
  hardCap: number;
  activeUsagePercent: number;
  totalUsagePercent: number;
  items: PermissionCatalogItemRecord[];
  roleTemplates: RoleTemplateProjection[];
  sodRules: SodRuleProjection[];
}

export interface TenantEntitlementUsage {
  stopsUsed: number;
  linesUsed: number;
  templatesUsed: number;
  activeWorkspacesUsed: number;
  creditsUsed24h: number;
  creditsReserved?: number;
  activeRuns?: number;
  concurrencySoftLimit: number;
  credits24hSoftLimit: number;
}

export interface EntitlementProjectionItem {
  key: string;
  kind: 'boolean' | 'quota' | 'config' | string;
  value: unknown;
  enabled?: boolean;
  used: number | null;
  limit: number | null;
  softLimit?: number | null;
  effectiveLimit?: number | null;
  remaining?: number | null;
  reserved?: number | null;
}

export interface IdentityEntitlementsResponse {
  tenantId: string;
  readOnly: true;
  source: string;
  entitlements: Record<string, unknown>;
  usage: TenantEntitlementUsage;
  items: EntitlementProjectionItem[];
}

export interface TenantAgentProjectionItem {
  agentSub: string;
  displayName: string;
  kind: 'first_party_app_agent' | 'tenant_agent' | string;
  status: 'active' | 'disabled_by_entitlement' | 'observed' | string;
  sponsorSub: string | null;
  runCount: number;
  activeRunCount: number;
  lastSeenAt: string | null;
}

export interface IdentityAgentsResponse {
  tenantId: string;
  readOnly: true;
  directoryConfigured: boolean;
  agentFeatureEnabled: boolean;
  externalMcpEnabled: boolean;
  source: string;
  items: TenantAgentProjectionItem[];
  totalCount: number;
}

// ── 4. M7 Dual-Subject Audit Ledger (`m7_audit_log`) ───────────────────────

export type AuditRiskLevel = 'L0' | 'L1' | 'L2';
export type AuditTrackKind = 'live' | 'workspace' | 'global';

export interface AuditEventRecord {
  id: string;
  tenantId: string;
  actorSub: string;
  actSub: string | null;
  actChainJson: unknown;
  decidedBySub: string | null;
  approvalId: string | null;
  trackKind: AuditTrackKind | string;
  workspaceId: string | null;
  moduleKey: string;
  opName: string;
  action: string;
  targetId: string | null;
  riskLevel: AuditRiskLevel | string;
  isHighRisk: boolean;
  requestId: string;
  traceId: string;
  fieldDiffs: unknown;
  createdAt: string;
}

export interface AuditLogQueryParams {
  from?: string;
  to?: string;
  moduleKey?: string;
  opName?: string;
  action?: string;
  riskLevel?: AuditRiskLevel | string;
  isHighRisk?: boolean;
  trackKind?: AuditTrackKind | string;
  workspaceId?: string;
  actorSub?: string;
  actSub?: string;
  agentOnly?: boolean;
  approvalId?: string;
  requestId?: string;
  traceId?: string;
  targetId?: string;
  keyword?: string;
  cursor?: string;
  limit?: number;
}

export interface AuditLogQueryResponse {
  items: AuditEventRecord[];
  totalCount: number;
  hasMore: boolean;
  nextCursor: string | null;
}

export interface AuditLogDetailResponse {
  item: AuditEventRecord;
}

export interface AuditLogExportRequest extends Omit<AuditLogQueryParams, 'cursor'> {
  presignTtlSecs?: number;
}

export interface AuditLogExportResponse {
  exportResourceId: string;
  fileName: string;
  mimeType: string;
  rowCount: number;
  sha256: string;
  byteSize: number;
  storageKey: string;
  downloadUrl: string;
  expiresInSecs: number;
  expiresAt: string;
}

import type { TrackRef } from '@hbads-busbox/api-client';
import type { AppLocale } from '../i18n/locale';

// ── 1. Production Queue (`m4_pending_queue`) ─────────────────────────────

export type ProductionIntentStatus = 'pending' | 'ignored' | 'batched' | 'fulfilled' | 'voided';

export type M4DeliveryFormat = 'pdf_x4' | 'png' | 'jpeg' | 'svg';

export const ALL_M4_DELIVERY_FORMATS: readonly M4DeliveryFormat[] = [
  'pdf_x4',
  'png',
  'jpeg',
  'svg',
];

export interface QueueSourceEntry {
  sourceType?: string;
  reason?: string;
  addedBySub?: string;
  evaluatedAt?: string;
  evalDeferredError?: string;
  workspaceId?: string;
  workspaceName?: string;
  eventId?: string;
  decidedBySub?: string;
  decidedAt?: string;
  anomalyId?: string;
  deliveryPackageId?: string;
  packageNo?: string;
  [key: string]: unknown;
}

export interface M4IntentRow {
  tenantId: string;
  id: string;
  stopId: string;
  physicalBoardId: string;
  targetVersionId: string;
  targetKind: 'live' | 'workspace' | string;
  effectiveDate: string | null;
  liveRevision: number | null;
  inputRevision: number;
  boardRenderHash: string;
  sourcesJson: unknown;
  status: ProductionIntentStatus | string;
  ignoredBaselineJson: Record<string, unknown> | null;
  templateUpgradeJson: Record<string, unknown> | null;
  lastEvaluatedAt: string;
  lastZeroDiffAt: string | null;
  rev: number;
  createdAt: string;
  updatedAt: string;
}

export interface QueueItemView {
  id: string;
  tenantId: string;
  stopId: string;
  stopName: string;
  stopDirection: string;
  regionId: string | null;
  regionName: string;
  physicalBoardId: string;
  boardNum: number;
  boardKind: 'FULL' | 'SLOTTED' | string;
  orientationCode: string;
  widthUm: number;
  heightUm: number;
  capacitySlots: number;
  targetVersionId: string;
  targetKind: 'live' | 'workspace' | string;
  targetName: string;
  targetStatus: string;
  targetValid: boolean;
  effectiveDate: string | null;
  liveRevision: number | null;
  inputRevision: number;
  boardRenderHash: string;
  status: ProductionIntentStatus | string;
  sources: QueueSourceEntry[] | Record<string, unknown> | unknown;
  ignoredBaseline: Record<string, unknown> | null;
  templateUpgrade: Record<string, unknown> | null;
  overCapacity: boolean;
  runningPlacementCount: number;
  suspendedPlacementCount: number;
  routeNames: string[];
  lineIds: string[];
  lastEvaluatedAt: string;
  lastZeroDiffAt: string | null;
  rev: number;
  createdAt: string;
  updatedAt: string;
}

export interface TemplateUpgradeBoardEntry {
  intentId: string;
  intentRev: number;
  stopId: string;
  stopName: string;
  physicalBoardId: string;
  boardNum: number;
  currentBoardRenderHash: string;
  candidateBoardRenderHash: string;
}

export interface TemplateUpgradeGroup {
  upgradeKey: string;
  changeKind: string;
  templateId: string | null;
  templateName: string;
  latestReleaseId: string | null;
  latestVersionNum: number | null;
  targetVersionId: string;
  targetKind: 'live' | 'workspace' | string;
  targetName: string;
  affectedCount: number;
  intentIds: string[];
  boards: TemplateUpgradeBoardEntry[];
}

export interface QueueListResponse {
  items: QueueItemView[];
  totalCount: number;
  statusCounts: Record<string, number>;
  templateUpgrades: TemplateUpgradeGroup[];
  openAnomalyCount: number;
}

export interface QueueListFilterInput {
  track?: TrackRef;
  targetVersionId?: string;
  targetKind?: 'live' | 'workspace' | 'all' | string;
  status?: ProductionIntentStatus | 'all' | string;
  regionId?: string;
  lineId?: string;
  q?: string;
}

export interface ManualAddQueueInput {
  track?: TrackRef;
  physicalBoardId?: string;
  physicalBoardIds?: string[];
  targetVersionId?: string | null;
  workspaceId?: string | null;
  targetKind?: 'live' | 'workspace' | null;
  reason?: string;
}

export interface ManualAddQueueResponse {
  intent: M4IntentRow | null;
  items: M4IntentRow[];
  targetVersionId: string;
  targetKind: string;
  evaluatedWithM3: boolean;
  overCapacity: boolean;
}

export interface DecideTemplateUpgradeInput {
  baseRev: number;
  decision: 'accept' | 'dismiss';
  intentIds?: string[];
  templateId?: string | null;
  targetVersionId?: string | null;
  updateMountedTemplateId?: string | null;
  track?: TrackRef;
}

export interface DecideTemplateUpgradeResponse {
  decision: 'accept' | 'dismiss' | string;
  updatedCount: number;
  intents: M4IntentRow[];
}

// ── 2. Evaluation Anomalies (`m4_eval_anomaly`) ──────────────────────────

export type EvalAnomalyStatus = 'open' | 'claimed' | 'resolved' | 'voided';

export interface EvalAnomalyRow {
  tenantId: string;
  id: string;
  sourceEventId: string;
  targetVersionId: string;
  stopId: string | null;
  physicalBoardId: string;
  slotKey: string | null;
  errorCode: string;
  diagnosticJson: Record<string, unknown> | unknown;
  status: EvalAnomalyStatus | string;
  assigneeSub: string | null;
  rev: number;
  createdAt: string;
  updatedAt: string;
}

export interface AnomalyListFilterInput {
  status?: EvalAnomalyStatus | 'all' | string;
  targetVersionId?: string;
  physicalBoardId?: string;
  errorCode?: string;
}

export interface AnomalyListResponse {
  items: EvalAnomalyRow[];
  totalCount: number;
  openCount: number;
  claimedCount: number;
}

export interface RecomputeAnomalyResponse {
  resolved: boolean;
  alreadyResolved?: boolean;
  anomaly: EvalAnomalyRow;
  intent?: M4IntentRow | null;
  boardRenderHash?: string;
  errorCode?: string;
  diagnostic?: Record<string, unknown>;
}

// ── 3. Production Batches (`m4_batch`) ───────────────────────────────────

export type BatchStatus =
  | 'draft'
  | 'locked'
  | 'rendering'
  | 'paused'
  | 'delivered'
  | 'rolled_back'
  | 'cancelled';

export type BatchArchiveScope = 'active' | 'archived' | 'all';

export interface BatchNamingRule {
  customerName?: string;
  targetDate?: string;
  groupByFallback?: string;
  [key: string]: unknown;
}

export interface RenderProgressSummary {
  total: number;
  queued: number;
  running: number;
  staged: number;
  committed: number;
  paused: number;
  failed: number;
  cancelled: number;
}

export interface M4BatchRow {
  tenantId: string;
  id: string;
  publicBatchNo: string;
  targetVersionId: string;
  status: BatchStatus | string;
  formats: string[];
  themeTokenId: string;
  initiatorSub: string;
  initiatorActSub: string | null;
  approvalId: string | null;
  idempotencyKey: string | null;
  pauseReason: string | null;
  supersededByBatchId: string | null;
  archivedAt: string | null;
  archiveReason: string | null;
  namingRuleJson: BatchNamingRule | Record<string, unknown>;
  softCheckIgnoresJson: unknown;
  deliveredAt: string | null;
  rolledBackAt: string | null;
  rollbackReason: string | null;
  rev: number;
  createdAt: string;
  updatedAt: string;
}

export interface BatchSummaryView extends M4BatchRow {
  targetKind: 'live' | 'workspace' | string;
  targetName: string;
  effectiveDate: string | null;
  itemCount: number;
  outputCount: number;
  packageCount: number;
  renderProgress: RenderProgressSummary;
}

export interface BatchItemDetailView {
  id: string;
  batchId: string;
  intentId: string;
  stopId: string;
  stopName: string;
  physicalBoardId: string;
  boardNum: number;
  boardKind: 'FULL' | 'SLOTTED' | string;
  lockedInputRevision: number;
  currentInputRevision: number;
  lockedBoardRenderHash: string;
  currentBoardRenderHash: string;
  intentStatus: ProductionIntentStatus | string;
  drifted: boolean;
  failedReason: string | null;
  ignoredSoftChecks: string[];
}

export interface RenderJobRow {
  tenantId: string;
  id: string;
  batchId: string;
  snapshotId: string;
  slotKey: string;
  format: string;
  status: 'queued' | 'running' | 'staged' | 'committed' | 'paused' | 'failed' | 'cancelled' | string;
  leaseOwner: string | null;
  leaseGeneration: number;
  stagedCasSha256: string | null;
  stagedByteSize: number | null;
  attemptCount: number;
  lastError: string | null;
}

export interface BatchListFilterInput {
  archiveScope?: BatchArchiveScope;
  status?: BatchStatus | 'all' | string;
  targetVersionId?: string;
  q?: string;
}

export interface BatchListResponse {
  items: BatchSummaryView[];
  totalCount: number;
  archiveScope: BatchArchiveScope | string;
  activeCount: number;
  archivedCount: number;
}

export interface BatchDetailView extends BatchSummaryView {
  items: BatchItemDetailView[];
  jobs: RenderJobRow[];
  snapshotCount: number;
  packages: M4DeliveryPackageRow[];
}

export interface PreflightIssue {
  code: string;
  severity: 'hard' | 'soft' | string;
  physicalBoardId?: string | null;
  stopId?: string | null;
  stopName?: string | null;
  boardNum?: number | null;
  slotKey?: string | null;
  message: string;
  ignored: boolean;
  details: Record<string, unknown>;
}

export interface BatchPreflightReport {
  batchId: string;
  publicBatchNo: string;
  targetVersionId: string;
  passed: boolean;
  hardBlockCount: number;
  softWarningCount: number;
  hardBlocks: PreflightIssue[];
  softWarnings: PreflightIssue[];
}

export interface CreateBatchInput {
  targetVersionId?: string | null;
  intentIds?: string[];
  physicalBoardIds?: string[];
  sameStopSupplement?: boolean;
  formats?: string[];
  themeTokenId?: string | null;
  namingRule?: BatchNamingRule | null;
}

export interface UpdateBatchItemsInput {
  baseRev: number;
  intentIds?: string[];
  addIntentIds?: string[];
  addBoardIds?: string[];
  removeIntentIds?: string[];
  removeBoardIds?: string[];
  mergeDuplicates?: boolean;
  sameStopSupplement?: boolean;
  refreshSnapshotInputs?: boolean;
  formats?: string[];
  themeTokenId?: string | null;
  namingRule?: BatchNamingRule | null;
  ignoredSoftChecks?: Array<string | { code: string; physicalBoardId?: string }>;
}

export interface LockBatchResponse {
  batch: BatchDetailView;
  preflight: BatchPreflightReport;
  snapshotCount: number;
  jobCount: number;
}

export interface ResumeBatchInput {
  baseRev: number;
  retryJobIds?: string[];
  retryBoardIds?: string[];
}

export interface RollbackBatchInput {
  baseRev: number;
  reason: string;
  confirmedUnprinted: boolean;
}

export interface SupersededBatchConflict {
  physicalBoardId?: string;
  supersededByBatchId?: string;
  supersededByBatchNo?: string;
  supersededTargetVersionId?: string;
  reason?: string;
}

// ── 4. Batch Frozen Snapshots (`m4_batch_snapshot`) ──────────────────────

export interface SnapshotSlotSummary {
  slotId: string;
  slotKind: string;
  xUm: number;
  yUm: number;
  widthUm: number;
  heightUm: number;
  templateName: string;
  templateRev: number;
}

export interface FrozenResourceRef {
  casSha256?: string;
  resourceKind?: string;
  mimeType?: string;
  filename?: string;
  byteSize?: number;
  [key: string]: unknown;
}

export interface BatchSnapshotEntry {
  snapshotId: string;
  batchItemId: string;
  physicalBoardId: string;
  engineVersion: string;
  frozenTimestamp: string;
  resourcesSha256: string;
  resolvedTheme: Record<string, unknown> | unknown;
  storageMode: 'inline' | 'cas' | string;
  inputSnapshotCasSha256: string | null;
  frozenResources: FrozenResourceRef[];
  extraMetadata: Record<string, unknown> | null;
  slotKeys: string[];
  slots: SnapshotSlotSummary[];
  payload?: Record<string, unknown>;
}

export interface BatchSnapshotResponse {
  batchId: string;
  publicBatchNo: string;
  targetVersionId: string;
  status: string;
  snapshotCount: number;
  snapshots: BatchSnapshotEntry[];
}

export interface BatchSnapshotSlotDetailResponse {
  batchId: string;
  publicBatchNo: string;
  snapshotId: string;
  batchItemId: string;
  physicalBoardId: string;
  slotId: string;
  engineVersion: string;
  frozenTimestamp: string;
  resourcesSha256: string;
  resolvedTheme: Record<string, unknown> | unknown;
  frozenResources: FrozenResourceRef[];
  slot: Record<string, unknown>;
}

// ── 5. Official Output Records (`m4_output_record`) ──────────────────────

export interface OutputValidity {
  status: 'available' | 'rejected' | 'superseded' | 'rolled_back' | 'target_voided' | 'unverified';
  reason: string;
  deliverySeq: number | null;
  themeTokenId: string;
  themeName: string;
  rejectedInPackages: string[];
  supersedingBatchId: string | null;
  candidateOutputId: string | null;
}

export interface OutputRecordView {
  frozenTemplate?: {
    templateId: string;
    templateName: string;
    versionNum: number;
    releaseId: string;
  } | null;
  validity?: OutputValidity;
  tenantId: string;
  id: string;
  batchId: string;
  snapshotId: string;
  physicalBoardId: string;
  slotKey: string;
  format: string;
  casSha256: string;
  byteSize: number;
  filePath: string;
  committedAt: string;
  publicBatchNo: string;
  batchStatus: BatchStatus | string;
  targetVersionId: string;
  rolledBack: boolean;
  stopId: string | null;
  stopName: string;
  boardNum: number | null;
  engineVersion: string;
  frozenTimestamp: string;
  resourcesSha256: string;
}

export interface OutputListFilterInput {
  batchNo?: string;
  templateId?: string;
  templateVersion?: number;
  page?: number;
  pageSize?: number;
  cursor?: string;
  batchId?: string;
  physicalBoardId?: string;
  stopId?: string;
  format?: string;
  sha256?: string;
  q?: string;
}

export interface OutputListResponse {
  page: number;
  pageSize: number;
  cursor: string;
  items: OutputRecordView[];
  totalCount: number;
}

export interface OutputSignDownloadResponse {
  purpose: 'history';
  validity: OutputValidity;
  targetVersionId: string;
  publicBatchNo: string;
  outputRecordId: string;
  batchId: string;
  slotKey: string;
  format: string;
  filePath: string;
  casSha256: string;
  byteSize: number;
  url: string;
  storageKey: string;
  expiresInSecs: number;
  expiresAt: string;
}

export interface OutputVerifyReplayResponse {
  outputRecordId: string;
  batchId: string;
  snapshotId: string;
  slotKey: string;
  format: string;
  expectedSha256: string;
  replayedSha256: string;
  matched: boolean;
  engineVersion: string;
  frozenTimestamp: string;
  resourcesSha256: string;
}

// ── 6. Delivery Packages (`m4_delivery_package`) ─────────────────────────

export type DeliveryPackageStatus = 'active' | 'partially_rejected' | 'superseded';

export interface DeliveryPackageManifestArtifact {
  outputRecordId: string | null;
  physicalBoardId: string;
  snapshotId?: string | null;
  targetVersionId?: string | null;
  slotKey: string;
  format: string;
  filePath: string;
  casSha256: string;
  byteSize: number;
  stopName?: string;
  orientation?: string;
  lineOrRegion?: string;
  slotNo?: string | null;
  widthUm?: number;
  heightUm?: number;
  reusedFromPackageId?: string | null;
}

export interface DeliveryPackageManifest {
  schemaVersion?: string;
  batchId?: string | null;
  publicBatchNo?: string | null;
  targetVersionId?: string | null;
  replacesPackageId?: string | null;
  replacesPackageNo?: string | null;
  reusedArtifactCount?: number;
  replacedArtifactCount?: number;
  customerName?: string;
  targetDate?: string;
  issuedAt?: string;
  issuedBySub?: string;
  artifactCount?: number;
  artifacts?: DeliveryPackageManifestArtifact[];
}

export type FeedbackKind = 'defect' | 'additional' | 'review';

export interface DeliveryPackageRejectionEntry {
  feedbackKind?: FeedbackKind;
  packageRev?: number;
  packageId?: string;
  zipCasSha256?: string;
  manifestCsvSha256?: string;
  reviewOf?: string;
  reviewResult?: string;
  replacementPackageId?: string;
  rejectionId: string;
  physicalBoardIds: string[];
  outputRecordIds: string[];
  reason: string;
  feedbackDate?: string;
  recordedBySub?: string;
  recordedAt?: string;
}

export interface ReplacementPreview {
  requiredTargetDate?: string | null;
  pendingReschedule?: boolean;
  ready: boolean;
  reusedCount: number;
  groups: Array<{
    physicalBoardId: string;
    targetVersionId: string;
    themeName: string;
    publicBatchNo: string | null;
    requiredCount: number;
    outputRecordIds: string[];
    missing: string[];
  }>;
}

export interface M4DeliveryPackageRow {
  replacementPreview?: ReplacementPreview;
  memberOutputIds?: Array<string | null>;
  memberValidity?: Record<string, OutputValidity>;
  unverifiedMemberIndexes?: number[];
  tenantId: string;
  id: string;
  batchId: string | null;
  packageNo: string;
  status: DeliveryPackageStatus | string;
  zipCasSha256: string;
  zipByteSize: number;
  manifestJson: DeliveryPackageManifest;
  manifestCsv: string;
  replacedPackageId: string | null;
  rejectionReason: string | null;
  rejectionsJson: DeliveryPackageRejectionEntry[] | unknown;
  issuedBySub: string;
  issuedAt: string;
  reissuedAt: string | null;
  rev: number;
  supersededByPackageId?: string | null;
  supersededByPackageNo?: string | null;
}

export interface DeliveryPackageListFilterInput {
  status?: DeliveryPackageStatus | 'all' | string;
  batchId?: string;
  q?: string;
}

export interface DeliveryPackageListResponse {
  items: M4DeliveryPackageRow[];
  totalCount: number;
}

export interface CurrentFile {
  outputRecordId: string;
  publicBatchNo: string;
  slotKey: string;
  format: string;
  filePath: string;
  casSha256: string;
  byteSize: number;
}

export interface CurrentDelivery {
  requiredTargetDate?: string | null;
  pendingReschedule?: boolean;
  archiveDate?: string | null;
  deliveryPackageId: string;
  packageNo: string;
  zipCasSha256: string;
  supersededByPackageId: string | null;
  supersededByPackageNo: string | null;
  complete: boolean;
  items: Array<{
    physicalBoardId: string | null;
    targetVersionId: string | null;
    themeName: string | null;
    status: 'original' | 'pending' | 'replacement' | 'target_voided' | 'rolled_back' | 'unverified';
    originals: Array<Partial<CurrentFile> & { reason: string }>;
    files: CurrentFile[];
    missing: string[];
  }>;
}

export type CurrentDownload =
  | { kind: 'output'; outputRecordId: string; targetVersionId: string }
  | { kind: 'package'; zipCasSha256: string };

export interface CurrentDownloadReceipt {
  purpose: 'current';
  deliveryPackageId: string;
  packageNo: string;
  outputRecordId: string | null;
  targetVersionId: string | null;
  filePath: string;
  casSha256: string;
  byteSize: number;
  url: string;
  expiresInSecs: number;
  expiresAt: string;
}

export interface DeliveryPackageSignDownloadResponse {
  purpose: 'history';
  memberValidity: Record<string, OutputValidity>;
  unverifiedMemberIndexes: number[];
  schemaVersion: string | null;
  supersededByPackageId: string | null;
  deliveryPackageId: string;
  packageNo: string;
  status: string;
  zipCasSha256: string;
  zipByteSize: number;
  url: string;
  storageKey: string;
  expiresInSecs: number;
  expiresAt: string;
}

export interface IssuePackageInput {
  batchId?: string | null;
  outputRecordIds?: string[];
  customerName?: string | null;
  targetDate?: string | null;
  namingRule?: BatchNamingRule | null;
}

export interface IssuePackageResponse {
  package: M4DeliveryPackageRow;
  artifactCount: number;
  zipCasSha256: string;
  zipByteSize: number;
}

export interface RegisterRejectionInput {
  feedbackKind?: FeedbackKind;
  reviewOf?: string;
  replacementPackageId?: string;
  baseRev: number;
  physicalBoardIds?: string[];
  outputRecordIds?: string[];
  reason: string;
  feedbackDate?: string | null;
  requeueRejectedBoards?: boolean;
}

export interface RegisterRejectionResponse {
  package: M4DeliveryPackageRow;
  rejectedPhysicalBoardIds: string[];
}

export interface ReissueReplacementInput {
  baseRev: number;
  replacementBatchId?: string | null;
  replacementOutputRecordIds?: string[];
  customerName?: string | null;
  targetDate?: string | null;
}

export interface ReissueReplacementResponse {
  replacementPackage: M4DeliveryPackageRow;
  supersededPackage: M4DeliveryPackageRow;
  reusedArtifactCount: number;
  replacedArtifactCount: number;
}

// ── Shared Display & Formatting Helpers (100% Bilingual, Zero Han in en-US) ──

export function formatM4DeliveryFormat(format: string, locale: AppLocale): string {
  const norm = format.trim().toLowerCase();
  switch (norm) {
    case 'pdf_x4':
    case 'pdf-x4':
    case 'pdf':
      return locale === 'en-US' ? 'PDF/X-4 (Print)' : 'PDF/X-4 印刷级';
    case 'png':
      return 'PNG';
    case 'jpeg':
    case 'jpg':
      return 'JPEG';
    case 'svg':
      return 'SVG';
    default:
      return format.toUpperCase();
  }
}

export function formatM4DeliveryFormatShort(format: string): string {
  const norm = format.trim().toLowerCase();
  if (norm === 'pdf_x4' || norm === 'pdf-x4') return 'PDF/X-4';
  return norm.toUpperCase();
}

export function formatBatchStatusLabel(status: string, locale: AppLocale): string {
  const isEn = locale === 'en-US';
  switch (status.toLowerCase()) {
    case 'draft':
      return isEn ? 'Draft' : '草稿';
    case 'locked':
      return isEn ? 'Locked' : '已锁定';
    case 'rendering':
      return isEn ? 'Rendering' : '出图中';
    case 'paused':
      return isEn ? 'Paused' : '已暂停';
    case 'delivered':
      return isEn ? 'Delivered' : '已交付';
    case 'rolled_back':
      return isEn ? 'Rolled Back' : '已回滚';
    case 'cancelled':
      return isEn ? 'Cancelled' : '已取消';
    default:
      return status;
  }
}

export function batchStatusColor(
  status: string,
): 'default' | 'blue' | 'orange' | 'green' | 'red' | 'yellow' | 'gray' {
  switch (status) {
    case 'draft':
      return 'default';
    case 'locked':
      return 'blue';
    case 'rendering':
      return 'orange';
    case 'paused':
      return 'yellow';
    case 'delivered':
      return 'green';
    case 'rolled_back':
      return 'red';
    case 'cancelled':
      return 'gray';
    default:
      return 'default';
  }
}

export function formatIntentStatusLabel(status: string, locale: AppLocale): string {
  const isEn = locale === 'en-US';
  switch (status) {
    case 'pending':
      return isEn ? 'Pending' : '待处理';
    case 'ignored':
      return isEn ? 'Ignored' : '已忽略';
    case 'batched':
      return isEn ? 'Batched' : '已入批';
    case 'fulfilled':
      return isEn ? 'Fulfilled' : '已满足';
    case 'voided':
      return isEn ? 'Voided' : '已作废';
    default:
      return status;
  }
}

export function formatOutputReason(reason: string | undefined, locale: AppLocale): string {
  const labels: Record<string, [string, string]> = {
    customer_defect: ['客户退样', 'Customer rejection'],
    target_voided: ['目标已撤期', 'Target withdrawn'],
    batch_rolled_back: ['批次已回滚', 'Batch rolled back'],
    later_delivery: ['后续交付已取代', 'Replaced by later delivery'],
    explicit_supersession: ['已明确取代', 'Superseded'],
    committed: ['已交付', 'Delivered'],
  };
  return labels[reason ?? '']?.[locale === 'en-US' ? 1 : 0] ?? (locale === 'en-US' ? 'Unverified' : '待核实');
}

export function formatPackageStatusLabel(status: string, locale: AppLocale): string {
  const isEn = locale === 'en-US';
  switch (status) {
    case 'active':
      return isEn ? 'Issued' : '已签发';
    case 'partially_rejected':
      return isEn ? 'Partially Rejected' : '部分退样';
    case 'superseded':
      return isEn ? 'Superseded' : '已被替代';
    default:
      return status;
  }
}

export function packageStatusColor(status: string): 'green' | 'orange' | 'gray' | 'default' {
  switch (status) {
    case 'active':
      return 'green';
    case 'partially_rejected':
      return 'orange';
    case 'superseded':
      return 'gray';
    default:
      return 'default';
  }
}

export function formatAnomalyStatusLabel(status: string, locale: AppLocale): string {
  const isEn = locale === 'en-US';
  switch (status) {
    case 'open':
      return isEn ? 'Open' : '待认领';
    case 'claimed':
      return isEn ? 'Claimed' : '处理中';
    case 'resolved':
      return isEn ? 'Resolved' : '已解决';
    case 'voided':
      return isEn ? 'Voided' : '已作废';
    default:
      return status;
  }
}

export function formatTargetName(
  targetKind: string,
  targetName: string,
  locale: AppLocale,
): string {
  if (targetKind === 'live' && (targetName === 'Live 现行版' || !targetName.trim())) {
    return locale === 'en-US' ? 'Live Production' : 'Live 现行版';
  }
  if (targetName === '未知工作空间') {
    return locale === 'en-US' ? 'Unknown Workspace' : '未知工作空间';
  }
  return targetName || (locale === 'en-US' ? 'Live Production' : 'Live 现行版');
}

export function formatQueueSourceType(sourceType: string | undefined, locale: AppLocale): string {
  const isEn = locale === 'en-US';
  switch (sourceType) {
    case 'workspace_publish':
    case 'change_plan':
      return isEn ? 'Workspace Publish' : '工作空间发布';
    case 'workspace_reschedule':
      return isEn ? 'Reissue after schedule change' : '改期重签';
    case 'workspace_preview':
    case 'change_plan_preview':
      return isEn ? 'Pre-Build' : '预制目标';
    case 'template_upgrade':
    case 'template_upgrade_accepted':
      return isEn ? 'Template Upgrade' : '模板升级';
    case 'template_upgrade_dismissed':
      return isEn ? 'Upgrade Dismissed' : '已忽略升版';
    case 'manual_add':
      return isEn ? 'Manual Add' : '手动加牌';
    case 'same_stop_supplement':
      return isEn ? 'Same-Stop Supplement' : '同站补充';
    case 'batch_create_board_selection':
    case 'batch_add_board':
      return isEn ? 'Batch Selection' : '批次选牌';
    case 'anomaly_recompute':
      return isEn ? 'Anomaly Recompute' : '异常重算';
    case 'customer_additional_copy':
      return isEn ? 'Additional copy' : '客户追加';
    case 'customer_rejection_remake':
      return isEn ? 'Rejection Remake' : '客户退样重制';
    default:
      return sourceType || (isEn ? 'Production Event' : '制版事件');
  }
}

export function formatByteSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function shortSha(sha: string | null | undefined, length = 12): string {
  if (!sha) return '—';
  return sha.length > length ? `${sha.slice(0, length)}…` : sha;
}

export function formatIsoShort(iso: string | null | undefined): string {
  if (!iso) return '—';
  return iso.replace('T', ' ').replace(/\.\d+Z$/, 'Z').slice(0, 19);
}

export function parseQueueSources(raw: unknown): QueueSourceEntry[] {
  if (Array.isArray(raw)) {
    return raw.filter((x): x is QueueSourceEntry => Boolean(x) && typeof x === 'object');
  }
  if (raw && typeof raw === 'object') {
    return [raw as QueueSourceEntry];
  }
  return [];
}

export function parsePackageRejections(raw: unknown): DeliveryPackageRejectionEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((x): x is DeliveryPackageRejectionEntry => Boolean(x) && typeof x === 'object');
}

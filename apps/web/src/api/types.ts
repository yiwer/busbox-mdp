import type { ImportRegionResult, WorkspaceReferencePreview } from '@hbads-busbox/api-client';
import type { LocalizedLabels } from '../i18n/locale';

export type RegionLevel = 'city' | 'district' | 'street';

export interface RegionRecord {
  id: string;
  tenantId: string;
  parentId: string | null;
  level: RegionLevel;
  adcode: string | null;
  name: string;
  labels: Record<string, string>;
  source: string;
  sortOrder: number;
  enabled: boolean;
  rev: number;
  createdAt: string;
  updatedAt: string;
}

export interface RegionTreeStreet {
  region: RegionRecord;
  stopCount: number;
}

export interface RegionTreeDistrict {
  region: RegionRecord;
  stopCount: number;
  streets: RegionTreeStreet[];
}

export interface RegionTreeCity {
  region: RegionRecord;
  stopCount: number;
  streetCount: number;
  districts: RegionTreeDistrict[];
}

export interface RegionTreeResponse {
  tree: RegionTreeCity[];
  items: RegionRecord[];
  totalCount: number;
}

export interface DeleteRegionsResult {
  deletedIds: string[];
  deletedCount: number;
}

export interface LandmarkCategoryRecord {
  id: string;
  tenantId: string;
  code: string;
  labels: Record<string, string>;
  priority: number;
  isSubway: boolean;
  iconObjectKey: string | null;
  defaultRadiationRange: number;
  isSystem: boolean;
  enabled: boolean;
  rev: number;
  createdAt: string;
  updatedAt: string;
}

export interface LandmarkLocationRecord {
  id: string;
  landmarkId: string;
  label: string | null;
  lng: number;
  lat: number;
}

export interface LandmarkLocationInput {
  id?: string;
  label?: string | null;
  lng: number;
  lat: number;
}

export interface LandmarkRecord {
  id: string;
  tenantId: string;
  categoryId: string;
  categoryCode: string;
  categoryLabels: Record<string, string>;
  categoryPriority: number;
  isSubway: boolean;
  name: string;
  enName: string | null;
  labels: Record<string, string>;
  radiationRange: number;
  enabled: boolean;
  rev: number;
  createdAt: string;
  updatedAt: string;
  locations: LandmarkLocationRecord[];
}

export interface MetroStationRecord {
  id: string;
  metroLineId: string;
  subwayLandmarkId: string;
  seq: number;
  landmarkName: string;
  landmarkLabels: Record<string, string>;
  landmarkEnabled: boolean;
}

export interface MetroLineRecord {
  id: string;
  tenantId: string;
  lineCode: string;
  name: string;
  labels: Record<string, string>;
  colorHex: string;
  iconCasId: string | null;
  iconObjectKey: string | null;
  enabled: boolean;
  rev: number;
  createdAt: string;
  updatedAt: string;
  stations: MetroStationRecord[];
}

export interface CodeTableEntry {
  id: string;
  tenantId: string;
  category: string;
  code: string;
  labels: Record<string, string>;
  isSystem: boolean;
  sortOrder: number;
  enabled: boolean;
  rev: number;
  createdAt: string;
  updatedAt: string;
}

export type CustomFieldScope = 'stop' | 'line' | 'route_stop';
export type StopFieldSection = 'basic' | 'other';
export type CustomFieldDataType = 'text' | 'number' | 'select' | 'string_list';

export interface CustomFieldDefRecord {
  id: string;
  tenantId: string;
  scope: CustomFieldScope;
  section: StopFieldSection | null;
  fieldKey: string;
  labels: Record<string, string>;
  dataType: CustomFieldDataType;
  codeTableCategory: string | null;
  sortOrder: number;
  state: 'active' | 'disabled' | string;
  enabled: boolean;
  rev: number;
  createdAt: string;
  updatedAt: string;
}

export interface BusCompanyRecord {
  id: string;
  tenantId: string;
  name: string;
  labels: Record<string, string>;
  shortName: string | null;
  code: string | null;
  logoObjectKey: string | null;
  serviceHotline: string | null;
  enabled: boolean;
  rev: number;
  createdAt: string;
  updatedAt: string;
}

export interface TenantSettingsRecord {
  tenantId: string;
  directionMode: 'orientation' | 'code' | string;
  sameRouteSingleBind: boolean;
  defaultDeliveryFormats: string[];
  defaultPrintThemeId: string | null;
  defaultLineProofTemplateId: string | null;
  qrUrlTemplate: string;
  rev: number;
}

export interface WorkspaceSummary {
  id: string;
  tenantId?: string;
  name?: string;
  title?: string;
  effectiveDate?: string;
  sortOrder?: number;
  status?: 'active' | 'published' | 'discarded' | string;
  description?: string;
  publishedLiveRev?: number | null;
  publishedAt?: string | null;
  publishedBySub?: string | null;
  discardedAt?: string | null;
  discardedBySub?: string | null;
  publishReceiptJson?: Record<string, unknown> | null;
  discardReceiptJson?: Record<string, unknown> | null;
  chainRev?: number;
  rev?: number;
  createdBySub?: string;
  createdAt?: string;
  updatedAt?: string;
  deltaCount?: number;
  queuePosition?: number | null;
  isQueueHead?: boolean;
}

export interface ListEnvelopeData<T> {
  items: T[];
  totalCount: number;
}

export interface ItemEnvelopeData<T> {
  item: T;
  created?: boolean;
}

export interface DeletedEnvelopeData<T> {
  deleted: boolean;
  item: T;
}

export type MutableLabelsPayload = Record<string, string> & LocalizedLabels;

// ── Stops, Viewport LOD, Snapping, Opposite, R13 & Geo Proxy ─────────────

export type StopStatus = 'active' | 'disabled';

export type R13RuleCode =
  | 'R13_MISSING_EN_NAME'
  | 'R13_MISSING_REGION'
  | 'R13_MISSING_COORD'
  | 'R13_LONG_HOP'
  | 'R13_RHD_DIRECTION_SUSPECT'
  | 'R13_SHORT_ROUTE';

export interface R13StopWarning {
  ruleCode: R13RuleCode | string;
  severity: 'info' | 'warn' | string;
  message: string;
}

export interface RegeoRegionPart {
  adcode: string;
  name: string;
}

export interface CandidateRegionDraft {
  city?: RegeoRegionPart | null;
  district?: RegeoRegionPart | null;
  street?: RegeoRegionPart | null;
  formattedAddress?: string | null;
  source?: string;
}

export interface StopRecord {
  id: string;
  tenantId: string;
  name: string;
  normalizedName: string;
  enName: string | null;
  labels: Record<string, string>;
  direction: string;
  platformTypeCode: string | null;
  roadCode: string | null;
  cityId: string | null;
  districtId: string | null;
  streetId: string | null;
  adcode: string | null;
  lng: number | null;
  lat: number | null;
  qrUrl: string | null;
  remark: string | null;
  status: StopStatus | string;
  extraProperties: Record<string, unknown>;
  candidateRegion?: CandidateRegionDraft | null;
  rev: number;
  createdAt: string;
  updatedAt: string;
}

export interface StopListItem extends StopRecord {
  r13Warnings: R13StopWarning[];
}

export type DisplayRules = {
  m1_stop: { directionMode: 'orientation' | 'code' };
  m1_line: { directionMode: 'orientation' | 'code'; sameRouteSingleBind: boolean };
};

export interface StopListResponse {
  displayRules: DisplayRules['m1_stop'];
  items: StopListItem[];
  totalCount: number;
  hasMore: boolean;
  nextCursor: string | null;
  viewVersion: string;
}

export interface ViewportBounds {
  minLng: number;
  minLat: number;
  maxLng: number;
  maxLat: number;
}

export interface ViewportCluster {
  clusterId: string;
  cellX: number;
  cellY: number;
  lng: number;
  lat: number;
  count: number;
  bounds: ViewportBounds;
  sampleStopIds: string[];
}

export interface ViewportPointSummary {
  id: string;
  name: string;
  direction: string;
  lng: number;
  lat: number;
  status: StopStatus | string;
  platformTypeCode: string | null;
  roadCode: string | null;
  hasR13Warning: boolean;
}

export interface StopViewportResponse {
  mode: 'cluster' | 'points' | string;
  zoom: number;
  viewVersion: string;
  totalInViewport: number;
  clusters: ViewportCluster[];
  points: ViewportPointSummary[];
}

export interface SnappedLandmark {
  landmarkId: string;
  categoryId: string;
  categoryCode: string;
  categoryLabels: Record<string, string>;
  categoryPriority: number;
  isSubway: boolean;
  name: string;
  enName: string | null;
  labels: Record<string, string>;
  radiationRange: number;
  distanceMeters: number;
  matchedLocationId: string;
  matchedLocationLabel: string | null;
  matchedLng: number;
  matchedLat: number;
}

export interface DerivedMetroTransfer {
  metroLineId: string;
  lineCode: string;
  name: string;
  labels: Record<string, string>;
  colorHex: string;
  iconCasId: string | null;
  iconObjectKey: string | null;
  distanceMeters: number;
  subwayLandmarkId: string;
  subwayLandmarkName: string;
  subwayLandmarkLabels: Record<string, string>;
}

export interface SnapPreviewResult {
  snappedLandmarks: SnappedLandmark[];
  metroTransfers: DerivedMetroTransfer[];
}

export interface OppositeStopCandidate {
  stopId: string;
  name: string;
  direction: string;
  distanceMeters: number;
  lng: number;
  lat: number;
  strictOppositeDirection: boolean;
}

export interface OppositeStopResponse {
  stopId: string;
  directionMode: string;
  opposite: OppositeStopCandidate | null;
  candidates: OppositeStopCandidate[];
}

export interface StopDetailResponse {
  item: StopRecord;
  snappedLandmarks: SnappedLandmark[];
  metroTransfers: DerivedMetroTransfer[];
  oppositeStop: OppositeStopCandidate | null;
  r13Warnings: R13StopWarning[];
}

export interface GeoRegeoData {
  ok: boolean;
  degraded: boolean;
  reason?: string;
  source?: string;
  cached?: boolean;
  formattedAddress?: string;
  city: RegeoRegionPart | null;
  district: RegeoRegionPart | null;
  street: RegeoRegionPart | null;
  roadName: string | null;
  matchedRegionIds: {
    cityId: string | null;
    districtId: string | null;
    streetId: string | null;
  };
}

export interface AmapRuntimeConfig {
  jsApiKey: string;
  securityJsCode: string;
  hasRegeoKey: boolean;
}

// ── Lines, RoutePatterns, RouteStops, M2 Refs, Paste & Reverse Sync ──────

export type OperatingStatus = 'running' | 'suspended';

export interface R13Finding {
  ruleCode: R13RuleCode | string;
  severity: 'info' | 'warn' | string;
  entityType: 'stop' | 'line' | 'route_pattern' | string;
  entityId: string;
  entityName: string;
  message: string;
  details: Record<string, unknown>;
}

export interface LineRecord {
  id: string;
  tenantId: string;
  name: string;
  lineNumber: string;
  labels: Record<string, string>;
  companyId: string | null;
  lineTypeCode: string | null;
  ticketTypeCode: string;
  fareSystemCode: string;
  fareMin: number | null;
  fareMax: number | null;
  fareNote: Record<string, string>;
  status: OperatingStatus | string;
  extraProperties: Record<string, unknown>;
  rev: number;
  createdAt: string;
  updatedAt: string;
}

export interface RoutePatternRecord {
  id: string;
  tenantId: string;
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
  status: OperatingStatus | string;
  sortOrder: number;
  rev: number;
  createdAt: string;
  updatedAt: string;
}

export interface RouteStopDetailView {
  routeStopId: string;
  stopId: string;
  stopName: string;
  direction: string;
  stopStatus: string;
  lng: number | null;
  lat: number | null;
  seq: number;
  pass: number;
  extraProperties: Record<string, unknown>;
  snappedLandmarks: SnappedLandmark[];
  metroTransfers: DerivedMetroTransfer[];
}

export interface PatternDetailView extends RoutePatternRecord {
  lineName: string;
  lineStatus: OperatingStatus | string;
  effectiveStatus: OperatingStatus | string;
  resolvedStartStopLabel: string | null;
  resolvedEndStopLabel: string | null;
  sameRouteSingleBind: boolean;
  stops: RouteStopDetailView[];
  r13Warnings: R13Finding[];
}

export interface LinePatternSummary {
  id: string;
  name: string;
  directionKindCode: string;
  patternTypeCode: string;
  isPrimary: boolean;
  pairedPatternId: string | null;
  serviceTypeCode: string;
  serviceTime: string | null;
  status: OperatingStatus | string;
  effectiveStatus: OperatingStatus | string;
  resolvedStartStopLabel: string | null;
  resolvedEndStopLabel: string | null;
  stopCount: number;
  sortOrder: number;
  rev: number;
}

export interface LineListItem extends LineRecord {
  patternCount: number;
  patterns: LinePatternSummary[];
}

export interface LineListResponse {
  displayRules: DisplayRules['m1_line'];
  items: LineListItem[];
  totalCount: number;
  hasMore: boolean;
  nextCursor: string | null;
}

export interface LineDetailItem extends LineRecord {
  sameRouteSingleBind: boolean;
  patterns: PatternDetailView[];
}

export interface RouteStopInputPayload {
  routeStopId?: string | null;
  stopId: string;
  extraProperties?: Record<string, unknown>;
}

export interface CreatePatternInputPayload {
  id?: string;
  name: string;
  directionKindCode: string;
  patternTypeCode?: string;
  isPrimary?: boolean;
  pairedPatternId?: string | null;
  serviceDaysNote?: string | null;
  serviceTypeCode?: string;
  serviceTime?: string | null;
  interval?: string | null;
  departureTimes?: string[];
  startStopLabel?: string | null;
  endStopLabel?: string | null;
  status?: OperatingStatus;
  sortOrder?: number;
  stops?: RouteStopInputPayload[];
}

export interface M2PlacementRef {
  placementId: string;
  stopId: string;
  stopName: string;
  physicalBoardId: string;
  boardNum: number;
  boardKind: string;
  boardSlotId: string | null;
  slotNum: number | null;
  routeStopId: string;
  routePatternId: string | null;
  lineId: string | null;
  displayOrder: number;
}

export interface M2HiddenRouteStopRef {
  hiddenId: string;
  stopId: string;
  stopName: string;
  routeStopId: string;
  routePatternId: string | null;
  lineId: string | null;
}

export interface M2ShelfRef {
  shelfId: string;
  stopId: string;
  shelfSpecId: string;
  physicalBoardCount: number;
}

export interface M2BoardRef {
  physicalBoardId: string;
  stopId: string;
  stopShelfId: string;
  boardNum: number;
  boardKind: string;
  capacitySlots: number;
}

export type M2RefTargetType = 'stop' | 'line' | 'route_pattern' | 'route_stop';

export interface M2ReferenceCheckResult {
  targetType: M2RefTargetType | string;
  targetIds: string[];
  hasBlockingReferences: boolean;
  totalReferences: number;
  placements: M2PlacementRef[];
  hiddenRouteStops: M2HiddenRouteStopRef[];
  shelves: M2ShelfRef[];
  boards: M2BoardRef[];
}

export interface BoardCapacityRecalcItem {
  physicalBoardId: string;
  stopId: string;
  stopName: string;
  boardNum: number;
  boardKind: string;
  capacitySlots: number;
  runningPlacementCount: number;
  suspendedPlacementCount: number;
  isOverCapacity: boolean;
  overflowSlots: number;
  remediationRequired: boolean;
  m4LockBlocked: boolean;
  m4BlockReason: string | null;
}

export interface CapacityRecalculationReport {
  triggered: boolean;
  affectedBoardCount: number;
  overCapacityBoardCount: number;
  m4LockBlocked: boolean;
  boards: BoardCapacityRecalcItem[];
}

export interface LineStatusChangeResult {
  item: LineRecord;
  previousStatus: string;
  effectivePatternStatuses: Array<Record<string, unknown>>;
  capacityRecalculation: CapacityRecalculationReport | null;
}

export interface PatternStatusChangeResult {
  item: PatternDetailView;
  previousStatus: string;
  capacityRecalculation: CapacityRecalculationReport | null;
}

export type PasteWriteMode = 'append' | 'replace' | 'insert';
export type CopyDirection = 'forward' | 'reverse';

export interface PasteCandidateStop {
  stopId: string;
  name: string;
  direction: string;
  status: string;
  lng: number | null;
  lat: number | null;
}

export interface PastePreviewRow {
  rowKey: string;
  lineNo: number;
  rawName: string;
  rawDirection: string;
  rawBadges: string[];
  status: 'exact' | 'ambiguous' | 'missing' | string;
  color: 'green' | 'yellow' | 'red' | string;
  matchedStopId: string | null;
  suggestedStopId: string | null;
  candidates: PasteCandidateStop[];
  reason: string;
}

export interface RemovedRouteStopSummary {
  routeStopId: string;
  stopId: string;
  stopName: string;
  seq: number;
  pass: number;
}

export interface PastePreviewResult {
  patternId: string;
  mode: PasteWriteMode;
  detectedFormat: string;
  exactCount: number;
  ambiguousCount: number;
  missingCount: number;
  rows: PastePreviewRow[];
  smartDisambiguation: Record<string, string>;
  removedRouteStops: RemovedRouteStopSummary[];
  removedM2References: M2ReferenceCheckResult | null;
}

export interface BatchPasteResult {
  item: PatternDetailView;
  insertedCount: number;
  skippedCount: number;
}

export interface CopySegmentUnresolvedStop {
  sourceSeq: number;
  sourceStopId: string;
  sourceStopName: string;
  sourceDirection: string;
}

export interface CopySegmentResult {
  item: PatternDetailView;
  copiedCount: number;
  unresolvedOppositeStops: CopySegmentUnresolvedStop[];
}

export interface ReverseSyncAnchorCandidate {
  insertIndex: number;
  insertAfterRouteStopId: string | null;
  insertBeforeRouteStopId: string | null;
  prevAnchorSeq: number | null;
  nextAnchorSeq: number | null;
  label: string;
}

export interface ReverseSyncPreviewStop {
  routeStopId: string | null;
  stopId: string;
  stopName: string;
  direction: string;
  seq: number;
  pass: number;
  isNew: boolean;
}

export interface ReverseSyncRow {
  rowKey: string;
  sourceIndex: number;
  sourceStopId: string;
  sourceStopName: string;
  sourceDirection: string;
  status: 'resolved' | 'unresolved' | string;
  reason: string | null;
  resolvedOppositeStop: OppositeStopCandidate | null;
  targetStopId: string | null;
  insertIndex: number | null;
  insertAfterRouteStopId: string | null;
  insertBeforeRouteStopId: string | null;
  candidateAnchors: ReverseSyncAnchorCandidate[];
  candidateStops: OppositeStopCandidate[];
}

export interface ReverseSyncPreviewResult {
  sourcePatternId: string;
  sourceRev: number;
  pairedPatternId: string;
  pairedRev: number;
  canAutoCommit: boolean;
  anchorStatus: 'resolved' | 'ambiguous' | 'asymmetric' | string;
  resolvedAnchor: ReverseSyncAnchorCandidate | null;
  candidateAnchors: ReverseSyncAnchorCandidate[];
  rows: ReverseSyncRow[];
  unresolvedRows: ReverseSyncRow[];
  sourcePreviewStops: ReverseSyncPreviewStop[];
  pairedPreviewStops: ReverseSyncPreviewStop[];
}

export interface ReverseSyncResolutionPayload {
  rowKey: string;
  action: 'insert' | 'skip';
  targetStopId?: string | null;
  insertAfterRouteStopId?: string | null;
  insertBeforeRouteStopId?: string | null;
  insertIndex?: number | null;
}

export interface ReverseSyncCommitResult {
  sourcePattern: PatternDetailView;
  pairedPattern: PatternDetailView;
  insertedSourceCount: number;
  insertedPairedCount: number;
  skippedPairedCount: number;
}

export interface GenerateReverseRow {
  rowKey: string;
  seq: number;
  sourceRouteStopId: string;
  sourceStopId: string;
  sourceStopName: string;
  sourceDirection: string;
  status: 'resolved' | 'unresolved' | string;
  reason: string | null;
  targetStopId: string | null;
  fallbackStopId: string;
  oppositeStop: OppositeStopCandidate | null;
  candidateStops: OppositeStopCandidate[];
}

export interface GenerateReversePreviewResult {
  sourcePatternId: string;
  sourceRev: number;
  lineId: string;
  canAutoCommit: boolean;
  suggestedName: string;
  suggestedDirectionKindCode: string;
  suggestedStartStopLabel: string | null;
  suggestedEndStopLabel: string | null;
  rows: GenerateReverseRow[];
  unresolvedRows: GenerateReverseRow[];
}

export interface GenerateReverseResolutionPayload {
  rowKey: string;
  action: 'use_stop' | 'use_original' | 'skip';
  targetStopId?: string | null;
}

export interface GenerateReverseCommitResult {
  sourcePattern: PatternDetailView;
  generatedPattern: PatternDetailView;
}

// ── Stacked Change Workspaces (Ticket 04) ────────────────────────────────

export type WorkspaceStatus = 'active' | 'published' | 'discarded';

export type WorkspaceAtomKind =
  | 'stop_fields'
  | 'line_common'
  | 'pattern_attrs'
  | 'pattern_stops'
  | 'stop_shelf'
  | 'physical_board'
  | 'hidden_route_stops';

export interface WorkspaceRecord {
  tenantId: string;
  id: string;
  name: string;
  effectiveDate: string;
  sortOrder: number;
  status: WorkspaceStatus | string;
  description: string;
  publishedLiveRev: number | null;
  publishedAt: string | null;
  publishedBySub: string | null;
  discardedAt: string | null;
  discardedBySub: string | null;
  publishReceiptJson: Record<string, unknown> | null;
  discardReceiptJson: Record<string, unknown> | null;
  chainRev: number;
  rev: number;
  createdBySub: string;
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceListResponse {
  items: WorkspaceSummary[];
  totalCount?: number;
  chainRev?: number;
  liveRev?: number;
  queueHeadWorkspaceId?: string | null;
}

export interface WorkspaceDeltaSummary {
  id: string;
  workspaceId: string;
  atomKind: WorkspaceAtomKind | string;
  entityId: string;
  op: 'upsert' | 'delete' | string;
  baseSnapshot: Record<string, unknown>;
  deltaPayload: Record<string, unknown>;
  conflictState: 'none' | 'unresolved' | 'resolved' | string;
  resolvedPayload: Record<string, unknown> | null;
  rev: number;
  updatedBySub: string;
  updatedAt: string;
}

export interface WorkspaceDetailResponse {
  item: WorkspaceRecord;
  deltas: WorkspaceDeltaSummary[];
  chainRev: number;
  liveRev: number;
  queuePosition: number | null;
  isQueueHead: boolean;
}

export interface BatchDeltaInputPayload {
  atomKind: WorkspaceAtomKind | string;
  entityId: string;
  op?: 'upsert' | 'delete';
  expectedRev?: number;
  baseSnapshot?: Record<string, unknown>;
  deltaPayload: Record<string, unknown>;
}

export interface WorkspaceMutationResult {
  item: WorkspaceRecord;
  chainRev: number;
  liveRev: number;
  resolvedAliases: Record<string, string>;
  appliedDeltaCount: number;
  prunedDeltaCount: number;
  deltas: WorkspaceDeltaSummary[];
}

export interface FieldConflictDiff {
  field: string;
  base: unknown;
  ours: unknown;
  theirs: unknown;
}

export interface AutoMergedField {
  deltaId: string;
  atomKind: WorkspaceAtomKind | string;
  entityId: string;
  field: string;
  base: unknown;
  merged: unknown;
}

export interface DeltaConflictItem {
  deltaId: string;
  deltaRev: number;
  workspaceId: string;
  atomKind: WorkspaceAtomKind | string;
  entityId: string;
  op: string;
  fields: FieldConflictDiff[];
}

export interface WorkspaceInvariantViolation {
  code: string;
  severity: string;
  entityType: string;
  entityId: string;
  message: string;
  details: Record<string, unknown>;
}

export interface CandidateRegionLevelSpec {
  name: string;
  adcode: string | null;
  labels: Record<string, string>;
}

export interface CandidateRegionPreviewItem {
  key: string;
  status: 'matched_existing' | 'pending_provision' | string;
  city: CandidateRegionLevelSpec | null;
  district: CandidateRegionLevelSpec | null;
  street: CandidateRegionLevelSpec | null;
  matchedCityId: string | null;
  matchedDistrictId: string | null;
  matchedStreetId: string | null;
  stopIds: string[];
  canCurrentPrincipalProvision: boolean;
}

export interface DeltaMergeStatusItem {
  deltaId: string;
  deltaRev: number;
  atomKind: WorkspaceAtomKind | string;
  entityId: string;
  op: string;
  mergeStatus: 'clean' | 'auto_merged' | 'conflict' | 'resolved' | string;
  conflictCount: number;
  autoMergedCount: number;
}

export interface WorkspaceMergePreview {
  referencePreview?: WorkspaceReferencePreview;
  workspace: WorkspaceRecord;
  chainRev: number;
  liveRev: number;
  isQueueHead: boolean;
  queueHeadWorkspaceId: string | null;
  parentDigest: string;
  previewDigest: string;
  deltas: DeltaMergeStatusItem[];
  autoMergedFields: AutoMergedField[];
  conflicts: DeltaConflictItem[];
  invariantViolations: WorkspaceInvariantViolation[];
  candidateRegions: CandidateRegionPreviewItem[];
  canPublish: boolean;
}

export interface ResolveConflictResult {
  deltaId: string;
  pruned: boolean;
  delta: WorkspaceDeltaSummary | null;
  workspaceRev: number;
  remainingConflictCount: number;
  previewDigest: string;
}

export interface ImpactBoardEntry {
  physicalBoardId: string;
  stopId: string;
  stopName: string;
  boardNum: number;
  boardKind: string;
  beforeRenderHash: string | null;
  afterRenderHash: string;
  changed: boolean;
  reason: 'new_board' | 'board_render_hash_changed' | 'board_render_hash_unchanged' | string;
}

export interface RetiredBoardInfo {
  physicalBoardId: string;
  stopId: string;
  stopName: string;
  boardNum: number;
}

export interface WorkspaceImpactBoardsResponse {
  workspaceId: string;
  chainRev: number;
  liveRev: number;
  previewDigest: string;
  evaluatedBoardCount: number;
  impactedBoardCount: number;
  zeroDiffBoardCount: number;
  impactedBoards: ImpactBoardEntry[];
  zeroDiffBoards: ImpactBoardEntry[];
  retiredBoards: RetiredBoardInfo[];
}

export interface ProvisionedRegionEntry {
  id: string;
  level: string;
  parentId: string | null;
  adcode: string | null;
  name: string;
  source: string;
}

export interface PublishWorkspaceResult {
  item: WorkspaceRecord;
  publishedLiveRev: number;
  chainRev: number;
  previewDigest: string;
  receipt: Record<string, unknown>;
  outboxEventType: string;
  provisionedRegions: ProvisionedRegionEntry[];
  reusedRegions: ProvisionedRegionEntry[];
  candidateBoardCount: number;
}

export interface QueueOrderEntry {
  workspaceId: string;
  name: string;
  effectiveDate: string;
  sortOrder: number;
  position: number;
}

export interface DownstreamWorkspaceImpact {
  workspaceId: string;
  name: string;
  effectiveDate: string;
  sortOrder: number;
  parentBaselineChanged: boolean;
  conflictsBeforeCount: number;
  conflictsAfterCount: number;
  invariantViolationCount: number;
  newConflicts: DeltaConflictItem[];
  previewDigest: string;
}

export interface DiscardPreviewResponse {
  workspaceId: string;
  status: string;
  canDiscard: boolean;
  chainRev: number;
  workspaceRev: number;
  discardPreviewDigest: string;
  downstreamWorkspaces: DownstreamWorkspaceImpact[];
  affectedProductionIntents: Array<Record<string, unknown>>;
  affectedBatches: Array<Record<string, unknown>>;
  historicalDeliveries: Array<Record<string, unknown>>;
  candidateRegionsToDrop: CandidateRegionPreviewItem[];
}

export interface DiscardWorkspaceResult {
  item: WorkspaceRecord;
  chainRev: number;
  receipt: Record<string, unknown>;
  voidedIntentCount: number;
  cancelledBatchCount: number;
  invalidatedApprovalIds: string[];
  downstreamRecomputed: DownstreamWorkspaceImpact[];
}

export interface PrebuiltBoardDriftEntry {
  workspaceId: string;
  intentId: string;
  stopId: string;
  physicalBoardId: string;
  status: string;
  previousRenderHash: string;
  projectedRenderHash: string | null;
  drifted: boolean;
}

export interface ReschedulePreviewResponse {
  workspaceId: string;
  chainRev: number;
  workspaceRev: number;
  reschedulePreviewDigest: string;
  beforeOrder: QueueOrderEntry[];
  afterOrder: QueueOrderEntry[];
  affectedWorkspaces: DownstreamWorkspaceImpact[];
  prebuiltBoardDrift: PrebuiltBoardDriftEntry[];
  approvalsToInvalidate: Array<Record<string, unknown>>;
}

export interface RescheduleWorkspaceResult {
  item: WorkspaceRecord;
  previousEffectiveDate: string;
  previousSortOrder: number;
  chainRev: number;
  queueOrder: QueueOrderEntry[];
  affectedWorkspaces: DownstreamWorkspaceImpact[];
  invalidatedApprovalIds: string[];
}

// ── Generic DataIO (Ticket 05) ───────────────────────────────────────────

export type DataImportDataset =
  | 'stops'
  | 'lines'
  | 'patterns'
  | 'master_code_tables'
  | 'master_regions'
  | 'master_companies'
  | 'master_landmarks'
  | 'master_metro'
  | 'placements';

export type DataExportDataset = 'stops' | 'lines' | 'boards' | 'outputs' | 'audit_logs';

export interface StagedUploadResult {
  stagedResourceId: string;
  stagedHandle: string;
  tenantId: string;
  fileName: string;
  sha256: string;
  byteSize: number;
  mimeType: string;
  detectedFormat: string;
  storageKey: string;
  createdAt: string;
}

export interface ImportCellIssue {
  file: string;
  sheet: string;
  row: number;
  column: string;
  code: string;
  message: string;
}

export interface ImportRowWarning {
  file: string;
  sheet: string;
  row: number;
  column: string;
  ruleCode: string;
  severity: string;
  label: string;
  message: string;
}

export interface ImportRowSummary {
  file: string;
  sheet: string;
  row: number;
  dataset: string;
  action: 'create' | 'update' | 'unchanged' | 'error' | string;
  label: string;
  existingId?: string | null;
  legacyId?: string | null;
  message: string;
}

export interface ImportCandidateRegion {
  path: string;
  city: string | null;
  district: string | null;
  street: string | null;
  adcode: string | null;
}

export interface ImportPreviewResponse {
  diagnosticPageCount?: number;
  previewId: string;
  dataset: string;
  datasets: string[];
  stagedResourceId: string;
  fileName: string;
  fileSha256: string;
  importDigest: string;
  track: Record<string, unknown>;
  baseRev: number;
  expiresAt: string;
  canCommit: boolean;
  totalRowCount: number;
  validRowCount: number;
  errorRowCount: number;
  toCreateCount: number;
  toUpdateCount: number;
  unchangedCount: number;
  sheets: string[];
  errors: ImportCellIssue[];
  warnings: ImportRowWarning[];
  regionResults?: ImportRegionResult[];
  candidateRegions: ImportCandidateRegion[];
  autoCreatedRegions: string[];
  rows: ImportRowSummary[];
  diagnosticsCasSha256: string | null;
}

export interface LegacyIdMapping {
  dataset: string;
  legacyId: string;
  entityId: string;
}

export interface ImportCommitReceipt {
  handover?: { effectiveDate: string; maintainer: string };
  previewId: string;
  dataset: string;
  datasets: string[];
  fileSha256: string;
  importDigest: string;
  track: Record<string, unknown>;
  createdCount: number;
  updatedCount: number;
  unchangedCount: number;
  createdIds: string[];
  updatedIds: string[];
  unchangedIds: string[];
  entityIds: string[];
  legacyIdMappings: LegacyIdMapping[];
  provisionedRegions?: ProvisionedRegionEntry[];
  committedAt: string;
}

export interface DataExportResult {
  /** Stop CSV/XLSX receipts retain the original expiry and require authenticated download. */
  downloadReceiptId?: string;
  viewVersion?: string | null;
  snapshotDigest?: string | null;
  filterDigest?: string;
  exportResourceId: string;
  dataset: string;
  format: string;
  fileName: string;
  mimeType: string;
  rowCount: number;
  sheetCount: number;
  sha256: string;
  byteSize: number;
  storageKey: string;
  downloadUrl: string;
  expiresInSecs: number;
  expiresAt: string;
}

import type { AutoArrangeConfirmation, AutoArrangeReceipt, TrackRef } from '@hbads-busbox/api-client';

export type BoardKind = 'FULL' | 'SLOTTED';
export type SlotKind = 'ROUTE' | 'STATIC_INSERT';
export type ShelfSpecStatus = 'active' | 'disabled';

// ── 1. Shelf Specifications (`m2_shelf_spec`, TenantGlobal) ───────────────

export interface ShelfSpecSlotDef {
  id: string;
  sourceSlotId: string;
  slotNum: number;
  slotNo: string; // '001'..'015'
  slotKind: SlotKind | string;
  widthUm: number;
  heightUm: number;
  widthMm: number;
  heightMm: number;
  defaultTemplateId: string | null;
}

export interface ShelfSpecBoardDef {
  id: string;
  sourceBoardKey: string;
  orientationCode: string;
  boardKind: BoardKind | string;
  widthUm: number;
  heightUm: number;
  widthMm: number;
  heightMm: number;
  maxCapacity: number;
  defaultTemplateId: string | null;
  slots: ShelfSpecSlotDef[];
}

export interface ShelfSpecRecord {
  id: string;
  tenantId: string;
  name: string;
  shelfTypeCode: string;
  description: string;
  noPhysicalShelfDefault: boolean;
  refImageCasSha256: string | null;
  enabled: boolean;
  status: ShelfSpecStatus | string;
  boards: ShelfSpecBoardDef[];
  referencingStopCount: number;
  rev: number;
  createdAt: string;
  updatedAt: string;
}

export interface ShelfSpecListResponse {
  items: ShelfSpecRecord[];
  totalCount: number;
}

export interface ShelfSpecReferencingStop {
  stopId: string;
  stopName: string;
  shelfId: string;
  trackKind: 'live' | 'workspace' | string;
  workspaceId?: string | null;
  workspaceName?: string | null;
}

export interface ShelfSpecSlotInput {
  id?: string | null;
  sourceSlotId?: string | null;
  slotNum?: number;
  slotNo?: string;
  slotKind: SlotKind;
  widthUm?: number;
  heightUm?: number;
  widthMm?: number | string;
  heightMm?: number | string;
  defaultTemplateId?: string | null;
}

export interface ShelfSpecBoardInput {
  id?: string | null;
  sourceBoardKey?: string | null;
  orientationCode: string;
  boardKind: BoardKind;
  widthUm?: number;
  heightUm?: number;
  widthMm?: number | string;
  heightMm?: number | string;
  maxCapacity?: number;
  defaultTemplateId?: string | null;
  slots?: ShelfSpecSlotInput[];
}

export interface CreateShelfSpecInput {
  id?: string;
  name: string;
  shelfTypeCode: string;
  description?: string;
  noPhysicalShelfDefault?: boolean;
  refImageCasSha256?: string | null;
  boards: ShelfSpecBoardInput[];
}

export interface UpdateShelfSpecInput {
  baseRev: number;
  name?: string;
  shelfTypeCode?: string;
  description?: string;
  noPhysicalShelfDefault?: boolean;
  refImageCasSha256?: string | null;
  boards?: ShelfSpecBoardInput[];
}

export interface DeleteShelfSpecResult {
  deleted: boolean;
  item: ShelfSpecRecord;
}

// ── 2. Shared Layout & Board Views (`m2_stop_shelf` / `m2_board_placement`) ─

export interface PassingRouteStopInfo {
  routeStopId: string;
  stopId: string;
  lineId: string;
  lineName: string;
  lineNumber: string;
  routePatternId: string;
  patternName: string;
  directionKindCode: string;
  serviceTime: string | null;
  patternSortOrder: number;
  seq: number;
  pass: number;
  effectiveStatus: 'running' | 'suspended' | string;
}

export interface PlacementView {
  placementId: string;
  id: string;
  stopId: string;
  physicalBoardId: string;
  boardSlotId: string | null;
  slotNum: number | null;
  routeStopId: string;
  displayOrder: number;
  intentionalClone: boolean;
  lineId: string | null;
  lineName: string;
  lineNumber: string;
  routePatternId: string | null;
  patternName: string;
  directionKindCode: string;
  seq: number | null;
  pass: number | null;
  effectiveStatus: 'running' | 'suspended' | string;
}

export interface BoardSlotView {
  id: string;
  physicalBoardId: string;
  sourceSlotId: string;
  slotKind: SlotKind | string;
  slotNum: number;
  slotNo: string;
  displayOrder: number;
  widthUm: number;
  heightUm: number;
  widthMm: number;
  heightMm: number;
  templateId: string | null;
  effectiveTemplateId: string | null;
  staticParamsJson: Record<string, unknown>;
  placement: PlacementView | null;
}

export interface PhysicalBoardView {
  id: string;
  stopId: string;
  stopShelfId: string;
  sourceBoardKey: string;
  sourceSpecBoardId: string | null;
  orientationCode: string;
  boardKind: BoardKind | string;
  boardNum: number;
  widthUm: number;
  heightUm: number;
  widthMm: number;
  heightMm: number;
  capacitySlots: number;
  effectiveCapacity: number;
  activeUsedCapacity: number;
  suspendedCount: number;
  remainingCapacity: number;
  overCapacity: boolean;
  overflowCount: number;
  templateId: string | null;
  effectiveTemplateId: string | null;
  missingTemplate: boolean;
  rev: number;
  slots: BoardSlotView[];
  placements: PlacementView[];
}

export interface StopShelfView {
  id: string;
  stopId: string;
  shelfNumber: number;
  shelfSpecId: string | null;
  shelfSpecRev: number;
  shelfTypeCode: string;
  specNameSnapshot: string;
  specBoardsSnapshotJson: unknown;
  noPhysicalShelf: boolean;
  materialDescription: string;
  sortOrder: number;
  rev: number;
  boards: PhysicalBoardView[];
}

export interface StopLayoutSummary {
  shelfCount: number;
  boardCount: number;
  totalPlacements: number;
  activePlacementCount: number;
  suspendedPlacementCount: number;
  waitingCount: number;
  hiddenCount: number;
  pendingCount: number;
  overCapacityBoardCount: number;
  anyOverCapacity: boolean;
}

export interface StopLayoutView {
  stopId: string;
  stopName: string;
  stopEnName: string | null;
  stopDirection: string;
  cityId: string | null;
  districtId: string | null;
  streetId: string | null;
  stopStatus: string;
  stopRev: number;
  baseRev: number;
  shelves: StopShelfView[];
  waitingPool: PassingRouteStopInfo[];
  hiddenPool: PassingRouteStopInfo[];
  hiddenRouteStopIds: string[];
  suspendedOnBoard: PlacementView[];
  summary: StopLayoutSummary;
}

// ── 3. Stop Shelves (`m2_stop_shelf`) ─────────────────────────────────────

export interface StopShelvesListResult {
  stopId: string;
  stopRev: number;
  baseRev: number;
  items: StopShelfView[];
}

export interface MountShelfInput {
  track: TrackRef;
  baseRev: number;
  shelfSpecId?: string | null;
  shelfTypeCode?: string;
  specNameSnapshot?: string;
  noPhysicalShelf?: boolean;
  materialDescription?: string;
  customBoards?: ShelfSpecBoardInput[];
}

export interface MountShelfResult {
  item: StopShelfView;
  stopId: string;
  stopRev: number;
  createdBoardIds: string[];
}

export interface UpdateShelfInput {
  track: TrackRef;
  baseRev: number;
  noPhysicalShelf?: boolean;
  materialDescription?: string;
  shelfTypeCode?: string;
  specNameSnapshot?: string;
  clearVisiblePlacements?: boolean;
}

export interface UpdateShelfResult {
  item: StopShelfView;
  stopId: string;
  stopRev: number;
  clearedPlacementIds: string[];
  reclaimedToWaitingPoolRouteStopIds: string[];
  affectedBoardIds: string[];
}

export interface SwitchSpecInput {
  track: TrackRef;
  targetShelfSpecId: string;
  previewOnly: boolean;
  baseRev?: number;
}

export interface OverflowedPlacementItem {
  placementId: string;
  routeStopId: string;
  fromBoardId: string;
  fromBoardNum: number;
  fromSlotNum: number | null;
  lineName: string;
  patternName: string;
  effectiveStatus: string;
  outcome: 'reclaimed_to_waiting_pool' | 'removed_duplicate_copy' | 'removed_suspended' | string;
  reason: string;
}

export interface PreservedStaticSlotInfo {
  boardId: string;
  slotId: string;
  sourceSlotId: string;
  templateId: string | null;
  staticParamsJson: Record<string, unknown>;
}

export interface SwitchSpecResult {
  previewOnly: boolean;
  shelf: StopShelfView;
  stopId: string;
  stopRev: number;
  retainedPlacementCount: number;
  overflowedPlacements: OverflowedPlacementItem[];
  reclaimedToWaitingPoolRouteStopIds: string[];
  silentlyRemovedDuplicateRouteStopIds: string[];
  removedSuspendedRouteStopIds: string[];
  preservedStaticSlots: PreservedStaticSlotInfo[];
  bindingChanges: string[];
  affectedBoardIds: string[];
  retiredBoardIds: string[];
}

export interface RemoveShelfResult {
  deleted: boolean;
  shelfId: string;
  stopId: string;
  stopRev: number;
  removedBoardIds: string[];
  reclaimedToWaitingPoolRouteStopIds: string[];
  silentlyRemovedDuplicateRouteStopIds: string[];
  removedSuspendedRouteStopIds: string[];
}

// ── 4. Board Ledger, Save Layout, Clone & Hidden (`m2_board_placement`) ──

export interface BoardLedgerFilterInput {
  track: TrackRef;
  q?: string;
  cityIds?: readonly string[];
  districtIds?: readonly string[];
  streetIds?: readonly string[];
  lineIds?: readonly string[];
  stopIds?: readonly string[];
  shelfTypeCodes?: readonly string[];
  boardKind?: BoardKind | '';
  widthUm?: number;
  heightUm?: number;
  sizes?: readonly string[];
  overCapacity?: boolean;
  hasSuspended?: boolean;
  unplacedWaiting?: boolean;
  noPhysicalShelf?: boolean;
  missingTemplate?: boolean;
  withoutShelf?: boolean;
  limit?: number;
  offset?: number;
}

export interface BoardSizeFacet {
  widthUm: number;
  heightUm: number;
  widthMm: number;
  heightMm: number;
  label: string;
}

export interface BoardLedgerItem {
  physicalBoardId: string;
  stopId: string;
  stopName: string;
  stopEnName: string | null;
  stopDirection: string;
  cityId: string | null;
  districtId: string | null;
  streetId: string | null;
  stopShelfId: string;
  shelfNumber: number;
  shelfTypeCode: string;
  specNameSnapshot: string;
  noPhysicalShelf: boolean;
  boardNum: number;
  orientationCode: string;
  boardKind: BoardKind | string;
  widthUm: number;
  heightUm: number;
  widthMm: number;
  heightMm: number;
  sizeLabel: string;
  capacitySlots: number;
  effectiveCapacity: number;
  activeUsedCapacity: number;
  suspendedCount: number;
  remainingCapacity: number;
  overCapacity: boolean;
  overflowCount: number;
  waitingCount: number;
  templateId: string | null;
  effectiveTemplateId: string | null;
  missingTemplate: boolean;
  placementCount: number;
  placements: PlacementView[];
  stopRev: number;
}

export interface StopLedgerSummaryItem {
  stopId: string;
  stopName: string;
  stopEnName: string | null;
  stopDirection: string;
  cityId: string | null;
  districtId: string | null;
  streetId: string | null;
  shelfCount: number;
  boardCount: number;
  passingRouteCount: number;
  waitingCount: number;
  suspendedOnBoardCount: number;
  overCapacityBoardCount: number;
  noPhysicalShelfCount: number;
  missingTemplateBoardCount: number;
  stopRev: number;
}

export interface BoardLedgerSummary {
  totalBoards: number;
  overCapacityBoardCount: number;
  suspendedBoardCount: number;
  missingTemplateBoardCount: number;
  noPhysicalShelfBoardCount: number;
  stopsWithWaitingCount: number;
  stopsWithoutShelfCount: number;
}

export interface BoardLedgerResponse {
  items: BoardLedgerItem[];
  totalCount: number;
  stopSummaries: StopLedgerSummaryItem[];
  availableSizes: BoardSizeFacet[];
  summary: BoardLedgerSummary;
}

export interface SavePlacementInput {
  placementId: string;
  routeStopId: string;
  boardSlotId?: string | null;
  displayOrder?: number;
  intentionalClone?: boolean;
}

export interface SaveBoardSlotInput {
  id: string;
  sourceSlotId: string;
  slotKind: SlotKind;
  slotNum: number;
  displayOrder?: number;
  widthUm?: number;
  heightUm?: number;
  widthMm?: number | string;
  heightMm?: number | string;
  templateId?: string | null;
  staticParamsJson?: Record<string, unknown>;
  placement?: SavePlacementInput | null;
}

export interface SaveBoardInput {
  id: string;
  sourceBoardKey?: string | null;
  sourceSpecBoardId?: string | null;
  orientationCode: string;
  boardKind: BoardKind;
  boardNum: number;
  widthUm?: number;
  heightUm?: number;
  widthMm?: number | string;
  heightMm?: number | string;
  capacitySlots?: number;
  templateId?: string | null;
  slots?: SaveBoardSlotInput[];
  placements?: SavePlacementInput[];
}

export interface SaveShelfInput {
  id: string;
  shelfNumber: number;
  shelfSpecId?: string | null;
  shelfSpecRev?: number;
  shelfTypeCode: string;
  specNameSnapshot: string;
  specBoardsSnapshotJson?: unknown;
  noPhysicalShelf: boolean;
  materialDescription: string;
  sortOrder?: number;
  boards: SaveBoardInput[];
}

export interface SaveLayoutInput {
  track: TrackRef;
  baseRev: number;
  shelves: SaveShelfInput[];
  hiddenRouteStopIds: string[];
}

export interface ClonePlacementInput {
  track: TrackRef;
  baseRev: number;
  sourcePlacementId?: string;
  routeStopId?: string;
  targetBoardId: string;
  targetBoardSlotId?: string | null;
  displayOrder?: number;
}

export interface ClonePlacementResult {
  placement: PlacementView;
  stopId: string;
  stopRev: number;
  layout: StopLayoutView;
}

export interface ToggleHiddenInput {
  track: TrackRef;
  baseRev: number;
  routeStopId: string;
  hidden?: boolean;
  removeVisiblePlacements?: boolean;
}

export interface ToggleHiddenResult {
  stopId: string;
  routeStopId: string;
  hidden: boolean;
  removedPlacementIds: string[];
  affectedBoardIds: string[];
  stopRev: number;
  layout: StopLayoutView;
}

// ── 5. Universal Auto-Arrange (`m2_auto_arrange`) ─────────────────────────

export interface AutoArrangePreviewInput {
  track: TrackRef;
  stopIds: string[];
  sortExistingFullBoards?: boolean;
}

export interface AutoArrangePlacedItem {
  placementId: string;
  routeStopId: string;
  lineId: string;
  lineName: string;
  lineNumber: string;
  routePatternId: string;
  patternName: string;
  physicalBoardId: string;
  boardNum: number;
  boardSlotId: string | null;
  slotNum: number | null;
  displayOrder: number;
}

export interface AutoArrangeStopPlan {
  stopId: string;
  stopName: string;
  baseRev: number;
  shelfCount: number;
  placed: AutoArrangePlacedItem[];
  unplacedCount: number;
  unplacedRouteStopIds: string[];
  pinnedSuspendedCount: number;
  skippedNoPhysicalShelfCount: number;
  reason: string | null;
}

export interface AutoArrangePreviewResult extends AutoArrangeReceipt {
  stopCount: number;
  requiresWorkspace: boolean;
  totalPlacedCount: number;
  totalUnplacedCount: number;
  stops: AutoArrangeStopPlan[];
}

export interface AutoArrangeCommitInput extends AutoArrangePreviewInput, AutoArrangeConfirmation {
  baseRev: number;
}

export interface AutoArrangeCommitResult {
  stopCount: number;
  totalPlacedCount: number;
  totalUnplacedCount: number;
  newRevs: Record<string, number>;
  affectedBoardIds: string[];
  stops: AutoArrangeStopPlan[];
}

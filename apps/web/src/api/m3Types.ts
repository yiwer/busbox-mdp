import type { TemplateKind } from '@hbads-busbox/api-client';

// ── M3 StaticSchema (`m3_schema`) ───────────────────────────────────────────

export type SchemaKind = 'builtin' | 'custom';

export interface StaticSchemaRecord {
  id: string;
  tenantId: string;
  urn: string;
  slug: string;
  versionNum: number;
  schemaKind: SchemaKind | string;
  title: string | null;
  description: string | null;
  templateKind: TemplateKind | string | null;
  isReserved: boolean;
  isLatest: boolean;
  schemaJson: Record<string, unknown>;
  sourceProjectionHash: string;
  publishedBySub: string;
  publishedAt: string;
}

export interface SchemaVersionSummary {
  id: string;
  urn: string;
  versionNum: number;
  sourceProjectionHash: string;
  publishedBySub: string;
  publishedAt: string;
  isLatest: boolean;
}

export interface SchemaListResponse {
  items: StaticSchemaRecord[];
  totalCount: number;
  syncRev: number;
}

export interface SchemaDetailResponse {
  item: StaticSchemaRecord;
  versions: SchemaVersionSummary[];
}

export type DriftClassification = 'safe' | 'breaking';

export interface SchemaFieldDriftItem {
  path: string;
  changeKind: string;
  classification: DriftClassification;
  before?: unknown;
  after?: unknown;
  message: string;
}

export interface BuiltinSchemaDriftReport {
  slug: string;
  displayName: string;
  templateKind: TemplateKind | string;
  isReserved: boolean;
  currentSchemaId: string;
  currentUrn: string;
  currentVersionNum: number;
  nextUrn: string;
  nextVersionNum: number;
  hasDrift: boolean;
  hasBreakingChanges: boolean;
  safeChanges: SchemaFieldDriftItem[];
  breakingChanges: SchemaFieldDriftItem[];
}

export interface SchemaDriftReport {
  hasDrift: boolean;
  hasBreakingChanges: boolean;
  syncRev: number;
  m1ProjectionHash: string;
  safeChangeCount: number;
  breakingChangeCount: number;
  driftedSchemas: BuiltinSchemaDriftReport[];
  schemas: BuiltinSchemaDriftReport[];
}

export interface SchemaPublishSyncInput {
  baseRev: number;
  slugs?: string[];
  rejectBreaking?: boolean;
}

export interface SchemaPublishSyncResult {
  published: StaticSchemaRecord[];
  unchangedSlugs: string[];
  syncRev: number;
  hasBreakingChanges: boolean;
}

export interface NestedFieldSpec {
  path: string;
  displayName: string;
  schemaType: 'string' | 'number' | 'integer' | 'boolean' | 'array' | 'object' | string;
  itemsType?: string;
  required?: boolean;
  nonBlank?: boolean;
  description?: string;
  xRwKind?: string;
  enumCodes?: string[];
  isCustomField?: boolean;
  isCodeTable?: boolean;
}

export interface CreateCustomSchemaInput {
  slug: string;
  title?: string;
  description?: string;
  templateKind?: TemplateKind | string;
  schemaJson?: Record<string, unknown>;
  fields?: NestedFieldSpec[];
}

export type FieldChangeAction =
  | 'rename'
  | 'change_type'
  | 'rename_and_change_type'
  | 'remove'
  | 'disable'
  | 'tighten_constraints'
  | 'tighten_enum'
  | 'add_required';

export interface FieldChangeSpec {
  path: string;
  action: FieldChangeAction;
  nextPath?: string;
  nextType?: string;
  nextRequired?: boolean;
  nextEnumCodes?: string[];
  note?: string;
}

export interface FieldChangeProposalInput {
  customFieldId?: string;
  scope: 'stop' | 'line' | 'route_stop' | string;
  fieldKey: string;
  changeType: FieldChangeAction | string;
  newFieldKey?: string;
  newDataType?: string;
  newCodeTableCategory?: string;
  newAllowedCodes?: string[];
  newRequired?: boolean;
  expectedPreviewDigest?: string;
  migrateData?: boolean;
}

export interface LegacyFieldChangePreviewInput {
  schemaId: string;
  schemaUrn?: string;
  changes: FieldChangeSpec[];
}

export type FieldChangePreviewInput = FieldChangeProposalInput | LegacyFieldChangePreviewInput;

export interface FieldChangeTemplateRef {
  templateId: string;
  templateName: string;
  templateKind: TemplateKind | string;
  publishedVersion?: number | null;
  isParent?: boolean;
  hasDirectUse?: boolean;
  childTemplateIds?: string[];
  uses?: Array<Record<string, unknown>>;
  useLabels?: string[];
  isSubcomponent?: boolean;
  parentTemplateId?: string;
  parentTemplateName?: string;
  nodePath: string;
  expression?: string;
  reason?: string;
}

export interface FieldChangeWorkspaceCount {
  workspaceId: string;
  workspaceName: string;
  distinctRecordCount: number;
  recordCount?: number;
  distinctValueCount?: number;
  inheritedCount?: number;
}

export interface FieldChangeValueCounts {
  live: {
    recordCount: number;
    distinctValueCount: number;
    distinctValues: unknown[];
    unconvertibleCount: number;
  };
  workspaces: Array<{
    workspaceId: string;
    workspaceName: string;
    recordCount: number;
    distinctValueCount: number;
    distinctValues: unknown[];
    unconvertibleCount: number;
  }>;
  totalChangedRecordCount: number;
  totalDistinctChangedValueCount: number;
}

export interface FieldChangePreviewResult {
  schemaId: string;
  schemaUrn: string;
  schemaSlug: string;
  scope?: string;
  fieldKey?: string;
  newFieldKey?: string;
  newDataType?: string;
  changeType?: string;
  isBreaking?: boolean;
  previewDigest?: string;
  hasBreakingChanges: boolean;
  canApply: boolean;
  reviewToken?: string;
  affectedTemplates: FieldChangeTemplateRef[];
  affectedParentTemplates: FieldChangeTemplateRef[];
  affectedBoardsLive?: Array<Record<string, unknown>>;
  affectedBoardsWorkspaces?: Array<Record<string, unknown>>;
  valueCounts?: FieldChangeValueCounts;
  unconvertibleRecords?: Array<Record<string, unknown>>;
  liveDistinctCount: number;
  workspaceCounts: FieldChangeWorkspaceCount[];
  totalDistinctCount: number;
  frozenSnapshotCount: number;
  diagnostics: Array<{ level: string; code: string; path: string; message: string }>;
  changes: Array<{
    path: string;
    action: string;
    nextPath?: string;
    classification?: DriftClassification;
  }>;
}

export interface LegacyFieldChangeApplyInput {
  schemaId: string;
  schemaUrn?: string;
  changes: FieldChangeSpec[];
  reviewToken?: string;
  baseRev?: number;
}

export type FieldChangeApplyInput = FieldChangeProposalInput | LegacyFieldChangeApplyInput;

export interface FieldChangeApplyResult {
  fieldChangeId?: string;
  preview?: FieldChangePreviewResult;
  publishedSchema?: StaticSchemaRecord;
  publishedSchemas?: StaticSchemaRecord[];
  suspendedTemplateIds: string[];
  suspendedParentTemplateIds: string[];
  migratedLiveCount?: number;
  migratedWorkspaceDeltaCount?: number;
  preChangeFingerprintCount?: number;
  appliedCount: number;
}

// ── M3 Design Tokens (`m3_design_token`) ────────────────────────────────────

export interface ResolvedColor {
  r: number;
  g: number;
  b: number;
  a: number;
  cmyk?: [number, number, number, number];
  spot?: string;
}

export interface ResolvedTypography {
  fontFamily: string;
  fontSizeMm: number;
  fontWeight?: number;
  lineHeight?: number;
}

export type TokenValue =
  | { kind: 'color'; value: ResolvedColor }
  | { kind: 'dimensionMm'; value: number }
  | { kind: 'number'; value: number }
  | { kind: 'fontFamily'; value: string }
  | { kind: 'typography'; value: ResolvedTypography }
  | { kind: 'string'; value: string };

export interface DesignTokenRecord {
  id: string;
  tenantId: string;
  name: string;
  description: string;
  tokensDtcgJson: Record<string, unknown>;
  themesJson: Record<string, Record<string, unknown>>;
  activeThemeName: string;
  isActivePrintTheme: boolean;
  previousTokensDtcgJson: Record<string, unknown> | null;
  rev: number;
  createdAt: string;
  updatedAt: string;
}

export interface DesignTokenListResponse {
  items: DesignTokenRecord[];
  totalCount: number;
  activePrintThemeId: string | null;
}

export interface DesignTokenDetail {
  item: DesignTokenRecord;
  themeNames: string[];
  effectiveTheme: string;
  resolvedTokens: Record<string, TokenValue>;
  resolvedHash: string;
  exportDtcgJson: Record<string, unknown>;
}

export interface UpsertDesignTokenInput {
  name: string;
  description?: string;
  tokensDtcgJson: Record<string, unknown>;
  themesJson?: Record<string, Record<string, unknown>>;
  activeThemeName?: string;
  baseRev?: number;
}

export interface UpsertDesignTokenResult extends DesignTokenDetail {
  created: boolean;
}

export interface ThemeActivationResult {
  item: DesignTokenRecord;
  effectiveTheme: string;
  resolvedTokens: Record<string, TokenValue>;
  exportDtcgJson: Record<string, unknown>;
  previousThemeId: string | null;
  previousThemeName: string | null;
  previousResolvedHash: string | null;
  nextResolvedHash: string;
  changedTokenPaths: string[];
}

// ── M3 CAS Resources (`m3_cas_resource`) ────────────────────────────────────

export type CasResourceKind = 'image' | 'font' | 'pin_icon';

export interface CasAssetRecord {
  id: string;
  tenantId: string;
  resourceKind: CasResourceKind | string;
  name: string;
  sha256: string;
  prefixedSha256: string;
  resourceRef: string;
  previousSha256: string | null;
  byteSize: number;
  mimeType: string;
  storageKey: string;
  categoryGroup: string;
  tags: string[];
  isFallbackFont: boolean;
  logicalKey: string | null;
  metadataJson: Record<string, unknown>;
  rev: number;
  createdBySub: string;
  createdAt: string;
  updatedAt: string;
}

export interface CasAssetListResponse {
  items: CasAssetRecord[];
  totalCount: number;
  categoryGroups: string[];
  fallbackFontId: string | null;
}

export interface CommitResourceItemInput {
  resourceKind: CasResourceKind;
  name: string;
  contentBase64: string;
  expectedSha256?: string;
  mimeType: string;
  categoryGroup?: string;
  tags?: string[];
  isFallbackFont?: boolean;
  logicalKey?: string;
  metadataJson?: Record<string, unknown>;
}

export interface CommitUploadResult {
  item?: CasAssetRecord;
  items: CasAssetRecord[];
  committedCount: number;
}

export interface CasDownloadUrlResult {
  resourceId: string;
  resourceKind: string;
  name: string;
  sha256: string;
  prefixedSha256: string;
  byteSize: number;
  mimeType: string;
  storageKey: string;
  presignedUrl: string;
  expiresInSecs: number;
  expiresAt: string;
}

export type GlyphCoverageStatus = 'primary' | 'fallback' | 'missing';

export interface GlyphProbeCharResult {
  ch: string;
  codepoint: string;
  status: GlyphCoverageStatus;
  resolvedFontId?: string;
  glyphId?: number;
}

export interface FontGlyphProbeReport {
  primaryFontId: string;
  fallbackFontIds: string[];
  sampleText: string;
  totalChars: number;
  primaryCovered: number;
  fallbackCovered: number;
  missingCount: number;
  chars: GlyphProbeCharResult[];
  diagnostics: Array<{
    level: string;
    code: string;
    path: string;
    message: string;
  }>;
}

export interface ProbeFontGlyphsResult {
  resourceId: string;
  fontName: string;
  isFallbackFont: boolean;
  fallbackFonts: Array<{ id: string; name: string; sha256: string }>;
  report: FontGlyphProbeReport;
}

export interface ResourceTemplateRef {
  templateId: string;
  templateName: string;
  graphKind: 'draft' | 'published' | string;
  releaseId?: string;
  nodePath: string;
  targetRef: string;
}

export interface ResourceShelfRef {
  shelfSpecId: string;
  shelfSpecName: string;
}

export interface ResourceBoardSlotRef {
  physicalBoardId: string;
  boardSlotId: string;
  sourceSlotId: string;
}

export interface ResourceMasterDataRef {
  entityType: string;
  entityId: string;
  entityName: string;
}

export interface ResourceReferencesReport {
  resourceId: string;
  resourceKind: string;
  sha256: string;
  prefixedSha256: string;
  inUse: boolean;
  totalRefCount: number;
  templateRefs: ResourceTemplateRef[];
  shelfRefs: ResourceShelfRef[];
  boardSlotRefs: ResourceBoardSlotRef[];
  masterDataRefs: ResourceMasterDataRef[];
}

export interface ReplaceAssetBytesResult {
  item: CasAssetRecord;
  previousSha256: string;
  newSha256: string;
  previousPrefixedSha256: string;
  newPrefixedSha256: string;
  previousStorageKey: string;
  newStorageKey: string;
  references: ResourceReferencesReport;
}

export interface DeleteResourceResult {
  deleted: boolean;
  item: CasAssetRecord;
}

// ── M3 Templates, Patch, Preview & Dependency Impact (`m3_template*`) ───────

export type TemplateAdaptationStatus = 'active' | 'pending_adaptation' | string;

export interface TemplateRecord {
  id: string;
  tenantId: string;
  name: string;
  description: string;
  templateKind: TemplateKind | string;
  staticSchemaId: string;
  schemaUrn: string;
  widthUm: number;
  heightUm: number;
  widthMm: number;
  heightMm: number;
  bleedMm: number;
  cropMarks: boolean;
  defaultDpi: number;
  routeCapacity: number | null;
  themeId: string | null;
  draftDslJson: Record<string, unknown>;
  latestReleaseDslJson?: Record<string, unknown> | null;
  latestReleaseId: string | null;
  publishedVersion: number | null;
  hasUnpublishedDraft: boolean;
  adaptationStatus: TemplateAdaptationStatus;
  adaptationDiagnosticsJson: unknown;
  pendingFieldChangeId: string | null;
  preChangeFingerprintsJson: unknown;
  archived: boolean;
  rev: number;
  updatedBySub: string;
  createdAt: string;
  updatedAt: string;
  /** Optional M2 reference count when returned or enriched by list/impact queries */
  m2RefCount?: number;
}

export interface TemplateReleaseRecord {
  id: string;
  tenantId: string;
  templateId: string;
  versionNum: number;
  staticSchemaId: string;
  schemaUrn: string;
  dslJson: Record<string, unknown>;
  dependencyManifestJson: Record<string, unknown>;
  releasedBySub: string;
  releasedAt: string;
}

export interface TemplateDependencyRow {
  id: string;
  templateId: string;
  graphKind: 'draft' | 'published' | string;
  releaseId: string | null;
  depKind: 'subtemplate' | 'design_token' | 'cas_resource' | 'schema_field' | string;
  targetId: string | null;
  targetRef: string;
  nodePath: string;
}

export interface TemplateListResponse {
  items: TemplateRecord[];
  totalCount?: number;
  total?: number;
}

export interface TemplateDetailResponse {
  item: TemplateRecord;
  latestRelease: TemplateReleaseRecord | null;
  releaseCount?: number;
  releases?: TemplateReleaseRecord[];
  draftDependencies?: TemplateDependencyRow[];
  publishedDependencies?: TemplateDependencyRow[];
  dependencies?: TemplateDependencyRow[];
}

export interface TemplateReleasesListResponse {
  templateId?: string;
  items: TemplateReleaseRecord[];
  totalCount?: number;
}

export interface CreateTemplateInput {
  name: string;
  description?: string;
  templateKind: TemplateKind;
  staticSchemaId?: string;
  schemaUrn?: string;
  widthMm: string | number;
  heightMm: string | number;
  bleedMm?: number;
  cropMarks?: boolean;
  defaultDpi?: number;
  routeCapacity?: number;
  themeId?: string;
  draftDslJson?: Record<string, unknown>;
}

export interface CloneTemplateInput {
  name?: string;
  description?: string;
  releaseVersion?: number;
}

export interface TemplateDiagnosticItem {
  level: 'hint' | 'severe' | string;
  code: string;
  path?: string;
  nodeId?: string;
  message: string;
}

export interface TemplateStaticValidationReport {
  valid: boolean;
  severeCount: number;
  warningCount?: number;
  cyclePaths?: string[];
  diagnostics: TemplateDiagnosticItem[];
}

export interface TemplatePatchOp {
  op: 'add' | 'remove' | 'replace' | 'move' | 'copy' | 'test';
  path: string;
  from?: string;
  value?: unknown;
}

export interface ApplyTemplatePatchInput {
  patch: TemplatePatchOp[];
  baseRev?: number;
  name?: string;
  description?: string;
  widthMm?: string | number;
  heightMm?: string | number;
  bleedMm?: number;
  cropMarks?: boolean;
  defaultDpi?: number;
  routeCapacity?: number | null;
  themeId?: string | null;
}

export interface ApplyTemplatePatchResult {
  item: TemplateRecord;
  rev?: number;
  stateDelta?: {
    prevRev: number;
    newRev: number;
    appliedOpsCount: number;
  };
  validation?: TemplateStaticValidationReport;
  draftValidation?: TemplateStaticValidationReport;
}

export interface PublishTemplateResult {
  sourceRev: number;
  item: TemplateRecord;
  release: TemplateReleaseRecord;
  autoResumedTemplateIds: string[];
  recoverySummary?: {
    autoResumedTemplateIds: string[];
    boardDiffs: Array<Record<string, unknown>>;
    remakeRequiredBoardIds: string[];
    zeroDiffBoardIds: string[];
  };
}

export interface AdaptTemplateSchemaInput {
  baseRev: number;
  targetSchemaId?: string;
  targetSchemaUrn?: string;
  fieldRenames?: Array<{ fromKey: string; toKey: string; scope?: string }>;
}

export interface AdaptTemplateSchemaResult {
  item: TemplateRecord;
  previousSchemaUrn?: string;
  nextSchemaUrn?: string;
  targetSchemaUrn?: string;
  rewrittenCount: number;
  adaptationStatus: TemplateAdaptationStatus;
  remainingDiagnostics?: TemplateDiagnosticItem[];
}

export interface PreviewSourceItem {
  sourceKey: string;
  sourceKind: 'physical_board' | 'board_slot' | 'route_pattern' | 'stress_sample' | string;
  label: string;
  physicalBoardId?: string | null;
  boardSlotId?: string | null;
  sourceSlotId?: string | null;
  slotKind?: string | null;
  stopId?: string | null;
  stopName?: string | null;
  lineId?: string | null;
  routePatternId?: string | null;
  sampleKey?: string | null;
  widthUm?: number | null;
  heightUm?: number | null;
  stopCount?: number | null;
}

export interface TemplatePreviewSourcesResponse {
  templateId: string;
  templateKind: TemplateKind | string;
  items: PreviewSourceItem[];
  totalCount?: number;
}

export type ProofExportFormat = 'svg' | 'png' | 'jpeg' | 'pdf_x4';

export interface TemplatePreviewContext {
  usePublished?: boolean;
  sourceKind?: string;
  sourceId?: string;
  physicalBoardId?: string;
  boardSlotId?: string;
  lineId?: string;
  routePatternId?: string;
  sampleKey?: string;
  customDataset?: Record<string, unknown>;
  parameters?: Record<string, unknown>;
  themeId?: string;
  themeName?: string;
  workspaceId?: string;
}

export type RenderTemplatePreviewInput = (
  | { mode: 'final'; baseRev: number }
  | { mode?: 'draft'; baseRev?: number }
) & TemplatePreviewContext & {
  format: ProofExportFormat;
  dpi?: number;
}

export interface RenderTemplatePreviewResult {
  effectiveParameters?: Record<string, unknown>;
  sourceRev: number | null;
  currentRev: number;
  releaseId?: string | null;
  versionNum?: number | null;
  templateId: string;
  usePublished?: boolean;
  format: ProofExportFormat | string;
  mimeType?: string;
  contentType?: string;
  byteSize?: number;
  byteLength?: number;
  sha256?: string;
  contentBase64: string;
  boardRenderHash: string;
  widthMm: number;
  heightMm: number;
  widthUm?: number;
  heightUm?: number;
  widthPx?: number;
  heightPx?: number;
  dpi?: number;
  problems: TemplateDiagnosticItem[];
  layoutSummary?: Array<{
    nodeId: string;
    xMm: number;
    yMm: number;
    widthMm: number;
    heightMm: number;
  }>;
  dataset?: Record<string, unknown>;
}

export interface DiagnoseTemplateNodeResult {
  templateId: string;
  nodeId: string | null;
  boardRenderHash: string;
  problems: TemplateDiagnosticItem[];
  staticValidation: TemplateStaticValidationReport;
  layoutSummary: Array<{
    nodeId: string;
    xMm: number;
    yMm: number;
    widthMm: number;
    heightMm: number;
  }>;
  shrinkGroups: Record<string, number>;
  fontFallbacks: Array<Record<string, unknown>>;
}

export interface EvalTemplateCelResult {
  ok: boolean;
  expr?: string;
  value?: unknown;
  formatted?: string;
  inferredType?: string;
  cursor?: Record<string, unknown>;
  code?: string;
  message?: string;
  error?: {
    code?: string;
    message?: string;
  };
}

export interface DependencyImpactBoardItem {
  physicalBoardId: string;
  stopId: string;
  stopName: string;
  boardNum: number;
  boardKind: string;
  beforeRenderHash: string;
  afterRenderHash: string;
  changed: boolean;
}

export interface DependencyImpactResponse {
  triggerKind: string;
  candidateBoardCount: number;
  impactedBoardCount: number;
  zeroDiffBoardCount: number;
  anomalyCount: number;
  impactedBoards: DependencyImpactBoardItem[];
  zeroDiffBoards: DependencyImpactBoardItem[];
  evaluationAnomalies: Array<{
    physicalBoardId: string;
    errorCode: string;
    message: string;
  }>;
}

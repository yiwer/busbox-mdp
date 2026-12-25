/* eslint-disable */
// AUTO-GENERATED FROM packages/api-client/openapi.json (exported by crates/bb-ops).
// DO NOT EDIT MANUALLY. Run `node tools/phase0/generate-api-client.mjs` to regenerate.

export const OPENAPI_CONTRACT_VERSION = "1.0.0" as const;
export const OPENAPI_SPEC_SHA256 = "cefa50f9f36be619a268e8aaa5d90ee713b2704c0d54d8b06b3617b7f378df16" as const;

export const CONTRACT_BASELINE = {
  "activePermissions": 27,
  "activeTools": 39,
  "deferredM6Slots": [
    "m6_quickprint_session",
    "m6_quickprint_preset",
    "m6_proof_sheet",
    "m6_quickprint_export"
  ],
  "deferredPermissions": 3,
  "deferredSurveyPermissions": [
    "busbox.survey.submit",
    "busbox.survey.review",
    "busbox.survey.stats"
  ],
  "domainAggregateTools": 36,
  "genericDataIoTools": 3,
  "mcpToolHardCap": 128,
  "permissionHardCap": 200,
  "toolsetCounts": {
    "M1_MASTER_AND_WORKSPACE": 17,
    "M2_M4_SIGNAGE_AND_PRODUCTION": 16,
    "M3_DESIGN_STUDIO": 12,
    "M7_M8_GOVERNANCE_AND_AUDIT": 10
  },
  "toolsetUnionCount": 39,
  "totalActions": 189,
  "totalRestRoutes": 189
} as const;

export type PermissionCode = "busbox.overview.read" | "busbox.stop.read" | "busbox.stop.write" | "busbox.line.read" | "busbox.line.write" | "busbox.master.read" | "busbox.master.write" | "busbox.workspace.read" | "busbox.workspace.write" | "busbox.workspace.publish" | "busbox.sign.read" | "busbox.sign.write" | "busbox.shelf.write" | "busbox.schema.read" | "busbox.schema.write" | "busbox.template.read" | "busbox.template.write" | "busbox.template.publish" | "busbox.resource.write" | "busbox.production.read" | "busbox.production.write" | "busbox.production.deliver" | "busbox.production.rollback" | "busbox.config.write" | "busbox.audit.read" | "busbox.agent.use" | "busbox.approval.decide";

export type DeferredSurveyPermission = "busbox.survey.submit" | "busbox.survey.review" | "busbox.survey.stats";

export type DeferredM6Slot = "m6_quickprint_session" | "m6_quickprint_preset" | "m6_proof_sheet" | "m6_quickprint_export";

export type ToolsetId = "M1_MASTER_AND_WORKSPACE" | "M2_M4_SIGNAGE_AND_PRODUCTION" | "M3_DESIGN_STUDIO" | "M7_M8_GOVERNANCE_AND_AUDIT";

export type OperationName = "m1_stop" | "m1_line" | "m1_route_pattern" | "m1_code_table" | "m1_region" | "m1_bus_company" | "m1_landmark" | "m1_metro" | "m1_custom_field" | "m1_health_r13" | "m1_workspace" | "m1_workspace_diff" | "m1_sandbox_extract" | "m2_shelf_spec" | "m2_stop_shelf" | "m2_board_placement" | "m2_auto_arrange" | "m2_reference_check" | "m3_schema" | "m3_template" | "m3_template_patch" | "m3_template_preview" | "m3_design_token" | "m3_cas_resource" | "m3_dependency_impact" | "m4_pending_queue" | "m4_batch" | "m4_batch_snapshot" | "m4_output_record" | "m4_delivery_package" | "m4_eval_anomaly" | "m7_overview" | "m7_tenant_config" | "m7_identity_projection" | "m7_audit_log" | "m8_governance" | "data_import_preview" | "data_import_commit" | "data_export";

export type RiskLevel = 'L0' | 'L1' | 'L1_WS_EXEMPTABLE' | 'L2*';
export type AuthMode = 'token' | 'pdp_required' | 'pdp_required+aal2';
export type TrackPolicy = 'read_track' | 'follow_track' | 'force_workspace' | 'template_draft' | 'batch_draft' | 'tenant_global';
export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
export type TemplateKind = "FULL_BOARD" | "SLOTTED_ROUTE" | "SLOTTED_STATIC" | "LINE_PROOF" | "SUBCOMPONENT";

export type TrackRef =
  | { kind: 'live' }
  | { kind: 'workspace'; workspaceId: string };

export interface DataChangedMeta {
  track: TrackRef;
  domains: string[];
  entityIds: string[];
}

export interface ResponseMeta {
  requestId: string;
  traceId: string;
  rev?: number;
  dataChanged?: DataChangedMeta;
}

export interface ApiEnvelope<TData = Record<string, unknown>> {
  data: TData;
  meta: ResponseMeta;
}

export interface AuthorizationDetailsTemplate {
  type: 'gta_action';
  audience: string;
  action: string;
  resource_type: string;
  resource_id: string;
  summary: string;
  constraints: Record<string, unknown>;
}

export interface ApprovalRequiredPayload {
  code: 'APPROVAL_REQUIRED';
  approvalId: string;
  riskLevel: 'L1' | 'L2';
  mode: 'busbox_native' | 'external_ciba_rar';
  targetTrack: TrackRef;
  baseRev: number;
  domainDigest: string;
  expiresAt: string;
  previewUrl: string;
  reviewUrl: string;
  authorizationDetailsTemplate?: AuthorizationDetailsTemplate;
}

export interface ApiProblem {
  code: string;
  message: string;
  requestId: string;
  traceId: string;
  currentRev?: number;
  [key: string]: unknown;
}

export interface PrintPdfX4RequiredProblem extends ApiProblem {
  code: 'PRINT_PDFX4_REQUIRED';
  details: { entitlement: 'busbox.feature.print_pdfx4'; availableFormats: ('png' | 'jpeg' | 'svg')[] };
}

export interface AuthMeData {
  gtaAccountUrl?: string | null;
  authenticated: boolean;
  tenantId: string;
  sub: string;
  acr: string;
  sessionId: string;
  sessionVersion: number;
  accessExpiresAt: string;
  hasRefreshToken: boolean;
  permissions: PermissionCode[];
  entitlements: Record<string, unknown>;
}

export interface StepUpRequest {
  acrValues?: string;
  returnTo?: string;
}

export interface StepUpData {
  authorizeUrl: string;
  acrValues: string;
}

export interface LogoutData {
  loggedOut: boolean;
  endSessionUrl?: string | null;
}

export interface OperationActionDescriptor {
  readonly name: string;
  readonly method: HttpMethod;
  readonly path: string;
  readonly authMode: AuthMode;
  readonly riskLevel: RiskLevel;
  readonly trackPolicy: TrackPolicy;
  readonly requiresBaseRev: boolean;
  readonly requiresIdempotencyKey: boolean;
  readonly summary: string;
}

export interface ImportRegionResult {
  file: string;
  path?: string;
  reason?: "NOT_CONFIGURED" | "TIMEOUT" | "RATE_LIMITED" | "OUT_OF_COVERAGE" | "UNAVAILABLE";
  row: number;
  sheet: string;
  source: "manual" | "amap_regeo";
  sourceVersion?: string;
  status: "matched_existing" | "pending_provision" | "degraded";
}

export interface WorkspaceReference {
  boardKind?: string;
  boardNum?: number;
  boardSlotId?: string;
  displayOrder?: number;
  intentionalClone?: boolean;
  kind: "placement" | "hidden";
  lineId?: string;
  lineName?: string;
  pass?: number;
  patternName?: string;
  physicalBoardId?: string;
  placementId?: string;
  relationKey: string;
  routePatternId?: string;
  routeStopId: string;
  seq?: number;
  shelfNumber?: number;
  slotNum?: number;
  stopId: string;
  stopName?: string;
  stopShelfId?: string;
}

export interface WorkspaceReferenceInput {
  baseRev: number;
  expectedReferenceDigest: string;
  relationKeys: string[];
  track?: TrackRef;
}

export interface WorkspaceReferencePreview {
  digest: string;
  items: WorkspaceReference[];
}

export type M1StopAction = "list" | "viewport" | "get" | "opposite" | "create" | "update" | "delete";
export interface M1StopRequest {
  action: M1StopAction;
  track?: TrackRef;
  baseRev?: number;
  pathParams?: Record<string, string>;
  query?: Record<string, string | number | boolean | undefined>;
  payload?: Record<string, unknown>;
}

export type M1LineAction = "list" | "get" | "create" | "update" | "set_status" | "delete";
export interface M1LineRequest {
  action: M1LineAction;
  track?: TrackRef;
  baseRev?: number;
  pathParams?: Record<string, string>;
  query?: Record<string, string | number | boolean | undefined>;
  payload?: Record<string, unknown>;
}

export type M1RoutePatternAction = "list" | "get" | "upsert_pattern" | "set_status" | "set_stops" | "preview_paste_stops" | "batch_paste_stops" | "copy_segment" | "reverse_sync_preview" | "reverse_sync_commit" | "generate_reverse_preview" | "generate_reverse_commit" | "delete_pattern";
export interface M1RoutePatternRequest {
  action: M1RoutePatternAction;
  track?: TrackRef;
  baseRev?: number;
  pathParams?: Record<string, string>;
  query?: Record<string, string | number | boolean | undefined>;
  payload?: Record<string, unknown>;
}

export type M1CodeTableAction = "list" | "create" | "update_labels" | "toggle_enabled" | "delete";
export interface M1CodeTableRequest {
  action: M1CodeTableAction;
  baseRev?: number;
  pathParams?: Record<string, string>;
  query?: Record<string, string | number | boolean | undefined>;
  payload?: Record<string, unknown>;
}

export type M1RegionAction = "tree" | "search" | "create" | "upsert" | "toggle_enabled" | "delete" | "batch_delete";
export interface M1RegionRequest {
  action: M1RegionAction;
  baseRev?: number;
  pathParams?: Record<string, string>;
  query?: Record<string, string | number | boolean | undefined>;
  payload?: Record<string, unknown>;
}

export type M1BusCompanyAction = "list" | "create" | "update" | "delete";
export interface M1BusCompanyRequest {
  action: M1BusCompanyAction;
  baseRev?: number;
  pathParams?: Record<string, string>;
  query?: Record<string, string | number | boolean | undefined>;
  payload?: Record<string, unknown>;
}

export type M1LandmarkAction = "list_categories" | "list" | "preview_snap" | "upsert_category" | "delete_category" | "reorder_categories" | "upsert_landmark" | "delete";
export interface M1LandmarkRequest {
  action: M1LandmarkAction;
  baseRev?: number;
  pathParams?: Record<string, string>;
  query?: Record<string, string | number | boolean | undefined>;
  payload?: Record<string, unknown>;
}

export type M1MetroAction = "list" | "upsert_line" | "set_stations" | "delete";
export interface M1MetroRequest {
  action: M1MetroAction;
  baseRev?: number;
  pathParams?: Record<string, string>;
  query?: Record<string, string | number | boolean | undefined>;
  payload?: Record<string, unknown>;
}

export type M1CustomFieldAction = "list" | "create" | "update" | "toggle_enabled";
export interface M1CustomFieldRequest {
  action: M1CustomFieldAction;
  baseRev?: number;
  pathParams?: Record<string, string>;
  query?: Record<string, string | number | boolean | undefined>;
  payload?: Record<string, unknown>;
}

export type M1HealthR13Action = "scan" | "detail";
export interface M1HealthR13Request {
  action: M1HealthR13Action;
  track?: TrackRef;
  baseRev?: number;
  pathParams?: Record<string, string>;
  query?: Record<string, string | number | boolean | undefined>;
  payload?: Record<string, unknown>;
}

export type M1WorkspaceAction = "list" | "get" | "create" | "update_meta" | "reorder_or_reschedule" | "resolve_conflict" | "unlink_references" | "restore_visits" | "publish" | "discard";
export interface M1WorkspaceRequest {
  action: M1WorkspaceAction;
  track?: TrackRef;
  baseRev?: number;
  pathParams?: Record<string, string>;
  query?: Record<string, string | number | boolean | undefined>;
  payload?: Record<string, unknown>;
}

export type M1WorkspaceDiffAction = "merge_preview" | "impact_boards" | "discard_preview" | "reschedule_preview";
export interface M1WorkspaceDiffRequest {
  action: M1WorkspaceDiffAction;
  track?: TrackRef;
  baseRev?: number;
  pathParams?: Record<string, string>;
  query?: Record<string, string | number | boolean | undefined>;
  payload?: Record<string, unknown>;
}

export type M1SandboxExtractAction = "extract_table" | "extract_document" | "get_job";
export interface M1SandboxExtractRequest {
  action: M1SandboxExtractAction;
  baseRev?: number;
  pathParams?: Record<string, string>;
  query?: Record<string, string | number | boolean | undefined>;
  payload?: Record<string, unknown>;
}

export type M2ShelfSpecAction = "list" | "get" | "create" | "update" | "toggle_enabled" | "delete";
export interface M2ShelfSpecRequest {
  action: M2ShelfSpecAction;
  baseRev?: number;
  pathParams?: Record<string, string>;
  query?: Record<string, string | number | boolean | undefined>;
  payload?: Record<string, unknown>;
}

export type M2StopShelfAction = "list_by_stop" | "mount_spec" | "update_shelf" | "switch_spec" | "remove_shelf";
export interface M2StopShelfRequest {
  action: M2StopShelfAction;
  track?: TrackRef;
  baseRev?: number;
  pathParams?: Record<string, string>;
  query?: Record<string, string | number | boolean | undefined>;
  payload?: Record<string, unknown>;
}

export type M2BoardPlacementAction = "list_ledger" | "get_stop_layout" | "save_layout" | "clone_placement" | "toggle_hidden";
export interface M2BoardPlacementRequest {
  action: M2BoardPlacementAction;
  track?: TrackRef;
  baseRev?: number;
  pathParams?: Record<string, string>;
  query?: Record<string, string | number | boolean | undefined>;
  payload?: Record<string, unknown>;
}

export type M2AutoArrangeAction = "preview" | "commit";
export interface AutoArrangeSelection { track: TrackRef; sortExistingFullBoards?: boolean }
export interface AutoArrangeConfirmation { stopBaseRevs: Record<string, number>; expectedPreviewDigest: string }
export interface AutoArrangeReceipt { baseRevs: Record<string, number>; previewDigest: string }
export type M2AutoArrangeRequest = AutoArrangeSelection & (
  | { action: 'preview'; stopIds: string[] }
  | ({ action: 'commit'; baseRev: number; stopIds: [string] } & Partial<AutoArrangeConfirmation>)
  | ({ action: 'commit'; baseRev: number; stopIds: string[] } & AutoArrangeConfirmation)
);

export type M2ReferenceCheckAction = "check";
export interface M2ReferenceCheckRequest {
  action: M2ReferenceCheckAction;
  track?: TrackRef;
  baseRev?: number;
  pathParams?: Record<string, string>;
  query?: Record<string, string | number | boolean | undefined>;
  payload?: Record<string, unknown>;
}

export type M3SchemaAction = "list" | "get" | "detect_drift" | "publish_sync" | "create_custom" | "preview_field_change" | "apply_field_change";
export interface M3SchemaRequest {
  action: M3SchemaAction;
  baseRev?: number;
  pathParams?: Record<string, string>;
  query?: Record<string, string | number | boolean | undefined>;
  payload?: Record<string, unknown>;
}

export type M3TemplateAction = "list" | "get" | "list_releases" | "create" | "clone" | "archive" | "restore" | "delete" | "publish" | "adapt_schema";
export interface M3TemplateRequest {
  action: M3TemplateAction;
  baseRev?: number;
  pathParams?: Record<string, string>;
  query?: Record<string, string | number | boolean | undefined>;
  payload?: Record<string, unknown>;
}

export type M3TemplatePatchAction = "validate" | "apply_patch";
export interface M3TemplatePatchRequest {
  action: M3TemplatePatchAction;
  baseRev?: number;
  pathParams?: Record<string, string>;
  query?: Record<string, string | number | boolean | undefined>;
  payload?: Record<string, unknown>;
}

export type M3TemplatePreviewAction = "list_sources" | "render_sample" | "diagnose_node" | "eval_cel";
export interface M3TemplatePreviewRequest {
  action: M3TemplatePreviewAction;
  track?: TrackRef;
  baseRev?: number;
  pathParams?: Record<string, string>;
  query?: Record<string, string | number | boolean | undefined>;
  payload?: Record<string, unknown>;
}

export type M3DesignTokenAction = "list" | "get" | "upsert_set" | "activate_theme";
export interface M3DesignTokenRequest {
  action: M3DesignTokenAction;
  baseRev?: number;
  pathParams?: Record<string, string>;
  query?: Record<string, string | number | boolean | undefined>;
  payload?: Record<string, unknown>;
}

export type M3CasResourceAction = "list" | "download_url" | "probe_font_glyphs" | "check_refs" | "commit_upload" | "replace_bytes" | "delete";
export interface M3CasResourceRequest {
  action: M3CasResourceAction;
  baseRev?: number;
  pathParams?: Record<string, string>;
  query?: Record<string, string | number | boolean | undefined>;
  payload?: Record<string, unknown>;
}

export type M3DependencyImpactAction = "trace_boards";
export interface M3DependencyImpactRequest {
  action: M3DependencyImpactAction;
  track?: TrackRef;
  baseRev?: number;
  pathParams?: Record<string, string>;
  query?: Record<string, string | number | boolean | undefined>;
  payload?: Record<string, unknown>;
}

export type M4PendingQueueAction = "list" | "manual_add" | "ignore" | "restore" | "accept_template_upgrade";
export interface M4PendingQueueRequest {
  action: M4PendingQueueAction;
  track?: TrackRef;
  baseRev?: number;
  pathParams?: Record<string, string>;
  query?: Record<string, string | number | boolean | undefined>;
  payload?: Record<string, unknown>;
}

export type M4BatchAction = "list" | "get" | "preflight" | "create" | "update_items" | "unlock" | "cancel_draft" | "lock" | "deliver" | "pause" | "resume" | "cancel_active" | "rollback" | "archive" | "unarchive";
export interface M4BatchRequest {
  action: M4BatchAction;
  baseRev?: number;
  pathParams?: Record<string, string>;
  query?: Record<string, string | number | boolean | undefined>;
  payload?: Record<string, unknown>;
}

export type M4BatchSnapshotAction = "get_snapshot" | "get_slot_detail";
export interface M4BatchSnapshotRequest {
  action: M4BatchSnapshotAction;
  baseRev?: number;
  pathParams?: Record<string, string>;
  query?: Record<string, string | number | boolean | undefined>;
  payload?: Record<string, unknown>;
}

export type M4OutputRecordAction = "list" | "get" | "sign_download" | "verify_replay";
export interface M4OutputRecordRequest {
  action: M4OutputRecordAction;
  baseRev?: number;
  pathParams?: Record<string, string>;
  query?: Record<string, string | number | boolean | undefined>;
  payload?: Record<string, unknown>;
}

export type M4DeliveryPackageAction = "list" | "get" | "current" | "sign_current" | "sign_download" | "issue_package" | "register_rejection" | "reissue_replacement";
export type CustomerFeedback = { reason: string; feedbackDate?: string } & (
  | ({ feedbackKind?: 'defect' | 'additional'; requeueRejectedBoards?: boolean } & (
      | { physicalBoardIds: string[]; outputRecordIds?: string[] }
      | { outputRecordIds: string[]; physicalBoardIds?: string[] }))
  | { feedbackKind: 'review'; reviewOf: string; replacementPackageId: string; requeueRejectedBoards?: false }
);
export type M4DeliveryPackageRequest = { query?: Record<string, string | number | boolean | undefined> } & (
  | { action: 'register_rejection'; baseRev: number; pathParams: { id: string }; payload: CustomerFeedback }
  | { action: Exclude<M4DeliveryPackageAction, 'register_rejection'>; baseRev?: number; pathParams?: Record<string, string>; payload?: Record<string, unknown> }
);

export type M4EvalAnomalyAction = "list" | "claim" | "recompute";
export interface M4EvalAnomalyRequest {
  action: M4EvalAnomalyAction;
  baseRev?: number;
  pathParams?: Record<string, string>;
  query?: Record<string, string | number | boolean | undefined>;
  payload?: Record<string, unknown>;
}

export type M7OverviewAction = "summary";
export interface M7OverviewRequest {
  action: M7OverviewAction;
  baseRev?: number;
  pathParams?: Record<string, string>;
  query?: Record<string, string | number | boolean | undefined>;
  payload?: Record<string, unknown>;
}

export type M7TenantConfigAction = "get" | "preflight_direction_mode" | "update";
export interface M7TenantConfigRequest {
  action: M7TenantConfigAction;
  baseRev?: number;
  pathParams?: Record<string, string>;
  query?: Record<string, string | number | boolean | undefined>;
  payload?: Record<string, unknown>;
}

export type M7IdentityProjectionAction = "list_members" | "permission_catalog" | "entitlements" | "list_tenant_agents";
export interface M7IdentityProjectionRequest {
  action: M7IdentityProjectionAction;
  baseRev?: number;
  pathParams?: Record<string, string>;
  query?: Record<string, string | number | boolean | undefined>;
  payload?: Record<string, unknown>;
}

export type M7AuditLogAction = "query" | "get_detail" | "export_csv";
export interface M7AuditLogRequest {
  action: M7AuditLogAction;
  baseRev?: number;
  pathParams?: Record<string, string>;
  query?: Record<string, string | number | boolean | undefined>;
  payload?: Record<string, unknown>;
}

export type M8GovernanceAction = "list_approvals" | "get_approval" | "get_policy" | "list_eval_runs" | "decide_approval" | "reprepare_approval" | "update_policy";
export interface M8GovernanceRequest {
  action: M8GovernanceAction;
  baseRev?: number;
  pathParams?: Record<string, string>;
  query?: Record<string, string | number | boolean | undefined>;
  payload?: Record<string, unknown>;
}

export type DataImportPreviewAction = "preview";
export interface DataImportPreviewRequest {
  dataset: "stops" | "lines" | "patterns" | "master_code_tables" | "master_regions" | "master_companies" | "master_landmarks" | "master_metro" | "placements";
  track?: TrackRef;
  stagedResourceId?: string;
  defaultCrs?: string;
  columnMapping?: Record<string, string>;
  baseRev?: number;
  payload?: Record<string, unknown>;
}

export type DataImportCommitAction = "commit";
export interface DataImportCommitRequest {
  dataset: "stops" | "lines" | "patterns" | "master_code_tables" | "master_regions" | "master_companies" | "master_landmarks" | "master_metro" | "placements";
  track?: TrackRef;
  previewId?: string;
  importDigest?: string;
  fileSha256?: string;
  baseRev?: number;
  payload?: Record<string, unknown>;
}

export type DataExportAction = "export";
export interface DataExportRequest {
  dataset: "stops" | "lines" | "boards" | "outputs" | "audit_logs";
  track?: TrackRef;
  format?: "csv" | "xlsx";
  filters?: Record<string, unknown>;
  baseRev?: number;
  payload?: Record<string, unknown>;
}

export interface OperationActionMap {
  m1_stop: M1StopAction;
  m1_line: M1LineAction;
  m1_route_pattern: M1RoutePatternAction;
  m1_code_table: M1CodeTableAction;
  m1_region: M1RegionAction;
  m1_bus_company: M1BusCompanyAction;
  m1_landmark: M1LandmarkAction;
  m1_metro: M1MetroAction;
  m1_custom_field: M1CustomFieldAction;
  m1_health_r13: M1HealthR13Action;
  m1_workspace: M1WorkspaceAction;
  m1_workspace_diff: M1WorkspaceDiffAction;
  m1_sandbox_extract: M1SandboxExtractAction;
  m2_shelf_spec: M2ShelfSpecAction;
  m2_stop_shelf: M2StopShelfAction;
  m2_board_placement: M2BoardPlacementAction;
  m2_auto_arrange: M2AutoArrangeAction;
  m2_reference_check: M2ReferenceCheckAction;
  m3_schema: M3SchemaAction;
  m3_template: M3TemplateAction;
  m3_template_patch: M3TemplatePatchAction;
  m3_template_preview: M3TemplatePreviewAction;
  m3_design_token: M3DesignTokenAction;
  m3_cas_resource: M3CasResourceAction;
  m3_dependency_impact: M3DependencyImpactAction;
  m4_pending_queue: M4PendingQueueAction;
  m4_batch: M4BatchAction;
  m4_batch_snapshot: M4BatchSnapshotAction;
  m4_output_record: M4OutputRecordAction;
  m4_delivery_package: M4DeliveryPackageAction;
  m4_eval_anomaly: M4EvalAnomalyAction;
  m7_overview: M7OverviewAction;
  m7_tenant_config: M7TenantConfigAction;
  m7_identity_projection: M7IdentityProjectionAction;
  m7_audit_log: M7AuditLogAction;
  m8_governance: M8GovernanceAction;
  data_import_preview: DataImportPreviewAction;
  data_import_commit: DataImportCommitAction;
  data_export: DataExportAction;
}

export interface OperationRequestMap {
  m1_stop: M1StopRequest;
  m1_line: M1LineRequest;
  m1_route_pattern: M1RoutePatternRequest;
  m1_code_table: M1CodeTableRequest;
  m1_region: M1RegionRequest;
  m1_bus_company: M1BusCompanyRequest;
  m1_landmark: M1LandmarkRequest;
  m1_metro: M1MetroRequest;
  m1_custom_field: M1CustomFieldRequest;
  m1_health_r13: M1HealthR13Request;
  m1_workspace: M1WorkspaceRequest;
  m1_workspace_diff: M1WorkspaceDiffRequest;
  m1_sandbox_extract: M1SandboxExtractRequest;
  m2_shelf_spec: M2ShelfSpecRequest;
  m2_stop_shelf: M2StopShelfRequest;
  m2_board_placement: M2BoardPlacementRequest;
  m2_auto_arrange: M2AutoArrangeRequest;
  m2_reference_check: M2ReferenceCheckRequest;
  m3_schema: M3SchemaRequest;
  m3_template: M3TemplateRequest;
  m3_template_patch: M3TemplatePatchRequest;
  m3_template_preview: M3TemplatePreviewRequest;
  m3_design_token: M3DesignTokenRequest;
  m3_cas_resource: M3CasResourceRequest;
  m3_dependency_impact: M3DependencyImpactRequest;
  m4_pending_queue: M4PendingQueueRequest;
  m4_batch: M4BatchRequest;
  m4_batch_snapshot: M4BatchSnapshotRequest;
  m4_output_record: M4OutputRecordRequest;
  m4_delivery_package: M4DeliveryPackageRequest;
  m4_eval_anomaly: M4EvalAnomalyRequest;
  m7_overview: M7OverviewRequest;
  m7_tenant_config: M7TenantConfigRequest;
  m7_identity_projection: M7IdentityProjectionRequest;
  m7_audit_log: M7AuditLogRequest;
  m8_governance: M8GovernanceRequest;
  data_import_preview: DataImportPreviewRequest;
  data_import_commit: DataImportCommitRequest;
  data_export: DataExportRequest;
}

export const OPERATION_ROUTES: Record<OperationName, Record<string, OperationActionDescriptor>> = {
  "m1_stop": {
    "list": {
      "name": "list",
      "method": "GET",
      "path": "/api/v2/stops",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "read_track",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "Cursor-paginated stop ledger query"
    },
    "viewport": {
      "name": "viewport",
      "method": "GET",
      "path": "/api/v2/stops/viewport",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "read_track",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "Map viewport stop clustering with shared viewVersion"
    },
    "get": {
      "name": "get",
      "method": "GET",
      "path": "/api/v2/stops/{id}",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "read_track",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "Get single stop details and derived snapped landmarks"
    },
    "opposite": {
      "name": "opposite",
      "method": "GET",
      "path": "/api/v2/stops/{id}/opposite",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "read_track",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "Resolve opposite-direction stop pair"
    },
    "create": {
      "name": "create",
      "method": "POST",
      "path": "/api/v2/stops",
      "authMode": "token",
      "riskLevel": "L1_WS_EXEMPTABLE",
      "trackPolicy": "follow_track",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": true,
      "summary": "Create physical stop enforcing (name, direction) uniqueness and max_stops quota"
    },
    "update": {
      "name": "update",
      "method": "PATCH",
      "path": "/api/v2/stops/{id}",
      "authMode": "token",
      "riskLevel": "L1_WS_EXEMPTABLE",
      "trackPolicy": "follow_track",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": false,
      "summary": "Update physical stop attributes with optimistic baseRev"
    },
    "delete": {
      "name": "delete",
      "method": "DELETE",
      "path": "/api/v2/stops/{id}",
      "authMode": "token",
      "riskLevel": "L1_WS_EXEMPTABLE",
      "trackPolicy": "follow_track",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": false,
      "summary": "Delete physical stop after M2 reference guard"
    }
  },
  "m1_line": {
    "list": {
      "name": "list",
      "method": "GET",
      "path": "/api/v2/lines",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "read_track",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "List transit lines"
    },
    "get": {
      "name": "get",
      "method": "GET",
      "path": "/api/v2/lines/{id}",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "read_track",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "Get single transit line"
    },
    "create": {
      "name": "create",
      "method": "POST",
      "path": "/api/v2/lines",
      "authMode": "token",
      "riskLevel": "L1_WS_EXEMPTABLE",
      "trackPolicy": "follow_track",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": true,
      "summary": "Create transit line with structured fare model"
    },
    "update": {
      "name": "update",
      "method": "PATCH",
      "path": "/api/v2/lines/{id}",
      "authMode": "token",
      "riskLevel": "L1_WS_EXEMPTABLE",
      "trackPolicy": "follow_track",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": false,
      "summary": "Update transit line fields"
    },
    "set_status": {
      "name": "set_status",
      "method": "POST",
      "path": "/api/v2/lines/{id}/status",
      "authMode": "token",
      "riskLevel": "L1_WS_EXEMPTABLE",
      "trackPolicy": "force_workspace",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": false,
      "summary": "Suspend or resume line triggering M2 capacity re-evaluation"
    },
    "delete": {
      "name": "delete",
      "method": "DELETE",
      "path": "/api/v2/lines/{id}",
      "authMode": "token",
      "riskLevel": "L1_WS_EXEMPTABLE",
      "trackPolicy": "follow_track",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": false,
      "summary": "Delete transit line after M2 reference check"
    }
  },
  "m1_route_pattern": {
    "list": {
      "name": "list",
      "method": "GET",
      "path": "/api/v2/lines/{lineId}/patterns",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "read_track",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "List route patterns of a line"
    },
    "get": {
      "name": "get",
      "method": "GET",
      "path": "/api/v2/patterns/{id}",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "read_track",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "Get route pattern and ordered route stops"
    },
    "upsert_pattern": {
      "name": "upsert_pattern",
      "method": "PUT",
      "path": "/api/v2/lines/{lineId}/patterns/{id}",
      "authMode": "token",
      "riskLevel": "L1_WS_EXEMPTABLE",
      "trackPolicy": "follow_track",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": false,
      "summary": "Create or update route pattern metadata"
    },
    "set_status": {
      "name": "set_status",
      "method": "POST",
      "path": "/api/v2/patterns/{id}/status",
      "authMode": "token",
      "riskLevel": "L1_WS_EXEMPTABLE",
      "trackPolicy": "force_workspace",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": false,
      "summary": "Suspend or resume a route pattern and trigger M2 capacity recalculation on resume"
    },
    "set_stops": {
      "name": "set_stops",
      "method": "PUT",
      "path": "/api/v2/patterns/{id}/stops",
      "authMode": "token",
      "riskLevel": "L1_WS_EXEMPTABLE",
      "trackPolicy": "force_workspace",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": false,
      "summary": "Update ordered route stops preserving existing immutable routeStopId values"
    },
    "preview_paste_stops": {
      "name": "preview_paste_stops",
      "method": "POST",
      "path": "/api/v2/patterns/{id}/stops/paste/preview",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "read_track",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "Parse multi-format stop paste text and return tri-state match preview, smart directional disambiguation, and replace M2 references"
    },
    "batch_paste_stops": {
      "name": "batch_paste_stops",
      "method": "POST",
      "path": "/api/v2/patterns/{id}/stops/paste",
      "authMode": "token",
      "riskLevel": "L1_WS_EXEMPTABLE",
      "trackPolicy": "force_workspace",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": false,
      "summary": "Batch paste route stop sequence inside workspace or live track"
    },
    "copy_segment": {
      "name": "copy_segment",
      "method": "POST",
      "path": "/api/v2/patterns/{id}/stops/copy-segment",
      "authMode": "token",
      "riskLevel": "L1_WS_EXEMPTABLE",
      "trackPolicy": "force_workspace",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": false,
      "summary": "Copy stop segment forward or reverse from another pattern"
    },
    "reverse_sync_preview": {
      "name": "reverse_sync_preview",
      "method": "POST",
      "path": "/api/v2/patterns/{id}/stops/reverse-sync/preview",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "read_track",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "Preview paired-pattern mid-segment reverse sync using adjacent routeStopId anchors without mutating"
    },
    "reverse_sync_commit": {
      "name": "reverse_sync_commit",
      "method": "POST",
      "path": "/api/v2/patterns/{id}/stops/reverse-sync/commit",
      "authMode": "token",
      "riskLevel": "L1_WS_EXEMPTABLE",
      "trackPolicy": "force_workspace",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": true,
      "summary": "Atomically commit paired-pattern mid-segment reverse sync checking both patterns' revisions"
    },
    "generate_reverse_preview": {
      "name": "generate_reverse_preview",
      "method": "POST",
      "path": "/api/v2/patterns/{id}/generate-reverse/preview",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "read_track",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "Preview one-click reverse paired route pattern generation using <=300m opposite stops"
    },
    "generate_reverse_commit": {
      "name": "generate_reverse_commit",
      "method": "POST",
      "path": "/api/v2/patterns/{id}/generate-reverse/commit",
      "authMode": "token",
      "riskLevel": "L1_WS_EXEMPTABLE",
      "trackPolicy": "force_workspace",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": true,
      "summary": "Atomically create reverse paired route pattern and mutually bind pairedPatternId"
    },
    "delete_pattern": {
      "name": "delete_pattern",
      "method": "DELETE",
      "path": "/api/v2/patterns/{id}",
      "authMode": "token",
      "riskLevel": "L1_WS_EXEMPTABLE",
      "trackPolicy": "follow_track",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": false,
      "summary": "Delete route pattern after LAST_PATTERN_PROTECTED and M2 reference checks"
    }
  },
  "m1_code_table": {
    "list": {
      "name": "list",
      "method": "GET",
      "path": "/api/v2/master/code-tables",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "List code table entries"
    },
    "create": {
      "name": "create",
      "method": "POST",
      "path": "/api/v2/master/code-tables",
      "authMode": "token",
      "riskLevel": "L1",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": true,
      "summary": "Create code table entry with immutable [a-z0-9_-] code"
    },
    "update_labels": {
      "name": "update_labels",
      "method": "PATCH",
      "path": "/api/v2/master/code-tables/{id}",
      "authMode": "token",
      "riskLevel": "L1",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": false,
      "summary": "Update multilingual labels on a code table entry"
    },
    "toggle_enabled": {
      "name": "toggle_enabled",
      "method": "POST",
      "path": "/api/v2/master/code-tables/{id}/toggle",
      "authMode": "token",
      "riskLevel": "L1",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": false,
      "summary": "Soft-disable or re-enable a code table entry"
    },
    "delete": {
      "name": "delete",
      "method": "DELETE",
      "path": "/api/v2/master/code-tables/{id}",
      "authMode": "token",
      "riskLevel": "L1",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": false,
      "summary": "Delete unused custom code table entry (system presets protected)"
    }
  },
  "m1_region": {
    "tree": {
      "name": "tree",
      "method": "GET",
      "path": "/api/v2/master/regions",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "Fetch 3-tier administrative region tree"
    },
    "search": {
      "name": "search",
      "method": "GET",
      "path": "/api/v2/master/regions/search",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "Search regions by name or adcode"
    },
    "create": {
      "name": "create",
      "method": "POST",
      "path": "/api/v2/master/regions",
      "authMode": "token",
      "riskLevel": "L1",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": true,
      "summary": "Create city, district, or street region"
    },
    "upsert": {
      "name": "upsert",
      "method": "PUT",
      "path": "/api/v2/master/regions/{id}",
      "authMode": "token",
      "riskLevel": "L1",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": false,
      "summary": "Upsert administrative region (including cross-district move)"
    },
    "toggle_enabled": {
      "name": "toggle_enabled",
      "method": "POST",
      "path": "/api/v2/master/regions/{id}/toggle",
      "authMode": "token",
      "riskLevel": "L1",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": false,
      "summary": "Toggle administrative region enabled state"
    },
    "delete": {
      "name": "delete",
      "method": "DELETE",
      "path": "/api/v2/master/regions/{id}",
      "authMode": "token",
      "riskLevel": "L1",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": false,
      "summary": "Delete unreferenced region subtree enforcing REGION_IN_USE"
    },
    "batch_delete": {
      "name": "batch_delete",
      "method": "POST",
      "path": "/api/v2/master/regions/batch-delete",
      "authMode": "token",
      "riskLevel": "L1",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": true,
      "summary": "Atomically batch-delete unreferenced regions enforcing REGION_IN_USE"
    }
  },
  "m1_bus_company": {
    "list": {
      "name": "list",
      "method": "GET",
      "path": "/api/v2/master/companies",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "List bus operating companies"
    },
    "create": {
      "name": "create",
      "method": "POST",
      "path": "/api/v2/master/companies",
      "authMode": "token",
      "riskLevel": "L1",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": true,
      "summary": "Create bus company"
    },
    "update": {
      "name": "update",
      "method": "PATCH",
      "path": "/api/v2/master/companies/{id}",
      "authMode": "token",
      "riskLevel": "L1",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": false,
      "summary": "Update bus company"
    },
    "delete": {
      "name": "delete",
      "method": "DELETE",
      "path": "/api/v2/master/companies/{id}",
      "authMode": "token",
      "riskLevel": "L1",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": false,
      "summary": "Delete bus company if unreferenced by lines"
    }
  },
  "m1_landmark": {
    "list_categories": {
      "name": "list_categories",
      "method": "GET",
      "path": "/api/v2/master/landmark-categories",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "List landmark categories ordered by ascending priority"
    },
    "list": {
      "name": "list",
      "method": "GET",
      "path": "/api/v2/master/landmarks",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "List spatial landmarks"
    },
    "preview_snap": {
      "name": "preview_snap",
      "method": "POST",
      "path": "/api/v2/master/landmarks/preview-snap",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "Preview spatial auto-snapping without mutating data"
    },
    "upsert_category": {
      "name": "upsert_category",
      "method": "PUT",
      "path": "/api/v2/master/landmark-categories/{id}",
      "authMode": "token",
      "riskLevel": "L1",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": false,
      "summary": "Upsert landmark category and priority"
    },
    "delete_category": {
      "name": "delete_category",
      "method": "DELETE",
      "path": "/api/v2/master/landmark-categories/{id}",
      "authMode": "token",
      "riskLevel": "L1",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": false,
      "summary": "Delete unused landmark category enforcing LANDMARK_CATEGORY_IN_USE"
    },
    "reorder_categories": {
      "name": "reorder_categories",
      "method": "POST",
      "path": "/api/v2/master/landmark-categories/reorder",
      "authMode": "token",
      "riskLevel": "L1",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "Reorder landmark category priorities (1 = highest)"
    },
    "upsert_landmark": {
      "name": "upsert_landmark",
      "method": "PUT",
      "path": "/api/v2/master/landmarks/{id}",
      "authMode": "token",
      "riskLevel": "L1",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": false,
      "summary": "Upsert multi-entrance landmark and radiation range"
    },
    "delete": {
      "name": "delete",
      "method": "DELETE",
      "path": "/api/v2/master/landmarks/{id}",
      "authMode": "token",
      "riskLevel": "L1",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": false,
      "summary": "Delete spatial landmark"
    }
  },
  "m1_metro": {
    "list": {
      "name": "list",
      "method": "GET",
      "path": "/api/v2/master/metro-lines",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "List metro lines"
    },
    "upsert_line": {
      "name": "upsert_line",
      "method": "PUT",
      "path": "/api/v2/master/metro-lines/{id}",
      "authMode": "token",
      "riskLevel": "L1",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": false,
      "summary": "Upsert metro line color and icon"
    },
    "set_stations": {
      "name": "set_stations",
      "method": "PUT",
      "path": "/api/v2/master/metro-lines/{id}/stations",
      "authMode": "token",
      "riskLevel": "L1",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": false,
      "summary": "Set ordered metro stations mapped to metro landmarks"
    },
    "delete": {
      "name": "delete",
      "method": "DELETE",
      "path": "/api/v2/master/metro-lines/{id}",
      "authMode": "token",
      "riskLevel": "L1",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": false,
      "summary": "Delete metro line"
    }
  },
  "m1_custom_field": {
    "list": {
      "name": "list",
      "method": "GET",
      "path": "/api/v2/master/custom-fields",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "List custom field definitions"
    },
    "create": {
      "name": "create",
      "method": "POST",
      "path": "/api/v2/master/custom-fields",
      "authMode": "token",
      "riskLevel": "L1",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": true,
      "summary": "Create custom field definition"
    },
    "update": {
      "name": "update",
      "method": "PATCH",
      "path": "/api/v2/master/custom-fields/{id}",
      "authMode": "token",
      "riskLevel": "L1",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": false,
      "summary": "Update custom field definition"
    },
    "toggle_enabled": {
      "name": "toggle_enabled",
      "method": "POST",
      "path": "/api/v2/master/custom-fields/{id}/toggle",
      "authMode": "token",
      "riskLevel": "L1",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": false,
      "summary": "Soft-disable custom field preserving historical values"
    }
  },
  "m1_health_r13": {
    "scan": {
      "name": "scan",
      "method": "GET",
      "path": "/api/v2/master-data/health-r13",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "read_track",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "Scan all R13 master data health rules"
    },
    "detail": {
      "name": "detail",
      "method": "GET",
      "path": "/api/v2/master-data/health-r13/{ruleCode}",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "read_track",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "Get detailed findings for a specific R13 rule"
    }
  },
  "m1_workspace": {
    "list": {
      "name": "list",
      "method": "GET",
      "path": "/api/v2/workspaces",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "read_track",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "List stacked change workspaces ordered by (effectiveDate, sortOrder, id)"
    },
    "get": {
      "name": "get",
      "method": "GET",
      "path": "/api/v2/workspaces/{id}",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "read_track",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "Get change workspace metadata and delta summary"
    },
    "create": {
      "name": "create",
      "method": "POST",
      "path": "/api/v2/workspaces",
      "authMode": "token",
      "riskLevel": "L1_WS_EXEMPTABLE",
      "trackPolicy": "follow_track",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": true,
      "summary": "Create isolated change workspace"
    },
    "update_meta": {
      "name": "update_meta",
      "method": "PATCH",
      "path": "/api/v2/workspaces/{id}",
      "authMode": "token",
      "riskLevel": "L1_WS_EXEMPTABLE",
      "trackPolicy": "follow_track",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": false,
      "summary": "Update workspace title, effectiveDate, or sortOrder"
    },
    "reorder_or_reschedule": {
      "name": "reorder_or_reschedule",
      "method": "POST",
      "path": "/api/v2/workspaces/{id}/reschedule",
      "authMode": "token",
      "riskLevel": "L1_WS_EXEMPTABLE",
      "trackPolicy": "follow_track",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": true,
      "summary": "Reorder same-day or reschedule cross-day active workspace with chainRev CAS"
    },
    "resolve_conflict": {
      "name": "resolve_conflict",
      "method": "POST",
      "path": "/api/v2/workspaces/{id}/conflicts/{deltaId}/resolve",
      "authMode": "token",
      "riskLevel": "L1_WS_EXEMPTABLE",
      "trackPolicy": "follow_track",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": true,
      "summary": "Resolve 3-way merge conflict on a workspace delta"
    },
    "unlink_references": {
      "name": "unlink_references",
      "method": "POST",
      "path": "/api/v2/workspaces/{id}/references/unlink",
      "authMode": "token",
      "riskLevel": "L1",
      "trackPolicy": "force_workspace",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": true,
      "summary": "Unlink exactly the reviewed placement and hidden relation keys in this workspace"
    },
    "restore_visits": {
      "name": "restore_visits",
      "method": "POST",
      "path": "/api/v2/workspaces/{id}/references/restore",
      "authMode": "token",
      "riskLevel": "L1",
      "trackPolicy": "force_workspace",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": true,
      "summary": "Undo deletion of selected visits, preserving their UUIDs, attributes and all placements"
    },
    "publish": {
      "name": "publish",
      "method": "POST",
      "path": "/api/v2/workspaces/{id}/publish",
      "authMode": "pdp_required",
      "riskLevel": "L2*",
      "trackPolicy": "follow_track",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": true,
      "summary": "Atomically publish queue-head workspace into Live with Outbox + dual-subject audit"
    },
    "discard": {
      "name": "discard",
      "method": "POST",
      "path": "/api/v2/workspaces/{id}/discard",
      "authMode": "pdp_required",
      "riskLevel": "L2*",
      "trackPolicy": "follow_track",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": true,
      "summary": "Discard change workspace with non-interchangeable L2* approval"
    }
  },
  "m1_workspace_diff": {
    "merge_preview": {
      "name": "merge_preview",
      "method": "GET",
      "path": "/api/v2/workspaces/{id}/merge-preview",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "read_track",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "Preview 7-atom 3-way merged net view and unresolved conflicts"
    },
    "impact_boards": {
      "name": "impact_boards",
      "method": "GET",
      "path": "/api/v2/workspaces/{id}/impact-boards",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "read_track",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "Compute real visual boardRenderHash impact list via shared bb-engine"
    },
    "discard_preview": {
      "name": "discard_preview",
      "method": "GET",
      "path": "/api/v2/workspaces/{id}/discard-preview",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "read_track",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "Preview downstream workspaces, production intents, batches, and historical deliveries affected by discard"
    },
    "reschedule_preview": {
      "name": "reschedule_preview",
      "method": "POST",
      "path": "/api/v2/workspaces/{id}/reschedule/preview",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "read_track",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "Preview parent baseline shift, conflicts, and pre-built boardRenderHash drift for same-day reorder or cross-day reschedule"
    }
  },
  "m1_sandbox_extract": {
    "extract_table": {
      "name": "extract_table",
      "method": "POST",
      "path": "/api/v2/sandbox/extract-table",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": true,
      "summary": "Run networkless sandbox table extraction on tenant-owned staged CAS file"
    },
    "extract_document": {
      "name": "extract_document",
      "method": "POST",
      "path": "/api/v2/sandbox/extract-document",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": true,
      "summary": "Run sandbox document/OCR extraction respecting agent_tenant_policies.scan_ocr_mode"
    },
    "get_job": {
      "name": "get_job",
      "method": "GET",
      "path": "/api/v2/sandbox/jobs/{jobId}",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "Inspect sandbox extraction job status and confidence-tagged draft"
    }
  },
  "m2_shelf_spec": {
    "list": {
      "name": "list",
      "method": "GET",
      "path": "/api/v2/shelf-specs",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "List physical shelf specification prototypes"
    },
    "get": {
      "name": "get",
      "method": "GET",
      "path": "/api/v2/shelf-specs/{id}",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "Get shelf specification faces, slots, and micron geometry"
    },
    "create": {
      "name": "create",
      "method": "POST",
      "path": "/api/v2/shelf-specs",
      "authMode": "token",
      "riskLevel": "L1",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": true,
      "summary": "Create physical shelf spec prototype"
    },
    "update": {
      "name": "update",
      "method": "PATCH",
      "path": "/api/v2/shelf-specs/{id}",
      "authMode": "token",
      "riskLevel": "L1",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": false,
      "summary": "Update shelf spec prototype preserving sourceSlotId static insert parameters"
    },
    "toggle_enabled": {
      "name": "toggle_enabled",
      "method": "POST",
      "path": "/api/v2/shelf-specs/{id}/toggle",
      "authMode": "token",
      "riskLevel": "L1",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": false,
      "summary": "Soft-disable or re-enable shelf specification"
    },
    "delete": {
      "name": "delete",
      "method": "DELETE",
      "path": "/api/v2/shelf-specs/{id}",
      "authMode": "token",
      "riskLevel": "L1",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": true,
      "summary": "Delete unreferenced shelf specification prototype enforcing SHELF_SPEC_IN_USE"
    }
  },
  "m2_stop_shelf": {
    "list_by_stop": {
      "name": "list_by_stop",
      "method": "GET",
      "path": "/api/v2/stops/{stopId}/shelves",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "read_track",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "List mounted shelves on a stop"
    },
    "mount_spec": {
      "name": "mount_spec",
      "method": "POST",
      "path": "/api/v2/stops/{stopId}/shelves",
      "authMode": "token",
      "riskLevel": "L1_WS_EXEMPTABLE",
      "trackPolicy": "follow_track",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": true,
      "summary": "Mount a shelf spec prototype onto a stop"
    },
    "update_shelf": {
      "name": "update_shelf",
      "method": "PATCH",
      "path": "/api/v2/shelves/{id}",
      "authMode": "token",
      "riskLevel": "L1_WS_EXEMPTABLE",
      "trackPolicy": "follow_track",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": false,
      "summary": "Update shelf instance attributes (noPhysicalShelf, materialDescription)"
    },
    "switch_spec": {
      "name": "switch_spec",
      "method": "POST",
      "path": "/api/v2/shelves/{id}/switch-spec",
      "authMode": "token",
      "riskLevel": "L1_WS_EXEMPTABLE",
      "trackPolicy": "force_workspace",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": true,
      "summary": "Switch shelf prototype with overflow preview and clean pool reclamation"
    },
    "remove_shelf": {
      "name": "remove_shelf",
      "method": "DELETE",
      "path": "/api/v2/shelves/{id}",
      "authMode": "token",
      "riskLevel": "L1_WS_EXEMPTABLE",
      "trackPolicy": "follow_track",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": false,
      "summary": "Remove mounted shelf instance"
    }
  },
  "m2_board_placement": {
    "list_ledger": {
      "name": "list_ledger",
      "method": "GET",
      "path": "/api/v2/boards",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "read_track",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "List physical sign boards across stops"
    },
    "get_stop_layout": {
      "name": "get_stop_layout",
      "method": "GET",
      "path": "/api/v2/stops/{stopId}/layout",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "read_track",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "Get full stop signage layout and unplaced route pool"
    },
    "save_layout": {
      "name": "save_layout",
      "method": "PUT",
      "path": "/api/v2/stops/{stopId}/layout",
      "authMode": "token",
      "riskLevel": "L1_WS_EXEMPTABLE",
      "trackPolicy": "force_workspace",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": true,
      "summary": "Save board placements enforcing placementId uniqueness and visibility-hidden mutual exclusion"
    },
    "clone_placement": {
      "name": "clone_placement",
      "method": "POST",
      "path": "/api/v2/stops/{stopId}/placements/clone",
      "authMode": "token",
      "riskLevel": "L1_WS_EXEMPTABLE",
      "trackPolicy": "follow_track",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": true,
      "summary": "Clone a route placement across boards on the same stop"
    },
    "toggle_hidden": {
      "name": "toggle_hidden",
      "method": "POST",
      "path": "/api/v2/stops/{stopId}/hidden-stops",
      "authMode": "token",
      "riskLevel": "L1_WS_EXEMPTABLE",
      "trackPolicy": "follow_track",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": false,
      "summary": "Toggle hidden routeStopId relation"
    }
  },
  "m2_auto_arrange": {
    "preview": {
      "name": "preview",
      "method": "POST",
      "path": "/api/v2/stops/auto-arrange/preview",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "read_track",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "Preview default auto-arrangement diff bound to baseRev"
    },
    "commit": {
      "name": "commit",
      "method": "POST",
      "path": "/api/v2/stops/auto-arrange/commit",
      "authMode": "token",
      "riskLevel": "L1_WS_EXEMPTABLE",
      "trackPolicy": "force_workspace",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": true,
      "summary": "Commit the confirmed plan. For multiple stops, use a workspace and copy baseRevs to stopBaseRevs and previewDigest to expectedPreviewDigest"
    }
  },
  "m2_reference_check": {
    "check": {
      "name": "check",
      "method": "POST",
      "path": "/api/v2/signage/reference-check",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "read_track",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "Return blocking M2 references for candidate M1 deletion targets"
    }
  },
  "m3_schema": {
    "list": {
      "name": "list",
      "method": "GET",
      "path": "/api/v2/schemas",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "List StaticSchema contracts"
    },
    "get": {
      "name": "get",
      "method": "GET",
      "path": "/api/v2/schemas/{id}",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "Get immutable StaticSchema version"
    },
    "detect_drift": {
      "name": "detect_drift",
      "method": "GET",
      "path": "/api/v2/schemas/drift",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "Detect drift between M1 custom fields and published StaticSchema"
    },
    "publish_sync": {
      "name": "publish_sync",
      "method": "POST",
      "path": "/api/v2/schemas/sync-publish",
      "authMode": "token",
      "riskLevel": "L1",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": true,
      "summary": "Publish new immutable synced StaticSchema version"
    },
    "create_custom": {
      "name": "create_custom",
      "method": "POST",
      "path": "/api/v2/schemas",
      "authMode": "token",
      "riskLevel": "L1",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": true,
      "summary": "Create custom StaticSchema contract"
    },
    "preview_field_change": {
      "name": "preview_field_change",
      "method": "POST",
      "path": "/api/v2/schemas/field-changes/preview",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "Preview field change impact across templates, components, live boards, and active workspaces"
    },
    "apply_field_change": {
      "name": "apply_field_change",
      "method": "POST",
      "path": "/api/v2/schemas/field-changes/apply",
      "authMode": "token",
      "riskLevel": "L1",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": true,
      "summary": "Apply field change, publish updated StaticSchema version, and suspend affected published templates"
    }
  },
  "m3_template": {
    "list": {
      "name": "list",
      "method": "GET",
      "path": "/api/v2/templates",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "template_draft",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "List templates and reusable sub-components"
    },
    "get": {
      "name": "get",
      "method": "GET",
      "path": "/api/v2/templates/{id}",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "template_draft",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "Get template draft and latest release metadata"
    },
    "list_releases": {
      "name": "list_releases",
      "method": "GET",
      "path": "/api/v2/templates/{id}/releases",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "template_draft",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "List immutable published template versions"
    },
    "create": {
      "name": "create",
      "method": "POST",
      "path": "/api/v2/templates",
      "authMode": "token",
      "riskLevel": "L1",
      "trackPolicy": "template_draft",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": true,
      "summary": "Create new DSL 2.1 template draft"
    },
    "clone": {
      "name": "clone",
      "method": "POST",
      "path": "/api/v2/templates/{id}/clone",
      "authMode": "token",
      "riskLevel": "L1",
      "trackPolicy": "template_draft",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": true,
      "summary": "Clone existing template into a new draft"
    },
    "archive": {
      "name": "archive",
      "method": "POST",
      "path": "/api/v2/templates/{id}/archive",
      "authMode": "token",
      "riskLevel": "L1",
      "trackPolicy": "template_draft",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": false,
      "summary": "Archive template"
    },
    "restore": {
      "name": "restore",
      "method": "POST",
      "path": "/api/v2/templates/{id}/restore",
      "authMode": "token",
      "riskLevel": "L1",
      "trackPolicy": "template_draft",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": false,
      "summary": "Restore archived template"
    },
    "delete": {
      "name": "delete",
      "method": "DELETE",
      "path": "/api/v2/templates/{id}",
      "authMode": "token",
      "riskLevel": "L1",
      "trackPolicy": "template_draft",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": false,
      "summary": "Delete unused template draft enforcing TEMPLATE_IN_USE guard"
    },
    "publish": {
      "name": "publish",
      "method": "POST",
      "path": "/api/v2/templates/{id}/publish",
      "authMode": "pdp_required",
      "riskLevel": "L1",
      "trackPolicy": "template_draft",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": true,
      "summary": "Publish immutable vN from the saved baseRev with PDP enforcement and return sourceRev"
    },
    "adapt_schema": {
      "name": "adapt_schema",
      "method": "POST",
      "path": "/api/v2/templates/{id}/adapt-schema",
      "authMode": "token",
      "riskLevel": "L1",
      "trackPolicy": "template_draft",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": true,
      "summary": "Adapt template draft to current schema version without lifting suspension until publish"
    }
  },
  "m3_template_patch": {
    "validate": {
      "name": "validate",
      "method": "POST",
      "path": "/api/v2/templates/{id}/draft/validate",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "template_draft",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "Statically validate DSL 2.1 node graph, CEL expressions, and references"
    },
    "apply_patch": {
      "name": "apply_patch",
      "method": "PATCH",
      "path": "/api/v2/templates/{id}/draft",
      "authMode": "token",
      "riskLevel": "L1",
      "trackPolicy": "template_draft",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": false,
      "summary": "Apply RFC 6902 JSON Patch with `test /rev` returning STATE_DELTA"
    }
  },
  "m3_template_preview": {
    "list_sources": {
      "name": "list_sources",
      "method": "GET",
      "path": "/api/v2/templates/{id}/preview/sources",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "read_track",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "List real M1/M2 preview data sources and stress-test fixtures for a template"
    },
    "render_sample": {
      "name": "render_sample",
      "method": "POST",
      "path": "/api/v2/templates/{id}/preview",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "read_track",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "Render a sample with boardRenderHash and sourceRev. Final proofs require baseRev"
    },
    "diagnose_node": {
      "name": "diagnose_node",
      "method": "POST",
      "path": "/api/v2/templates/{id}/diagnose",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "read_track",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "Diagnose node geometry, text overflow, and font glyph fallback"
    },
    "eval_cel": {
      "name": "eval_cel",
      "method": "POST",
      "path": "/api/v2/templates/{id}/preview/eval-cel",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "read_track",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "Evaluate busbox-cel/1 expression against a selected preview source"
    }
  },
  "m3_design_token": {
    "list": {
      "name": "list",
      "method": "GET",
      "path": "/api/v2/design-tokens",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "List DTCG design token sets"
    },
    "get": {
      "name": "get",
      "method": "GET",
      "path": "/api/v2/design-tokens/{id}",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "Get DTCG token set"
    },
    "upsert_set": {
      "name": "upsert_set",
      "method": "PUT",
      "path": "/api/v2/design-tokens/{id}",
      "authMode": "pdp_required",
      "riskLevel": "L1",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": false,
      "summary": "Create or update DTCG token set"
    },
    "activate_theme": {
      "name": "activate_theme",
      "method": "POST",
      "path": "/api/v2/design-tokens/{id}/activate",
      "authMode": "pdp_required",
      "riskLevel": "L1",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": true,
      "summary": "Activate production theme and trigger dependency impact evaluation"
    }
  },
  "m3_cas_resource": {
    "list": {
      "name": "list",
      "method": "GET",
      "path": "/api/v2/resources",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "List private CAS resources"
    },
    "download_url": {
      "name": "download_url",
      "method": "GET",
      "path": "/api/v2/resources/{id}/download-url",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "Issue <=300s single-object presigned GET URL for private CAS asset"
    },
    "probe_font_glyphs": {
      "name": "probe_font_glyphs",
      "method": "POST",
      "path": "/api/v2/resources/{id}/probe-glyphs",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "Probe font glyph coverage against primary and tenant fallback fonts"
    },
    "check_refs": {
      "name": "check_refs",
      "method": "GET",
      "path": "/api/v2/resources/{id}/refs",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "Check template and shelf references to a CAS resource"
    },
    "commit_upload": {
      "name": "commit_upload",
      "method": "POST",
      "path": "/api/v2/resources",
      "authMode": "pdp_required",
      "riskLevel": "L1",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": true,
      "summary": "Commit verified CAS resource upload"
    },
    "replace_bytes": {
      "name": "replace_bytes",
      "method": "PUT",
      "path": "/api/v2/resources/{id}/content",
      "authMode": "pdp_required",
      "riskLevel": "L1",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": true,
      "summary": "Replace CAS asset bytes updating prefixed resources_sha256"
    },
    "delete": {
      "name": "delete",
      "method": "DELETE",
      "path": "/api/v2/resources/{id}",
      "authMode": "pdp_required",
      "riskLevel": "L1",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": false,
      "summary": "Delete unreferenced CAS resource"
    }
  },
  "m3_dependency_impact": {
    "trace_boards": {
      "name": "trace_boards",
      "method": "POST",
      "path": "/api/v2/templates/dependency-impact",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "read_track",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "Trace impacted boards with true visual boardRenderHash diff count"
    }
  },
  "m4_pending_queue": {
    "list": {
      "name": "list",
      "method": "GET",
      "path": "/api/v2/production/queue",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "read_track",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "List pending production intents grouped by targetVersionId"
    },
    "manual_add": {
      "name": "manual_add",
      "method": "POST",
      "path": "/api/v2/production/queue/manual-add",
      "authMode": "token",
      "riskLevel": "L1",
      "trackPolicy": "follow_track",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": true,
      "summary": "Manually add physical board to pending production queue"
    },
    "ignore": {
      "name": "ignore",
      "method": "POST",
      "path": "/api/v2/production/queue/{id}/ignore",
      "authMode": "token",
      "riskLevel": "L1",
      "trackPolicy": "follow_track",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": false,
      "summary": "Ignore pending intent bound to candidate version and baseline"
    },
    "restore": {
      "name": "restore",
      "method": "POST",
      "path": "/api/v2/production/queue/{id}/restore",
      "authMode": "token",
      "riskLevel": "L1",
      "trackPolicy": "follow_track",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": false,
      "summary": "Restore ignored intent (voided intents are blocked)"
    },
    "accept_template_upgrade": {
      "name": "accept_template_upgrade",
      "method": "POST",
      "path": "/api/v2/production/queue/template-upgrades/decide",
      "authMode": "token",
      "riskLevel": "L1",
      "trackPolicy": "follow_track",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": true,
      "summary": "Accept or dismiss aggregated template upgrade prompt"
    }
  },
  "m4_batch": {
    "list": {
      "name": "list",
      "method": "GET",
      "path": "/api/v2/batches",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "batch_draft",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "List production batches with archiveScope filter (active|archived|all)"
    },
    "get": {
      "name": "get",
      "method": "GET",
      "path": "/api/v2/batches/{id}",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "batch_draft",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "Get production batch details and item status"
    },
    "preflight": {
      "name": "preflight",
      "method": "POST",
      "path": "/api/v2/batches/{id}/preflight",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "batch_draft",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "Run preflight blocking cross-target mix, unready templates, capacity overflow, and missing glyphs"
    },
    "create": {
      "name": "create",
      "method": "POST",
      "path": "/api/v2/batches",
      "authMode": "token",
      "riskLevel": "L1",
      "trackPolicy": "batch_draft",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": true,
      "summary": "Create single-target draft batch issuing BATCH-YYYYMMDD-NN via batch_sequences"
    },
    "update_items": {
      "name": "update_items",
      "method": "PUT",
      "path": "/api/v2/batches/{id}/items",
      "authMode": "token",
      "riskLevel": "L1",
      "trackPolicy": "batch_draft",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": false,
      "summary": "Update draft batch board selection"
    },
    "unlock": {
      "name": "unlock",
      "method": "POST",
      "path": "/api/v2/batches/{id}/unlock",
      "authMode": "token",
      "riskLevel": "L1",
      "trackPolicy": "batch_draft",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": true,
      "summary": "Unlock locked batch back to draft before delivery"
    },
    "cancel_draft": {
      "name": "cancel_draft",
      "method": "POST",
      "path": "/api/v2/batches/{id}/cancel-draft",
      "authMode": "token",
      "riskLevel": "L1",
      "trackPolicy": "batch_draft",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": true,
      "summary": "Cancel unstarted draft batch returning intents to pending"
    },
    "lock": {
      "name": "lock",
      "method": "POST",
      "path": "/api/v2/batches/{id}/lock",
      "authMode": "pdp_required",
      "riskLevel": "L2*",
      "trackPolicy": "batch_draft",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": true,
      "summary": "Freeze immutable per-slot batch snapshot (L2*)"
    },
    "deliver": {
      "name": "deliver",
      "method": "POST",
      "path": "/api/v2/batches/{id}/deliver",
      "authMode": "pdp_required",
      "riskLevel": "L2*",
      "trackPolicy": "batch_draft",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": true,
      "summary": "Trigger server-side rendering and immutable OutputRecord delivery (L2*)"
    },
    "pause": {
      "name": "pause",
      "method": "POST",
      "path": "/api/v2/batches/{id}/pause",
      "authMode": "pdp_required",
      "riskLevel": "L1",
      "trackPolicy": "batch_draft",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": true,
      "summary": "Pause active batch rendering"
    },
    "resume": {
      "name": "resume",
      "method": "POST",
      "path": "/api/v2/batches/{id}/resume",
      "authMode": "pdp_required",
      "riskLevel": "L1",
      "trackPolicy": "batch_draft",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": true,
      "summary": "Resume paused batch after re-verifying original initiator authorization"
    },
    "cancel_active": {
      "name": "cancel_active",
      "method": "POST",
      "path": "/api/v2/batches/{id}/cancel-active",
      "authMode": "pdp_required",
      "riskLevel": "L2*",
      "trackPolicy": "batch_draft",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": true,
      "summary": "Cancel active rendering batch (L2*)"
    },
    "rollback": {
      "name": "rollback",
      "method": "POST",
      "path": "/api/v2/batches/{id}/rollback",
      "authMode": "pdp_required",
      "riskLevel": "L2*",
      "trackPolicy": "batch_draft",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": true,
      "summary": "Compliant safe rollback of non-superseded batch (L2*)"
    },
    "archive": {
      "name": "archive",
      "method": "POST",
      "path": "/api/v2/batches/{id}/archive",
      "authMode": "token",
      "riskLevel": "L1",
      "trackPolicy": "batch_draft",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": true,
      "summary": "Archive terminal production batch (delivered or rolled_back) orthogonally; blocks rollback while archived"
    },
    "unarchive": {
      "name": "unarchive",
      "method": "POST",
      "path": "/api/v2/batches/{id}/unarchive",
      "authMode": "token",
      "riskLevel": "L1",
      "trackPolicy": "batch_draft",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": true,
      "summary": "Unarchive terminal production batch restoring active ledger visibility and rollback eligibility"
    }
  },
  "m4_batch_snapshot": {
    "get_snapshot": {
      "name": "get_snapshot",
      "method": "GET",
      "path": "/api/v2/batches/{id}/snapshot",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "Get immutable frozen batch snapshot"
    },
    "get_slot_detail": {
      "name": "get_slot_detail",
      "method": "GET",
      "path": "/api/v2/batches/{id}/snapshot/slots/{slotId}",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "Get single frozen slot payload and resource manifest"
    }
  },
  "m4_output_record": {
    "list": {
      "name": "list",
      "method": "GET",
      "path": "/api/v2/outputs",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "Search committed files by frozen direct template (not dependencies), release version, stop, batch and exact SHA-256. Keep cursor for stable pages."
    },
    "get": {
      "name": "get",
      "method": "GET",
      "path": "/api/v2/outputs/{id}",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "Get committed output metadata, validity reason and candidate output reference"
    },
    "sign_download": {
      "name": "sign_download",
      "method": "POST",
      "path": "/api/v2/outputs/{id}/download-url",
      "authMode": "pdp_required",
      "riskLevel": "L0",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "Sign a single historical artifact regardless of current validity (<=300s)"
    },
    "verify_replay": {
      "name": "verify_replay",
      "method": "POST",
      "path": "/api/v2/outputs/{id}/verify-replay",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "Offline-replay frozen snapshot and verify SHA-256 byte equality"
    }
  },
  "m4_delivery_package": {
    "list": {
      "name": "list",
      "method": "GET",
      "path": "/api/v2/delivery-packages",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "List issued delivery packages"
    },
    "get": {
      "name": "get",
      "method": "GET",
      "path": "/api/v2/delivery-packages/{id}",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "Get immutable package manifest, checksums and current member validity"
    },
    "current": {
      "name": "current",
      "method": "GET",
      "path": "/api/v2/delivery-packages/{id}/current",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "List current files, original evidence, target and missing units by board. Only complete packages qualify for whole ZIP collection."
    },
    "sign_current": {
      "name": "sign_current",
      "method": "POST",
      "path": "/api/v2/delivery-packages/{id}/current/download-url",
      "authMode": "pdp_required",
      "riskLevel": "L0",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "Recheck and sign a current ZIP by zipCasSha256 or one current output by outputRecordId and targetVersionId (<=300s)"
    },
    "sign_download": {
      "name": "sign_download",
      "method": "POST",
      "path": "/api/v2/delivery-packages/{id}/download-url",
      "authMode": "pdp_required",
      "riskLevel": "L0",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "Sign historical ZIP64 only, including rejected or obsolete files (<=300s). Use sign_current for printing."
    },
    "issue_package": {
      "name": "issue_package",
      "method": "POST",
      "path": "/api/v2/delivery-packages",
      "authMode": "pdp_required",
      "riskLevel": "L1",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": true,
      "summary": "Issue streaming ZIP64 delivery package"
    },
    "register_rejection": {
      "name": "register_rejection",
      "method": "POST",
      "path": "/api/v2/delivery-packages/{id}/rejections",
      "authMode": "token",
      "riskLevel": "L1",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": true,
      "summary": "Record defect, additional copy or review against exact package outputs and optionally request production"
    },
    "reissue_replacement": {
      "name": "reissue_replacement",
      "method": "POST",
      "path": "/api/v2/delivery-packages/{id}/reissue",
      "authMode": "pdp_required",
      "riskLevel": "L1",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": true,
      "summary": "Reissue with complete later deliveries for the same target and theme, or change the archive date only"
    }
  },
  "m4_eval_anomaly": {
    "list": {
      "name": "list",
      "method": "GET",
      "path": "/api/v2/production/anomalies",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "List evaluation anomalies awaiting verification"
    },
    "claim": {
      "name": "claim",
      "method": "POST",
      "path": "/api/v2/production/anomalies/{id}/claim",
      "authMode": "token",
      "riskLevel": "L1",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": false,
      "summary": "Claim evaluation anomaly for resolution"
    },
    "recompute": {
      "name": "recompute",
      "method": "POST",
      "path": "/api/v2/production/anomalies/{id}/recompute",
      "authMode": "token",
      "riskLevel": "L1",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": true,
      "summary": "Idempotently recompute board impact after fix"
    }
  },
  "m7_overview": {
    "summary": {
      "name": "summary",
      "method": "GET",
      "path": "/api/v2/overview/summary",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "Get tenant operational overview summary"
    }
  },
  "m7_tenant_config": {
    "get": {
      "name": "get",
      "method": "GET",
      "path": "/api/v2/settings",
      "authMode": "pdp_required",
      "riskLevel": "L0",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "Get 5 authoritative tenant settings and configRev"
    },
    "preflight_direction_mode": {
      "name": "preflight_direction_mode",
      "method": "POST",
      "path": "/api/v2/settings/direction-mode/preflight",
      "authMode": "pdp_required",
      "riskLevel": "L0",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "Preflight direction-mode transition mapping and workspace chain digest"
    },
    "update": {
      "name": "update",
      "method": "PATCH",
      "path": "/api/v2/settings",
      "authMode": "pdp_required",
      "riskLevel": "L2*",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": true,
      "summary": "Update tenant configuration with PDP and configRev guard (L2*)"
    }
  },
  "m7_identity_projection": {
    "list_members": {
      "name": "list_members",
      "method": "GET",
      "path": "/api/v2/identity/members",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "List read-only tenant members projected from GenTenantAuth"
    },
    "permission_catalog": {
      "name": "permission_catalog",
      "method": "GET",
      "path": "/api/v2/identity/permissions",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "Inspect 27 active + 3 deferred permission catalog"
    },
    "entitlements": {
      "name": "entitlements",
      "method": "GET",
      "path": "/api/v2/identity/entitlements",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "Inspect six verified plan entitlements with purchased limit, tenant softLimit, effectiveLimit, used and remaining quota"
    },
    "list_tenant_agents": {
      "name": "list_tenant_agents",
      "method": "GET",
      "path": "/api/v2/identity/agents",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "List read-only managed tenant_agents status"
    }
  },
  "m7_audit_log": {
    "query": {
      "name": "query",
      "method": "GET",
      "path": "/api/v2/audit-logs",
      "authMode": "pdp_required",
      "riskLevel": "L0",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "Query immutable dual-subject audit ledger (PDP required)"
    },
    "get_detail": {
      "name": "get_detail",
      "method": "GET",
      "path": "/api/v2/audit-logs/{id}",
      "authMode": "pdp_required",
      "riskLevel": "L0",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "Inspect single audit event and structured field diffs"
    },
    "export_csv": {
      "name": "export_csv",
      "method": "POST",
      "path": "/api/v2/audit-logs/export",
      "authMode": "pdp_required",
      "riskLevel": "L0",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": true,
      "summary": "Export formula-injection-safe RFC 4180 CSV to private CAS"
    }
  },
  "m8_governance": {
    "list_approvals": {
      "name": "list_approvals",
      "method": "GET",
      "path": "/api/v2/governance/approvals",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "List pending/decided Agent approvals scoped by caller role"
    },
    "get_approval": {
      "name": "get_approval",
      "method": "GET",
      "path": "/api/v2/governance/approvals/{id}",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "Get approval ticket domain diff, digest, and decision history"
    },
    "get_policy": {
      "name": "get_policy",
      "method": "GET",
      "path": "/api/v2/governance/policy",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "Get agent_tenant_policies (L2 immutable switches are read-only)"
    },
    "list_eval_runs": {
      "name": "list_eval_runs",
      "method": "GET",
      "path": "/api/v2/governance/evals",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "List Agent benchmark and governance evaluation runs"
    },
    "decide_approval": {
      "name": "decide_approval",
      "method": "POST",
      "path": "/api/v2/governance/approvals/{id}/decision",
      "authMode": "pdp_required",
      "riskLevel": "L1",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": true,
      "summary": "Approve or reject L1/L2 approval with real-time initiator permission + digest verification"
    },
    "reprepare_approval": {
      "name": "reprepare_approval",
      "method": "POST",
      "path": "/api/v2/governance/approvals/{id}/reprepare",
      "authMode": "token",
      "riskLevel": "L1",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": true,
      "summary": "Re-prepare expired or baseRev-drifted approval ticket"
    },
    "update_policy": {
      "name": "update_policy",
      "method": "PATCH",
      "path": "/api/v2/governance/policy",
      "authMode": "pdp_required",
      "riskLevel": "L1",
      "trackPolicy": "tenant_global",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": false,
      "summary": "Update tenant RunGate policy (scan_ocr_mode, WS L1 exemption, soft quotas)"
    }
  },
  "data_import_preview": {
    "preview": {
      "name": "preview",
      "method": "POST",
      "path": "/api/v2/data-io/import/preview",
      "authMode": "token",
      "riskLevel": "L0",
      "trackPolicy": "read_track",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": false,
      "summary": "Validate staged CAS import file and issue digest-bound previewId"
    }
  },
  "data_import_commit": {
    "commit": {
      "name": "commit",
      "method": "POST",
      "path": "/api/v2/data-io/import/commit",
      "authMode": "token",
      "riskLevel": "L1_WS_EXEMPTABLE",
      "trackPolicy": "force_workspace",
      "requiresBaseRev": true,
      "requiresIdempotencyKey": true,
      "summary": "Commit verified DataIO preview in a single transaction (ForceWorkspace when >=2 rows or stop sequence)"
    }
  },
  "data_export": {
    "export": {
      "name": "export",
      "method": "POST",
      "path": "/api/v2/data-io/export",
      "authMode": "pdp_required",
      "riskLevel": "L0",
      "trackPolicy": "read_track",
      "requiresBaseRev": false,
      "requiresIdempotencyKey": true,
      "summary": "Export dataset to private CAS (enforces PDP when dataset=audit_logs)"
    }
  }
} as const;

export const TOOLSET_REGISTRY: Record<ToolsetId, { readonly id: ToolsetId; readonly routePrefixes: readonly string[]; readonly count: number; readonly tools: readonly OperationName[] }> = {
  "M1_MASTER_AND_WORKSPACE": {
    "id": "M1_MASTER_AND_WORKSPACE",
    "routePrefixes": [
      "/stops*",
      "/lines*",
      "/change-plans*",
      "/master-data*"
    ],
    "count": 17,
    "tools": [
      "m1_stop",
      "m1_line",
      "m1_route_pattern",
      "m1_code_table",
      "m1_region",
      "m1_bus_company",
      "m1_landmark",
      "m1_metro",
      "m1_custom_field",
      "m1_health_r13",
      "m1_workspace",
      "m1_workspace_diff",
      "m1_sandbox_extract",
      "m2_reference_check",
      "data_import_preview",
      "data_import_commit",
      "data_export"
    ]
  },
  "M2_M4_SIGNAGE_AND_PRODUCTION": {
    "id": "M2_M4_SIGNAGE_AND_PRODUCTION",
    "routePrefixes": [
      "/signs*",
      "/shelves*",
      "/production-queue*",
      "/batches*",
      "/deliveries*"
    ],
    "count": 16,
    "tools": [
      "m2_shelf_spec",
      "m2_stop_shelf",
      "m2_board_placement",
      "m2_auto_arrange",
      "m2_reference_check",
      "m4_pending_queue",
      "m4_batch",
      "m4_batch_snapshot",
      "m4_output_record",
      "m4_delivery_package",
      "m4_eval_anomaly",
      "m1_stop",
      "m1_line",
      "m1_workspace_diff",
      "m3_template_preview",
      "data_export"
    ]
  },
  "M3_DESIGN_STUDIO": {
    "id": "M3_DESIGN_STUDIO",
    "routePrefixes": [
      "/templates*",
      "/studio*",
      "/schemas*",
      "/tokens*",
      "/resources*"
    ],
    "count": 12,
    "tools": [
      "m3_schema",
      "m3_template",
      "m3_template_patch",
      "m3_template_preview",
      "m3_design_token",
      "m3_cas_resource",
      "m3_dependency_impact",
      "m1_stop",
      "m1_line",
      "m1_custom_field",
      "m1_code_table",
      "m2_board_placement"
    ]
  },
  "M7_M8_GOVERNANCE_AND_AUDIT": {
    "id": "M7_M8_GOVERNANCE_AND_AUDIT",
    "routePrefixes": [
      "/overview",
      "/settings",
      "/audit-logs",
      "/agent-governance"
    ],
    "count": 10,
    "tools": [
      "m7_overview",
      "m7_tenant_config",
      "m7_identity_projection",
      "m7_audit_log",
      "m8_governance",
      "m1_workspace",
      "m1_health_r13",
      "m4_batch",
      "m4_output_record",
      "data_export"
    ]
  }
} as const;

export type ApiInvokeResult<TData = Record<string, unknown>> =
  | { kind: 'ok'; status: number; envelope: ApiEnvelope<TData> }
  | { kind: 'approval_required'; status: 202; approval: ApprovalRequiredPayload };

export class BusboxApiError extends Error {
  readonly status: number;
  readonly problem: ApiProblem;

  constructor(status: number, problem: ApiProblem) {
    super(`${problem.code}: ${problem.message}`);
    this.name = 'BusboxApiError';
    this.status = status;
    this.problem = problem;
  }
}

export interface BusboxClientOptions {
  baseUrl?: string;
  fetchImpl?: typeof fetch;
  getCsrfToken?: () => string | undefined;
}

export interface InvokeOptions {
  pathParams?: Record<string, string>;
  query?: Record<string, string | number | boolean | undefined>;
  body?: Record<string, unknown>;
  idempotencyKey?: string;
  signal?: AbortSignal;
}

function interpolatePath(template: string, params?: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_, key: string) => {
    const val = params?.[key];
    if (val === undefined || val === "") {
      throw new Error(`Missing required path parameter "${key}" for route "${template}"`);
    }
    return encodeURIComponent(val);
  });
}

export class BusboxApiClient {
  private readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;
  private readonly getCsrfToken?: () => string | undefined;

  constructor(options: BusboxClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? '').replace(/\/+$/, '');
    this.fetchImpl = options.fetchImpl ?? globalThis.fetch.bind(globalThis);
    this.getCsrfToken = options.getCsrfToken;
  }

  private buildHeaders(method: HttpMethod, hasBody: boolean, idempotencyKey?: string): Record<string, string> {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (method !== 'GET') {
      if (hasBody) {
        headers['Content-Type'] = 'application/json';
      }
      const csrf = this.getCsrfToken?.();
      if (csrf) {
        headers['X-BB-CSRF'] = csrf;
      }
    }
    if (idempotencyKey) {
      headers['Idempotency-Key'] = idempotencyKey;
    }
    return headers;
  }

  async invoke<Op extends OperationName, TData = Record<string, unknown>>(
    operation: Op,
    action: OperationActionMap[Op],
    options: InvokeOptions = {},
  ): Promise<ApiInvokeResult<TData>> {
    const desc = OPERATION_ROUTES[operation]?.[action];
    if (!desc) {
      throw new Error(`Unknown operation action: ${operation}.${String(action)}`);
    }
    const resolvedPath = interpolatePath(desc.path, options.pathParams);
    const qs = new URLSearchParams();
    if (options.query) {
      for (const [k, v] of Object.entries(options.query)) {
        if (v !== undefined) qs.set(k, String(v));
      }
    }
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    const url = `${this.baseUrl}${resolvedPath}${suffix}`;
    const hasBody = desc.method !== 'GET' && options.body !== undefined;
    const res = await this.fetchImpl(url, {
      method: desc.method,
      credentials: 'include',
      headers: this.buildHeaders(desc.method, hasBody, options.idempotencyKey),
      body: hasBody ? JSON.stringify(options.body) : undefined,
      signal: options.signal,
    });
    const json = (await res.json()) as unknown;
    if (res.status === 202) {
      return { kind: 'approval_required', status: 202, approval: json as ApprovalRequiredPayload };
    }
    if (!res.ok) {
      throw new BusboxApiError(res.status, json as ApiProblem);
    }
    return { kind: 'ok', status: res.status, envelope: json as ApiEnvelope<TData> };
  }

  async getAuthMe(signal?: AbortSignal): Promise<ApiEnvelope<AuthMeData>> {
    const res = await this.fetchImpl(`${this.baseUrl}/auth/me`, {
      method: 'GET',
      credentials: 'include',
      headers: this.buildHeaders('GET', false),
      signal,
    });
    const json = (await res.json()) as unknown;
    if (!res.ok) throw new BusboxApiError(res.status, json as ApiProblem);
    return json as ApiEnvelope<AuthMeData>;
  }

  async requestStepUp(req: StepUpRequest = {}, signal?: AbortSignal): Promise<ApiEnvelope<StepUpData>> {
    const res = await this.fetchImpl(`${this.baseUrl}/auth/step-up`, {
      method: 'POST',
      credentials: 'include',
      headers: this.buildHeaders('POST', true),
      body: JSON.stringify(req),
      signal,
    });
    const json = (await res.json()) as unknown;
    if (!res.ok) throw new BusboxApiError(res.status, json as ApiProblem);
    return json as ApiEnvelope<StepUpData>;
  }

  async logout(signal?: AbortSignal): Promise<ApiEnvelope<LogoutData>> {
    const res = await this.fetchImpl(`${this.baseUrl}/auth/logout`, {
      method: 'POST',
      credentials: 'include',
      headers: this.buildHeaders('POST', false),
      signal,
    });
    const json = (await res.json()) as unknown;
    if (!res.ok) throw new BusboxApiError(res.status, json as ApiProblem);
    return json as ApiEnvelope<LogoutData>;
  }
}

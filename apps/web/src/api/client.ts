import type { DisplayRules } from './types';
import {
  BusboxApiClient,
  BusboxApiError,
  type ApiEnvelope,
  type ApiInvokeResult,
  type ApiProblem,
  type AuthMeData,
  type LogoutData,
  type StepUpData,
  type StepUpRequest,
  type TrackRef,
  type WorkspaceReferenceInput,
} from '@hbads-busbox/api-client';
import type { AuthRefreshData } from '../state/invalidation';
import { readCsrfCookie } from './cookies';
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex } from '@noble/hashes/utils.js';
import { bytesToBase64, fileToBase64 } from '../domain/dataIoHelpers';
import type {
  AdaptTemplateSchemaInput,
  AdaptTemplateSchemaResult,
  ApplyTemplatePatchInput,
  ApplyTemplatePatchResult,
  CasAssetListResponse,
  CasDownloadUrlResult,
  CasResourceKind,
  CloneTemplateInput,
  CommitResourceItemInput,
  CommitUploadResult,
  CreateCustomSchemaInput,
  CreateTemplateInput,
  DeleteResourceResult,
  DependencyImpactResponse,
  DesignTokenDetail,
  DesignTokenListResponse,
  DiagnoseTemplateNodeResult,
  EvalTemplateCelResult,
  FieldChangeApplyInput,
  FieldChangeApplyResult,
  FieldChangePreviewInput,
  FieldChangePreviewResult,
  FieldChangeTemplateRef,
  ProbeFontGlyphsResult,
  PublishTemplateResult,
  RenderTemplatePreviewInput,
  RenderTemplatePreviewResult,
  ReplaceAssetBytesResult,
  ResourceReferencesReport,
  SchemaDetailResponse,
  SchemaDriftReport,
  SchemaListResponse,
  SchemaPublishSyncInput,
  SchemaPublishSyncResult,
  StaticSchemaRecord,
  TemplateDetailResponse,
  TemplateListResponse,
  TemplatePreviewContext,
  TemplatePreviewSourcesResponse,
  TemplateRecord,
  TemplateReleasesListResponse,
  TemplateStaticValidationReport,
  ThemeActivationResult,
  UpsertDesignTokenInput,
  UpsertDesignTokenResult,
} from './m3Types';
import type {
  AutoArrangeCommitInput,
  AutoArrangeCommitResult,
  AutoArrangePreviewInput,
  AutoArrangePreviewResult,
  BoardLedgerFilterInput,
  BoardLedgerResponse,
  ClonePlacementInput,
  ClonePlacementResult,
  CreateShelfSpecInput,
  DeleteShelfSpecResult,
  MountShelfInput,
  MountShelfResult,
  RemoveShelfResult,
  SaveLayoutInput,
  ShelfSpecListResponse,
  ShelfSpecRecord,
  StopLayoutView,
  StopShelvesListResult,
  SwitchSpecInput,
  SwitchSpecResult,
  ToggleHiddenInput,
  ToggleHiddenResult,
  UpdateShelfInput,
  UpdateShelfResult,
  UpdateShelfSpecInput,
} from './m2Types';
import type {
  AnomalyListFilterInput,
  AnomalyListResponse,
  BatchDetailView,
  BatchListFilterInput,
  BatchListResponse,
  BatchPreflightReport,
  BatchSnapshotResponse,
  BatchSnapshotSlotDetailResponse,
  CreateBatchInput,
  DecideTemplateUpgradeInput,
  DecideTemplateUpgradeResponse,
  DeliveryPackageListFilterInput,
  DeliveryPackageListResponse,
  CurrentDelivery,
  CurrentDownload,
  CurrentDownloadReceipt,
  DeliveryPackageSignDownloadResponse,
  EvalAnomalyRow,
  IssuePackageInput,
  IssuePackageResponse,
  LockBatchResponse,
  M4DeliveryPackageRow,
  M4IntentRow,
  ManualAddQueueInput,
  ManualAddQueueResponse,
  OutputListFilterInput,
  OutputListResponse,
  OutputRecordView,
  OutputSignDownloadResponse,
  OutputVerifyReplayResponse,
  QueueListFilterInput,
  QueueListResponse,
  RecomputeAnomalyResponse,
  RegisterRejectionInput,
  RegisterRejectionResponse,
  ReissueReplacementInput,
  ReissueReplacementResponse,
  ResumeBatchInput,
  RollbackBatchInput,
  UpdateBatchItemsInput,
} from './m4Types';
import type {
  AuditLogDetailResponse,
  AuditLogExportRequest,
  AuditLogExportResponse,
  AuditLogQueryParams,
  AuditLogQueryResponse,
  DirectionMigrationPreflightInput,
  DirectionMigrationPreflightResult,
  IdentityAgentsResponse,
  IdentityEntitlementsResponse,
  IdentityMembersQueryParams,
  IdentityMembersResponse,
  IdentityPermissionCatalogResponse,
  M7OverviewSummary,
  PermissionCatalogQueryParams,
  TenantSettingsWithChainMeta,
  UpdateTenantSettingsPayload,
  UpdateTenantSettingsResult,
} from './m7Types';
import type {
  AmapRuntimeConfig,
  BatchDeltaInputPayload,
  BatchPasteResult,
  BusCompanyRecord,
  CandidateRegionDraft,
  CodeTableEntry,
  CopyDirection,
  CopySegmentResult,
  CreatePatternInputPayload,
  CustomFieldDataType,
  CustomFieldDefRecord,
  CustomFieldScope,
  DataExportDataset,
  DataExportResult,
  DataImportDataset,
  DeleteRegionsResult,
  DeletedEnvelopeData,
  DiscardPreviewResponse,
  DiscardWorkspaceResult,
  GenerateReverseCommitResult,
  GenerateReversePreviewResult,
  GenerateReverseResolutionPayload,
  GeoRegeoData,
  ImportCommitReceipt,
  ImportPreviewResponse,
  ItemEnvelopeData,
  LandmarkCategoryRecord,
  LandmarkLocationInput,
  LandmarkRecord,
  LineDetailItem,
  LineListResponse,
  LineRecord,
  LineStatusChangeResult,
  ListEnvelopeData,
  M2RefTargetType,
  M2ReferenceCheckResult,
  MetroLineRecord,
  OperatingStatus,
  OppositeStopResponse,
  PastePreviewResult,
  PasteWriteMode,
  PatternDetailView,
  PatternStatusChangeResult,
  PublishWorkspaceResult,
  RegionLevel,
  RegionRecord,
  RegionTreeResponse,
  ReschedulePreviewResponse,
  RescheduleWorkspaceResult,
  ResolveConflictResult,
  ReverseSyncCommitResult,
  ReverseSyncPreviewResult,
  ReverseSyncResolutionPayload,
  RoutePatternRecord,
  RouteStopInputPayload,
  SnapPreviewResult,
  StagedUploadResult,
  StopDetailResponse,
  StopFieldSection,
  StopListResponse,
  StopRecord,
  StopStatus,
  StopViewportResponse,
  ViewportBounds,
  WorkspaceDetailResponse,
  WorkspaceImpactBoardsResponse,
  WorkspaceListResponse,
  WorkspaceMergePreview,
  WorkspaceMutationResult,
} from './types';

export interface LineFilterQueryInput {
  track: TrackRef;
  q?: string;
  companyIds?: readonly string[];
  lineTypeCodes?: readonly string[];
  fareSystemCodes?: readonly string[];
  status?: OperatingStatus | '' | 'all';
  cityIds?: readonly string[];
  districtIds?: readonly string[];
  streetIds?: readonly string[];
  cursor?: string | null;
  limit?: number;
}

export interface StopFilterQueryInput {
  track: TrackRef;
  q?: string;
  cityIds?: readonly string[];
  districtIds?: readonly string[];
  streetIds?: readonly string[];
  roadCodes?: readonly string[];
  platformTypeCodes?: readonly string[];
  directions?: readonly string[];
  status?: StopStatus | '' | 'all';
  r13?: string;
  bbox?: ViewportBounds | null;
  cursor?: string | null;
  limit?: number;
}

export interface StopViewportQueryInput extends Omit<StopFilterQueryInput, 'bbox' | 'cursor' | 'limit'> {
  bounds: ViewportBounds;
  zoom: number;
}

function joinNonEmpty(values?: readonly string[]): string | undefined {
  if (!values || values.length === 0) return undefined;
  const cleaned = values.map(v => v.trim()).filter(v => v.length > 0);
  return cleaned.length > 0 ? cleaned.join(',') : undefined;
}

function buildStopFilterQuery(input: StopFilterQueryInput): Record<string, string | number | boolean | undefined> {
  const query: Record<string, string | number | boolean | undefined> = {};
  if (input.track.kind === 'workspace') {
    query.workspaceId = input.track.workspaceId;
  }
  const kw = input.q?.trim();
  if (kw && kw.length > 0) {
    query.q = kw;
  }
  const cityIds = joinNonEmpty(input.cityIds);
  if (cityIds) query.cityIds = cityIds;
  const districtIds = joinNonEmpty(input.districtIds);
  if (districtIds) query.districtIds = districtIds;
  const streetIds = joinNonEmpty(input.streetIds);
  if (streetIds) query.streetIds = streetIds;
  const roadCodes = joinNonEmpty(input.roadCodes);
  if (roadCodes) query.roadCodes = roadCodes;
  const platformTypeCodes = joinNonEmpty(input.platformTypeCodes);
  if (platformTypeCodes) query.platformTypeCodes = platformTypeCodes;
  // CRITICAL: preserve "0" direction code without falsy coercion!
  const directions = joinNonEmpty(input.directions);
  if (directions !== undefined) query.directions = directions;
  if (input.status === 'active' || input.status === 'disabled') {
    query.status = input.status;
  }
  const r13 = input.r13?.trim();
  if (r13) query.r13 = r13;
  if (input.bbox) {
    query.bbox = `${input.bbox.minLng},${input.bbox.minLat},${input.bbox.maxLng},${input.bbox.maxLat}`;
  }
  if (input.cursor && input.cursor.trim().length > 0) {
    query.cursor = input.cursor.trim();
  }
  if (input.limit !== undefined && input.limit > 0) {
    query.limit = input.limit;
  }
  return query;
}

export interface ConsoleApiClientOptions {
  baseUrl?: string;
  fetchImpl?: typeof fetch;
  getCsrfToken?: () => string | undefined;
  generateIdempotencyKey?: () => string;
  generateUuid?: () => string;
}

function defaultUuid(): string {
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  const hex = () => Math.floor(Math.random() * 0x10000).toString(16).padStart(4, '0');
  return `${hex()}${hex()}-${hex()}-4${hex().slice(1)}-8${hex().slice(1)}-${hex()}${hex()}${hex()}`;
}

function unwrapOk<TData>(res: ApiInvokeResult<TData>): ApiEnvelope<TData> {
  if (res.kind === 'approval_required') {
    throw new BusboxApiError(202, {
      code: 'APPROVAL_REQUIRED',
      message: `Approval required (${res.approval.approvalId})`,
      requestId: res.approval.approvalId,
      traceId: res.approval.approvalId,
    });
  }
  return res.envelope;
}

/**
 * Production Console API client wrapping the auto-generated `BusboxApiClient`.
 * Enforces same-origin BFF cookies (`credentials: 'include'`), `X-BB-CSRF` on all non-GET calls,
 * `Idempotency-Key` on mutations, and ZERO browser JWT storage or Authorization headers.
 */
export class ConsoleApiClient {
  private readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;
  private readonly getCsrfToken: () => string | undefined;
  private readonly generateIdempotencyKey: () => string;
  private readonly generateUuid: () => string;
  private readonly sdk: BusboxApiClient;

  constructor(options: ConsoleApiClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? '').replace(/\/+$/, '');
    this.fetchImpl = options.fetchImpl ?? globalThis.fetch.bind(globalThis);
    this.getCsrfToken = options.getCsrfToken ?? (() => readCsrfCookie());
    this.generateIdempotencyKey = options.generateIdempotencyKey ?? defaultUuid;
    this.generateUuid = options.generateUuid ?? defaultUuid;
    this.sdk = new BusboxApiClient({
      baseUrl: this.baseUrl,
      fetchImpl: this.fetchImpl,
      getCsrfToken: this.getCsrfToken,
    });
  }

  async hasJointSignage(signal: AbortSignal): Promise<boolean> {
    const res=await this.fetchImpl(this.baseUrl+'/api/v2/master/binding',{signal,credentials:'include',cache:'no-store'});
    return res.ok && (await res.json()).data?.joint===true;
  }

  async transit<T>(body: Record<string, unknown>, signal?: AbortSignal): Promise<T> {
    const csrf = this.getCsrfToken();
    const url = '/api/v2/transit/location';
    const response = await this.fetchImpl(this.baseUrl + url, {
      method:'POST', credentials:'include', signal, cache:'no-store',
      headers:{'Content-Type':'application/json', 'X-BB-Application':'mdp', ...(csrf ? {'X-BB-CSRF':csrf} : {})},
      body:JSON.stringify(body),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.code ?? 'TRANSIT_UNAVAILABLE');
    return result.data as T;
  }

  newEntityId(): string {
    return this.generateUuid();
  }

  // ── BFF Auth Lifecycle (Zero JWT in browser) ─────────────────────────────

  getAuthMe(signal?: AbortSignal): Promise<ApiEnvelope<AuthMeData>> {
    return this.sdk.getAuthMe(signal);
  }

  async refreshSession(signal?: AbortSignal): Promise<ApiEnvelope<AuthRefreshData>> {
    const headers: Record<string, string> = {
      Accept: 'application/json',
    };
    const csrf = this.getCsrfToken();
    if (csrf) {
      headers['X-BB-CSRF'] = csrf;
    }
    const res = await this.fetchImpl(`${this.baseUrl}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
      headers,
      signal,
    });
    const json = (await res.json()) as unknown;
    if (!res.ok) {
      throw new BusboxApiError(res.status, json as ApiProblem);
    }
    return json as ApiEnvelope<AuthRefreshData>;
  }

  requestStepUp(req: StepUpRequest = {}, signal?: AbortSignal): Promise<ApiEnvelope<StepUpData>> {
    return this.sdk.requestStepUp(req, signal);
  }

  logout(signal?: AbortSignal): Promise<ApiEnvelope<LogoutData>> {
    return this.sdk.logout(signal);
  }

  // ── Tenant Settings & Workspaces (Track selector support) ────────────────

  async getDisplayRules<K extends keyof DisplayRules>(
    source: K, signal?: AbortSignal,
  ): Promise<DisplayRules[K]> {
    const response = await this.sdk.invoke<K, { displayRules: DisplayRules[K] }>(
      source, 'list', { query: { displayRulesOnly: true }, signal },
    );
    const rules = unwrapOk(response).data.displayRules;
    if (!rules || !['orientation', 'code'].includes(rules.directionMode) ||
        (source === 'm1_line' && (!('sameRouteSingleBind' in rules) || typeof rules.sameRouteSingleBind !== 'boolean'))) {
      throw new Error('Invalid network display rules');
    }
    return rules;
  }

  async getTenantSettings(signal?: AbortSignal): Promise<ApiEnvelope<TenantSettingsWithChainMeta>> {
    const res = await this.sdk.invoke<'m7_tenant_config', TenantSettingsWithChainMeta>(
      'm7_tenant_config',
      'get',
      { signal },
    );
    return unwrapOk(res);
  }

  async listWorkspaces(
    paramsOrSignal?: { status?: string } | AbortSignal,
    signalArg?: AbortSignal,
  ): Promise<ApiEnvelope<WorkspaceListResponse>> {
    const isSignal =
      paramsOrSignal !== undefined &&
      typeof paramsOrSignal === 'object' &&
      'aborted' in paramsOrSignal;
    const status = !isSignal ? paramsOrSignal?.status : undefined;
    const signal = isSignal ? (paramsOrSignal as AbortSignal) : signalArg;
    const res = await this.sdk.invoke<'m1_workspace', WorkspaceListResponse>(
      'm1_workspace',
      'list',
      {
        query: status ? { status } : undefined,
        signal,
      },
    );
    return unwrapOk(res);
  }

  async getWorkspace(
    id: string,
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<WorkspaceDetailResponse>> {
    const res = await this.sdk.invoke<'m1_workspace', WorkspaceDetailResponse>(
      'm1_workspace',
      'get',
      { pathParams: { id }, signal },
    );
    return unwrapOk(res);
  }

  async createWorkspace(
    input: {
      name: string;
      effectiveDate: string;
      sortOrder?: number;
      description?: string;
      deltas?: BatchDeltaInputPayload[];
    },
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<WorkspaceMutationResult>> {
    const res = await this.sdk.invoke<'m1_workspace', WorkspaceMutationResult>(
      'm1_workspace',
      'create',
      {
        body: {
          name: input.name,
          effectiveDate: input.effectiveDate,
          ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
          description: input.description ?? '',
          ...(input.deltas !== undefined ? { deltas: input.deltas } : {}),
        },
        idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
      },
    );
    return unwrapOk(res);
  }

  async updateWorkspaceMeta(
    id: string,
    input: {
      baseRev: number;
      name?: string;
      description?: string;
      deltas?: BatchDeltaInputPayload[];
    },
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<WorkspaceMutationResult>> {
    const res = await this.sdk.invoke<'m1_workspace', WorkspaceMutationResult>(
      'm1_workspace',
      'update_meta',
      {
        pathParams: { id },
        body: {
          baseRev: input.baseRev,
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.description !== undefined ? { description: input.description } : {}),
          ...(input.deltas !== undefined ? { deltas: input.deltas } : {}),
        },
        idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
      },
    );
    return unwrapOk(res);
  }

  async getWorkspaceMergePreview(
    id: string,
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<WorkspaceMergePreview>> {
    const res = await this.sdk.invoke<'m1_workspace_diff', WorkspaceMergePreview>(
      'm1_workspace_diff',
      'merge_preview',
      { pathParams: { id }, signal },
    );
    return unwrapOk(res);
  }

  async getWorkspaceImpactBoards(
    id: string,
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<WorkspaceImpactBoardsResponse>> {
    const res = await this.sdk.invoke<'m1_workspace_diff', WorkspaceImpactBoardsResponse>(
      'm1_workspace_diff',
      'impact_boards',
      { pathParams: { id }, signal },
    );
    return unwrapOk(res);
  }

  async remediateWorkspaceReferences(
    id: string,
    action: 'unlink_references' | 'restore_visits',
    input: WorkspaceReferenceInput,
    idempotencyKey?: string,
  ) {
    const res = await this.sdk.invoke<'m1_workspace', {
      workspaceId: string;
      workspaceRev: number;
      remainingReferenceCount: number;
    }>('m1_workspace', action, {
      pathParams: { id },
      body: { ...input },
      idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
    });
    return unwrapOk(res);
  }

  async resolveWorkspaceConflict(
    id: string,
    deltaId: string,
    input: {
      baseRev: number;
      strategy: 'keep_ours' | 'take_theirs' | 'custom';
      resolvedPayload?: Record<string, unknown>;
      fieldResolutions?: Record<string, unknown>;
    },
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<ResolveConflictResult>> {
    const res = await this.sdk.invoke<'m1_workspace', ResolveConflictResult>(
      'm1_workspace',
      'resolve_conflict',
      {
        pathParams: { id, deltaId },
        body: {
          baseRev: input.baseRev,
          strategy: input.strategy,
          ...(input.resolvedPayload !== undefined ? { resolvedPayload: input.resolvedPayload } : {}),
          ...(input.fieldResolutions !== undefined
            ? { fieldResolutions: input.fieldResolutions }
            : {}),
        },
        idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
      },
    );
    return unwrapOk(res);
  }

  async publishWorkspace(
    id: string,
    input: {
      baseRev: number;
      expectedChainRev?: number;
      expectedPreviewDigest?: string;
      expectedParentDigest?: string;
    },
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<PublishWorkspaceResult>> {
    const res = await this.sdk.invoke<'m1_workspace', PublishWorkspaceResult>(
      'm1_workspace',
      'publish',
      {
        pathParams: { id },
        body: {
          baseRev: input.baseRev,
          ...(input.expectedChainRev !== undefined
            ? { expectedChainRev: input.expectedChainRev }
            : {}),
          ...(input.expectedPreviewDigest
            ? { expectedPreviewDigest: input.expectedPreviewDigest }
            : {}),
          ...(input.expectedParentDigest
            ? { expectedParentDigest: input.expectedParentDigest }
            : {}),
        },
        idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
      },
    );
    return unwrapOk(res);
  }

  async getWorkspaceDiscardPreview(
    id: string,
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<DiscardPreviewResponse>> {
    const res = await this.sdk.invoke<'m1_workspace_diff', DiscardPreviewResponse>(
      'm1_workspace_diff',
      'discard_preview',
      { pathParams: { id }, signal },
    );
    return unwrapOk(res);
  }

  async discardWorkspace(
    id: string,
    input: {
      baseRev: number;
      expectedChainRev?: number;
      reason?: string;
    },
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<DiscardWorkspaceResult>> {
    const res = await this.sdk.invoke<'m1_workspace', DiscardWorkspaceResult>(
      'm1_workspace',
      'discard',
      {
        pathParams: { id },
        body: {
          baseRev: input.baseRev,
          ...(input.expectedChainRev !== undefined
            ? { expectedChainRev: input.expectedChainRev }
            : {}),
          ...(input.reason !== undefined ? { reason: input.reason } : {}),
        },
        idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
      },
    );
    return unwrapOk(res);
  }

  async previewWorkspaceReschedule(
    id: string,
    input: {
      effectiveDate: string;
      sortOrder?: number;
    },
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<ReschedulePreviewResponse>> {
    const res = await this.sdk.invoke<'m1_workspace_diff', ReschedulePreviewResponse>(
      'm1_workspace_diff',
      'reschedule_preview',
      {
        pathParams: { id },
        body: {
          effectiveDate: input.effectiveDate,
          ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
        },
        signal,
      },
    );
    return unwrapOk(res);
  }

  async reorderOrRescheduleWorkspace(
    id: string,
    input: {
      baseRev: number;
      expectedChainRev: number;
      effectiveDate: string;
      sortOrder?: number;
    },
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<RescheduleWorkspaceResult>> {
    const res = await this.sdk.invoke<'m1_workspace', RescheduleWorkspaceResult>(
      'm1_workspace',
      'reorder_or_reschedule',
      {
        pathParams: { id },
        body: {
          baseRev: input.baseRev,
          expectedChainRev: input.expectedChainRev,
          effectiveDate: input.effectiveDate,
          ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
        },
        idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
      },
    );
    return unwrapOk(res);
  }

  // ── Generic DataIO: Staging Upload, Dry-Run Preview, Commit & Export ─────

  async uploadStagingFile(
    file: File,
    options?: { expectedSha256?: string; signal?: AbortSignal },
  ): Promise<ApiEnvelope<StagedUploadResult>> {
    const contentBase64 = await fileToBase64(file);
    const headers: Record<string, string> = {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    };
    const csrf = this.getCsrfToken();
    if (csrf) {
      headers['X-BB-CSRF'] = csrf;
    }
    const res = await this.fetchImpl(`${this.baseUrl}/api/v2/uploads/staging`, {
      method: 'POST',
      credentials: 'include',
      headers,
      body: JSON.stringify({
        fileName: file.name,
        mimeType: file.type || undefined,
        contentBase64,
        ...(options?.expectedSha256 ? { expectedSha256: options.expectedSha256 } : {}),
      }),
      signal: options?.signal,
    });
    const json = (await res.json()) as unknown;
    if (!res.ok) {
      throw new BusboxApiError(res.status, json as ApiProblem);
    }
    return json as ApiEnvelope<StagedUploadResult>;
  }

  async uploadStopCsv(file: File, signal: AbortSignal, progress: (percent: number) => void) {
    const chunk = 1 << 20;
    const parts = Math.ceil(file.size / chunk);
    const read = async (i: number) => {
      signal.throwIfAborted();
      return new Uint8Array(await file.slice(i * chunk, (i + 1) * chunk).arrayBuffer());
    };
    const digest = sha256.create();
    for (let i = 0; i < parts; i++) digest.update(await read(i));
    const fileSha256 = bytesToHex(digest.digest());
    let uploadId: string | undefined;
    let expiresAt: string | undefined;
    let index = 0;
    while (index < parts) {
      const data = await read(index);
      const csrf = this.getCsrfToken();
      const response = await this.fetchImpl(this.baseUrl + '/api/v2/uploads/staging/csv', {
        method: 'POST', credentials: 'include', signal,
        headers: { 'Content-Type': 'application/json', ...(csrf ? { 'X-BB-CSRF': csrf } : {}) },
        body: JSON.stringify({
          uploadId, index, fileName: file.name, byteSize: file.size, fileSha256,
          contentBase64: bytesToBase64(data), partSha256: bytesToHex(sha256(data)),
        }),
      });
      const raw = await response.json();
      if (!response.ok) throw new BusboxApiError(response.status, raw as ApiProblem);
      const next = (raw as ApiEnvelope<{
        stagedResourceId: string; nextPart: number; complete: boolean; sha256: string; expiresAt: string;
      }>).data;
      if (!next.stagedResourceId || (uploadId && uploadId !== next.stagedResourceId)
        || !Number.isInteger(next.nextPart) || next.nextPart <= index || next.nextPart > parts
        || next.complete !== (next.nextPart === parts) || next.sha256 !== fileSha256) {
        throw new Error('Invalid CSV part acknowledgement');
      }
      expiresAt = next.expiresAt;
      uploadId = next.stagedResourceId;
      index = next.nextPart;
      progress(Math.floor(100 * index / parts));
    }
    if (!uploadId) throw new Error('Empty CSV');
    return { data: { stagedResourceId: uploadId, expiresAt, sha256: fileSha256, detectedFormat: 'csv', fileName: file.name } };
  }

  async csvDiagnosticPage(previewId: string, page: number, signal?: AbortSignal) {
    const path = '/api/v2/data-io/import/preview/' + encodeURIComponent(previewId) + '/pages/' + page;
    const res = await this.fetchImpl(this.baseUrl + path, { credentials: 'include', signal });
    const body = await res.json();
    if (!res.ok) throw new BusboxApiError(res.status, body as ApiProblem);
    return (body as ApiEnvelope<{
      regions: ImportPreviewResponse['regionResults'];
      warnings: ImportPreviewResponse['warnings'];
    }>).data;
  }

  async previewDataImport(
    input: {
      dataset: DataImportDataset;
      datasets?: DataImportDataset[];
      stagedResourceId: string;
      track: TrackRef;
      sheetName?: string;
      sheetNames?: string[];
      columnMapping?: Record<string, string>;
      defaultCrs?: 'GCJ02' | 'WGS84' | 'BD09' | string;
    },
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<ImportPreviewResponse>> {
    const res = await this.sdk.invoke<'data_import_preview', ImportPreviewResponse>(
      'data_import_preview',
      'preview',
      {
        body: {
          dataset: input.dataset,
          ...(input.datasets && input.datasets.length > 0 ? { datasets: input.datasets } : {}),
          stagedResourceId: input.stagedResourceId,
          track: input.track,
          ...(input.sheetName ? { sheetName: input.sheetName } : {}),
          ...(input.sheetNames && input.sheetNames.length > 0
            ? { sheetNames: input.sheetNames }
            : {}),
          ...(input.columnMapping ? { columnMapping: input.columnMapping } : {}),
          ...(input.defaultCrs ? { defaultCrs: input.defaultCrs } : {}),
        },
        signal,
      },
    );
    return unwrapOk(res);
  }

  async commitDataImport(
    input: {
      dataset: DataImportDataset;
      datasets?: DataImportDataset[];
      previewId: string;
      importDigest: string;
      handover?: { effectiveDate: string; maintainer: string };
      fileSha256?: string;
      baseRev: number;
      track: TrackRef;
    },
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<ImportCommitReceipt>> {
    const res = await this.sdk.invoke<'data_import_commit', ImportCommitReceipt>(
      'data_import_commit',
      'commit',
      {
        body: {
          dataset: input.dataset,
          ...(input.datasets && input.datasets.length > 0 ? { datasets: input.datasets } : {}),
          previewId: input.previewId,
          importDigest: input.importDigest,
          ...(input.handover ? { handover: input.handover } : {}),
          ...(input.fileSha256 ? { fileSha256: input.fileSha256 } : {}),
          baseRev: input.baseRev,
          track: input.track,
        },
        idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
      },
    );
    return unwrapOk(res);
  }

  async downloadStopExport(path: string): Promise<Blob> {
    if (!/^\/api\/v2\/data-io\/stops\/exports\/[a-f0-9-]{36}$/i.test(path)) {
      throw new Error('Invalid stop export receipt');
    }
    const response = await this.fetchImpl(this.baseUrl + path, {
      credentials: 'include', cache: 'no-store', redirect: 'error',
    });
    if (!response.ok) throw new BusboxApiError(response.status, await response.json() as ApiProblem);
    return response.blob();
  }

  async exportData(
    input: {
      dataset: DataExportDataset;
      format?: 'csv' | 'xlsx';
      track: TrackRef;
      scope?: 'summary' | 'pattern_stops' | string;
      filters?: Record<string, unknown>;
      presignTtlSecs?: number;
    },
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<DataExportResult>> {
    const res = await this.sdk.invoke<'data_export', DataExportResult>('data_export', 'export', {
      body: {
        dataset: input.dataset,
        format: input.format ?? 'csv',
        track: input.track,
        ...(input.scope ? { scope: input.scope } : {}),
        filters: input.filters ?? {},
        ...(input.presignTtlSecs !== undefined ? { presignTtlSecs: input.presignTtlSecs } : {}),
      },
      idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
    });
    return unwrapOk(res);
  }

  // ── Section 1: Regions (`m1_region`) ─────────────────────────────────────

  async getRegionTree(
    params?: { includeDisabled?: boolean; q?: string },
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<RegionTreeResponse>> {
    const res = await this.sdk.invoke<'m1_region', RegionTreeResponse>('m1_region', 'tree', {
      query: {
        includeDisabled: params?.includeDisabled ?? true,
        q: params?.q || undefined,
      },
      signal,
    });
    return unwrapOk(res);
  }

  async createRegion(
    input: {
      level: RegionLevel;
      parentId: string | null;
      labels: Record<string, string>;
      adcode?: string | null;
      source?: string;
      sortOrder?: number;
    },
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<ItemEnvelopeData<RegionRecord>>> {
    const res = await this.sdk.invoke<'m1_region', ItemEnvelopeData<RegionRecord>>('m1_region', 'create', {
      body: {
        level: input.level,
        parentId: input.parentId,
        labels: input.labels,
        adcode: input.adcode ?? null,
        source: input.source ?? 'manual',
        sortOrder: input.sortOrder,
      },
      idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
    });
    return unwrapOk(res);
  }

  async upsertRegion(
    id: string,
    input: {
      level: RegionLevel;
      parentId: string | null;
      labels: Record<string, string>;
      adcode?: string | null;
      source?: string;
      sortOrder?: number;
      enabled?: boolean;
      baseRev?: number;
    },
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<ItemEnvelopeData<RegionRecord>>> {
    const res = await this.sdk.invoke<'m1_region', ItemEnvelopeData<RegionRecord>>('m1_region', 'upsert', {
      pathParams: { id },
      body: {
        level: input.level,
        parentId: input.parentId,
        labels: input.labels,
        adcode: input.adcode ?? null,
        source: input.source,
        sortOrder: input.sortOrder,
        enabled: input.enabled,
        ...(input.baseRev !== undefined ? { baseRev: input.baseRev } : {}),
      },
      idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
    });
    return unwrapOk(res);
  }

  async deleteRegion(
    id: string,
    baseRev: number,
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<DeleteRegionsResult>> {
    const res = await this.sdk.invoke<'m1_region', DeleteRegionsResult>('m1_region', 'delete', {
      pathParams: { id },
      query: { baseRev },
      idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
    });
    return unwrapOk(res);
  }

  async batchDeleteRegions(
    regionIds: string[],
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<DeleteRegionsResult>> {
    const res = await this.sdk.invoke<'m1_region', DeleteRegionsResult>('m1_region', 'batch_delete', {
      body: { regionIds },
      idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
    });
    return unwrapOk(res);
  }

  // ── Section 2: Landmarks & Categories (`m1_landmark`) ────────────────────

  async listLandmarkCategories(
    params?: { includeDisabled?: boolean },
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<ListEnvelopeData<LandmarkCategoryRecord>>> {
    const res = await this.sdk.invoke<'m1_landmark', ListEnvelopeData<LandmarkCategoryRecord>>(
      'm1_landmark',
      'list_categories',
      {
        query: { includeDisabled: params?.includeDisabled ?? true },
        signal,
      },
    );
    return unwrapOk(res);
  }

  async upsertLandmarkCategory(
    id: string,
    input: {
      code?: string;
      labels: Record<string, string>;
      priority?: number;
      defaultRadiationRange?: number;
      enabled?: boolean;
      baseRev?: number;
    },
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<ItemEnvelopeData<LandmarkCategoryRecord>>> {
    const res = await this.sdk.invoke<'m1_landmark', ItemEnvelopeData<LandmarkCategoryRecord>>(
      'm1_landmark',
      'upsert_category',
      {
        pathParams: { id },
        body: {
          ...(input.code ? { code: input.code } : {}),
          labels: input.labels,
          priority: input.priority,
          defaultRadiationRange: input.defaultRadiationRange,
          enabled: input.enabled,
          ...(input.baseRev !== undefined ? { baseRev: input.baseRev } : {}),
        },
        idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
      },
    );
    return unwrapOk(res);
  }

  async deleteLandmarkCategory(
    id: string,
    baseRev: number,
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<DeletedEnvelopeData<LandmarkCategoryRecord>>> {
    const res = await this.sdk.invoke<'m1_landmark', DeletedEnvelopeData<LandmarkCategoryRecord>>(
      'm1_landmark',
      'delete_category',
      {
        pathParams: { id },
        query: { baseRev },
        idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
      },
    );
    return unwrapOk(res);
  }

  async reorderLandmarkCategories(
    orderedCategoryIds: string[],
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<ListEnvelopeData<LandmarkCategoryRecord>>> {
    const res = await this.sdk.invoke<'m1_landmark', ListEnvelopeData<LandmarkCategoryRecord>>(
      'm1_landmark',
      'reorder_categories',
      {
        body: { orderedCategoryIds },
        idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
      },
    );
    return unwrapOk(res);
  }

  async listLandmarks(
    params?: { categoryId?: string; keyword?: string; enabledOnly?: boolean },
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<ListEnvelopeData<LandmarkRecord>>> {
    const res = await this.sdk.invoke<'m1_landmark', ListEnvelopeData<LandmarkRecord>>(
      'm1_landmark',
      'list',
      {
        query: {
          categoryId: params?.categoryId || undefined,
          keyword: params?.keyword || undefined,
          enabledOnly: params?.enabledOnly || undefined,
        },
        signal,
      },
    );
    return unwrapOk(res);
  }

  async upsertLandmark(
    id: string,
    input: {
      categoryId: string;
      labels: Record<string, string>;
      radiationRange: number;
      enabled?: boolean;
      locations: LandmarkLocationInput[];
      baseRev?: number;
    },
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<ItemEnvelopeData<LandmarkRecord>>> {
    const res = await this.sdk.invoke<'m1_landmark', ItemEnvelopeData<LandmarkRecord>>(
      'm1_landmark',
      'upsert_landmark',
      {
        pathParams: { id },
        body: {
          categoryId: input.categoryId,
          labels: input.labels,
          radiationRange: input.radiationRange,
          enabled: input.enabled,
          locations: input.locations,
          ...(input.baseRev !== undefined ? { baseRev: input.baseRev } : {}),
        },
        idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
      },
    );
    return unwrapOk(res);
  }

  async deleteLandmark(
    id: string,
    baseRev: number,
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<DeletedEnvelopeData<LandmarkRecord>>> {
    const res = await this.sdk.invoke<'m1_landmark', DeletedEnvelopeData<LandmarkRecord>>(
      'm1_landmark',
      'delete',
      {
        pathParams: { id },
        query: { baseRev },
        idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
      },
    );
    return unwrapOk(res);
  }

  // ── Section 3: Metro Network (`m1_metro`) ────────────────────────────────

  async listMetroLines(
    params?: { keyword?: string; enabledOnly?: boolean },
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<ListEnvelopeData<MetroLineRecord>>> {
    const res = await this.sdk.invoke<'m1_metro', ListEnvelopeData<MetroLineRecord>>('m1_metro', 'list', {
      query: {
        keyword: params?.keyword || undefined,
        enabledOnly: params?.enabledOnly || undefined,
      },
      signal,
    });
    return unwrapOk(res);
  }

  async upsertMetroLine(
    id: string,
    input: {
      lineCode: string;
      labels: Record<string, string>;
      colorHex: string;
      enabled?: boolean;
      baseRev?: number;
    },
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<ItemEnvelopeData<MetroLineRecord>>> {
    const res = await this.sdk.invoke<'m1_metro', ItemEnvelopeData<MetroLineRecord>>(
      'm1_metro',
      'upsert_line',
      {
        pathParams: { id },
        body: {
          lineCode: input.lineCode,
          labels: input.labels,
          colorHex: input.colorHex,
          enabled: input.enabled,
          ...(input.baseRev !== undefined ? { baseRev: input.baseRev } : {}),
        },
        idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
      },
    );
    return unwrapOk(res);
  }

  async setMetroStations(
    id: string,
    stationLandmarkIds: string[],
    baseRev: number,
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<ItemEnvelopeData<MetroLineRecord>>> {
    const res = await this.sdk.invoke<'m1_metro', ItemEnvelopeData<MetroLineRecord>>(
      'm1_metro',
      'set_stations',
      {
        pathParams: { id },
        body: {
          stationLandmarkIds,
          baseRev,
        },
        idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
      },
    );
    return unwrapOk(res);
  }

  async deleteMetroLine(
    id: string,
    baseRev: number,
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<DeletedEnvelopeData<MetroLineRecord>>> {
    const res = await this.sdk.invoke<'m1_metro', DeletedEnvelopeData<MetroLineRecord>>(
      'm1_metro',
      'delete',
      {
        pathParams: { id },
        query: { baseRev },
        idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
      },
    );
    return unwrapOk(res);
  }

  // ── Section 4: Multilingual Code Tables (`m1_code_table`) ────────────────

  async listCodeTables(
    params?: { category?: string; keyword?: string; enabledOnly?: boolean },
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<ListEnvelopeData<CodeTableEntry>>> {
    const res = await this.sdk.invoke<'m1_code_table', ListEnvelopeData<CodeTableEntry>>(
      'm1_code_table',
      'list',
      {
        query: {
          category: params?.category || undefined,
          keyword: params?.keyword || undefined,
          enabledOnly: params?.enabledOnly || undefined,
        },
        signal,
      },
    );
    return unwrapOk(res);
  }

  async createCodeTable(
    input: {
      category: string;
      code: string;
      labels: Record<string, string>;
      sortOrder?: number;
    },
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<ItemEnvelopeData<CodeTableEntry>>> {
    const res = await this.sdk.invoke<'m1_code_table', ItemEnvelopeData<CodeTableEntry>>(
      'm1_code_table',
      'create',
      {
        body: {
          category: input.category,
          code: input.code,
          labels: input.labels,
          sortOrder: input.sortOrder,
        },
        idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
      },
    );
    return unwrapOk(res);
  }

  async updateCodeTableLabels(
    id: string,
    input: {
      labels: Record<string, string>;
      sortOrder?: number;
      baseRev: number;
    },
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<ItemEnvelopeData<CodeTableEntry>>> {
    const res = await this.sdk.invoke<'m1_code_table', ItemEnvelopeData<CodeTableEntry>>(
      'm1_code_table',
      'update_labels',
      {
        pathParams: { id },
        body: {
          labels: input.labels,
          sortOrder: input.sortOrder,
          baseRev: input.baseRev,
        },
        idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
      },
    );
    return unwrapOk(res);
  }

  async toggleCodeTableEnabled(
    id: string,
    enabled: boolean,
    baseRev: number,
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<ItemEnvelopeData<CodeTableEntry>>> {
    const res = await this.sdk.invoke<'m1_code_table', ItemEnvelopeData<CodeTableEntry>>(
      'm1_code_table',
      'toggle_enabled',
      {
        pathParams: { id },
        body: { enabled, baseRev },
        idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
      },
    );
    return unwrapOk(res);
  }

  async deleteCodeTable(
    id: string,
    baseRev: number,
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<DeletedEnvelopeData<CodeTableEntry>>> {
    const res = await this.sdk.invoke<'m1_code_table', DeletedEnvelopeData<CodeTableEntry>>(
      'm1_code_table',
      'delete',
      {
        pathParams: { id },
        query: { baseRev },
        idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
      },
    );
    return unwrapOk(res);
  }

  // ── Section 5: 3-Scope Dynamic Custom Fields (`m1_custom_field`) ─────────

  async listCustomFields(
    params?: { scope?: CustomFieldScope; includeDisabled?: boolean },
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<ListEnvelopeData<CustomFieldDefRecord>>> {
    const res = await this.sdk.invoke<'m1_custom_field', ListEnvelopeData<CustomFieldDefRecord>>(
      'm1_custom_field',
      'list',
      {
        query: {
          scope: params?.scope || undefined,
          includeDisabled: params?.includeDisabled ?? true,
        },
        signal,
      },
    );
    return unwrapOk(res);
  }

  async createCustomField(
    input: {
      scope: CustomFieldScope;
      section?: StopFieldSection | null;
      fieldKey: string;
      labels: Record<string, string>;
      dataType: CustomFieldDataType;
      codeTableCategory?: string | null;
      sortOrder?: number;
    },
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<ItemEnvelopeData<CustomFieldDefRecord>>> {
    const res = await this.sdk.invoke<'m1_custom_field', ItemEnvelopeData<CustomFieldDefRecord>>(
      'm1_custom_field',
      'create',
      {
        body: {
          scope: input.scope,
          section: input.scope === 'stop' ? (input.section ?? 'basic') : null,
          fieldKey: input.fieldKey,
          labels: input.labels,
          dataType: input.dataType,
          codeTableCategory: input.dataType === 'select' ? (input.codeTableCategory ?? null) : null,
          sortOrder: input.sortOrder,
        },
        idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
      },
    );
    return unwrapOk(res);
  }

  async updateCustomField(
    id: string,
    input: {
      section?: StopFieldSection;
      labels?: Record<string, string>;
      dataType?: CustomFieldDataType;
      codeTableCategory?: string | null;
      sortOrder?: number;
      baseRev: number;
    },
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<ItemEnvelopeData<CustomFieldDefRecord>>> {
    const res = await this.sdk.invoke<'m1_custom_field', ItemEnvelopeData<CustomFieldDefRecord>>(
      'm1_custom_field',
      'update',
      {
        pathParams: { id },
        body: {
          ...(input.section !== undefined ? { section: input.section } : {}),
          ...(input.labels !== undefined ? { labels: input.labels } : {}),
          ...(input.dataType !== undefined ? { dataType: input.dataType } : {}),
          ...(input.codeTableCategory !== undefined
            ? { codeTableCategory: input.codeTableCategory }
            : {}),
          ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
          baseRev: input.baseRev,
        },
        idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
      },
    );
    return unwrapOk(res);
  }

  async toggleCustomFieldEnabled(
    id: string,
    enabled: boolean,
    baseRev: number,
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<ItemEnvelopeData<CustomFieldDefRecord>>> {
    const res = await this.sdk.invoke<'m1_custom_field', ItemEnvelopeData<CustomFieldDefRecord>>(
      'm1_custom_field',
      'toggle_enabled',
      {
        pathParams: { id },
        body: { enabled, baseRev },
        idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
      },
    );
    return unwrapOk(res);
  }

  // ── Section 6: Bus Companies (`m1_bus_company`) ──────────────────────────

  async listCompanies(
    params?: { keyword?: string; enabledOnly?: boolean },
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<ListEnvelopeData<BusCompanyRecord> & { displayRules: DisplayRules['m1_line'] }>> {
    const res = await this.sdk.invoke<'m1_bus_company', ListEnvelopeData<BusCompanyRecord> & { displayRules: DisplayRules['m1_line'] }>(
      'm1_bus_company',
      'list',
      {
        query: {
          keyword: params?.keyword || undefined,
          enabledOnly: params?.enabledOnly || undefined,
        },
        signal,
      },
    );
    return unwrapOk(res);
  }

  async createCompany(
    input: {
      labels: Record<string, string>;
      shortName?: string | null;
      code?: string | null;
      logoObjectKey?: string | null;
      serviceHotline?: string | null;
    },
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<ItemEnvelopeData<BusCompanyRecord>>> {
    const res = await this.sdk.invoke<'m1_bus_company', ItemEnvelopeData<BusCompanyRecord>>(
      'm1_bus_company',
      'create',
      {
        body: {
          labels: input.labels,
          shortName: input.shortName ?? null,
          code: input.code ?? null,
          logoObjectKey: input.logoObjectKey ?? null,
          serviceHotline: input.serviceHotline ?? null,
        },
        idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
      },
    );
    return unwrapOk(res);
  }

  async updateCompany(
    id: string,
    input: {
      labels?: Record<string, string>;
      shortName?: string | null;
      code?: string | null;
      logoObjectKey?: string | null;
      serviceHotline?: string | null;
      enabled?: boolean;
      baseRev: number;
    },
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<ItemEnvelopeData<BusCompanyRecord>>> {
    const res = await this.sdk.invoke<'m1_bus_company', ItemEnvelopeData<BusCompanyRecord>>(
      'm1_bus_company',
      'update',
      {
        pathParams: { id },
        body: {
          ...(input.labels !== undefined ? { labels: input.labels } : {}),
          ...(input.shortName !== undefined ? { shortName: input.shortName } : {}),
          ...(input.code !== undefined ? { code: input.code } : {}),
          ...(input.logoObjectKey !== undefined ? { logoObjectKey: input.logoObjectKey } : {}),
          ...(input.serviceHotline !== undefined ? { serviceHotline: input.serviceHotline } : {}),
          ...(input.enabled !== undefined ? { enabled: input.enabled } : {}),
          baseRev: input.baseRev,
        },
        idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
      },
    );
    return unwrapOk(res);
  }

  async deleteCompany(
    id: string,
    baseRev: number,
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<DeletedEnvelopeData<BusCompanyRecord>>> {
    const res = await this.sdk.invoke<'m1_bus_company', DeletedEnvelopeData<BusCompanyRecord>>(
      'm1_bus_company',
      'delete',
      {
        pathParams: { id },
        query: { baseRev },
        idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
      },
    );
    return unwrapOk(res);
  }

  // ── Stops, Viewport LOD, Snapping, Opposite & Geo Proxy ──────────────────

  async listStops(
    input: StopFilterQueryInput,
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<StopListResponse>> {
    const res = await this.sdk.invoke<'m1_stop', StopListResponse>('m1_stop', 'list', {
      query: buildStopFilterQuery(input),
      signal,
    });
    return unwrapOk(res);
  }

  async getStopsViewport(
    input: StopViewportQueryInput,
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<StopViewportResponse>> {
    const baseQuery = buildStopFilterQuery({ ...input, bbox: undefined, cursor: undefined, limit: undefined });
    const res = await this.sdk.invoke<'m1_stop', StopViewportResponse>('m1_stop', 'viewport', {
      query: {
        ...baseQuery,
        minLng: input.bounds.minLng,
        minLat: input.bounds.minLat,
        maxLng: input.bounds.maxLng,
        maxLat: input.bounds.maxLat,
        zoom: input.zoom,
      },
      signal,
    });
    return unwrapOk(res);
  }

  async getStopDetail(
    id: string,
    track: TrackRef,
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<StopDetailResponse>> {
    const res = await this.sdk.invoke<'m1_stop', StopDetailResponse>('m1_stop', 'get', {
      pathParams: { id },
      query: track.kind === 'workspace' ? { workspaceId: track.workspaceId } : undefined,
      signal,
    });
    return unwrapOk(res);
  }

  async getOppositeStop(
    id: string,
    track: TrackRef,
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<OppositeStopResponse>> {
    const res = await this.sdk.invoke<'m1_stop', OppositeStopResponse>('m1_stop', 'opposite', {
      pathParams: { id },
      query: track.kind === 'workspace' ? { workspaceId: track.workspaceId } : undefined,
      signal,
    });
    return unwrapOk(res);
  }

  async createStop(
    input: {
      track: TrackRef;
      id?: string;
      name: string;
      enName?: string | null;
      labels?: Record<string, string>;
      direction: string;
      platformTypeCode?: string | null;
      roadCode?: string | null;
      cityId?: string | null;
      districtId?: string | null;
      streetId?: string | null;
      adcode?: string | null;
      lng?: number | null;
      lat?: number | null;
      qrUrl?: string | null;
      remark?: string | null;
      status?: StopStatus;
      extraProperties?: Record<string, unknown>;
      candidateRegion?: CandidateRegionDraft | null;
    },
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<ItemEnvelopeData<StopRecord>>> {
    const res = await this.sdk.invoke<'m1_stop', ItemEnvelopeData<StopRecord>>('m1_stop', 'create', {
      body: {
        track: input.track,
        ...(input.id ? { id: input.id } : {}),
        name: input.name,
        enName: input.enName ?? null,
        ...(input.labels ? { labels: input.labels } : {}),
        direction: input.direction,
        platformTypeCode: input.platformTypeCode ?? null,
        roadCode: input.roadCode ?? null,
        cityId: input.cityId ?? null,
        districtId: input.districtId ?? null,
        streetId: input.streetId ?? null,
        adcode: input.adcode ?? null,
        lng: input.lng ?? null,
        lat: input.lat ?? null,
        qrUrl: input.qrUrl ?? null,
        remark: input.remark ?? null,
        status: input.status ?? 'active',
        ...(input.extraProperties !== undefined ? { extraProperties: input.extraProperties } : {}),
        ...(input.candidateRegion !== undefined ? { candidateRegion: input.candidateRegion } : {}),
      },
      idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
    });
    return unwrapOk(res);
  }

  async updateStop(
    id: string,
    input: {
      track: TrackRef;
      baseRev: number;
      name?: string;
      enName?: string | null;
      labels?: Record<string, string>;
      direction?: string;
      platformTypeCode?: string | null;
      roadCode?: string | null;
      cityId?: string | null;
      districtId?: string | null;
      streetId?: string | null;
      adcode?: string | null;
      lng?: number | null;
      lat?: number | null;
      qrUrl?: string | null;
      remark?: string | null;
      status?: StopStatus;
      extraProperties?: Record<string, unknown>;
      candidateRegion?: CandidateRegionDraft | null;
    },
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<ItemEnvelopeData<StopRecord>>> {
    const body: Record<string, unknown> = {
      track: input.track,
      baseRev: input.baseRev,
    };
    if (input.name !== undefined) body.name = input.name;
    if (input.enName !== undefined) body.enName = input.enName;
    if (input.labels !== undefined) body.labels = input.labels;
    if (input.direction !== undefined) body.direction = input.direction;
    if (input.platformTypeCode !== undefined) body.platformTypeCode = input.platformTypeCode;
    if (input.roadCode !== undefined) body.roadCode = input.roadCode;
    if (input.cityId !== undefined) body.cityId = input.cityId;
    if (input.districtId !== undefined) body.districtId = input.districtId;
    if (input.streetId !== undefined) body.streetId = input.streetId;
    if (input.adcode !== undefined) body.adcode = input.adcode;
    if (input.lng !== undefined || input.lat !== undefined) {
      body.lng = input.lng ?? null;
      body.lat = input.lat ?? null;
    }
    if (input.qrUrl !== undefined) body.qrUrl = input.qrUrl;
    if (input.remark !== undefined) body.remark = input.remark;
    if (input.status !== undefined) body.status = input.status;
    if (input.extraProperties !== undefined) body.extraProperties = input.extraProperties;
    if (input.candidateRegion !== undefined) body.candidateRegion = input.candidateRegion;

    const res = await this.sdk.invoke<'m1_stop', ItemEnvelopeData<StopRecord>>('m1_stop', 'update', {
      pathParams: { id },
      body,
      idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
    });
    return unwrapOk(res);
  }

  async deleteStop(
    id: string,
    track: TrackRef,
    baseRev: number,
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<DeletedEnvelopeData<StopRecord>>> {
    const res = await this.sdk.invoke<'m1_stop', DeletedEnvelopeData<StopRecord>>('m1_stop', 'delete', {
      pathParams: { id },
      query: {
        baseRev,
        ...(track.kind === 'workspace' ? { workspaceId: track.workspaceId } : {}),
      },
      body: { track, baseRev },
      idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
    });
    return unwrapOk(res);
  }

  async previewLandmarkSnap(
    lng: number,
    lat: number,
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<SnapPreviewResult>> {
    const res = await this.sdk.invoke<'m1_landmark', SnapPreviewResult>(
      'm1_landmark',
      'preview_snap',
      {
        body: { lng, lat },
        signal,
      },
    );
    return unwrapOk(res);
  }

  /**
   * Calls server-side `/api/v2/geo/regeo` (all third-party geo credentials stay server-side).
   * Always silently degrades to `{ ok: false, degraded: true }` on network error, timeout, or non-2xx.
   */
  async regeoCoordinate(lng: number, lat: number, signal?: AbortSignal): Promise<GeoRegeoData> {
    const degraded = (reason: string): GeoRegeoData => ({
      ok: false,
      degraded: true,
      reason,
      city: null,
      district: null,
      street: null,
      roadName: null,
      matchedRegionIds: { cityId: null, districtId: null, streetId: null },
    });

    try {
      const url = `${this.baseUrl}/api/v2/geo/regeo?lng=${encodeURIComponent(String(lng))}&lat=${encodeURIComponent(String(lat))}`;
      const res = await this.fetchImpl(url, {
        method: 'GET',
        credentials: 'include',
        headers: { Accept: 'application/json' },
        signal,
      });
      if (!res.ok) {
        return degraded(`HTTP_${res.status}`);
      }
      const json = (await res.json()) as { data?: GeoRegeoData } | GeoRegeoData;
      const payload = 'data' in json && json.data ? json.data : (json as GeoRegeoData);
      if (!payload || typeof payload !== 'object' || payload.ok !== true || payload.degraded === true) {
        return degraded(payload?.reason ?? 'REGEO_DEGRADED');
      }
      return {
        ...payload,
        matchedRegionIds: payload.matchedRegionIds ?? {
          cityId: null,
          districtId: null,
          streetId: null,
        },
      };
    } catch {
      return degraded('REGEO_UNREACHABLE');
    }
  }

  async getAmapConfig(signal?: AbortSignal): Promise<AmapRuntimeConfig> {
    try {
      const res = await this.fetchImpl(`${this.baseUrl}/api/amap/config`, {
        method: 'GET',
        credentials: 'include',
        headers: { Accept: 'application/json' },
        signal,
      });
      if (!res.ok) {
        return { jsApiKey: '', securityJsCode: '', hasRegeoKey: false };
      }
      const json = (await res.json()) as Partial<AmapRuntimeConfig>;
      return {
        jsApiKey: typeof json.jsApiKey === 'string' ? json.jsApiKey : '',
        securityJsCode: typeof json.securityJsCode === 'string' ? json.securityJsCode : '',
        hasRegeoKey: Boolean(json.hasRegeoKey),
      };
    } catch {
      return { jsApiKey: '', securityJsCode: '', hasRegeoKey: false };
    }
  }

  // ── Lines, RoutePatterns, Paste, Copy-Segment, Reverse Sync & M2 Refs ────

  async listLines(
    input: LineFilterQueryInput,
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<LineListResponse>> {
    const query: Record<string, string | number | boolean | undefined> = {};
    if (input.track.kind === 'workspace') {
      query.workspaceId = input.track.workspaceId;
    }
    const kw = input.q?.trim();
    if (kw) query.q = kw;
    const companyIds = joinNonEmpty(input.companyIds);
    if (companyIds) query.companyIds = companyIds;
    const lineTypeCodes = joinNonEmpty(input.lineTypeCodes);
    if (lineTypeCodes) query.lineTypeCodes = lineTypeCodes;
    const fareSystemCodes = joinNonEmpty(input.fareSystemCodes);
    if (fareSystemCodes) query.fareSystemCodes = fareSystemCodes;
    if (input.status === 'running' || input.status === 'suspended') {
      query.status = input.status;
    }
    const cityIds = joinNonEmpty(input.cityIds);
    if (cityIds) query.cityIds = cityIds;
    const districtIds = joinNonEmpty(input.districtIds);
    if (districtIds) query.districtIds = districtIds;
    const streetIds = joinNonEmpty(input.streetIds);
    if (streetIds) query.streetIds = streetIds;
    if (input.cursor && input.cursor.trim().length > 0) {
      query.cursor = input.cursor.trim();
    }
    if (input.limit !== undefined && input.limit > 0) {
      query.limit = input.limit;
    }

    const res = await this.sdk.invoke<'m1_line', LineListResponse>('m1_line', 'list', {
      query,
      signal,
    });
    return unwrapOk(res);
  }

  async getLineDetail(
    id: string,
    track: TrackRef,
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<ItemEnvelopeData<LineDetailItem>>> {
    const res = await this.sdk.invoke<'m1_line', ItemEnvelopeData<LineDetailItem>>(
      'm1_line',
      'get',
      {
        pathParams: { id },
        query: track.kind === 'workspace' ? { workspaceId: track.workspaceId } : undefined,
        signal,
      },
    );
    return unwrapOk(res);
  }

  async createLine(
    input: {
      track: TrackRef;
      id?: string;
      name: string;
      lineNumber: string;
      labels?: Record<string, string>;
      companyId?: string | null;
      lineTypeCode?: string | null;
      ticketTypeCode: string;
      fareSystemCode: string;
      fareMin?: number | null;
      fareMax?: number | null;
      fareNote?: Record<string, string>;
      status?: OperatingStatus;
      extraProperties?: Record<string, unknown>;
      patterns?: CreatePatternInputPayload[];
    },
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<ItemEnvelopeData<LineDetailItem>>> {
    const res = await this.sdk.invoke<'m1_line', ItemEnvelopeData<LineDetailItem>>(
      'm1_line',
      'create',
      {
        body: {
          track: input.track,
          ...(input.id ? { id: input.id } : {}),
          name: input.name,
          lineNumber: input.lineNumber,
          ...(input.labels ? { labels: input.labels } : {}),
          companyId: input.companyId ?? null,
          lineTypeCode: input.lineTypeCode ?? null,
          ticketTypeCode: input.ticketTypeCode,
          fareSystemCode: input.fareSystemCode,
          fareMin: input.fareMin ?? null,
          fareMax: input.fareMax ?? null,
          ...(input.fareNote ? { fareNote: input.fareNote } : {}),
          ...(input.status ? { status: input.status } : {}),
          ...(input.extraProperties !== undefined ? { extraProperties: input.extraProperties } : {}),
          ...(input.patterns !== undefined ? { patterns: input.patterns } : {}),
        },
        idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
      },
    );
    return unwrapOk(res);
  }

  async updateLine(
    id: string,
    input: {
      track: TrackRef;
      baseRev: number;
      name?: string;
      lineNumber?: string;
      labels?: Record<string, string>;
      companyId?: string | null;
      lineTypeCode?: string | null;
      ticketTypeCode?: string;
      fareSystemCode?: string;
      fareMin?: number | null;
      fareMax?: number | null;
      fareNote?: Record<string, string>;
      extraProperties?: Record<string, unknown>;
    },
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<ItemEnvelopeData<LineRecord>>> {
    const body: Record<string, unknown> = {
      track: input.track,
      baseRev: input.baseRev,
    };
    if (input.name !== undefined) body.name = input.name;
    if (input.lineNumber !== undefined) body.lineNumber = input.lineNumber;
    if (input.labels !== undefined) body.labels = input.labels;
    if (input.companyId !== undefined) body.companyId = input.companyId;
    if (input.lineTypeCode !== undefined) body.lineTypeCode = input.lineTypeCode;
    if (input.ticketTypeCode !== undefined) body.ticketTypeCode = input.ticketTypeCode;
    if (input.fareSystemCode !== undefined) body.fareSystemCode = input.fareSystemCode;
    if (input.fareMin !== undefined) body.fareMin = input.fareMin;
    if (input.fareMax !== undefined) body.fareMax = input.fareMax;
    if (input.fareNote !== undefined) body.fareNote = input.fareNote;
    if (input.extraProperties !== undefined) body.extraProperties = input.extraProperties;

    const res = await this.sdk.invoke<'m1_line', ItemEnvelopeData<LineRecord>>('m1_line', 'update', {
      pathParams: { id },
      body,
      idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
    });
    return unwrapOk(res);
  }

  async setLineStatus(
    id: string,
    input: {
      track: TrackRef;
      baseRev: number;
      status: OperatingStatus;
    },
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<LineStatusChangeResult>> {
    const res = await this.sdk.invoke<'m1_line', LineStatusChangeResult>('m1_line', 'set_status', {
      pathParams: { id },
      body: {
        track: input.track,
        baseRev: input.baseRev,
        status: input.status,
      },
      idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
    });
    return unwrapOk(res);
  }

  async deleteLine(
    id: string,
    track: TrackRef,
    baseRev: number,
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<DeletedEnvelopeData<LineRecord>>> {
    const res = await this.sdk.invoke<'m1_line', DeletedEnvelopeData<LineRecord>>(
      'm1_line',
      'delete',
      {
        pathParams: { id },
        query: {
          baseRev,
          ...(track.kind === 'workspace' ? { workspaceId: track.workspaceId } : {}),
        },
        body: { track, baseRev },
        idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
      },
    );
    return unwrapOk(res);
  }

  async listLinePatterns(
    lineId: string,
    track: TrackRef,
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<{ items: PatternDetailView[] }>> {
    const res = await this.sdk.invoke<'m1_route_pattern', { items: PatternDetailView[] }>(
      'm1_route_pattern',
      'list',
      {
        pathParams: { lineId },
        query: track.kind === 'workspace' ? { workspaceId: track.workspaceId } : undefined,
        signal,
      },
    );
    return unwrapOk(res);
  }

  async getPatternDetail(
    id: string,
    track: TrackRef,
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<ItemEnvelopeData<PatternDetailView>>> {
    const res = await this.sdk.invoke<'m1_route_pattern', ItemEnvelopeData<PatternDetailView>>(
      'm1_route_pattern',
      'get',
      {
        pathParams: { id },
        query: track.kind === 'workspace' ? { workspaceId: track.workspaceId } : undefined,
        signal,
      },
    );
    return unwrapOk(res);
  }

  async upsertPattern(
    lineId: string,
    id: string,
    input: {
      track: TrackRef;
      baseRev?: number;
      name?: string;
      directionKindCode?: string;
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
    },
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<ItemEnvelopeData<PatternDetailView>>> {
    const body: Record<string, unknown> = {
      track: input.track,
    };
    if (input.baseRev !== undefined) body.baseRev = input.baseRev;
    if (input.name !== undefined) body.name = input.name;
    if (input.directionKindCode !== undefined) body.directionKindCode = input.directionKindCode;
    if (input.patternTypeCode !== undefined) body.patternTypeCode = input.patternTypeCode;
    if (input.isPrimary !== undefined) body.isPrimary = input.isPrimary;
    if (input.pairedPatternId !== undefined) body.pairedPatternId = input.pairedPatternId;
    if (input.serviceDaysNote !== undefined) body.serviceDaysNote = input.serviceDaysNote;
    if (input.serviceTypeCode !== undefined) body.serviceTypeCode = input.serviceTypeCode;
    if (input.serviceTime !== undefined) body.serviceTime = input.serviceTime;
    if (input.interval !== undefined) body.interval = input.interval;
    if (input.departureTimes !== undefined) body.departureTimes = input.departureTimes;
    if (input.startStopLabel !== undefined) body.startStopLabel = input.startStopLabel;
    if (input.endStopLabel !== undefined) body.endStopLabel = input.endStopLabel;
    if (input.status !== undefined) body.status = input.status;
    if (input.sortOrder !== undefined) body.sortOrder = input.sortOrder;
    if (input.stops !== undefined) body.stops = input.stops;

    const res = await this.sdk.invoke<'m1_route_pattern', ItemEnvelopeData<PatternDetailView>>(
      'm1_route_pattern',
      'upsert_pattern',
      {
        pathParams: { lineId, id },
        body,
        idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
      },
    );
    return unwrapOk(res);
  }

  async setPatternStatus(
    id: string,
    input: {
      track: TrackRef;
      baseRev: number;
      status: OperatingStatus;
    },
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<PatternStatusChangeResult>> {
    const res = await this.sdk.invoke<'m1_route_pattern', PatternStatusChangeResult>(
      'm1_route_pattern',
      'set_status',
      {
        pathParams: { id },
        body: {
          track: input.track,
          baseRev: input.baseRev,
          status: input.status,
        },
        idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
      },
    );
    return unwrapOk(res);
  }

  async setPatternStops(
    id: string,
    input: {
      track: TrackRef;
      baseRev: number;
      stops: RouteStopInputPayload[];
    },
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<ItemEnvelopeData<PatternDetailView>>> {
    const res = await this.sdk.invoke<'m1_route_pattern', ItemEnvelopeData<PatternDetailView>>(
      'm1_route_pattern',
      'set_stops',
      {
        pathParams: { id },
        body: {
          track: input.track,
          baseRev: input.baseRev,
          stops: input.stops,
        },
        idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
      },
    );
    return unwrapOk(res);
  }

  async deletePattern(
    id: string,
    track: TrackRef,
    baseRev: number,
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<DeletedEnvelopeData<RoutePatternRecord>>> {
    const res = await this.sdk.invoke<'m1_route_pattern', DeletedEnvelopeData<RoutePatternRecord>>(
      'm1_route_pattern',
      'delete_pattern',
      {
        pathParams: { id },
        query: {
          baseRev,
          ...(track.kind === 'workspace' ? { workspaceId: track.workspaceId } : {}),
        },
        body: { track, baseRev },
        idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
      },
    );
    return unwrapOk(res);
  }

  async previewPasteStops(
    id: string,
    input: {
      track: TrackRef;
      text: string;
      mode: PasteWriteMode;
      insertAfterSeq?: number | null;
      insertAfterRouteStopId?: string | null;
    },
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<PastePreviewResult>> {
    const res = await this.sdk.invoke<'m1_route_pattern', PastePreviewResult>(
      'm1_route_pattern',
      'preview_paste_stops',
      {
        pathParams: { id },
        body: {
          track: input.track,
          text: input.text,
          mode: input.mode,
          ...(input.insertAfterSeq !== undefined && input.insertAfterSeq !== null
            ? { insertAfterSeq: input.insertAfterSeq }
            : {}),
          ...(input.insertAfterRouteStopId
            ? { insertAfterRouteStopId: input.insertAfterRouteStopId }
            : {}),
        },
        signal,
      },
    );
    return unwrapOk(res);
  }

  async batchPasteStops(
    id: string,
    input: {
      track: TrackRef;
      baseRev: number;
      text?: string;
      items?: RouteStopInputPayload[];
      mode: PasteWriteMode;
      insertAfterSeq?: number | null;
      insertAfterRouteStopId?: string | null;
      disambigSelections?: Record<string, string>;
      skipMissing?: boolean;
    },
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<BatchPasteResult>> {
    const res = await this.sdk.invoke<'m1_route_pattern', BatchPasteResult>(
      'm1_route_pattern',
      'batch_paste_stops',
      {
        pathParams: { id },
        body: {
          track: input.track,
          baseRev: input.baseRev,
          ...(input.text !== undefined ? { text: input.text } : {}),
          ...(input.items !== undefined ? { items: input.items } : {}),
          mode: input.mode,
          ...(input.insertAfterSeq !== undefined && input.insertAfterSeq !== null
            ? { insertAfterSeq: input.insertAfterSeq }
            : {}),
          ...(input.insertAfterRouteStopId
            ? { insertAfterRouteStopId: input.insertAfterRouteStopId }
            : {}),
          ...(input.disambigSelections ? { disambigSelections: input.disambigSelections } : {}),
          ...(input.skipMissing !== undefined ? { skipMissing: input.skipMissing } : {}),
        },
        idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
      },
    );
    return unwrapOk(res);
  }

  async copySegment(
    id: string,
    input: {
      track: TrackRef;
      baseRev: number;
      sourcePatternId: string;
      startSeq?: number | null;
      endSeq?: number | null;
      direction: CopyDirection;
      mode: PasteWriteMode;
      insertAfterSeq?: number | null;
      insertAfterRouteStopId?: string | null;
      fallbackToOriginalOnMissingOpposite?: boolean;
    },
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<CopySegmentResult>> {
    const res = await this.sdk.invoke<'m1_route_pattern', CopySegmentResult>(
      'm1_route_pattern',
      'copy_segment',
      {
        pathParams: { id },
        body: {
          track: input.track,
          baseRev: input.baseRev,
          sourcePatternId: input.sourcePatternId,
          ...(input.startSeq !== undefined && input.startSeq !== null
            ? { startSeq: input.startSeq }
            : {}),
          ...(input.endSeq !== undefined && input.endSeq !== null ? { endSeq: input.endSeq } : {}),
          direction: input.direction,
          mode: input.mode,
          ...(input.insertAfterSeq !== undefined && input.insertAfterSeq !== null
            ? { insertAfterSeq: input.insertAfterSeq }
            : {}),
          ...(input.insertAfterRouteStopId
            ? { insertAfterRouteStopId: input.insertAfterRouteStopId }
            : {}),
          ...(input.fallbackToOriginalOnMissingOpposite !== undefined
            ? { fallbackToOriginalOnMissingOpposite: input.fallbackToOriginalOnMissingOpposite }
            : {}),
        },
        idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
      },
    );
    return unwrapOk(res);
  }

  async reverseSyncPreview(
    id: string,
    input: {
      track: TrackRef;
      insertAfterRouteStopId?: string | null;
      insertAfterSeq?: number | null;
      stops: RouteStopInputPayload[];
    },
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<ReverseSyncPreviewResult>> {
    const res = await this.sdk.invoke<'m1_route_pattern', ReverseSyncPreviewResult>(
      'm1_route_pattern',
      'reverse_sync_preview',
      {
        pathParams: { id },
        body: {
          track: input.track,
          ...(input.insertAfterRouteStopId
            ? { insertAfterRouteStopId: input.insertAfterRouteStopId }
            : {}),
          ...(input.insertAfterSeq !== undefined && input.insertAfterSeq !== null
            ? { insertAfterSeq: input.insertAfterSeq }
            : {}),
          stops: input.stops,
        },
        signal,
      },
    );
    return unwrapOk(res);
  }

  async reverseSyncCommit(
    id: string,
    input: {
      track: TrackRef;
      baseRev: number;
      pairedBaseRev: number;
      insertAfterRouteStopId?: string | null;
      insertAfterSeq?: number | null;
      stops: RouteStopInputPayload[];
      resolutions?: ReverseSyncResolutionPayload[];
    },
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<ReverseSyncCommitResult>> {
    const res = await this.sdk.invoke<'m1_route_pattern', ReverseSyncCommitResult>(
      'm1_route_pattern',
      'reverse_sync_commit',
      {
        pathParams: { id },
        body: {
          track: input.track,
          baseRev: input.baseRev,
          pairedBaseRev: input.pairedBaseRev,
          ...(input.insertAfterRouteStopId
            ? { insertAfterRouteStopId: input.insertAfterRouteStopId }
            : {}),
          ...(input.insertAfterSeq !== undefined && input.insertAfterSeq !== null
            ? { insertAfterSeq: input.insertAfterSeq }
            : {}),
          stops: input.stops,
          resolutions: input.resolutions ?? [],
        },
        idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
      },
    );
    return unwrapOk(res);
  }

  async generateReversePreview(
    id: string,
    track: TrackRef,
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<GenerateReversePreviewResult>> {
    const res = await this.sdk.invoke<'m1_route_pattern', GenerateReversePreviewResult>(
      'm1_route_pattern',
      'generate_reverse_preview',
      {
        pathParams: { id },
        body: { track },
        signal,
      },
    );
    return unwrapOk(res);
  }

  async generateReverseCommit(
    id: string,
    input: {
      track: TrackRef;
      baseRev: number;
      id?: string;
      name?: string;
      directionKindCode?: string;
      patternTypeCode?: string;
      serviceDaysNote?: string | null;
      serviceTypeCode?: string;
      serviceTime?: string | null;
      interval?: string | null;
      departureTimes?: string[];
      startStopLabel?: string | null;
      endStopLabel?: string | null;
      resolutions?: GenerateReverseResolutionPayload[];
    },
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<GenerateReverseCommitResult>> {
    const res = await this.sdk.invoke<'m1_route_pattern', GenerateReverseCommitResult>(
      'm1_route_pattern',
      'generate_reverse_commit',
      {
        pathParams: { id },
        body: {
          track: input.track,
          baseRev: input.baseRev,
          ...(input.id ? { id: input.id } : {}),
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.directionKindCode !== undefined
            ? { directionKindCode: input.directionKindCode }
            : {}),
          ...(input.patternTypeCode !== undefined
            ? { patternTypeCode: input.patternTypeCode }
            : {}),
          ...(input.serviceDaysNote !== undefined
            ? { serviceDaysNote: input.serviceDaysNote }
            : {}),
          ...(input.serviceTypeCode !== undefined
            ? { serviceTypeCode: input.serviceTypeCode }
            : {}),
          ...(input.serviceTime !== undefined ? { serviceTime: input.serviceTime } : {}),
          ...(input.interval !== undefined ? { interval: input.interval } : {}),
          ...(input.departureTimes !== undefined ? { departureTimes: input.departureTimes } : {}),
          ...(input.startStopLabel !== undefined ? { startStopLabel: input.startStopLabel } : {}),
          ...(input.endStopLabel !== undefined ? { endStopLabel: input.endStopLabel } : {}),
          resolutions: input.resolutions ?? [],
        },
        idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
      },
    );
    return unwrapOk(res);
  }

  async checkM2References(
    input: {
      track: TrackRef;
      targetType: M2RefTargetType;
      targetId?: string;
      targetIds?: string[];
    },
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<M2ReferenceCheckResult>> {
    const res = await this.sdk.invoke<'m2_reference_check', M2ReferenceCheckResult>(
      'm2_reference_check',
      'check',
      {
        body: {
          track: input.track,
          targetType: input.targetType,
          ...(input.targetId ? { targetId: input.targetId } : {}),
          ...(input.targetIds ? { targetIds: input.targetIds } : {}),
        },
        signal,
      },
    );
    return unwrapOk(res);
  }

  // ── M3 Static Schemas (`m3_schema`) ──────────────────────────────────────

  async listSchemas(
    params?: {
      schemaKind?: string;
      slug?: string;
      urn?: string;
      latestOnly?: boolean;
      keyword?: string;
    },
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<SchemaListResponse>> {
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.schemaKind && params.schemaKind !== 'all') {
      query.schemaKind = params.schemaKind;
    }
    if (params?.slug) query.slug = params.slug;
    if (params?.urn) query.urn = params.urn;
    if (params?.latestOnly !== undefined) query.latestOnly = params.latestOnly;
    if (params?.keyword?.trim()) query.keyword = params.keyword.trim();
    const res = await this.sdk.invoke<'m3_schema', SchemaListResponse>('m3_schema', 'list', {
      query,
      signal,
    });
    return unwrapOk(res);
  }

  async getSchema(
    idOrUrn: string,
    params?: { urn?: string },
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<SchemaDetailResponse>> {
    const res = await this.sdk.invoke<'m3_schema', SchemaDetailResponse>('m3_schema', 'get', {
      pathParams: { id: idOrUrn },
      query: params?.urn ? { urn: params.urn } : undefined,
      signal,
    });
    return unwrapOk(res);
  }

  async detectSchemaDrift(signal?: AbortSignal): Promise<ApiEnvelope<SchemaDriftReport>> {
    const res = await this.sdk.invoke<'m3_schema', SchemaDriftReport>('m3_schema', 'detect_drift', {
      signal,
    });
    return unwrapOk(res);
  }

  async publishSchemaSync(
    input: SchemaPublishSyncInput,
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<SchemaPublishSyncResult>> {
    const res = await this.sdk.invoke<'m3_schema', SchemaPublishSyncResult>(
      'm3_schema',
      'publish_sync',
      {
        body: {
          baseRev: input.baseRev,
          ...(input.slugs && input.slugs.length > 0 ? { slugs: input.slugs } : {}),
          ...(input.rejectBreaking !== undefined ? { rejectBreaking: input.rejectBreaking } : {}),
        },
        idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
      },
    );
    return unwrapOk(res);
  }

  async createCustomSchema(
    input: CreateCustomSchemaInput,
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<{ item: StaticSchemaRecord }>> {
    const res = await this.sdk.invoke<'m3_schema', { item: StaticSchemaRecord }>(
      'm3_schema',
      'create_custom',
      {
        body: {
          slug: input.slug,
          ...(input.title !== undefined ? { title: input.title } : {}),
          ...(input.description !== undefined ? { description: input.description } : {}),
          ...(input.templateKind !== undefined ? { templateKind: input.templateKind } : {}),
          ...(input.schemaJson !== undefined ? { schemaJson: input.schemaJson } : {}),
          ...(input.fields !== undefined ? { fields: input.fields } : {}),
        },
        idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
      },
    );
    return unwrapOk(res);
  }

  async previewSchemaFieldChange(
    input: FieldChangePreviewInput,
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<FieldChangePreviewResult>> {
    const body = buildFieldChangeRequestBody(input);
    const res = await this.sdk.invoke<'m3_schema', FieldChangePreviewResult>(
      'm3_schema',
      'preview_field_change',
      {
        body,
        signal,
      },
    );
    const envelope = unwrapOk(res);
    return {
      ...envelope,
      data: normalizeFieldChangePreviewResult(envelope.data),
    };
  }

  async applySchemaFieldChange(
    input: FieldChangeApplyInput,
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<FieldChangeApplyResult>> {
    const body = buildFieldChangeRequestBody(input);
    const res = await this.sdk.invoke<'m3_schema', FieldChangeApplyResult>(
      'm3_schema',
      'apply_field_change',
      {
        body,
        idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
      },
    );
    const envelope = unwrapOk(res);
    return {
      ...envelope,
      data: normalizeFieldChangeApplyResult(envelope.data),
    };
  }

  // ── M3 Design Tokens (`m3_design_token`) ─────────────────────────────────

  async listDesignTokens(
    params?: { keyword?: string; activeOnly?: boolean },
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<DesignTokenListResponse>> {
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.keyword?.trim()) query.keyword = params.keyword.trim();
    if (params?.activeOnly !== undefined) query.activeOnly = params.activeOnly;
    const res = await this.sdk.invoke<'m3_design_token', DesignTokenListResponse>(
      'm3_design_token',
      'list',
      { query, signal },
    );
    return unwrapOk(res);
  }

  async getDesignToken(
    id: string,
    params?: { theme?: string },
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<DesignTokenDetail>> {
    const res = await this.sdk.invoke<'m3_design_token', DesignTokenDetail>(
      'm3_design_token',
      'get',
      {
        pathParams: { id },
        query: params?.theme ? { theme: params.theme } : undefined,
        signal,
      },
    );
    return unwrapOk(res);
  }

  async upsertDesignTokenSet(
    id: string,
    input: UpsertDesignTokenInput,
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<UpsertDesignTokenResult>> {
    const res = await this.sdk.invoke<'m3_design_token', UpsertDesignTokenResult>(
      'm3_design_token',
      'upsert_set',
      {
        pathParams: { id },
        body: {
          name: input.name,
          ...(input.description !== undefined ? { description: input.description } : {}),
          tokensDtcgJson: input.tokensDtcgJson,
          ...(input.themesJson !== undefined ? { themesJson: input.themesJson } : {}),
          ...(input.activeThemeName !== undefined
            ? { activeThemeName: input.activeThemeName }
            : {}),
          ...(input.baseRev !== undefined ? { baseRev: input.baseRev } : {}),
        },
        idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
      },
    );
    return unwrapOk(res);
  }

  async activateDesignTokenTheme(
    id: string,
    input: { baseRev: number; themeName?: string },
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<ThemeActivationResult>> {
    const res = await this.sdk.invoke<'m3_design_token', ThemeActivationResult>(
      'm3_design_token',
      'activate_theme',
      {
        pathParams: { id },
        body: {
          baseRev: input.baseRev,
          ...(input.themeName ? { themeName: input.themeName } : {}),
        },
        idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
      },
    );
    return unwrapOk(res);
  }

  // ── M3 CAS Resources (`m3_cas_resource`) ─────────────────────────────────

  async listCasResources(
    params?: {
      resourceKind?: CasResourceKind;
      categoryGroup?: string;
      tags?: readonly string[];
      keyword?: string;
      fallbackOnly?: boolean;
    },
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<CasAssetListResponse>> {
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.resourceKind) query.resourceKind = params.resourceKind;
    if (params?.categoryGroup?.trim()) query.categoryGroup = params.categoryGroup.trim();
    const tagsCsv = joinNonEmpty(params?.tags);
    if (tagsCsv) query.tags = tagsCsv;
    if (params?.keyword?.trim()) query.keyword = params.keyword.trim();
    if (params?.fallbackOnly !== undefined) query.fallbackOnly = params.fallbackOnly;
    const res = await this.sdk.invoke<'m3_cas_resource', CasAssetListResponse>(
      'm3_cas_resource',
      'list',
      { query, signal },
    );
    return unwrapOk(res);
  }

  async commitCasUpload(
    input: CommitResourceItemInput | { items: CommitResourceItemInput[] },
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<CommitUploadResult>> {
    const res = await this.sdk.invoke<'m3_cas_resource', CommitUploadResult>(
      'm3_cas_resource',
      'commit_upload',
      {
        body: input as unknown as Record<string, unknown>,
        idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
      },
    );
    return unwrapOk(res);
  }

  async getCasDownloadUrl(
    id: string,
    params?: { ttlSecs?: number },
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<CasDownloadUrlResult>> {
    const res = await this.sdk.invoke<'m3_cas_resource', CasDownloadUrlResult>(
      'm3_cas_resource',
      'download_url',
      {
        pathParams: { id },
        query: params?.ttlSecs !== undefined ? { ttlSecs: params.ttlSecs } : undefined,
        signal,
      },
    );
    return unwrapOk(res);
  }

  async probeFontGlyphs(
    id: string,
    input: { sampleText: string; fallbackFontIds?: string[] },
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<ProbeFontGlyphsResult>> {
    const res = await this.sdk.invoke<'m3_cas_resource', ProbeFontGlyphsResult>(
      'm3_cas_resource',
      'probe_font_glyphs',
      {
        pathParams: { id },
        body: {
          sampleText: input.sampleText,
          ...(input.fallbackFontIds && input.fallbackFontIds.length > 0
            ? { fallbackFontIds: input.fallbackFontIds }
            : {}),
        },
        signal,
      },
    );
    return unwrapOk(res);
  }

  async checkCasResourceRefs(
    id: string,
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<ResourceReferencesReport>> {
    const res = await this.sdk.invoke<'m3_cas_resource', ResourceReferencesReport>(
      'm3_cas_resource',
      'check_refs',
      {
        pathParams: { id },
        signal,
      },
    );
    return unwrapOk(res);
  }

  async replaceCasResourceBytes(
    id: string,
    input: {
      baseRev: number;
      contentBase64: string;
      expectedSha256?: string;
      mimeType?: string;
      name?: string;
    },
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<ReplaceAssetBytesResult>> {
    const res = await this.sdk.invoke<'m3_cas_resource', ReplaceAssetBytesResult>(
      'm3_cas_resource',
      'replace_bytes',
      {
        pathParams: { id },
        body: {
          baseRev: input.baseRev,
          contentBase64: input.contentBase64,
          ...(input.expectedSha256 ? { expectedSha256: input.expectedSha256 } : {}),
          ...(input.mimeType ? { mimeType: input.mimeType } : {}),
          ...(input.name ? { name: input.name } : {}),
        },
        idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
      },
    );
    return unwrapOk(res);
  }

  async deleteCasResource(
    id: string,
    baseRev: number,
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<DeleteResourceResult>> {
    const res = await this.sdk.invoke<'m3_cas_resource', DeleteResourceResult>(
      'm3_cas_resource',
      'delete',
      {
        pathParams: { id },
        query: { baseRev },
        idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
      },
    );
    return unwrapOk(res);
  }

  // ── M3 Templates, Patch, Preview & Dependency Impact ─────────────────────

  async listTemplates(
    params?: {
      templateKind?: string;
      archived?: boolean | 'all';
      adaptationStatus?: string;
      publishedOnly?: boolean;
      widthMm?: string;
      heightMm?: string;
      keyword?: string;
    },
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<TemplateListResponse>> {
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.templateKind && params.templateKind !== 'all') {
      query.templateKind = params.templateKind;
    }
    if (params?.archived !== undefined) {
      query.archived = params.archived === 'all' ? 'all' : params.archived;
    }
    if (params?.adaptationStatus) query.adaptationStatus = params.adaptationStatus;
    if (params?.publishedOnly !== undefined) query.publishedOnly = params.publishedOnly;
    if (params?.widthMm?.trim()) query.widthMm = params.widthMm.trim();
    if (params?.heightMm?.trim()) query.heightMm = params.heightMm.trim();
    if (params?.keyword?.trim()) query.keyword = params.keyword.trim();

    const res = await this.sdk.invoke<'m3_template', TemplateListResponse>('m3_template', 'list', {
      query,
      signal,
    });
    return unwrapOk(res);
  }

  async getTemplate(
    id: string,
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<TemplateDetailResponse>> {
    const res = await this.sdk.invoke<'m3_template', TemplateDetailResponse>('m3_template', 'get', {
      pathParams: { id },
      signal,
    });
    return unwrapOk(res);
  }

  async listTemplateReleases(
    id: string,
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<TemplateReleasesListResponse>> {
    const res = await this.sdk.invoke<'m3_template', TemplateReleasesListResponse>(
      'm3_template',
      'list_releases',
      { pathParams: { id }, signal },
    );
    return unwrapOk(res);
  }

  async createTemplate(
    input: CreateTemplateInput,
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<{ item: TemplateRecord }>> {
    const res = await this.sdk.invoke<'m3_template', { item: TemplateRecord }>(
      'm3_template',
      'create',
      {
        body: {
          name: input.name,
          ...(input.description !== undefined ? { description: input.description } : {}),
          templateKind: input.templateKind,
          ...(input.staticSchemaId ? { staticSchemaId: input.staticSchemaId } : {}),
          ...(input.schemaUrn ? { schemaUrn: input.schemaUrn } : {}),
          widthMm: input.widthMm,
          heightMm: input.heightMm,
          ...(input.bleedMm !== undefined ? { bleedMm: input.bleedMm } : {}),
          ...(input.cropMarks !== undefined ? { cropMarks: input.cropMarks } : {}),
          ...(input.defaultDpi !== undefined ? { defaultDpi: input.defaultDpi } : {}),
          ...(input.routeCapacity !== undefined ? { routeCapacity: input.routeCapacity } : {}),
          ...(input.themeId ? { themeId: input.themeId } : {}),
          ...(input.draftDslJson ? { draftDslJson: input.draftDslJson } : {}),
        },
        idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
      },
    );
    return unwrapOk(res);
  }

  async cloneTemplate(
    id: string,
    input: CloneTemplateInput = {},
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<{ item: TemplateRecord; clonedFromId?: string; sourceTemplateId?: string }>> {
    const res = await this.sdk.invoke<
      'm3_template',
      { item: TemplateRecord; clonedFromId?: string; sourceTemplateId?: string }
    >('m3_template', 'clone', {
      pathParams: { id },
      body: {
        ...(input.name ? { name: input.name } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.releaseVersion !== undefined ? { releaseVersion: input.releaseVersion } : {}),
      },
      idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
    });
    return unwrapOk(res);
  }

  async archiveTemplate(
    id: string,
    baseRev: number,
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<{ item: TemplateRecord }>> {
    const res = await this.sdk.invoke<'m3_template', { item: TemplateRecord }>(
      'm3_template',
      'archive',
      {
        pathParams: { id },
        body: { baseRev },
        idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
      },
    );
    return unwrapOk(res);
  }

  async restoreTemplate(
    id: string,
    baseRev: number,
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<{ item: TemplateRecord }>> {
    const res = await this.sdk.invoke<'m3_template', { item: TemplateRecord }>(
      'm3_template',
      'restore',
      {
        pathParams: { id },
        body: { baseRev },
        idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
      },
    );
    return unwrapOk(res);
  }

  async deleteTemplate(
    id: string,
    baseRev: number,
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<{ deleted: boolean; item: TemplateRecord }>> {
    const res = await this.sdk.invoke<'m3_template', { deleted: boolean; item: TemplateRecord }>(
      'm3_template',
      'delete',
      {
        pathParams: { id },
        query: { baseRev },
        idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
      },
    );
    return unwrapOk(res);
  }

  async publishTemplate(
    id: string,
    baseRev: number,
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<PublishTemplateResult>> {
    const res = await this.sdk.invoke<'m3_template', PublishTemplateResult>(
      'm3_template',
      'publish',
      {
        pathParams: { id },
        body: { baseRev },
        idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
      },
    );
    return unwrapOk(res);
  }

  async adaptTemplateSchema(
    id: string,
    input: AdaptTemplateSchemaInput,
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<AdaptTemplateSchemaResult>> {
    const res = await this.sdk.invoke<'m3_template', AdaptTemplateSchemaResult>(
      'm3_template',
      'adapt_schema',
      {
        pathParams: { id },
        body: {
          baseRev: input.baseRev,
          ...(input.targetSchemaId ? { targetSchemaId: input.targetSchemaId } : {}),
          ...(input.targetSchemaUrn ? { targetSchemaUrn: input.targetSchemaUrn } : {}),
          ...(input.fieldRenames ? { fieldRenames: input.fieldRenames } : {}),
        },
        idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
      },
    );
    return unwrapOk(res);
  }

  async validateTemplateDraft(
    id: string,
    input?: { graphMode?: 'draft' | 'effective_published'; draftDslJson?: Record<string, unknown> },
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<TemplateStaticValidationReport>> {
    const res = await this.sdk.invoke<'m3_template_patch', TemplateStaticValidationReport>(
      'm3_template_patch',
      'validate',
      {
        pathParams: { id },
        body: {
          ...(input?.graphMode ? { graphMode: input.graphMode } : {}),
          ...(input?.draftDslJson ? { draftDslJson: input.draftDslJson } : {}),
        },
        signal,
      },
    );
    return unwrapOk(res);
  }

  async applyTemplatePatch(
    id: string,
    input: ApplyTemplatePatchInput,
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<ApplyTemplatePatchResult>> {
    const res = await this.sdk.invoke<'m3_template_patch', ApplyTemplatePatchResult>(
      'm3_template_patch',
      'apply_patch',
      {
        pathParams: { id },
        body: {
          patch: input.patch,
          ...(input.baseRev !== undefined ? { baseRev: input.baseRev } : {}),
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.description !== undefined ? { description: input.description } : {}),
          ...(input.widthMm !== undefined ? { widthMm: input.widthMm } : {}),
          ...(input.heightMm !== undefined ? { heightMm: input.heightMm } : {}),
          ...(input.bleedMm !== undefined ? { bleedMm: input.bleedMm } : {}),
          ...(input.cropMarks !== undefined ? { cropMarks: input.cropMarks } : {}),
          ...(input.defaultDpi !== undefined ? { defaultDpi: input.defaultDpi } : {}),
          ...(input.routeCapacity !== undefined ? { routeCapacity: input.routeCapacity } : {}),
          ...(input.themeId !== undefined ? { themeId: input.themeId } : {}),
        },
        idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
      },
    );
    return unwrapOk(res);
  }

  async listTemplatePreviewSources(
    id: string,
    params?: { track?: TrackRef },
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<TemplatePreviewSourcesResponse>> {
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.track?.kind === 'workspace') {
      query.workspaceId = params.track.workspaceId;
    }
    const res = await this.sdk.invoke<'m3_template_preview', TemplatePreviewSourcesResponse>(
      'm3_template_preview',
      'list_sources',
      { pathParams: { id }, query, signal },
    );
    return unwrapOk(res);
  }

  async renderTemplatePreview(
    id: string,
    input: RenderTemplatePreviewInput,
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<RenderTemplatePreviewResult>> {
    const res = await this.sdk.invoke<'m3_template_preview', RenderTemplatePreviewResult>(
      'm3_template_preview',
      'render_sample',
      {
        pathParams: { id },
        query: { workspaceId: input.workspaceId },
        body: { ...input },
        signal,
      },
    );
    return unwrapOk(res);
  }

  async diagnoseTemplateNode(
    id: string,
    input?: TemplatePreviewContext & { nodeId?: string },
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<DiagnoseTemplateNodeResult>> {
    const res = await this.sdk.invoke<'m3_template_preview', DiagnoseTemplateNodeResult>(
      'm3_template_preview',
      'diagnose_node',
      {
        pathParams: { id },
        query: { workspaceId: input?.workspaceId },
        body: { ...input },
        signal,
      },
    );
    return unwrapOk(res);
  }

  async evalTemplatePreviewCel(
    id: string,
    input: TemplatePreviewContext & { expr: string; routeIndex?: number; stopIndex?: number },
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<EvalTemplateCelResult>> {
    const res = await this.sdk.invoke<'m3_template_preview', EvalTemplateCelResult>(
      'm3_template_preview',
      'eval_cel',
      {
        pathParams: { id },
        query: { workspaceId: input.workspaceId },
        body: { ...input },
        signal,
      },
    );
    return unwrapOk(res);
  }

  async traceTemplateDependencyImpact(
    input: {
      triggerKind:
        | 'template_release'
        | 'design_token_activation'
        | 'cas_resource_replace'
        | 'data_change';
      templateId?: string;
      fromReleaseId?: string;
      toReleaseId?: string;
      useDraftAsAfter?: boolean;
      tokenSetId?: string;
      fromThemeName?: string;
      toThemeName?: string;
      fromTokensDtcgJson?: Record<string, unknown>;
      toTokensDtcgJson?: Record<string, unknown>;
      resourceId?: string;
      beforeDatasetOverrides?: Record<string, unknown>;
      afterDatasetOverrides?: Record<string, unknown>;
      workspaceId?: string;
      physicalBoardIds?: string[];
    },
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<DependencyImpactResponse>> {
    const res = await this.sdk.invoke<'m3_dependency_impact', DependencyImpactResponse>(
      'm3_dependency_impact',
      'trace_boards',
      {
        body: input as unknown as Record<string, unknown>,
        signal,
      },
    );
    return unwrapOk(res);
  }

  // ── M7 Governance: Overview, Slim Config & Direction Migration, Read-Only Identity, Dual-Subject Audit ──

  async getOverviewSummary(signal?: AbortSignal): Promise<ApiEnvelope<M7OverviewSummary>> {
    const res = await this.sdk.invoke<'m7_overview', M7OverviewSummary>(
      'm7_overview',
      'summary',
      { signal },
    );
    return unwrapOk(res);
  }

  async preflightDirectionMode(
    input: DirectionMigrationPreflightInput,
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<DirectionMigrationPreflightResult>> {
    const res = await this.sdk.invoke<'m7_tenant_config', DirectionMigrationPreflightResult>(
      'm7_tenant_config',
      'preflight_direction_mode',
      {
        body: {
          targetDirectionMode: input.targetDirectionMode,
          ...(input.mappings ? { mappings: input.mappings } : {}),
        },
        signal,
      },
    );
    return unwrapOk(res);
  }

  async updateTenantSettings(
    input: UpdateTenantSettingsPayload,
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<UpdateTenantSettingsResult>> {
    const body: Record<string, unknown> = {
      baseRev: input.baseRev,
    };
    if (input.directionMode !== undefined) body.directionMode = input.directionMode;
    if (input.sameRouteSingleBind !== undefined) body.sameRouteSingleBind = input.sameRouteSingleBind;
    if (input.defaultDeliveryFormats !== undefined) {
      body.defaultDeliveryFormats = input.defaultDeliveryFormats;
    }
    if (input.defaultPrintThemeId !== undefined) body.defaultPrintThemeId = input.defaultPrintThemeId;
    if (input.defaultLineProofTemplateId !== undefined) {
      body.defaultLineProofTemplateId = input.defaultLineProofTemplateId;
    }
    if (input.qrUrlTemplate !== undefined) body.qrUrlTemplate = input.qrUrlTemplate;
    if (input.directionMigration !== undefined) {
      body.directionMigration = input.directionMigration;
    }

    const res = await this.sdk.invoke<'m7_tenant_config', UpdateTenantSettingsResult>(
      'm7_tenant_config',
      'update',
      {
        body,
        idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
      },
    );
    return unwrapOk(res);
  }

  async listIdentityMembers(
    params?: IdentityMembersQueryParams,
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<IdentityMembersResponse>> {
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.permission?.trim()) query.permission = params.permission.trim();
    if (params?.keyword?.trim()) query.keyword = params.keyword.trim();
    if (params?.status?.trim()) query.status = params.status.trim();

    const res = await this.sdk.invoke<'m7_identity_projection', IdentityMembersResponse>(
      'm7_identity_projection',
      'list_members',
      { query, signal },
    );
    return unwrapOk(res);
  }

  async getIdentityPermissionCatalog(
    params?: PermissionCatalogQueryParams,
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<IdentityPermissionCatalogResponse>> {
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.moduleKey?.trim()) query.moduleKey = params.moduleKey.trim();
    if (params?.status?.trim()) query.status = params.status.trim();
    if (params?.keyword?.trim()) query.keyword = params.keyword.trim();

    const res = await this.sdk.invoke<'m7_identity_projection', IdentityPermissionCatalogResponse>(
      'm7_identity_projection',
      'permission_catalog',
      { query, signal },
    );
    return unwrapOk(res);
  }

  async getIdentityEntitlements(
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<IdentityEntitlementsResponse>> {
    const res = await this.sdk.invoke<'m7_identity_projection', IdentityEntitlementsResponse>(
      'm7_identity_projection',
      'entitlements',
      { signal },
    );
    return unwrapOk(res);
  }

  async listIdentityTenantAgents(
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<IdentityAgentsResponse>> {
    const res = await this.sdk.invoke<'m7_identity_projection', IdentityAgentsResponse>(
      'm7_identity_projection',
      'list_tenant_agents',
      { signal },
    );
    return unwrapOk(res);
  }

  async queryAuditLogs(
    params?: AuditLogQueryParams,
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<AuditLogQueryResponse>> {
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.from?.trim()) query.from = params.from.trim();
    if (params?.to?.trim()) query.to = params.to.trim();
    if (params?.moduleKey?.trim()) query.moduleKey = params.moduleKey.trim();
    if (params?.opName?.trim()) query.opName = params.opName.trim();
    if (params?.action?.trim()) query.action = params.action.trim();
    if (params?.riskLevel?.trim()) query.riskLevel = params.riskLevel.trim();
    if (params?.isHighRisk !== undefined) query.isHighRisk = params.isHighRisk;
    if (params?.trackKind?.trim()) query.trackKind = params.trackKind.trim();
    if (params?.workspaceId?.trim()) query.workspaceId = params.workspaceId.trim();
    if (params?.actorSub?.trim()) query.actorSub = params.actorSub.trim();
    if (params?.actSub?.trim()) query.actSub = params.actSub.trim();
    if (params?.agentOnly) query.agentOnly = true;
    if (params?.approvalId?.trim()) query.approvalId = params.approvalId.trim();
    if (params?.requestId?.trim()) query.requestId = params.requestId.trim();
    if (params?.traceId?.trim()) query.traceId = params.traceId.trim();
    if (params?.targetId?.trim()) query.targetId = params.targetId.trim();
    if (params?.keyword?.trim()) query.keyword = params.keyword.trim();
    if (params?.cursor?.trim()) query.cursor = params.cursor.trim();
    if (params?.limit !== undefined && params.limit > 0) query.limit = params.limit;

    const res = await this.sdk.invoke<'m7_audit_log', AuditLogQueryResponse>(
      'm7_audit_log',
      'query',
      { query, signal },
    );
    return unwrapOk(res);
  }

  async getAuditLogDetail(
    id: string,
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<AuditLogDetailResponse>> {
    const res = await this.sdk.invoke<'m7_audit_log', AuditLogDetailResponse>(
      'm7_audit_log',
      'get_detail',
      {
        pathParams: { id },
        signal,
      },
    );
    return unwrapOk(res);
  }

  async exportAuditLogsCsv(
    input: AuditLogExportRequest = {},
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<AuditLogExportResponse>> {
    const body: Record<string, unknown> = {};
    if (input.from?.trim()) body.from = input.from.trim();
    if (input.to?.trim()) body.to = input.to.trim();
    if (input.moduleKey?.trim()) body.moduleKey = input.moduleKey.trim();
    if (input.opName?.trim()) body.opName = input.opName.trim();
    if (input.action?.trim()) body.action = input.action.trim();
    if (input.riskLevel?.trim()) body.riskLevel = input.riskLevel.trim();
    if (input.isHighRisk !== undefined) body.isHighRisk = input.isHighRisk;
    if (input.trackKind?.trim()) body.trackKind = input.trackKind.trim();
    if (input.workspaceId?.trim()) body.workspaceId = input.workspaceId.trim();
    if (input.actorSub?.trim()) body.actorSub = input.actorSub.trim();
    if (input.actSub?.trim()) body.actSub = input.actSub.trim();
    if (input.agentOnly) body.agentOnly = true;
    if (input.approvalId?.trim()) body.approvalId = input.approvalId.trim();
    if (input.requestId?.trim()) body.requestId = input.requestId.trim();
    if (input.traceId?.trim()) body.traceId = input.traceId.trim();
    if (input.targetId?.trim()) body.targetId = input.targetId.trim();
    if (input.keyword?.trim()) body.keyword = input.keyword.trim();
    if (input.limit !== undefined && input.limit > 0) body.limit = input.limit;
    if (input.presignTtlSecs !== undefined && input.presignTtlSecs > 0) {
      body.presignTtlSecs = input.presignTtlSecs;
    }

    const res = await this.sdk.invoke<'m7_audit_log', AuditLogExportResponse>(
      'm7_audit_log',
      'export_csv',
      {
        body,
        idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
      },
    );
    return unwrapOk(res);
  }

  // ── M2 Shelf Specs, Stop Shelves, Board Placements & Auto-Arrange ────────

  async listShelfSpecs(
    params?: {
      shelfTypeCode?: string;
      enabled?: boolean;
      status?: 'active' | 'disabled';
      q?: string;
    },
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<ShelfSpecListResponse>> {
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.shelfTypeCode?.trim()) query.shelfTypeCode = params.shelfTypeCode.trim();
    if (params?.enabled !== undefined) query.enabled = params.enabled;
    if (params?.status === 'active' || params?.status === 'disabled') query.status = params.status;
    if (params?.q?.trim()) query.q = params.q.trim();

    const res = await this.sdk.invoke<'m2_shelf_spec', ShelfSpecListResponse>(
      'm2_shelf_spec',
      'list',
      { query, signal },
    );
    return unwrapOk(res);
  }

  async getShelfSpec(
    id: string,
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<{ item: ShelfSpecRecord }>> {
    const res = await this.sdk.invoke<'m2_shelf_spec', { item: ShelfSpecRecord }>(
      'm2_shelf_spec',
      'get',
      { pathParams: { id }, signal },
    );
    return unwrapOk(res);
  }

  async createShelfSpec(
    input: CreateShelfSpecInput,
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<{ item: ShelfSpecRecord }>> {
    const res = await this.sdk.invoke<'m2_shelf_spec', { item: ShelfSpecRecord }>(
      'm2_shelf_spec',
      'create',
      {
        body: {
          ...(input.id ? { id: input.id } : {}),
          name: input.name,
          shelfTypeCode: input.shelfTypeCode,
          description: input.description ?? '',
          noPhysicalShelfDefault: input.noPhysicalShelfDefault ?? false,
          refImageCasSha256: input.refImageCasSha256 ?? null,
          boards: input.boards,
        },
        idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
      },
    );
    return unwrapOk(res);
  }

  async updateShelfSpec(
    id: string,
    input: UpdateShelfSpecInput,
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<{ item: ShelfSpecRecord }>> {
    const body: Record<string, unknown> = {
      baseRev: input.baseRev,
    };
    if (input.name !== undefined) body.name = input.name;
    if (input.shelfTypeCode !== undefined) body.shelfTypeCode = input.shelfTypeCode;
    if (input.description !== undefined) body.description = input.description;
    if (input.noPhysicalShelfDefault !== undefined) {
      body.noPhysicalShelfDefault = input.noPhysicalShelfDefault;
    }
    if (input.refImageCasSha256 !== undefined) {
      body.refImageCasSha256 = input.refImageCasSha256;
    }
    if (input.boards !== undefined) body.boards = input.boards;

    const res = await this.sdk.invoke<'m2_shelf_spec', { item: ShelfSpecRecord }>(
      'm2_shelf_spec',
      'update',
      {
        pathParams: { id },
        body,
        idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
      },
    );
    return unwrapOk(res);
  }

  async toggleShelfSpecEnabled(
    id: string,
    input: { baseRev: number; enabled?: boolean },
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<{ item: ShelfSpecRecord }>> {
    const res = await this.sdk.invoke<'m2_shelf_spec', { item: ShelfSpecRecord }>(
      'm2_shelf_spec',
      'toggle_enabled',
      {
        pathParams: { id },
        body: {
          baseRev: input.baseRev,
          ...(input.enabled !== undefined ? { enabled: input.enabled } : {}),
        },
        idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
      },
    );
    return unwrapOk(res);
  }

  async deleteShelfSpec(
    id: string,
    baseRev: number,
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<DeleteShelfSpecResult>> {
    const res = await this.sdk.invoke<'m2_shelf_spec', DeleteShelfSpecResult>(
      'm2_shelf_spec',
      'delete',
      {
        pathParams: { id },
        query: { baseRev },
        idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
      },
    );
    return unwrapOk(res);
  }

  async listStopShelves(
    stopId: string,
    track: TrackRef,
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<StopShelvesListResult>> {
    const res = await this.sdk.invoke<'m2_stop_shelf', StopShelvesListResult>(
      'm2_stop_shelf',
      'list_by_stop',
      {
        pathParams: { stopId },
        query: track.kind === 'workspace' ? { workspaceId: track.workspaceId } : undefined,
        signal,
      },
    );
    return unwrapOk(res);
  }

  async mountStopShelf(
    stopId: string,
    input: MountShelfInput,
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<MountShelfResult>> {
    const body: Record<string, unknown> = {
      track: input.track,
      baseRev: input.baseRev,
    };
    if (input.shelfSpecId !== undefined) body.shelfSpecId = input.shelfSpecId;
    if (input.shelfTypeCode !== undefined) body.shelfTypeCode = input.shelfTypeCode;
    if (input.specNameSnapshot !== undefined) body.specNameSnapshot = input.specNameSnapshot;
    if (input.noPhysicalShelf !== undefined) body.noPhysicalShelf = input.noPhysicalShelf;
    if (input.materialDescription !== undefined) {
      body.materialDescription = input.materialDescription;
    }
    if (input.customBoards !== undefined) body.customBoards = input.customBoards;

    const res = await this.sdk.invoke<'m2_stop_shelf', MountShelfResult>(
      'm2_stop_shelf',
      'mount_spec',
      {
        pathParams: { stopId },
        query:
          input.track.kind === 'workspace' ? { workspaceId: input.track.workspaceId } : undefined,
        body,
        idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
      },
    );
    return unwrapOk(res);
  }

  async updateStopShelf(
    shelfId: string,
    input: UpdateShelfInput,
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<UpdateShelfResult>> {
    const body: Record<string, unknown> = {
      track: input.track,
      baseRev: input.baseRev,
    };
    if (input.noPhysicalShelf !== undefined) body.noPhysicalShelf = input.noPhysicalShelf;
    if (input.materialDescription !== undefined) {
      body.materialDescription = input.materialDescription;
    }
    if (input.shelfTypeCode !== undefined) body.shelfTypeCode = input.shelfTypeCode;
    if (input.specNameSnapshot !== undefined) body.specNameSnapshot = input.specNameSnapshot;
    if (input.clearVisiblePlacements !== undefined) {
      body.clearVisiblePlacements = input.clearVisiblePlacements;
    }

    const res = await this.sdk.invoke<'m2_stop_shelf', UpdateShelfResult>(
      'm2_stop_shelf',
      'update_shelf',
      {
        pathParams: { id: shelfId },
        query:
          input.track.kind === 'workspace' ? { workspaceId: input.track.workspaceId } : undefined,
        body,
        idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
      },
    );
    return unwrapOk(res);
  }

  async switchStopShelfSpec(
    shelfId: string,
    input: SwitchSpecInput,
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<SwitchSpecResult>> {
    const body: Record<string, unknown> = {
      track: input.track,
      targetShelfSpecId: input.targetShelfSpecId,
      previewOnly: input.previewOnly,
      ...(input.baseRev !== undefined ? { baseRev: input.baseRev } : {}),
    };

    const res = await this.sdk.invoke<'m2_stop_shelf', SwitchSpecResult>(
      'm2_stop_shelf',
      'switch_spec',
      {
        pathParams: { id: shelfId },
        query:
          input.track.kind === 'workspace' ? { workspaceId: input.track.workspaceId } : undefined,
        body,
        idempotencyKey: input.previewOnly
          ? undefined
          : (idempotencyKey ?? this.generateIdempotencyKey()),
      },
    );
    return unwrapOk(res);
  }

  async removeStopShelf(
    shelfId: string,
    input: { track: TrackRef; baseRev: number },
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<RemoveShelfResult>> {
    const query: Record<string, string | number | boolean | undefined> = {
      baseRev: input.baseRev,
    };
    if (input.track.kind === 'workspace') {
      query.workspaceId = input.track.workspaceId;
    }
    const res = await this.sdk.invoke<'m2_stop_shelf', RemoveShelfResult>(
      'm2_stop_shelf',
      'remove_shelf',
      {
        pathParams: { id: shelfId },
        query,
        idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
      },
    );
    return unwrapOk(res);
  }

  async listBoardsLedger(
    filter: BoardLedgerFilterInput,
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<BoardLedgerResponse>> {
    const query: Record<string, string | number | boolean | undefined> = {};
    if (filter.track.kind === 'workspace') {
      query.workspaceId = filter.track.workspaceId;
    }
    if (filter.q?.trim()) query.q = filter.q.trim();
    const cityIds = joinNonEmpty(filter.cityIds);
    if (cityIds) query.cityIds = cityIds;
    const districtIds = joinNonEmpty(filter.districtIds);
    if (districtIds) query.districtIds = districtIds;
    const streetIds = joinNonEmpty(filter.streetIds);
    if (streetIds) query.streetIds = streetIds;
    const lineIds = joinNonEmpty(filter.lineIds);
    if (lineIds) query.lineIds = lineIds;
    const stopIds = joinNonEmpty(filter.stopIds);
    if (stopIds) query.stopIds = stopIds;
    const shelfTypeCodes = joinNonEmpty(filter.shelfTypeCodes);
    if (shelfTypeCodes) query.shelfTypeCodes = shelfTypeCodes;
    if (filter.boardKind) query.boardKind = filter.boardKind;
    if (filter.widthUm !== undefined && filter.widthUm > 0) query.widthUm = filter.widthUm;
    if (filter.heightUm !== undefined && filter.heightUm > 0) query.heightUm = filter.heightUm;
    const sizes = joinNonEmpty(filter.sizes);
    if (sizes) query.sizes = sizes;
    if (filter.overCapacity !== undefined) query.overCapacity = filter.overCapacity;
    if (filter.hasSuspended !== undefined) query.hasSuspended = filter.hasSuspended;
    if (filter.unplacedWaiting !== undefined) query.unplacedWaiting = filter.unplacedWaiting;
    if (filter.noPhysicalShelf !== undefined) query.noPhysicalShelf = filter.noPhysicalShelf;
    if (filter.missingTemplate !== undefined) query.missingTemplate = filter.missingTemplate;
    if (filter.withoutShelf !== undefined) query.withoutShelf = filter.withoutShelf;
    if (filter.limit !== undefined && filter.limit > 0) query.limit = filter.limit;
    if (filter.offset !== undefined && filter.offset >= 0) query.offset = filter.offset;

    const res = await this.sdk.invoke<'m2_board_placement', BoardLedgerResponse>(
      'm2_board_placement',
      'list_ledger',
      { query, signal },
    );
    return unwrapOk(res);
  }

  async getStopLayout(
    stopId: string,
    track: TrackRef,
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<StopLayoutView>> {
    const res = await this.sdk.invoke<'m2_board_placement', StopLayoutView>(
      'm2_board_placement',
      'get_stop_layout',
      {
        pathParams: { stopId },
        query: track.kind === 'workspace' ? { workspaceId: track.workspaceId } : undefined,
        signal,
      },
    );
    return unwrapOk(res);
  }

  async saveStopLayout(
    stopId: string,
    input: SaveLayoutInput,
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<StopLayoutView>> {
    const res = await this.sdk.invoke<'m2_board_placement', StopLayoutView>(
      'm2_board_placement',
      'save_layout',
      {
        pathParams: { stopId },
        query:
          input.track.kind === 'workspace' ? { workspaceId: input.track.workspaceId } : undefined,
        body: {
          track: input.track,
          baseRev: input.baseRev,
          shelves: input.shelves,
          hiddenRouteStopIds: input.hiddenRouteStopIds,
        },
        idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
      },
    );
    return unwrapOk(res);
  }

  async cloneBoardPlacement(
    stopId: string,
    input: ClonePlacementInput,
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<ClonePlacementResult>> {
    const body: Record<string, unknown> = {
      track: input.track,
      baseRev: input.baseRev,
      targetBoardId: input.targetBoardId,
    };
    if (input.sourcePlacementId) body.sourcePlacementId = input.sourcePlacementId;
    if (input.routeStopId) body.routeStopId = input.routeStopId;
    if (input.targetBoardSlotId !== undefined) body.targetBoardSlotId = input.targetBoardSlotId;
    if (input.displayOrder !== undefined) body.displayOrder = input.displayOrder;

    const res = await this.sdk.invoke<'m2_board_placement', ClonePlacementResult>(
      'm2_board_placement',
      'clone_placement',
      {
        pathParams: { stopId },
        query:
          input.track.kind === 'workspace' ? { workspaceId: input.track.workspaceId } : undefined,
        body,
        idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
      },
    );
    return unwrapOk(res);
  }

  async toggleHiddenRouteStop(
    stopId: string,
    input: ToggleHiddenInput,
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<ToggleHiddenResult>> {
    const body: Record<string, unknown> = {
      track: input.track,
      baseRev: input.baseRev,
      routeStopId: input.routeStopId,
      ...(input.hidden !== undefined ? { hidden: input.hidden } : {}),
      ...(input.removeVisiblePlacements !== undefined
        ? { removeVisiblePlacements: input.removeVisiblePlacements }
        : {}),
    };

    const res = await this.sdk.invoke<'m2_board_placement', ToggleHiddenResult>(
      'm2_board_placement',
      'toggle_hidden',
      {
        pathParams: { stopId },
        query:
          input.track.kind === 'workspace' ? { workspaceId: input.track.workspaceId } : undefined,
        body,
        idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
      },
    );
    return unwrapOk(res);
  }

  async previewAutoArrange(
    input: AutoArrangePreviewInput,
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<AutoArrangePreviewResult>> {
    const res = await this.sdk.invoke<'m2_auto_arrange', AutoArrangePreviewResult>(
      'm2_auto_arrange',
      'preview',
      {
        query:
          input.track.kind === 'workspace' ? { workspaceId: input.track.workspaceId } : undefined,
        body: {
          track: input.track,
          stopIds: input.stopIds,
          sortExistingFullBoards: input.sortExistingFullBoards ?? false,
        },
        signal,
      },
    );
    return unwrapOk(res);
  }

  async commitAutoArrange(
    input: AutoArrangeCommitInput,
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<AutoArrangeCommitResult>> {
    const res = await this.sdk.invoke<'m2_auto_arrange', AutoArrangeCommitResult>(
      'm2_auto_arrange',
      'commit',
      {
        query:
          input.track.kind === 'workspace' ? { workspaceId: input.track.workspaceId } : undefined,
        body: {
          track: input.track,
          baseRev: input.baseRev,
          stopIds: input.stopIds,
          stopBaseRevs: input.stopBaseRevs,
          expectedPreviewDigest: input.expectedPreviewDigest,
          sortExistingFullBoards: input.sortExistingFullBoards ?? false,
        },
        idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
      },
    );
    return unwrapOk(res);
  }

  // ── Section M4: Intelligent Production, Batches, Snapshots & Deliveries ──

  async listProductionQueue(
    filter: QueueListFilterInput = {},
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<QueueListResponse>> {
    const query: Record<string, string | number | boolean | undefined> = {};
    if (filter.track?.kind === 'workspace') {
      query.workspaceId = filter.track.workspaceId;
    }
    if (filter.targetVersionId?.trim()) query.targetVersionId = filter.targetVersionId.trim();
    if (filter.targetKind?.trim() && filter.targetKind !== 'all') {
      query.targetKind = filter.targetKind.trim();
    }
    if (filter.status?.trim() && filter.status !== 'all') {
      query.status = filter.status.trim();
    }
    if (filter.regionId?.trim()) query.regionId = filter.regionId.trim();
    if (filter.lineId?.trim()) query.lineId = filter.lineId.trim();
    if (filter.q?.trim()) query.q = filter.q.trim();

    const res = await this.sdk.invoke<'m4_pending_queue', QueueListResponse>(
      'm4_pending_queue',
      'list',
      { query, signal },
    );
    return unwrapOk(res);
  }

  async manualAddProductionQueue(
    input: ManualAddQueueInput,
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<ManualAddQueueResponse>> {
    const body: Record<string, unknown> = {};
    if (input.track) body.track = input.track;
    if (input.physicalBoardId) body.physicalBoardId = input.physicalBoardId;
    if (input.physicalBoardIds && input.physicalBoardIds.length > 0) {
      body.physicalBoardIds = input.physicalBoardIds;
    }
    if (input.targetVersionId !== undefined) body.targetVersionId = input.targetVersionId;
    if (input.workspaceId !== undefined) body.workspaceId = input.workspaceId;
    if (input.targetKind !== undefined) body.targetKind = input.targetKind;
    if (input.reason !== undefined) body.reason = input.reason;

    const res = await this.sdk.invoke<'m4_pending_queue', ManualAddQueueResponse>(
      'm4_pending_queue',
      'manual_add',
      {
        query:
          input.track?.kind === 'workspace' ? { workspaceId: input.track.workspaceId } : undefined,
        body,
        idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
      },
    );
    return unwrapOk(res);
  }

  async ignoreProductionIntent(
    id: string,
    input: { baseRev: number; reason?: string; track?: TrackRef },
  ): Promise<ApiEnvelope<M4IntentRow>> {
    const res = await this.sdk.invoke<'m4_pending_queue', M4IntentRow>(
      'm4_pending_queue',
      'ignore',
      {
        pathParams: { id },
        query:
          input.track?.kind === 'workspace' ? { workspaceId: input.track.workspaceId } : undefined,
        body: {
          baseRev: input.baseRev,
          ...(input.reason !== undefined ? { reason: input.reason } : {}),
          ...(input.track ? { track: input.track } : {}),
        },
      },
    );
    return unwrapOk(res);
  }

  async restoreProductionIntent(
    id: string,
    input: { baseRev: number; track?: TrackRef },
  ): Promise<ApiEnvelope<M4IntentRow>> {
    const res = await this.sdk.invoke<'m4_pending_queue', M4IntentRow>(
      'm4_pending_queue',
      'restore',
      {
        pathParams: { id },
        query:
          input.track?.kind === 'workspace' ? { workspaceId: input.track.workspaceId } : undefined,
        body: {
          baseRev: input.baseRev,
          ...(input.track ? { track: input.track } : {}),
        },
      },
    );
    return unwrapOk(res);
  }

  async decideTemplateUpgrade(
    input: DecideTemplateUpgradeInput,
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<DecideTemplateUpgradeResponse>> {
    const body: Record<string, unknown> = {
      baseRev: input.baseRev,
      decision: input.decision,
    };
    if (input.intentIds && input.intentIds.length > 0) body.intentIds = input.intentIds;
    if (input.templateId !== undefined) body.templateId = input.templateId;
    if (input.targetVersionId !== undefined) body.targetVersionId = input.targetVersionId;
    if (input.updateMountedTemplateId !== undefined) {
      body.updateMountedTemplateId = input.updateMountedTemplateId;
    }
    if (input.track) body.track = input.track;

    const res = await this.sdk.invoke<'m4_pending_queue', DecideTemplateUpgradeResponse>(
      'm4_pending_queue',
      'accept_template_upgrade',
      {
        query:
          input.track?.kind === 'workspace' ? { workspaceId: input.track.workspaceId } : undefined,
        body,
        idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
      },
    );
    return unwrapOk(res);
  }

  async listEvalAnomalies(
    filter: AnomalyListFilterInput = {},
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<AnomalyListResponse>> {
    const query: Record<string, string | number | boolean | undefined> = {};
    if (filter.status?.trim() && filter.status !== 'all') query.status = filter.status.trim();
    if (filter.targetVersionId?.trim()) query.targetVersionId = filter.targetVersionId.trim();
    if (filter.physicalBoardId?.trim()) query.physicalBoardId = filter.physicalBoardId.trim();
    if (filter.errorCode?.trim()) query.errorCode = filter.errorCode.trim();

    const res = await this.sdk.invoke<'m4_eval_anomaly', AnomalyListResponse>(
      'm4_eval_anomaly',
      'list',
      { query, signal },
    );
    return unwrapOk(res);
  }

  async claimEvalAnomaly(
    id: string,
    input: { baseRev: number; assigneeSub?: string },
  ): Promise<ApiEnvelope<EvalAnomalyRow>> {
    const res = await this.sdk.invoke<'m4_eval_anomaly', EvalAnomalyRow>(
      'm4_eval_anomaly',
      'claim',
      {
        pathParams: { id },
        body: {
          baseRev: input.baseRev,
          ...(input.assigneeSub ? { assigneeSub: input.assigneeSub } : {}),
        },
      },
    );
    return unwrapOk(res);
  }

  async recomputeEvalAnomaly(
    id: string,
    input: { baseRev: number },
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<RecomputeAnomalyResponse>> {
    const res = await this.sdk.invoke<'m4_eval_anomaly', RecomputeAnomalyResponse>(
      'm4_eval_anomaly',
      'recompute',
      {
        pathParams: { id },
        body: { baseRev: input.baseRev },
        idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
      },
    );
    return unwrapOk(res);
  }

  async listBatches(
    filter: BatchListFilterInput = {},
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<BatchListResponse>> {
    const query: Record<string, string | number | boolean | undefined> = {
      archiveScope: filter.archiveScope ?? 'active',
    };
    if (filter.status?.trim() && filter.status !== 'all') query.status = filter.status.trim();
    if (filter.targetVersionId?.trim()) query.targetVersionId = filter.targetVersionId.trim();
    if (filter.q?.trim()) query.q = filter.q.trim();

    const res = await this.sdk.invoke<'m4_batch', BatchListResponse>('m4_batch', 'list', {
      query,
      signal,
    });
    return unwrapOk(res);
  }

  async getBatch(id: string, signal?: AbortSignal): Promise<ApiEnvelope<BatchDetailView>> {
    const res = await this.sdk.invoke<'m4_batch', BatchDetailView>('m4_batch', 'get', {
      pathParams: { id },
      signal,
    });
    return unwrapOk(res);
  }

  async createBatch(
    input: CreateBatchInput,
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<BatchDetailView>> {
    const body: Record<string, unknown> = {};
    if (input.targetVersionId !== undefined) body.targetVersionId = input.targetVersionId;
    if (input.intentIds && input.intentIds.length > 0) body.intentIds = input.intentIds;
    if (input.physicalBoardIds && input.physicalBoardIds.length > 0) {
      body.physicalBoardIds = input.physicalBoardIds;
    }
    if (input.sameStopSupplement !== undefined) body.sameStopSupplement = input.sameStopSupplement;
    if (input.formats && input.formats.length > 0) body.formats = input.formats;
    if (input.themeTokenId !== undefined) body.themeTokenId = input.themeTokenId;
    if (input.namingRule !== undefined) body.namingRule = input.namingRule;

    const res = await this.sdk.invoke<'m4_batch', BatchDetailView>('m4_batch', 'create', {
      body,
      idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
    });
    return unwrapOk(res);
  }

  async updateBatchItems(
    id: string,
    input: UpdateBatchItemsInput,
  ): Promise<ApiEnvelope<BatchDetailView>> {
    const body: Record<string, unknown> = {
      baseRev: input.baseRev,
    };
    if (input.intentIds !== undefined) body.intentIds = input.intentIds;
    if (input.addIntentIds && input.addIntentIds.length > 0) body.addIntentIds = input.addIntentIds;
    if (input.addBoardIds && input.addBoardIds.length > 0) body.addBoardIds = input.addBoardIds;
    if (input.removeIntentIds && input.removeIntentIds.length > 0) {
      body.removeIntentIds = input.removeIntentIds;
    }
    if (input.removeBoardIds && input.removeBoardIds.length > 0) {
      body.removeBoardIds = input.removeBoardIds;
    }
    if (input.mergeDuplicates !== undefined) body.mergeDuplicates = input.mergeDuplicates;
    if (input.sameStopSupplement !== undefined) body.sameStopSupplement = input.sameStopSupplement;
    if (input.refreshSnapshotInputs !== undefined) {
      body.refreshSnapshotInputs = input.refreshSnapshotInputs;
    }
    if (input.formats !== undefined) body.formats = input.formats;
    if (input.themeTokenId !== undefined) body.themeTokenId = input.themeTokenId;
    if (input.namingRule !== undefined) body.namingRule = input.namingRule;
    if (input.ignoredSoftChecks !== undefined) body.ignoredSoftChecks = input.ignoredSoftChecks;

    const res = await this.sdk.invoke<'m4_batch', BatchDetailView>('m4_batch', 'update_items', {
      pathParams: { id },
      body,
    });
    return unwrapOk(res);
  }

  async preflightBatch(
    id: string,
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<BatchPreflightReport>> {
    const res = await this.sdk.invoke<'m4_batch', BatchPreflightReport>('m4_batch', 'preflight', {
      pathParams: { id },
      signal,
    });
    return unwrapOk(res);
  }

  async lockBatch(
    id: string,
    input: { baseRev: number; extraMetadata?: Record<string, unknown> },
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<LockBatchResponse>> {
    const res = await this.sdk.invoke<'m4_batch', LockBatchResponse>('m4_batch', 'lock', {
      pathParams: { id },
      body: {
        baseRev: input.baseRev,
        ...(input.extraMetadata ? { extraMetadata: input.extraMetadata } : {}),
      },
      idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
    });
    return unwrapOk(res);
  }

  async unlockBatch(
    id: string,
    input: { baseRev: number },
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<BatchDetailView>> {
    const res = await this.sdk.invoke<'m4_batch', BatchDetailView>('m4_batch', 'unlock', {
      pathParams: { id },
      body: { baseRev: input.baseRev },
      idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
    });
    return unwrapOk(res);
  }

  async cancelDraftBatch(
    id: string,
    input: { baseRev: number },
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<BatchDetailView>> {
    const res = await this.sdk.invoke<'m4_batch', BatchDetailView>('m4_batch', 'cancel_draft', {
      pathParams: { id },
      body: { baseRev: input.baseRev },
      idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
    });
    return unwrapOk(res);
  }

  async deliverBatch(
    id: string,
    input: { baseRev: number },
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<BatchDetailView>> {
    const res = await this.sdk.invoke<'m4_batch', BatchDetailView>('m4_batch', 'deliver', {
      pathParams: { id },
      body: { baseRev: input.baseRev },
      idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
    });
    return unwrapOk(res);
  }

  async pauseBatch(
    id: string,
    input: { baseRev: number; reason?: string },
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<BatchDetailView>> {
    const res = await this.sdk.invoke<'m4_batch', BatchDetailView>('m4_batch', 'pause', {
      pathParams: { id },
      body: {
        baseRev: input.baseRev,
        ...(input.reason?.trim() ? { reason: input.reason.trim() } : {}),
      },
      idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
    });
    return unwrapOk(res);
  }

  async resumeBatch(
    id: string,
    input: ResumeBatchInput,
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<BatchDetailView>> {
    const res = await this.sdk.invoke<'m4_batch', BatchDetailView>('m4_batch', 'resume', {
      pathParams: { id },
      body: {
        baseRev: input.baseRev,
        ...(input.retryJobIds && input.retryJobIds.length > 0
          ? { retryJobIds: input.retryJobIds }
          : {}),
        ...(input.retryBoardIds && input.retryBoardIds.length > 0
          ? { retryBoardIds: input.retryBoardIds }
          : {}),
      },
      idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
    });
    return unwrapOk(res);
  }

  async cancelActiveBatch(
    id: string,
    input: { baseRev: number; reason?: string },
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<BatchDetailView>> {
    const res = await this.sdk.invoke<'m4_batch', BatchDetailView>('m4_batch', 'cancel_active', {
      pathParams: { id },
      body: {
        baseRev: input.baseRev,
        ...(input.reason?.trim() ? { reason: input.reason.trim() } : {}),
      },
      idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
    });
    return unwrapOk(res);
  }

  async rollbackBatch(
    id: string,
    input: RollbackBatchInput,
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<BatchDetailView>> {
    const res = await this.sdk.invoke<'m4_batch', BatchDetailView>('m4_batch', 'rollback', {
      pathParams: { id },
      body: {
        baseRev: input.baseRev,
        reason: input.reason,
        confirmedUnprinted: input.confirmedUnprinted,
      },
      idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
    });
    return unwrapOk(res);
  }

  async archiveBatch(
    id: string,
    input: { baseRev: number; reason?: string },
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<BatchDetailView>> {
    const res = await this.sdk.invoke<'m4_batch', BatchDetailView>('m4_batch', 'archive', {
      pathParams: { id },
      body: {
        baseRev: input.baseRev,
        ...(input.reason?.trim() ? { reason: input.reason.trim() } : {}),
      },
      idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
    });
    return unwrapOk(res);
  }

  async unarchiveBatch(
    id: string,
    input: { baseRev: number },
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<BatchDetailView>> {
    const res = await this.sdk.invoke<'m4_batch', BatchDetailView>('m4_batch', 'unarchive', {
      pathParams: { id },
      body: { baseRev: input.baseRev },
      idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
    });
    return unwrapOk(res);
  }

  async getBatchSnapshot(
    id: string,
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<BatchSnapshotResponse>> {
    const res = await this.sdk.invoke<'m4_batch_snapshot', BatchSnapshotResponse>(
      'm4_batch_snapshot',
      'get_snapshot',
      { pathParams: { id }, signal },
    );
    return unwrapOk(res);
  }

  async getBatchSnapshotSlotDetail(
    id: string,
    slotId: string,
    params?: { physicalBoardId?: string; snapshotId?: string },
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<BatchSnapshotSlotDetailResponse>> {
    const query: Record<string, string | number | boolean | undefined> = {};
    if (params?.physicalBoardId) query.physicalBoardId = params.physicalBoardId;
    if (params?.snapshotId) query.snapshotId = params.snapshotId;

    const res = await this.sdk.invoke<'m4_batch_snapshot', BatchSnapshotSlotDetailResponse>(
      'm4_batch_snapshot',
      'get_slot_detail',
      {
        pathParams: { id, slotId },
        query,
        signal,
      },
    );
    return unwrapOk(res);
  }

  async listOutputRecords(
    filter: OutputListFilterInput = {},
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<OutputListResponse>> {
    const query: Record<string, string | number | boolean | undefined> = {};
    if (filter.batchId?.trim()) query.batchId = filter.batchId.trim();
    if (filter.physicalBoardId?.trim()) query.physicalBoardId = filter.physicalBoardId.trim();
    if (filter.stopId?.trim()) query.stopId = filter.stopId.trim();
    if (filter.format?.trim() && filter.format !== 'all') query.format = filter.format.trim();
    if (filter.sha256?.trim()) query.sha256 = filter.sha256.trim();
    if (filter.batchNo?.trim()) query.batchNo = filter.batchNo.trim();
    if (filter.templateId?.trim()) query.templateId = filter.templateId.trim();
    if (filter.templateVersion !== undefined) query.templateVersion = filter.templateVersion;
    if (filter.page !== undefined) query.page = filter.page;
    if (filter.pageSize !== undefined) query.pageSize = filter.pageSize;
    if (filter.cursor) query.cursor = filter.cursor;
    if (filter.q?.trim()) query.q = filter.q.trim();

    const res = await this.sdk.invoke<'m4_output_record', OutputListResponse>(
      'm4_output_record',
      'list',
      { query, signal },
    );
    return unwrapOk(res);
  }

  async getOutputRecord(
    id: string,
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<OutputRecordView>> {
    const res = await this.sdk.invoke<'m4_output_record', OutputRecordView>(
      'm4_output_record',
      'get',
      { pathParams: { id }, signal },
    );
    return unwrapOk(res);
  }

  async signOutputDownload(
    id: string,
    ttlSecs = 180,
  ): Promise<ApiEnvelope<OutputSignDownloadResponse>> {
    const res = await this.sdk.invoke<'m4_output_record', OutputSignDownloadResponse>(
      'm4_output_record',
      'sign_download',
      {
        pathParams: { id },
        body: { ttlSecs },
      },
    );
    return unwrapOk(res);
  }

  async verifyOutputReplay(id: string): Promise<ApiEnvelope<OutputVerifyReplayResponse>> {
    const res = await this.sdk.invoke<'m4_output_record', OutputVerifyReplayResponse>(
      'm4_output_record',
      'verify_replay',
      { pathParams: { id } },
    );
    return unwrapOk(res);
  }

  async listDeliveryPackages(
    filter: DeliveryPackageListFilterInput = {},
    signal?: AbortSignal,
  ): Promise<ApiEnvelope<DeliveryPackageListResponse>> {
    const query: Record<string, string | number | boolean | undefined> = {};
    if (filter.status?.trim() && filter.status !== 'all') query.status = filter.status.trim();
    if (filter.batchId?.trim()) query.batchId = filter.batchId.trim();
    if (filter.q?.trim()) query.q = filter.q.trim();

    const res = await this.sdk.invoke<'m4_delivery_package', DeliveryPackageListResponse>(
      'm4_delivery_package',
      'list',
      { query, signal },
    );
    return unwrapOk(res);
  }

  async getDeliveryPackage(
    id: string,
    signal?: AbortSignal,
    replacementPreview = false,
  ): Promise<ApiEnvelope<M4DeliveryPackageRow>> {
    const res = await this.sdk.invoke<'m4_delivery_package', M4DeliveryPackageRow>(
      'm4_delivery_package',
      'get',
      { pathParams: { id }, signal, query: replacementPreview ? { replacementPreview: true } : undefined },
    );
    return unwrapOk(res);
  }

  async getCurrentDelivery(id: string, signal?: AbortSignal): Promise<ApiEnvelope<CurrentDelivery>> {
    return unwrapOk(await this.sdk.invoke<'m4_delivery_package', CurrentDelivery>(
      'm4_delivery_package', 'current', { pathParams: { id }, signal },
    ));
  }

  async signCurrentDelivery(id: string, selection: CurrentDownload): Promise<ApiEnvelope<CurrentDownloadReceipt>> {
    return unwrapOk(await this.sdk.invoke<'m4_delivery_package', CurrentDownloadReceipt>(
      'm4_delivery_package', 'sign_current', { pathParams: { id }, body: { ...selection, ttlSecs: 180 } },
    ));
  }

  async signDeliveryPackageDownload(
    id: string,
    ttlSecs = 180,
  ): Promise<ApiEnvelope<DeliveryPackageSignDownloadResponse>> {
    const res = await this.sdk.invoke<'m4_delivery_package', DeliveryPackageSignDownloadResponse>(
      'm4_delivery_package',
      'sign_download',
      {
        pathParams: { id },
        body: { ttlSecs },
      },
    );
    return unwrapOk(res);
  }

  async issueDeliveryPackage(
    input: IssuePackageInput,
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<IssuePackageResponse>> {
    const body: Record<string, unknown> = {};
    if (input.batchId !== undefined) body.batchId = input.batchId;
    if (input.outputRecordIds && input.outputRecordIds.length > 0) {
      body.outputRecordIds = input.outputRecordIds;
    }
    if (input.customerName !== undefined) body.customerName = input.customerName;
    if (input.targetDate !== undefined) body.targetDate = input.targetDate;
    if (input.namingRule !== undefined) body.namingRule = input.namingRule;

    const res = await this.sdk.invoke<'m4_delivery_package', IssuePackageResponse>(
      'm4_delivery_package',
      'issue_package',
      {
        body,
        idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
      },
    );
    return unwrapOk(res);
  }

  async registerDeliveryRejection(
    id: string,
    input: RegisterRejectionInput,
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<RegisterRejectionResponse>> {
    const body: Record<string, unknown> = {
      baseRev: input.baseRev,
      reason: input.reason,
      ...(input.physicalBoardIds && input.physicalBoardIds.length > 0
        ? { physicalBoardIds: input.physicalBoardIds }
        : {}),
      ...(input.outputRecordIds && input.outputRecordIds.length > 0
        ? { outputRecordIds: input.outputRecordIds }
        : {}),
      ...(input.feedbackDate ? { feedbackDate: input.feedbackDate } : {}),
      ...(input.feedbackKind ? { feedbackKind: input.feedbackKind } : {}),
      ...(input.reviewOf ? { reviewOf: input.reviewOf } : {}),
      ...(input.replacementPackageId ? { replacementPackageId: input.replacementPackageId } : {}),
      ...(input.requeueRejectedBoards !== undefined
        ? { requeueRejectedBoards: input.requeueRejectedBoards }
        : {}),
    };

    const res = await this.sdk.invoke<'m4_delivery_package', RegisterRejectionResponse>(
      'm4_delivery_package',
      'register_rejection',
      {
        pathParams: { id },
        body,
        idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
      },
    );
    return unwrapOk(res);
  }

  async reissueDeliveryReplacement(
    id: string,
    input: ReissueReplacementInput,
    idempotencyKey?: string,
  ): Promise<ApiEnvelope<ReissueReplacementResponse>> {
    const body: Record<string, unknown> = {
      baseRev: input.baseRev,
      ...(input.replacementBatchId ? { replacementBatchId: input.replacementBatchId } : {}),
      ...(input.replacementOutputRecordIds !== undefined
        ? { replacementOutputRecordIds: input.replacementOutputRecordIds }
        : {}),
      ...(input.customerName ? { customerName: input.customerName } : {}),
      ...(input.targetDate ? { targetDate: input.targetDate } : {}),
    };

    const res = await this.sdk.invoke<'m4_delivery_package', ReissueReplacementResponse>(
      'm4_delivery_package',
      'reissue_replacement',
      {
        pathParams: { id },
        body,
        idempotencyKey: idempotencyKey ?? this.generateIdempotencyKey(),
      },
    );
    return unwrapOk(res);
  }
}

export function parseFieldScopeAndKey(path: string): { scope: 'stop' | 'line' | 'route_stop'; fieldKey: string } {
  const raw = path.trim();
  const trimmed = raw.startsWith('data.') ? raw.slice('data.'.length) : raw;
  const seg = trimmed.split('.').pop()?.trim() ?? trimmed;
  if (trimmed.includes('.physicalStop.')) {
    return { scope: 'stop', fieldKey: seg };
  }
  if (
    trimmed.startsWith('routeStop.') ||
    trimmed.startsWith('visit.') ||
    trimmed.startsWith('routes[].stops[].') ||
    trimmed.startsWith('route.stops[].') ||
    trimmed.startsWith('stops[].') ||
    trimmed.includes('.routeStops.') ||
    trimmed.includes('.stops[].')
  ) {
    return { scope: 'route_stop', fieldKey: seg };
  }
  if (
    trimmed.startsWith('line.') ||
    trimmed.startsWith('route.') ||
    trimmed.startsWith('routes[].') ||
    trimmed.startsWith('routes.')
  ) {
    return { scope: 'line', fieldKey: seg };
  }
  return { scope: 'stop', fieldKey: seg };
}

function buildFieldChangeRequestBody(
  input: FieldChangePreviewInput | FieldChangeApplyInput,
): Record<string, unknown> {
  if ('scope' in input && 'fieldKey' in input && 'changeType' in input) {
    const out: Record<string, unknown> = {
      scope: input.scope,
      fieldKey: input.fieldKey,
      changeType: input.changeType,
    };
    if (input.customFieldId) out.customFieldId = input.customFieldId;
    if (input.newFieldKey !== undefined) out.newFieldKey = input.newFieldKey;
    if (input.newDataType !== undefined) out.newDataType = input.newDataType;
    if (input.newCodeTableCategory !== undefined) {
      out.newCodeTableCategory = input.newCodeTableCategory;
    }
    if (input.newAllowedCodes !== undefined) out.newAllowedCodes = input.newAllowedCodes;
    if (input.newRequired !== undefined) out.newRequired = input.newRequired;
    if (input.expectedPreviewDigest !== undefined) {
      out.expectedPreviewDigest = input.expectedPreviewDigest;
    }
    if (input.migrateData !== undefined) out.migrateData = input.migrateData;
    return out;
  }

  const first = input.changes[0];
  const parsed = parseFieldScopeAndKey(first?.path ?? '');
  const nextParsed = first?.nextPath ? parseFieldScopeAndKey(first.nextPath) : null;
  const changeType =
    first?.action === 'tighten_constraints'
      ? first.nextRequired
        ? 'add_required'
        : 'tighten_enum'
      : (first?.action ?? 'rename');
  const mappedType =
    first?.nextType === 'string'
      ? 'text'
      : first?.nextType === 'integer'
        ? 'number'
        : first?.nextType;

  return {
    schemaId: input.schemaId,
    ...(input.schemaUrn ? { schemaUrn: input.schemaUrn } : {}),
    changes: input.changes,
    ...('reviewToken' in input && input.reviewToken
      ? { reviewToken: input.reviewToken, expectedPreviewDigest: input.reviewToken }
      : {}),
    ...('baseRev' in input && input.baseRev !== undefined ? { baseRev: input.baseRev } : {}),
    scope: parsed.scope,
    fieldKey: parsed.fieldKey,
    changeType,
    ...(nextParsed ? { newFieldKey: nextParsed.fieldKey } : {}),
    ...(mappedType ? { newDataType: mappedType } : {}),
    ...(first?.nextEnumCodes ? { newAllowedCodes: first.nextEnumCodes } : {}),
    ...(first?.nextRequired !== undefined ? { newRequired: first.nextRequired } : {}),
  };
}

function normalizeFieldChangePreviewResult(
  raw: FieldChangePreviewResult,
): FieldChangePreviewResult {
  const valueCounts = raw.valueCounts;
  const liveDistinctCount =
    raw.liveDistinctCount ?? valueCounts?.live?.distinctValueCount ?? 0;
  const workspaceCounts =
    raw.workspaceCounts ??
    (valueCounts?.workspaces ?? []).map(ws => ({
      workspaceId: ws.workspaceId,
      workspaceName: ws.workspaceName,
      distinctRecordCount: ws.recordCount,
      recordCount: ws.recordCount,
      distinctValueCount: ws.distinctValueCount,
    }));
  const totalDistinctCount =
    raw.totalDistinctCount ?? valueCounts?.totalDistinctChangedValueCount ?? liveDistinctCount;

  const normalizeRef = (ref: FieldChangeTemplateRef): FieldChangeTemplateRef => {
    const uses = Array.isArray(ref.uses) ? ref.uses : [];
    const firstUse = uses[0];
    const useLabels = uses
      .map(u => (typeof u?.label === 'string' ? u.label.trim() : ''))
      .filter(Boolean);
    const derivedNodePath =
      typeof firstUse?.nodePath === 'string'
        ? firstUse.nodePath
        : typeof firstUse?.nodeId === 'string' && firstUse.nodeId.trim()
          ? `/nodes/${firstUse.nodeId.trim()}`
          : '/nodes/root';
    return {
      ...ref,
      nodePath: ref.nodePath ?? derivedNodePath,
      useLabels: ref.useLabels ?? (useLabels.length > 0 ? useLabels : undefined),
      expression:
        ref.expression ??
        (typeof firstUse?.expression === 'string' ? firstUse.expression : undefined),
    };
  };

  return {
    ...raw,
    schemaId: raw.schemaId ?? '',
    schemaUrn: raw.schemaUrn ?? '',
    schemaSlug: raw.schemaSlug ?? raw.scope ?? '',
    hasBreakingChanges: raw.hasBreakingChanges ?? raw.isBreaking ?? false,
    reviewToken: raw.reviewToken ?? raw.previewDigest,
    affectedTemplates: (raw.affectedTemplates ?? []).map(normalizeRef),
    affectedParentTemplates: (raw.affectedParentTemplates ?? []).map(normalizeRef),
    liveDistinctCount,
    workspaceCounts,
    totalDistinctCount,
    frozenSnapshotCount: raw.frozenSnapshotCount ?? 0,
    diagnostics: raw.diagnostics ?? [],
    changes: raw.changes ?? [],
  };
}

function normalizeFieldChangeApplyResult(
  raw: FieldChangeApplyResult,
): FieldChangeApplyResult {
  return {
    ...raw,
    publishedSchema: raw.publishedSchema ?? raw.publishedSchemas?.[0],
    appliedCount:
      raw.appliedCount ??
      ((raw.migratedLiveCount ?? 0) + (raw.migratedWorkspaceDeltaCount ?? 0)),
  };
}

// Bind this tab to the network revision that supplied its first M1 view.
// A stale write is surfaced to the operator. Never replay it against a new source.
export function masterFetch(send: typeof fetch): typeof fetch {
  let pinned: Promise<Headers> | undefined;
  const pin = async () => {
    const result = await send('/api/v2/master/binding', { credentials: 'include', cache: 'no-store' });
    if (!result.ok) throw new Error('无法确认线网绑定，请重新登录后刷新页面');
    const { data } = await result.json();
    if (!Number.isSafeInteger(data?.bindingRevision) || data.bindingRevision < 1) {
      throw new Error('线网绑定修订无效');
    }
    return new Headers({ 'X-BB-Binding-Revision': String(data.bindingRevision) });
  };
  return async (input, init) => {
    const path = new URL(input instanceof Request ? input.url : String(input), location.origin);
    if (path.origin !== location.origin || !/^\/api\/v2\/(master|stops|lines|patterns|route-patterns|workspaces|data-io|schemas|landmarks|metro|transit)(\/|$)/.test(path.pathname)) {
      return send(input, init);
    }
    pinned ??= pin().catch(error => { pinned = undefined; throw error; });
    const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
    headers.set('X-BB-Application','mdp');
    (await pinned).forEach((value, key) => headers.set(key, value));
    return send(input, { ...init, headers });
  };
}

export const defaultApiClient = new ConsoleApiClient({ fetchImpl: masterFetch(globalThis.fetch.bind(globalThis)) });

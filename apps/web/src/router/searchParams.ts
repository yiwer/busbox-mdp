import { normalizeLocale, type AppLocale } from '../i18n/locale';

export type MasterDataSectionKey =
  | 'regions'
  | 'landmarks'
  | 'metro'
  | 'code-tables'
  | 'custom-fields'
  | 'companies';

export type StatusFilter = 'all' | 'enabled' | 'disabled';
export type ScopeFilter = 'all' | 'stop' | 'line' | 'route_stop';

export interface RootSearchParams {
  track: string;
  lang: AppLocale;
}

export interface MasterDataSearchParams extends RootSearchParams {
  section: MasterDataSectionKey;
  q: string;
  status: StatusFilter;
  category: string;
  scope: ScopeFilter;
  cityId: string;
  districtId: string;
}

const VALID_SECTIONS = new Set<MasterDataSectionKey>([
  'regions',
  'landmarks',
  'metro',
  'code-tables',
  'custom-fields',
  'companies',
]);

export function parseRootSearch(search: Record<string, unknown>): RootSearchParams {
  let rawTrack: string | undefined;
  for (const key of ['track', 'workspaceId', 'workspace_id']) {
    if (!(key in search)) continue;
    const value = search[key];
    if (typeof value !== 'string' || !value || value.trim() !== value ||
        (key !== 'track' && value === 'live') || (rawTrack !== undefined && value !== rawTrack)) {
      throw new Error('Invalid or conflicting editing track');
    }
    rawTrack = value;
  }
  return {
    track: rawTrack || 'live',
    lang: normalizeLocale(search.lang),
  };
}

export function parseMasterDataSearch(search: Record<string, unknown>): MasterDataSearchParams {
  const root = parseRootSearch(search);
  const rawSection = typeof search.section === 'string' ? search.section.trim() : '';
  const section: MasterDataSectionKey = VALID_SECTIONS.has(rawSection as MasterDataSectionKey)
    ? (rawSection as MasterDataSectionKey)
    : 'regions';

  const rawStatus = typeof search.status === 'string' ? search.status.trim() : '';
  const status: StatusFilter =
    rawStatus === 'enabled' || rawStatus === 'disabled' ? rawStatus : 'all';

  const rawScope = typeof search.scope === 'string' ? search.scope.trim() : '';
  const scope: ScopeFilter =
    rawScope === 'stop' || rawScope === 'line' || rawScope === 'route_stop' ? rawScope : 'all';

  return {
    ...root,
    section,
    q: typeof search.q === 'string' ? search.q : '',
    status,
    category: typeof search.category === 'string' ? search.category : '',
    scope,
    cityId: typeof search.cityId === 'string' ? search.cityId : '',
    districtId: typeof search.districtId === 'string' ? search.districtId : '',
  };
}

// ── Stops Management & Standalone Stop Editor Search Params ──────────────

export type StopsViewMode = 'map' | 'table';
export type StopStatusFilter = 'all' | 'active' | 'disabled';

export interface StopsSearchParams extends RootSearchParams {
  view: StopsViewMode;
  q: string;
  cityIds: string;
  districtIds: string;
  streetIds: string;
  status: StopStatusFilter;
  roadCodes: string;
  platformTypeCodes: string;
  directions: string;
  r13: string;
  page: number;
  cursor: string;
  viewport: boolean;
  selectedId: string;
}

export interface StopEditorSearchParams extends RootSearchParams {
  returnSearch: string;
}

export const DEFAULT_STOPS_SEARCH: StopsSearchParams = {
  track: 'live',
  lang: 'zh-CN',
  view: 'map',
  q: '',
  cityIds: '',
  districtIds: '',
  streetIds: '',
  status: 'all',
  roadCodes: '',
  platformTypeCodes: '',
  directions: '',
  r13: '',
  page: 1,
  cursor: '',
  viewport: false,
  selectedId: '',
};

/**
 * Safely converts a URL search param value into string, explicitly preserving numeric `0` as `"0"`.
 */
function rawSearchToString(raw: unknown): string {
  if (typeof raw === 'string') return raw;
  if (typeof raw === 'number' && Number.isFinite(raw)) return String(raw);
  return '';
}

export function splitCsvParam(raw: string): string[] {
  if (raw.length === 0) return [];
  return raw
    .split(',')
    .map(part => part.trim())
    .filter(part => part.length > 0);
}

export function joinCsvParam(values: readonly string[]): string {
  const unique: string[] = [];
  for (const val of values) {
    const trimmed = val.trim();
    if (trimmed.length > 0 && !unique.includes(trimmed)) {
      unique.push(trimmed);
    }
  }
  return unique.join(',');
}

const VALID_R13_FILTERS = new Set([
  '',
  'any',
  'R13_MISSING_EN_NAME',
  'R13_MISSING_COORD',
  'R13_MISSING_REGION',
]);

export function parseStopsSearch(search: Record<string, unknown>): StopsSearchParams {
  const root = parseRootSearch(search);
  const rawView = rawSearchToString(search.view).trim();
  const view: StopsViewMode = rawView === 'table' ? 'table' : 'map';

  const rawStatus = rawSearchToString(search.status).trim();
  const status: StopStatusFilter =
    rawStatus === 'active' || rawStatus === 'disabled' ? rawStatus : 'all';

  const rawR13 = rawSearchToString(search.r13).trim();
  const r13 = VALID_R13_FILTERS.has(rawR13) ? rawR13 : '';

  const rawPage = Number(rawSearchToString(search.page));
  const page = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1;

  const rawViewport = rawSearchToString(search.viewport).trim().toLowerCase();
  const viewport =
    search.viewport === true || rawViewport === '1' || rawViewport === 'true';

  return {
    ...root,
    view,
    q: rawSearchToString(search.q),
    cityIds: joinCsvParam(splitCsvParam(rawSearchToString(search.cityIds))),
    districtIds: joinCsvParam(splitCsvParam(rawSearchToString(search.districtIds))),
    streetIds: joinCsvParam(splitCsvParam(rawSearchToString(search.streetIds))),
    status,
    roadCodes: joinCsvParam(splitCsvParam(rawSearchToString(search.roadCodes))),
    platformTypeCodes: joinCsvParam(splitCsvParam(rawSearchToString(search.platformTypeCodes))),
    directions: joinCsvParam(splitCsvParam(rawSearchToString(search.directions))),
    r13,
    page,
    cursor: rawSearchToString(search.cursor).trim(),
    viewport,
    selectedId: rawSearchToString(search.selectedId).trim(),
  };
}

export function parseStopEditorSearch(search: Record<string, unknown>): StopEditorSearchParams {
  const root = parseRootSearch(search);
  return {
    ...root,
    returnSearch: rawSearchToString(search.returnSearch),
  };
}

export function serializeStopsReturnSearch(search: StopsSearchParams): string {
  const params = new URLSearchParams();
  if (search.track !== 'live') params.set('track', search.track);
  if (search.lang !== 'zh-CN') params.set('lang', search.lang);
  if (search.view !== 'map') params.set('view', search.view);
  if (search.q) params.set('q', search.q);
  if (search.cityIds) params.set('cityIds', search.cityIds);
  if (search.districtIds) params.set('districtIds', search.districtIds);
  if (search.streetIds) params.set('streetIds', search.streetIds);
  if (search.status !== 'all') params.set('status', search.status);
  if (search.roadCodes) params.set('roadCodes', search.roadCodes);
  if (search.platformTypeCodes) params.set('platformTypeCodes', search.platformTypeCodes);
  if (search.directions.length > 0) params.set('directions', search.directions);
  if (search.r13) params.set('r13', search.r13);
  if (search.page > 1) params.set('page', String(search.page));
  if (search.cursor) params.set('cursor', search.cursor);
  if (search.viewport) params.set('viewport', 'true');
  if (search.selectedId) params.set('selectedId', search.selectedId);
  return params.toString();
}

export function deserializeStopsReturnSearch(
  encoded: string,
  fallback: RootSearchParams,
): StopsSearchParams {
  if (!encoded) {
    return {
      ...DEFAULT_STOPS_SEARCH,
      track: fallback.track,
      lang: fallback.lang,
    };
  }
  const params = new URLSearchParams(encoded);
  const raw: Record<string, unknown> = {
    track: fallback.track,
    lang: fallback.lang,
  };
  for (const [k, v] of params.entries()) {
    raw[k] = v;
  }
  return parseStopsSearch(raw);
}

// ── Lines & RoutePatterns Dual-View & Standalone Editor Search Params ────

export type LinesViewMode = 'map' | 'table';
export type LineStatusFilter = 'all' | 'running' | 'suspended';

export interface LinesSearchParams extends RootSearchParams {
  view: LinesViewMode;
  q: string;
  cityIds: string;
  districtIds: string;
  streetIds: string;
  companyIds: string;
  lineTypeCodes: string;
  fareSystemCodes: string;
  status: LineStatusFilter;
  selectedId: string;
  patternId: string;
}

export interface LineEditorSearchParams extends RootSearchParams {
  patternId: string;
  routeStopId: string;
  returnSearch: string;
}

export const DEFAULT_LINES_SEARCH: LinesSearchParams = {
  track: 'live',
  lang: 'zh-CN',
  view: 'map',
  q: '',
  cityIds: '',
  districtIds: '',
  streetIds: '',
  companyIds: '',
  lineTypeCodes: '',
  fareSystemCodes: '',
  status: 'all',
  selectedId: '',
  patternId: '',
};

export function parseLinesSearch(search: Record<string, unknown>): LinesSearchParams {
  const root = parseRootSearch(search);
  const rawView = rawSearchToString(search.view).trim();
  const view: LinesViewMode = rawView === 'table' ? 'table' : 'map';

  const rawStatus = rawSearchToString(search.status).trim();
  const status: LineStatusFilter =
    rawStatus === 'running' || rawStatus === 'suspended' ? rawStatus : 'all';

  return {
    ...root,
    view,
    q: rawSearchToString(search.q),
    cityIds: joinCsvParam(splitCsvParam(rawSearchToString(search.cityIds))),
    districtIds: joinCsvParam(splitCsvParam(rawSearchToString(search.districtIds))),
    streetIds: joinCsvParam(splitCsvParam(rawSearchToString(search.streetIds))),
    companyIds: joinCsvParam(splitCsvParam(rawSearchToString(search.companyIds))),
    lineTypeCodes: joinCsvParam(splitCsvParam(rawSearchToString(search.lineTypeCodes))),
    fareSystemCodes: joinCsvParam(splitCsvParam(rawSearchToString(search.fareSystemCodes))),
    status,
    selectedId: rawSearchToString(search.selectedId).trim(),
    patternId: rawSearchToString(search.patternId).trim(),
  };
}

export function parseLineEditorSearch(search: Record<string, unknown>): LineEditorSearchParams {
  const root = parseRootSearch(search);
  return {
    ...root,
    patternId: rawSearchToString(search.patternId).trim(),
    routeStopId: rawSearchToString(search.routeStopId).trim(),
    returnSearch: rawSearchToString(search.returnSearch),
  };
}

export function serializeLinesReturnSearch(search: LinesSearchParams): string {
  const params = new URLSearchParams();
  if (search.track !== 'live') params.set('track', search.track);
  if (search.lang !== 'zh-CN') params.set('lang', search.lang);
  if (search.view !== 'map') params.set('view', search.view);
  if (search.q) params.set('q', search.q);
  if (search.cityIds) params.set('cityIds', search.cityIds);
  if (search.districtIds) params.set('districtIds', search.districtIds);
  if (search.streetIds) params.set('streetIds', search.streetIds);
  if (search.companyIds) params.set('companyIds', search.companyIds);
  if (search.lineTypeCodes) params.set('lineTypeCodes', search.lineTypeCodes);
  if (search.fareSystemCodes) params.set('fareSystemCodes', search.fareSystemCodes);
  if (search.status !== 'all') params.set('status', search.status);
  if (search.selectedId) params.set('selectedId', search.selectedId);
  if (search.patternId) params.set('patternId', search.patternId);
  return params.toString();
}

export function deserializeLinesReturnSearch(
  encoded: string,
  fallback: RootSearchParams,
): LinesSearchParams {
  if (!encoded) {
    return {
      ...DEFAULT_LINES_SEARCH,
      track: fallback.track,
      lang: fallback.lang,
    };
  }
  const params = new URLSearchParams(encoded);
  const raw: Record<string, unknown> = {
    track: fallback.track,
    lang: fallback.lang,
  };
  for (const [k, v] of params.entries()) {
    raw[k] = v;
  }
  return parseLinesSearch(raw);
}

// ── Change Workspaces Workbench Search Params ────────────────────────────

export type WorkspaceInspectorTab = 'diff' | 'conflicts' | 'impact';

export interface WorkspacesSearchParams extends RootSearchParams {
  selectedId: string;
  tab: WorkspaceInspectorTab;
}

export const DEFAULT_WORKSPACES_SEARCH: WorkspacesSearchParams = {
  track: 'live',
  lang: 'zh-CN',
  selectedId: '',
  tab: 'diff',
};

export function parseWorkspacesSearch(
  search: Record<string, unknown>,
): WorkspacesSearchParams {
  const root = parseRootSearch(search);
  const rawTab = rawSearchToString(search.tab).trim();
  const tab: WorkspaceInspectorTab =
    rawTab === 'conflicts' || rawTab === 'impact' ? rawTab : 'diff';
  return {
    ...root,
    selectedId: rawSearchToString(search.selectedId).trim(),
    tab,
  };
}

// ── M3 Templates, Schemas, Design Tokens, CAS Resources & Studio Search Params ─

export type M3TemplatesViewMode = 'cards' | 'table';
export type M3TemplatesArchivedFilter = 'active' | 'archived' | 'all';

export interface TemplatesSearchParams extends RootSearchParams {
  kind: string;
  q: string;
  view: M3TemplatesViewMode;
  widthMm: string;
  heightMm: string;
  archived: M3TemplatesArchivedFilter;
}

export const DEFAULT_TEMPLATES_SEARCH: TemplatesSearchParams = {
  track: 'live',
  lang: 'zh-CN',
  kind: 'all',
  q: '',
  view: 'cards',
  widthMm: '',
  heightMm: '',
  archived: 'active',
};

export function parseTemplatesSearch(search: Record<string, unknown>): TemplatesSearchParams {
  const root = parseRootSearch(search);
  const rawView = rawSearchToString(search.view).trim();
  const rawArchived = rawSearchToString(search.archived).trim();
  const archived: M3TemplatesArchivedFilter =
    rawArchived === 'archived' || rawArchived === 'all' ? rawArchived : 'active';
  return {
    ...root,
    kind: rawSearchToString(search.kind).trim() || 'all',
    q: rawSearchToString(search.q),
    view: rawView === 'table' ? 'table' : 'cards',
    widthMm: rawSearchToString(search.widthMm).trim(),
    heightMm: rawSearchToString(search.heightMm).trim(),
    archived,
  };
}

export type SchemasTabKey = 'fields' | 'drift' | 'json';
export type SchemasKindFilter = 'all' | 'builtin' | 'custom';

export interface SchemasSearchParams extends RootSearchParams {
  selectedId: string;
  q: string;
  kind: SchemasKindFilter;
  tab: SchemasTabKey;
  recheck: boolean;
}

export const DEFAULT_SCHEMAS_SEARCH: SchemasSearchParams = {
  track: 'live',
  lang: 'zh-CN',
  selectedId: '',
  q: '',
  kind: 'all',
  tab: 'fields',
  recheck: false,
};

export function parseSchemasSearch(search: Record<string, unknown>): SchemasSearchParams {
  const root = parseRootSearch(search);
  const rawKind = rawSearchToString(search.kind).trim();
  const kind: SchemasKindFilter =
    rawKind === 'builtin' || rawKind === 'custom' ? rawKind : 'all';
  const rawTab = rawSearchToString(search.tab).trim();
  const tab: SchemasTabKey =
    rawTab === 'drift' || rawTab === 'json' ? rawTab : 'fields';
  const rawRecheck = rawSearchToString(search.recheck).trim().toLowerCase();
  const recheck = search.recheck === true || rawRecheck === '1' || rawRecheck === 'true';
  return {
    ...root,
    selectedId: rawSearchToString(search.selectedId).trim(),
    q: rawSearchToString(search.q),
    kind,
    tab,
    recheck,
  };
}

export type TokensViewMode = 'workbench' | 'matrix' | 'json';

export interface TokensSearchParams extends RootSearchParams {
  selectedId: string;
  theme: string;
  view: TokensViewMode;
}

export const DEFAULT_TOKENS_SEARCH: TokensSearchParams = {
  track: 'live',
  lang: 'zh-CN',
  selectedId: '',
  theme: '',
  view: 'workbench',
};

export function parseTokensSearch(search: Record<string, unknown>): TokensSearchParams {
  const root = parseRootSearch(search);
  const rawView = rawSearchToString(search.view).trim();
  const view: TokensViewMode =
    rawView === 'matrix' || rawView === 'json' ? rawView : 'workbench';
  return {
    ...root,
    selectedId: rawSearchToString(search.selectedId).trim(),
    theme: rawSearchToString(search.theme).trim(),
    view,
  };
}

export type ResourcesTabKey = 'image' | 'font' | 'pin_icon';

export interface ResourcesSearchParams extends RootSearchParams {
  tab: ResourcesTabKey;
  q: string;
  tags: string;
  group: string;
}

export const DEFAULT_RESOURCES_SEARCH: ResourcesSearchParams = {
  track: 'live',
  lang: 'zh-CN',
  tab: 'image',
  q: '',
  tags: '',
  group: '',
};

export function parseResourcesSearch(search: Record<string, unknown>): ResourcesSearchParams {
  const root = parseRootSearch(search);
  const rawTab = rawSearchToString(search.tab).trim();
  const tab: ResourcesTabKey =
    rawTab === 'font' || rawTab === 'pin_icon' ? rawTab : 'image';
  return {
    ...root,
    tab,
    q: rawSearchToString(search.q),
    tags: joinCsvParam(splitCsvParam(rawSearchToString(search.tags))),
    group: rawSearchToString(search.group).trim(),
  };
}

export interface StudioSearchParams extends RootSearchParams {
  fieldPath: string;
  nodePath: string;
  returnTo: string;
}

export function parseStudioSearch(search: Record<string, unknown>): StudioSearchParams {
  const root = parseRootSearch(search);
  return {
    ...root,
    fieldPath: rawSearchToString(search.fieldPath).trim(),
    nodePath: rawSearchToString(search.nodePath).trim(),
    returnTo: rawSearchToString(search.returnTo).trim(),
  };
}

// ── Phase 3: Overview, M2 Shelves & Sign Layout, M4 Production & Delivery, M7 Settings & Audit ──

export type OverviewSearchParams = RootSearchParams;

export const DEFAULT_OVERVIEW_SEARCH: OverviewSearchParams = {
  track: 'live',
  lang: 'zh-CN',
};

export function parseOverviewSearch(search: Record<string, unknown>): OverviewSearchParams {
  return parseRootSearch(search);
}

export type ShelfSpecStatusFilter = 'all' | 'active' | 'disabled';

export interface ShelvesSearchParams extends RootSearchParams {
  q: string;
  shelfType: string;
  boardKind: string;
  status: ShelfSpecStatusFilter;
  selectedId: string;
}

export const DEFAULT_SHELVES_SEARCH: ShelvesSearchParams = {
  track: 'live',
  lang: 'zh-CN',
  q: '',
  shelfType: '',
  boardKind: '',
  status: 'all',
  selectedId: '',
};

export function parseShelvesSearch(search: Record<string, unknown>): ShelvesSearchParams {
  const root = parseRootSearch(search);
  const rawStatus = rawSearchToString(search.status).trim();
  const status: ShelfSpecStatusFilter =
    rawStatus === 'active' || rawStatus === 'disabled' ? rawStatus : 'all';
  return {
    ...root,
    q: rawSearchToString(search.q),
    shelfType: rawSearchToString(search.shelfType).trim(),
    boardKind: rawSearchToString(search.boardKind).trim(),
    status,
    selectedId: rawSearchToString(search.selectedId).trim(),
  };
}

export interface ShelfSpecEditorSearchParams extends RootSearchParams {
  copyFrom: string;
  returnSearch: string;
}

export function parseShelfSpecEditorSearch(
  search: Record<string, unknown>,
): ShelfSpecEditorSearchParams {
  const root = parseRootSearch(search);
  return {
    ...root,
    copyFrom: rawSearchToString(search.copyFrom).trim(),
    returnSearch: rawSearchToString(search.returnSearch),
  };
}

export type SignsStatusFilter =
  | 'all'
  | 'configured'
  | 'unconfigured'
  | 'over_capacity'
  | 'unplaced'
  | 'suspended'
  | 'no_physical_shelf'
  | 'missing_template';

export interface SignsSearchParams extends RootSearchParams {
  q: string;
  cityIds: string;
  districtIds: string;
  streetIds: string;
  status: SignsStatusFilter;
  selectedStopId: string;
  page: number;
  cursor: string;
}

export const DEFAULT_SIGNS_SEARCH: SignsSearchParams = {
  track: 'live',
  lang: 'zh-CN',
  q: '',
  cityIds: '',
  districtIds: '',
  streetIds: '',
  status: 'all',
  selectedStopId: '',
  page: 1,
  cursor: '',
};

const VALID_SIGNS_STATUS = new Set<SignsStatusFilter>([
  'all',
  'configured',
  'unconfigured',
  'over_capacity',
  'unplaced',
  'suspended',
  'no_physical_shelf',
  'missing_template',
]);

export function parseSignsSearch(search: Record<string, unknown>): SignsSearchParams {
  const root = parseRootSearch(search);
  const rawStatus = rawSearchToString(search.status).trim();
  const status: SignsStatusFilter = VALID_SIGNS_STATUS.has(rawStatus as SignsStatusFilter)
    ? (rawStatus as SignsStatusFilter)
    : 'all';
  const rawPage = Number(rawSearchToString(search.page));
  const page = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1;
  return {
    ...root,
    q: rawSearchToString(search.q),
    cityIds: joinCsvParam(splitCsvParam(rawSearchToString(search.cityIds))),
    districtIds: joinCsvParam(splitCsvParam(rawSearchToString(search.districtIds))),
    streetIds: joinCsvParam(splitCsvParam(rawSearchToString(search.streetIds))),
    status,
    selectedStopId: rawSearchToString(search.selectedStopId).trim(),
    page,
    cursor: rawSearchToString(search.cursor).trim(),
  };
}

export interface SignLayoutSearchParams extends RootSearchParams {
  shelfId: string;
  boardId: string;
  returnSearch: string;
}

export function parseSignLayoutSearch(search: Record<string, unknown>): SignLayoutSearchParams {
  const root = parseRootSearch(search);
  return {
    ...root,
    shelfId: rawSearchToString(search.shelfId).trim(),
    boardId: rawSearchToString(search.boardId).trim(),
    returnSearch: rawSearchToString(search.returnSearch),
  };
}

export type ProductionQueueViewMode = 'boards' | 'stops' | 'stop' | 'line';

export interface ProductionQueueSearchParams extends RootSearchParams {
  view: ProductionQueueViewMode;
  q: string;
  changeSource: string;
  templateUpgrade: boolean;
  cityIds: string;
  districtIds: string;
  streetIds: string;
  lineIds: string;
  targetVersionId: string;
  status: string;
  selectedBoardId: string;
}

export const DEFAULT_PRODUCTION_QUEUE_SEARCH: ProductionQueueSearchParams = {
  track: 'live',
  lang: 'zh-CN',
  view: 'boards',
  q: '',
  changeSource: '',
  templateUpgrade: false,
  cityIds: '',
  districtIds: '',
  streetIds: '',
  lineIds: '',
  targetVersionId: '',
  status: 'all',
  selectedBoardId: '',
};

export function parseProductionQueueSearch(
  search: Record<string, unknown>,
): ProductionQueueSearchParams {
  const root = parseRootSearch(search);
  const rawView = rawSearchToString(search.view).trim();
  const view: ProductionQueueViewMode =
    rawView === 'stops' || rawView === 'stop' || rawView === 'line' ? rawView : 'boards';
  const rawUpgrade = rawSearchToString(search.templateUpgrade).trim().toLowerCase();
  const templateUpgrade =
    search.templateUpgrade === true || rawUpgrade === '1' || rawUpgrade === 'true';
  return {
    ...root,
    view,
    q: rawSearchToString(search.q),
    changeSource: rawSearchToString(search.changeSource).trim(),
    templateUpgrade,
    cityIds: joinCsvParam(splitCsvParam(rawSearchToString(search.cityIds))),
    districtIds: joinCsvParam(splitCsvParam(rawSearchToString(search.districtIds))),
    streetIds: joinCsvParam(splitCsvParam(rawSearchToString(search.streetIds))),
    lineIds: joinCsvParam(splitCsvParam(rawSearchToString(search.lineIds))),
    targetVersionId: rawSearchToString(search.targetVersionId).trim(),
    status: rawSearchToString(search.status).trim() || 'all',
    selectedBoardId: rawSearchToString(search.selectedBoardId).trim(),
  };
}

export type BatchArchiveScope = 'active' | 'archived' | 'all';

export interface BatchesSearchParams extends RootSearchParams {
  q: string;
  status: string;
  archiveScope: BatchArchiveScope;
  page: number;
  cursor: string;
}

export const DEFAULT_BATCHES_SEARCH: BatchesSearchParams = {
  track: 'live',
  lang: 'zh-CN',
  q: '',
  status: 'all',
  archiveScope: 'active',
  page: 1,
  cursor: '',
};

export function parseBatchesSearch(search: Record<string, unknown>): BatchesSearchParams {
  const root = parseRootSearch(search);
  const rawArchive = rawSearchToString(search.archiveScope).trim();
  const archiveScope: BatchArchiveScope =
    rawArchive === 'archived' || rawArchive === 'all' ? rawArchive : 'active';
  const rawPage = Number(rawSearchToString(search.page));
  const page = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1;
  return {
    ...root,
    q: rawSearchToString(search.q),
    status: rawSearchToString(search.status).trim() || 'all',
    archiveScope,
    page,
    cursor: rawSearchToString(search.cursor).trim(),
  };
}

export type BatchDetailTabKey = 'items' | 'preflight' | 'outputs' | 'deliveries' | 'snapshot';

export interface BatchDetailSearchParams extends RootSearchParams {
  tab: BatchDetailTabKey;
  itemStatus: string;
  q: string;
  returnSearch: string;
}

export const DEFAULT_BATCH_DETAIL_SEARCH: BatchDetailSearchParams = {
  track: 'live',
  lang: 'zh-CN',
  tab: 'items',
  itemStatus: 'all',
  q: '',
  returnSearch: '',
};

export function parseBatchDetailSearch(search: Record<string, unknown>): BatchDetailSearchParams {
  const root = parseRootSearch(search);
  const rawTab = rawSearchToString(search.tab).trim();
  const tab: BatchDetailTabKey =
    rawTab === 'preflight' ||
    rawTab === 'outputs' ||
    rawTab === 'deliveries' ||
    rawTab === 'snapshot'
      ? rawTab
      : 'items';
  return {
    ...root,
    tab,
    itemStatus: rawSearchToString(search.itemStatus).trim() || 'all',
    q: rawSearchToString(search.q),
    returnSearch: rawSearchToString(search.returnSearch),
  };
}

export type DeliveriesTabKey = 'outputs' | 'packages';

export interface DeliveriesSearchParams extends RootSearchParams {
  tab: DeliveriesTabKey;
  format: string;
  q: string;
  batchId: string;
  batchNo: string;
  templateId: string;
  templateVersion: string;
  sha256: string;
  stopId: string;
  pageSize: number;
  status: string;
  page: number;
  cursor: string;
}

export const DEFAULT_DELIVERIES_SEARCH: DeliveriesSearchParams = {
  track: 'live',
  lang: 'zh-CN',
  tab: 'outputs',
  format: 'all',
  q: '',
  batchId: '',
  batchNo: '',
  templateId: '',
  templateVersion: '',
  sha256: '',
  stopId: '',
  pageSize: 25,
  status: 'all',
  page: 1,
  cursor: '',
};

export function parseDeliveriesSearch(search: Record<string, unknown>): DeliveriesSearchParams {
  const root = parseRootSearch(search);
  const rawTab = rawSearchToString(search.tab).trim();
  const tab: DeliveriesTabKey = rawTab === 'packages' ? 'packages' : 'outputs';
  const size = Number(rawSearchToString(search.pageSize));
  const rawPage = Number(rawSearchToString(search.page));
  const page = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1;
  return {
    ...root,
    tab,
    format: rawSearchToString(search.format).trim() || 'all',
    q: rawSearchToString(search.q),
    batchId: rawSearchToString(search.batchId).trim(),
    batchNo: rawSearchToString(search.batchNo).trim(),
    templateId: rawSearchToString(search.templateId).trim(),
    templateVersion: rawSearchToString(search.templateVersion).trim(),
    sha256: rawSearchToString(search.sha256).trim(),
    stopId: rawSearchToString(search.stopId).trim(),
    pageSize: Number.isInteger(size) && size >= 1 && size <= 100 ? size : 25,
    status: rawSearchToString(search.status).trim() || 'all',
    page,
    cursor: rawSearchToString(search.cursor).trim(),
  };
}

export type SettingsSectionKey =
  | 'general'
  | 'identity'
  | 'roles'
  | 'permissions'
  | 'entitlements'
  | 'agents'
  | 'retired';

export interface SettingsSearchParams extends RootSearchParams {
  section: SettingsSectionKey;
}

export const DEFAULT_SETTINGS_SEARCH: SettingsSearchParams = {
  track: 'live',
  lang: 'zh-CN',
  section: 'general',
};

const VALID_SETTINGS_SECTIONS = new Set<SettingsSectionKey>([
  'general',
  'identity',
  'roles',
  'permissions',
  'entitlements',
  'agents',
  'retired',
]);

export function parseSettingsSearch(search: Record<string, unknown>): SettingsSearchParams {
  const root = parseRootSearch(search);
  const rawSection = rawSearchToString(search.section).trim();
  const section: SettingsSectionKey = VALID_SETTINGS_SECTIONS.has(rawSection as SettingsSectionKey)
    ? (rawSection as SettingsSectionKey)
    : 'general';
  return {
    ...root,
    section,
  };
}

export type AuditActorTypeFilter = 'all' | 'human' | 'agent' | 'system';
export type AuditRiskLevelFilter = '' | 'L0' | 'L1' | 'L2';
export type AuditTrackKindFilter = '' | 'live' | 'workspace' | 'global';

export interface AuditLogsSearchParams extends RootSearchParams {
  q: string;
  module: string;
  opName: string;
  action: string;
  riskLevel: AuditRiskLevelFilter;
  highRiskOnly: boolean;
  trackKind: AuditTrackKindFilter;
  actorType: AuditActorTypeFilter;
  actorSub: string;
  actSub: string;
  from: string;
  to: string;
  requestId: string;
  traceId: string;
  targetId: string;
  page: number;
  cursor: string;
}

export const DEFAULT_AUDIT_LOGS_SEARCH: AuditLogsSearchParams = {
  track: 'live',
  lang: 'zh-CN',
  q: '',
  module: '',
  opName: '',
  action: '',
  riskLevel: '',
  highRiskOnly: false,
  trackKind: '',
  actorType: 'all',
  actorSub: '',
  actSub: '',
  from: '',
  to: '',
  requestId: '',
  traceId: '',
  targetId: '',
  page: 1,
  cursor: '',
};

export function parseAuditLogsSearch(search: Record<string, unknown>): AuditLogsSearchParams {
  const root = parseRootSearch(search);
  const rawActor = rawSearchToString(search.actorType).trim();
  const actorType: AuditActorTypeFilter =
    rawActor === 'human' || rawActor === 'agent' || rawActor === 'system' ? rawActor : 'all';
  const rawRisk = rawSearchToString(search.riskLevel).trim().toUpperCase();
  const riskLevel: AuditRiskLevelFilter =
    rawRisk === 'L0' || rawRisk === 'L1' || rawRisk === 'L2' ? rawRisk : '';
  const rawTrackKind = rawSearchToString(search.trackKind).trim().toLowerCase();
  const trackKind: AuditTrackKindFilter =
    rawTrackKind === 'live' || rawTrackKind === 'workspace' || rawTrackKind === 'global'
      ? rawTrackKind
      : '';
  const rawHighRisk = rawSearchToString(search.highRiskOnly).trim().toLowerCase();
  const highRiskOnly =
    search.highRiskOnly === true || rawHighRisk === '1' || rawHighRisk === 'true';
  const rawPage = Number(rawSearchToString(search.page));
  const page = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1;
  return {
    ...root,
    q: rawSearchToString(search.q),
    module: rawSearchToString(search.module).trim(),
    opName: rawSearchToString(search.opName).trim(),
    action: rawSearchToString(search.action).trim(),
    riskLevel,
    highRiskOnly,
    trackKind,
    actorType,
    actorSub: rawSearchToString(search.actorSub).trim(),
    actSub: rawSearchToString(search.actSub).trim(),
    from: rawSearchToString(search.from).trim(),
    to: rawSearchToString(search.to).trim(),
    requestId: rawSearchToString(search.requestId).trim(),
    traceId: rawSearchToString(search.traceId).trim(),
    targetId: rawSearchToString(search.targetId).trim(),
    page,
    cursor: rawSearchToString(search.cursor).trim(),
  };
}

// ── Phase 4: Busbox Agent (/assistant) & Agent Governance (/agent-governance) ─

export interface AssistantSearchParams extends RootSearchParams {
  sessionId: string;
}

export const DEFAULT_ASSISTANT_SEARCH: AssistantSearchParams = {
  track: 'live',
  lang: 'zh-CN',
  sessionId: '',
};

export function parseAssistantSearch(search: Record<string, unknown>): AssistantSearchParams {
  const root = parseRootSearch(search);
  return {
    ...root,
    sessionId: rawSearchToString(search.sessionId).trim(),
  };
}

export type AgentGovernanceSectionKey =
  | 'approvals'
  | 'mcp-server'
  | 'policy'
  | 'tools'
  | 'evals';

export interface AgentGovernanceSearchParams extends RootSearchParams {
  section: AgentGovernanceSectionKey;
  approvalId: string;
  status: string;
  toolset: string;
}

export const DEFAULT_AGENT_GOVERNANCE_SEARCH: AgentGovernanceSearchParams = {
  track: 'live',
  lang: 'zh-CN',
  section: 'approvals',
  approvalId: '',
  status: 'pending',
  toolset: '',
};

const VALID_AGENT_GOVERNANCE_SECTIONS = new Set<AgentGovernanceSectionKey>([
  'approvals',
  'mcp-server',
  'policy',
  'tools',
  'evals',
]);

export function parseAgentGovernanceSearch(
  search: Record<string, unknown>,
): AgentGovernanceSearchParams {
  const root = parseRootSearch(search);
  const rawSection = rawSearchToString(search.section).trim();
  const normalizedSection = rawSection === 'external-mcp' ? 'mcp-server' : rawSection;
  const section: AgentGovernanceSectionKey = VALID_AGENT_GOVERNANCE_SECTIONS.has(
    normalizedSection as AgentGovernanceSectionKey,
  )
    ? (normalizedSection as AgentGovernanceSectionKey)
    : 'approvals';
  return {
    ...root,
    section,
    approvalId: rawSearchToString(search.approvalId).trim(),
    status: rawSearchToString(search.status).trim() || 'pending',
    toolset: rawSearchToString(search.toolset).trim(),
  };
}

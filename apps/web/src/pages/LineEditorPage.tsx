import { StopPicker } from '../components/NetworkPicker';
import { NetworkRules } from '../components/NetworkRules';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { Divider } from '@astryxdesign/core/Divider';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Grid } from '@astryxdesign/core/Grid';
import { Icon } from '@astryxdesign/core/Icon';
import { IconButton } from '@astryxdesign/core/IconButton';
import {
  HStack,
  Layout,
  LayoutContent,
  LayoutHeader,
  LayoutPanel,
  StackItem,
  VStack,
} from '@astryxdesign/core/Layout';
import { List, ListItem } from '@astryxdesign/core/List';
import { ResizeHandle, useResizable } from '@astryxdesign/core/Resizable';
import { Section } from '@astryxdesign/core/Section';
import { Selector } from '@astryxdesign/core/Selector';
import { Tab, TabList } from '@astryxdesign/core/TabList';
import { Table, pixel, proportional } from '@astryxdesign/core/Table';
import { Heading, Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Token } from '@astryxdesign/core/Token';
import {
  AdjustmentsHorizontalIcon,
  ArrowDownIcon,
  ArrowDownTrayIcon,
  ArrowLeftIcon,
  ArrowUpIcon,
  ArrowsRightLeftIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ClipboardDocumentIcon,
  ClipboardDocumentListIcon,
  DocumentDuplicateIcon,
  PauseCircleIcon,
  PlayCircleIcon,
  PlusIcon,
  TrashIcon,
} from '@heroicons/react/24/outline';
import { useApiClient, useSession } from '../api/ApiContext';
import { formatApiProblemMessage, type FormattedProblem } from '../api/errors';
import type {
  BusCompanyRecord,
  CapacityRecalculationReport,
  CodeTableEntry,
  CustomFieldDefRecord,
  GenerateReversePreviewResult,
  LineDetailItem,
  OperatingStatus,
  PatternDetailView,
  ReverseSyncPreviewResult,
  RouteStopDetailView,
  RouteStopInputPayload,
  StopRecord,
  DisplayRules,
} from '../api/types';
import { CopySegmentDialog } from '../components/CopySegmentDialog';
import { FormField } from '../components/FormField';
import { GenerateReverseDialog } from '../components/GenerateReverseDialog';
import { PasteStopsDialog } from '../components/PasteStopsDialog';
import { PatternColorDot } from '../components/PatternColorDot';
import { ReverseSyncDialog } from '../components/ReverseSyncDialog';
import { RoutePolylineMap } from '../components/RoutePolylineMap';
import { useDataExport } from '../components/useDataExport';
import {
  arbitrateSingleBindLandmarks,
  buildExtraPropertiesDiffPatch,
  copyTextToClipboard,
  evaluateDraftPatternR13,
  formatPatternStopsForCopy,
  formatRouteStopExtraSummary,
  parseDepartureTimesText,
  resolveLinePatternColors,
  validateDepartureTimesInput,
  validateStructuredFareDraft,
  type CopyOutFormat,
} from '../domain/lineHelpers';
import { formatStopDirectionLabel } from '../domain/stopHelpers';
import {
  buildCodeTableOptions,
  getMonolingualLabel,
  type AppLocale,
} from '../i18n/locale';
import { invalidateFromDataChanged } from '../state/invalidation';
import { businessQueryKey, targetIdToTrack } from '../state/queryKeys';
import { useUiStore } from '../state/uiStore';

interface LineProfileDraft {
  name: string;
  enName: string;
  lineNumber: string;
  companyId: string;
  lineTypeCode: string;
  ticketTypeCode: string;
  fareSystemCode: string;
  fareMinText: string;
  fareMaxText: string;
  fareNoteZh: string;
  fareNoteEn: string;
  extraProperties: Record<string, unknown>;
}

interface PatternAttrsDraft {
  id: string;
  isNew: boolean;
  name: string;
  directionKindCode: string;
  patternTypeCode: string;
  isPrimary: boolean;
  pairedPatternId: string;
  serviceDaysNote: string;
  serviceTypeCode: string;
  serviceTime: string;
  interval: string;
  departureTimesText: string;
  startStopLabel: string;
  endStopLabel: string;
  sortOrder: number;
  rev: number;
}

interface RouteStopTableRow extends Record<string, unknown> {
  id: string;
  index: number;
  stop: RouteStopDetailView;
}

function parseOptionalNumber(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : Number.NaN;
}

function buildInitialLineDraft(
  existing: LineDetailItem | null,
  defaultCompanyId: string,
): LineProfileDraft {
  if (existing) {
    return {
      name: existing.name,
      enName: existing.labels['en-US'] ?? '',
      lineNumber: existing.lineNumber,
      companyId: existing.companyId ?? '',
      lineTypeCode: existing.lineTypeCode ?? '',
      ticketTypeCode: existing.ticketTypeCode || 'unattended',
      fareSystemCode: existing.fareSystemCode || 'flat',
      fareMinText: existing.fareMin !== null && existing.fareMin !== undefined ? String(existing.fareMin) : '',
      fareMaxText: existing.fareMax !== null && existing.fareMax !== undefined ? String(existing.fareMax) : '',
      fareNoteZh: existing.fareNote['zh-CN'] ?? '',
      fareNoteEn: existing.fareNote['en-US'] ?? '',
      extraProperties: { ...existing.extraProperties },
    };
  }
  return {
    name: '',
    enName: '',
    lineNumber: '',
    companyId: defaultCompanyId,
    lineTypeCode: 'trunk',
    ticketTypeCode: 'unattended',
    fareSystemCode: 'flat',
    fareMinText: '2',
    fareMaxText: '',
    fareNoteZh: '',
    fareNoteEn: '',
    extraProperties: {},
  };
}

function patternToDraft(pat: PatternDetailView): PatternAttrsDraft {
  return {
    id: pat.id,
    isNew: false,
    name: pat.name,
    directionKindCode: pat.directionKindCode,
    patternTypeCode: pat.patternTypeCode,
    isPrimary: pat.isPrimary,
    pairedPatternId: pat.pairedPatternId ?? '',
    serviceDaysNote: pat.serviceDaysNote ?? '',
    serviceTypeCode: pat.serviceTypeCode || 'interval',
    serviceTime: pat.serviceTime ?? '',
    interval: pat.interval ?? '',
    departureTimesText: pat.departureTimes.join(', '),
    startStopLabel: pat.startStopLabel ?? '',
    endStopLabel: pat.endStopLabel ?? '',
    sortOrder: pat.sortOrder,
    rev: pat.rev,
  };
}

function formatCapacityRecalcNotice(
  report: CapacityRecalculationReport,
  locale: AppLocale,
): { status: 'warning' | 'info'; title: string; description: string } {
  const isEn = locale === 'en-US';
  if (report.overCapacityBoardCount > 0) {
    const names = report.boards
      .filter(b => b.isOverCapacity)
      .slice(0, 4)
      .map(b => `${b.stopName} #${b.boardNum} (${b.runningPlacementCount}/${b.capacitySlots})`)
      .join(isEn ? ', ' : '、');
    return {
      status: 'warning',
      title: isEn
        ? `Resumed with ${report.overCapacityBoardCount} over-capacity board(s) — M4 batch lock blocked`
        : `已恢复运营，${report.overCapacityBoardCount} 块站牌超容待整治（阻断制版锁批）`,
      description: isEn
        ? `Operational status preserved; remediate in M2: ${names}`
        : `已保留恢复运营事实，请前往 M2 整治超容牌面：${names}`,
    };
  }
  return {
    status: 'info',
    title: isEn
      ? `Resumed — ${report.affectedBoardCount} affected board(s) within capacity`
      : `已恢复运营，已复算 ${report.affectedBoardCount} 块受影响站牌容量`,
    description: '',
  };
}

export interface LineEditorPageProps {
  locale: AppLocale;
  track: string;
  lineId?: string;
  initialPatternId?: string;
  initialRouteStopId?: string;
  onReturnToLines: () => void;
  onCreatedNavigateEdit: (newLineId: string) => void;
}

export function LineEditorPage(props: LineEditorPageProps) {
  const { session } = useSession();
  // Selection, draft stops and pending copy/sync dialogs all belong to the same track.
  const editorKey = JSON.stringify([session.tenantId, session.sub, props.track, props.lineId]);
  return (
    <NetworkRules source="m1_line" locale={props.locale}>
      {rules => <LineEditorPageContent key={editorKey} {...props} rules={rules} />}
    </NetworkRules>
  );
}

function LineEditorPageContent({
  rules,
  locale,
  track,
  lineId,
  initialPatternId,
  initialRouteStopId,
  onReturnToLines,
  onCreatedNavigateEdit,
}: Parameters<typeof LineEditorPage>[0] & { rules: DisplayRules['m1_line'] }) {
  const isEn = locale === 'en-US';
  const isEdit = Boolean(lineId);
  const api = useApiClient();
  const queryClient = useQueryClient();
  const { session } = useSession();
  const themeMode = useUiStore(s => s.themeMode);

  const trackRef = useMemo(() => targetIdToTrack(track), [track]);
  const canWrite = session.permissions.includes('busbox.line.write');

  const splitContainerRef = useRef<HTMLDivElement>(null);
  const leftPanelResize = useResizable({
    defaultSize: 640,
    minSize: 420,
    maxSize: 960,
    containerRef: splitContainerRef,
  });

  // Reference metadata queries

  const companiesQuery = useQuery<BusCompanyRecord[]>({
    queryKey: businessQueryKey(session.tenantId, { kind: 'live' }, 'bus_companies', {
      scope: 'all',
    }),
    queryFn: async ({ signal }) => (await api.listCompanies({}, signal)).data.items,
    staleTime: 60_000,
    retry: false,
  });

  const codeTablesQuery = useQuery<CodeTableEntry[]>({
    queryKey: businessQueryKey(session.tenantId, { kind: 'live' }, 'code_tables', {
      scope: 'all',
    }),
    queryFn: async ({ signal }) => (await api.listCodeTables({}, signal)).data.items,
    staleTime: 60_000,
    retry: false,
  });

  const lineCustomFieldsQuery = useQuery<CustomFieldDefRecord[]>({
    queryKey: businessQueryKey(session.tenantId, { kind: 'live' }, 'custom_fields', {
      scope: 'line',
      includeDisabled: false,
    }),
    queryFn: async ({ signal }) => {
      const res = await api.listCustomFields({ scope: 'line', includeDisabled: false }, signal);
      return res.data.items.filter(f => f.enabled && f.state === 'active');
    },
    staleTime: 60_000,
    retry: false,
  });

  const routeStopCustomFieldsQuery = useQuery<CustomFieldDefRecord[]>({
    queryKey: businessQueryKey(session.tenantId, { kind: 'live' }, 'custom_fields', {
      scope: 'route_stop',
      includeDisabled: false,
    }),
    queryFn: async ({ signal }) => {
      const res = await api.listCustomFields({ scope: 'route_stop', includeDisabled: false }, signal);
      return res.data.items.filter(f => f.enabled && f.state === 'active');
    },
    staleTime: 60_000,
    retry: false,
  });

  const lineDetailQuery = useQuery<LineDetailItem>({
    queryKey: businessQueryKey(session.tenantId, trackRef, 'lines', {
      kind: 'detail',
      lineId: lineId ?? '',
    }),
    queryFn: async ({ signal }) => (await api.getLineDetail(lineId!, trackRef, signal)).data.item,
    enabled: isEdit,
    retry: false,
  });

  const { directionMode, sameRouteSingleBind } = rules;
  const companies = useMemo(() => companiesQuery.data ?? [], [companiesQuery.data]);
  const codeTables = useMemo(() => codeTablesQuery.data ?? [], [codeTablesQuery.data]);
  const lineCustomFields = useMemo(
    () => lineCustomFieldsQuery.data ?? [],
    [lineCustomFieldsQuery.data],
  );
  const routeStopCustomFields = useMemo(
    () => routeStopCustomFieldsQuery.data ?? [],
    [routeStopCustomFieldsQuery.data],
  );
  const existingLine = lineDetailQuery.data ?? null;
  const isLineSuspended = existingLine?.status === 'suspended';
  const isReadOnly = !canWrite || isLineSuspended;

  const [activeTab, setActiveTab] = useState<'profile' | 'patterns'>(
    initialPatternId ? 'patterns' : 'profile',
  );
  const [lineDraft, setLineDraft] = useState<LineProfileDraft>(() =>
    buildInitialLineDraft(null, ''),
  );
  const [initialLineExtra, setInitialLineExtra] = useState<Record<string, unknown>>({});
  const hydratedLineKeyRef = useRef<string>('');

  // Pattern selection & draft state
  const [selectedPatternId, setSelectedPatternId] = useState<string>(initialPatternId ?? '');
  const [patternDraft, setPatternDraft] = useState<PatternAttrsDraft | null>(null);
  const [pendingDeletePattern, setPendingDeletePattern] = useState<PatternDetailView | null>(null);
  const [selectedRouteStopId, setSelectedRouteStopId] = useState<string | undefined>(
    initialRouteStopId || undefined,
  );
  const [focusRequest, setFocusRequest] = useState<{ routeStopId: string; seq: number } | null>(null);
  const [stopToAdd, setStopToAdd] = useState<StopRecord | null>(null);
  const [syncToPaired, setSyncToPaired] = useState(false);
  const [insertAfterPosition, setInsertAfterPosition] = useState<string>('end');
  const [reverseSyncDialogState, setReverseSyncDialogState] = useState<{
    preview: ReverseSyncPreviewResult;
    pendingInsert: { insertAfterSeq: number; stops: RouteStopInputPayload[] };
  } | null>(null);
  const [generateReversePreviewState, setGenerateReversePreviewState] =
    useState<GenerateReversePreviewResult | null>(null);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [copySegmentOpen, setCopySegmentOpen] = useState(false);
  const [editingExtraRow, setEditingExtraRow] = useState<{
    stop: RouteStopDetailView;
    draft: Record<string, unknown>;
  } | null>(null);

  // Draft initial stops for `/lines/new` creation
  const [newLinePatternName, setNewLinePatternName] = useState<string>('常规上行');
  const [newLineDirectionKind, setNewLineDirectionKind] = useState<string>('up');
  const [newLineStops, setNewLineStops] = useState<RouteStopDetailView[]>([]);

  // Feedback banners
  const [formError, setFormError] = useState<FormattedProblem | null>(null);
  const [inlineNotice, setInlineNotice] = useState<{
    status: 'info' | 'warning';
    title: string;
    description?: string;
  } | null>(null);

  const patternExport = useDataExport({
    locale,
    onSuccess: result => {
      setFormError(null);
      setInlineNotice({
        status: 'info',
        title: isEn
          ? `Pattern stops exported: ${result.fileName} (${result.rowCount} rows)`
          : `走向停靠站 CSV 已导出：${result.fileName}（共 ${result.rowCount} 行）`,
        description: isEn
          ? `Presigned CAS download triggered (expires in ${result.expiresInSecs}s).`
          : `已触发临时签名链接下载（有效期 ${result.expiresInSecs} 秒）。`,
      });
    },
    onError: problem => {
      setFormError(problem);
    },
  });

  // Sync loaded line into draft when lineId/rev changes
  useEffect(() => {
    if (!isEdit) {
      if (hydratedLineKeyRef.current !== 'new') {
        hydratedLineKeyRef.current = 'new';
        setLineDraft(buildInitialLineDraft(null, companies[0]?.id ?? ''));
        setInitialLineExtra({});
      }
      return;
    }
    if (!existingLine) return;
    const key = `${existingLine.id}:${existingLine.rev}`;
    if (hydratedLineKeyRef.current !== key) {
      hydratedLineKeyRef.current = key;
      setLineDraft(buildInitialLineDraft(existingLine, companies[0]?.id ?? ''));
      setInitialLineExtra({ ...existingLine.extraProperties });
    }
  }, [isEdit, existingLine, companies]);

  const serverPatterns = useMemo(
    () => existingLine?.patterns ?? [],
    [existingLine?.patterns],
  );

  // Resolve active pattern
  const activeServerPattern = useMemo(() => {
    if (!isEdit || serverPatterns.length === 0) return null;
    if (selectedPatternId) {
      const hit = serverPatterns.find(p => p.id === selectedPatternId);
      if (hit) return hit;
    }
    return serverPatterns.find(p => p.isPrimary) ?? serverPatterns[0];
  }, [isEdit, serverPatterns, selectedPatternId]);

  const hydratedPatKeyRef = useRef<string>('');
  useEffect(() => {
    if (!activeServerPattern) return;
    if (patternDraft?.isNew) return;
    const key = `${activeServerPattern.id}:${activeServerPattern.rev}`;
    if (hydratedPatKeyRef.current !== key) {
      hydratedPatKeyRef.current = key;
      setSelectedPatternId(activeServerPattern.id);
      setPatternDraft(patternToDraft(activeServerPattern));
    }
  }, [activeServerPattern, patternDraft?.isNew]);

  // Code table monolingual options (zero raw code leak!)
  const companyOptions = useMemo(
    () => [
      { value: '', label: isEn ? 'Unassigned' : '未指定公司' },
      ...companies.map(c => ({
        value: c.id,
        label: getMonolingualLabel(c.labels, locale, c.name),
      })),
    ],
    [companies, locale, isEn],
  );
  const lineTypeOptions = useMemo(
    () => [
      { value: '', label: isEn ? 'Unspecified' : '未指定' },
      ...buildCodeTableOptions(
        codeTables.filter(c => c.category === 'line_type'),
        locale,
        { preserveCode: lineDraft.lineTypeCode || null },
      ),
    ],
    [codeTables, locale, isEn, lineDraft.lineTypeCode],
  );
  const ticketTypeOptions = useMemo(
    () =>
      buildCodeTableOptions(
        codeTables.filter(c => c.category === 'ticket_type'),
        locale,
        { preserveCode: lineDraft.ticketTypeCode || null },
      ),
    [codeTables, locale, lineDraft.ticketTypeCode],
  );
  const fareSystemOptions = useMemo(
    () =>
      buildCodeTableOptions(
        codeTables.filter(c => c.category === 'fare_system'),
        locale,
        { preserveCode: lineDraft.fareSystemCode || null },
      ),
    [codeTables, locale, lineDraft.fareSystemCode],
  );
  const directionKindOptions = useMemo(
    () =>
      buildCodeTableOptions(
        codeTables.filter(c => c.category === 'direction_kind'),
        locale,
        { preserveCode: patternDraft?.directionKindCode ?? null },
      ),
    [codeTables, locale, patternDraft?.directionKindCode],
  );
  const patternTypeOptions = useMemo(
    () =>
      buildCodeTableOptions(
        codeTables.filter(c => c.category === 'pattern_type'),
        locale,
        { preserveCode: patternDraft?.patternTypeCode ?? null },
      ),
    [codeTables, locale, patternDraft?.patternTypeCode],
  );
  const serviceTypeOptions = useMemo(
    () =>
      buildCodeTableOptions(
        codeTables.filter(c => c.category === 'service_type'),
        locale,
        { preserveCode: patternDraft?.serviceTypeCode ?? null },
      ),
    [codeTables, locale, patternDraft?.serviceTypeCode],
  );

  // Pair candidate options for current pattern (same line, not self, not paired to a 3rd pattern)
  const pairCandidateOptions = useMemo(() => {
    const curId = patternDraft?.id ?? '';
    const candidates = serverPatterns.filter(
      p => p.id !== curId && (!p.pairedPatternId || p.pairedPatternId === curId),
    );
    return [
      { value: '', label: isEn ? 'Unpaired' : '不配对' },
      ...candidates.map(p => ({ value: p.id, label: p.name })),
    ];
  }, [serverPatterns, patternDraft?.id, isEn]);

  // ── Mutations ──────────────────────────────────────────────────────────

  const createLineMutation = useMutation({
    mutationFn: async () => {
      const name = lineDraft.name.trim();
      const lineNumber = lineDraft.lineNumber.trim();
      if (!name || !lineNumber) {
        throw new Error(
          isEn
            ? 'Line name and manage code are required.'
            : '线路名称与内部管理编号均为必填项。',
        );
      }
      const fareCheck = validateStructuredFareDraft(
        lineDraft.fareSystemCode,
        parseOptionalNumber(lineDraft.fareMinText),
        parseOptionalNumber(lineDraft.fareMaxText),
        locale,
      );
      if (!fareCheck.ok) {
        throw new Error(fareCheck.error);
      }
      const labels: Record<string, string> = { 'zh-CN': name };
      if (lineDraft.enName.trim()) labels['en-US'] = lineDraft.enName.trim();
      const fareNote: Record<string, string> = {};
      if (lineDraft.fareNoteZh.trim()) fareNote['zh-CN'] = lineDraft.fareNoteZh.trim();
      if (lineDraft.fareNoteEn.trim()) fareNote['en-US'] = lineDraft.fareNoteEn.trim();
      const extraPatch = buildExtraPropertiesDiffPatch(
        lineCustomFields,
        {},
        lineDraft.extraProperties,
      );

      return api.createLine({
        track: trackRef,
        name,
        lineNumber,
        labels,
        companyId: lineDraft.companyId || null,
        lineTypeCode: lineDraft.lineTypeCode || null,
        ticketTypeCode: lineDraft.ticketTypeCode || 'unattended',
        fareSystemCode: lineDraft.fareSystemCode || 'flat',
        fareMin: fareCheck.fareMin,
        fareMax: fareCheck.fareMax,
        fareNote,
        extraProperties: extraPatch,
        patterns: [
          {
            name: newLinePatternName.trim() || (isEn ? 'Outbound' : '常规上行'),
            directionKindCode: newLineDirectionKind || 'up',
            patternTypeCode: 'regular',
            isPrimary: true,
            serviceTypeCode: 'interval',
            stops: newLineStops.map(s => ({ stopId: s.stopId })),
          },
        ],
      });
    },
    onSuccess: async res => {
      setFormError(null);
      await invalidateFromDataChanged(queryClient, session.tenantId, res.meta.dataChanged);
      onCreatedNavigateEdit(res.data.item.id);
    },
    onError: err => {
      setInlineNotice(null);
      setFormError(formatApiProblemMessage(err, locale));
    },
  });

  const updateLineMutation = useMutation({
    mutationFn: async () => {
      if (!existingLine) throw new Error('Missing line');
      const name = lineDraft.name.trim();
      const lineNumber = lineDraft.lineNumber.trim();
      if (!name || !lineNumber) {
        throw new Error(
          isEn
            ? 'Line name and manage code are required.'
            : '线路名称与内部管理编号均为必填项。',
        );
      }
      const fareCheck = validateStructuredFareDraft(
        lineDraft.fareSystemCode,
        parseOptionalNumber(lineDraft.fareMinText),
        parseOptionalNumber(lineDraft.fareMaxText),
        locale,
      );
      if (!fareCheck.ok) {
        throw new Error(fareCheck.error);
      }
      const labels: Record<string, string> = { 'zh-CN': name };
      if (lineDraft.enName.trim()) labels['en-US'] = lineDraft.enName.trim();
      const fareNote: Record<string, string> = {};
      if (lineDraft.fareNoteZh.trim()) fareNote['zh-CN'] = lineDraft.fareNoteZh.trim();
      if (lineDraft.fareNoteEn.trim()) fareNote['en-US'] = lineDraft.fareNoteEn.trim();
      const extraPatch = buildExtraPropertiesDiffPatch(
        lineCustomFields,
        initialLineExtra,
        lineDraft.extraProperties,
      );

      return api.updateLine(existingLine.id, {
        track: trackRef,
        baseRev: existingLine.rev,
        name,
        lineNumber,
        labels,
        companyId: lineDraft.companyId || null,
        lineTypeCode: lineDraft.lineTypeCode || null,
        ticketTypeCode: lineDraft.ticketTypeCode,
        fareSystemCode: lineDraft.fareSystemCode,
        fareMin: fareCheck.fareMin,
        fareMax: fareCheck.fareMax,
        fareNote,
        ...(Object.keys(extraPatch).length > 0 ? { extraProperties: extraPatch } : {}),
      });
    },
    onSuccess: async res => {
      setFormError(null);
      setInlineNotice({
        status: 'info',
        title: isEn ? 'Line profile saved' : '线路基础档案已保存',
      });
      await invalidateFromDataChanged(queryClient, session.tenantId, res.meta.dataChanged);
    },
    onError: err => {
      setInlineNotice(null);
      setFormError(formatApiProblemMessage(err, locale));
    },
  });

  const lineStatusMutation = useMutation({
    mutationFn: async (nextStatus: OperatingStatus) => {
      if (!existingLine) throw new Error('Missing line');
      return api.setLineStatus(existingLine.id, {
        track: trackRef,
        baseRev: existingLine.rev,
        status: nextStatus,
      });
    },
    onSuccess: async res => {
      setFormError(null);
      await invalidateFromDataChanged(queryClient, session.tenantId, res.meta.dataChanged);
      if (res.data.capacityRecalculation?.triggered) {
        setInlineNotice(formatCapacityRecalcNotice(res.data.capacityRecalculation, locale));
      } else {
        setInlineNotice({
          status: 'info',
          title:
            res.data.item.status === 'suspended'
              ? isEn
                ? 'Whole line suspended'
                : '整线已停运'
              : isEn
                ? 'Whole line resumed'
                : '整线已恢复运营',
        });
      }
    },
    onError: err => {
      setInlineNotice(null);
      setFormError(formatApiProblemMessage(err, locale));
    },
  });

  const upsertPatternMutation = useMutation({
    mutationFn: async (draft: PatternAttrsDraft) => {
      if (!existingLine) throw new Error('Missing line');
      const patName = draft.name.trim();
      if (!patName) {
        throw new Error(isEn ? 'Pattern name is required.' : '走向名称不能为空。');
      }
      let departureTimes: string[] = [];
      if (draft.serviceTypeCode === 'scheduled') {
        const parsed = parseDepartureTimesText(draft.departureTimesText);
        const check = validateDepartureTimesInput(parsed, locale);
        if (!check.ok) {
          throw new Error(check.error);
        }
        departureTimes = check.normalized;
      }

      return api.upsertPattern(existingLine.id, draft.id, {
        track: trackRef,
        ...(draft.isNew ? {} : { baseRev: draft.rev }),
        name: patName,
        directionKindCode: draft.directionKindCode,
        patternTypeCode: draft.patternTypeCode,
        isPrimary: draft.isPrimary,
        pairedPatternId: draft.pairedPatternId || null,
        serviceDaysNote: draft.serviceDaysNote.trim() || null,
        serviceTypeCode: draft.serviceTypeCode,
        serviceTime: draft.serviceTime.trim() || null,
        interval: draft.serviceTypeCode === 'interval' ? draft.interval.trim() || null : null,
        departureTimes,
        startStopLabel: draft.startStopLabel.trim() || null,
        endStopLabel: draft.endStopLabel.trim() || null,
        sortOrder: draft.sortOrder,
      });
    },
    onSuccess: async res => {
      setFormError(null);
      const saved = res.data.item;
      hydratedPatKeyRef.current = `${saved.id}:${saved.rev}`;
      setSelectedPatternId(saved.id);
      setPatternDraft(patternToDraft(saved));
      setInlineNotice({
        status: 'info',
        title: isEn ? `Saved pattern "${saved.name}"` : `已保存走向「${saved.name}」`,
      });
      await invalidateFromDataChanged(queryClient, session.tenantId, res.meta.dataChanged);
    },
    onError: err => {
      setInlineNotice(null);
      setFormError(formatApiProblemMessage(err, locale));
    },
  });

  const patternStatusMutation = useMutation({
    mutationFn: async (vars: { pattern: PatternDetailView; nextStatus: OperatingStatus }) => {
      return api.setPatternStatus(vars.pattern.id, {
        track: trackRef,
        baseRev: vars.pattern.rev,
        status: vars.nextStatus,
      });
    },
    onSuccess: async res => {
      setFormError(null);
      await invalidateFromDataChanged(queryClient, session.tenantId, res.meta.dataChanged);
      if (res.data.capacityRecalculation?.triggered) {
        setInlineNotice(formatCapacityRecalcNotice(res.data.capacityRecalculation, locale));
      } else {
        setInlineNotice({
          status: 'info',
          title:
            res.data.item.status === 'suspended'
              ? isEn
                ? `Suspended pattern "${res.data.item.name}"`
                : `已停运走向「${res.data.item.name}」`
              : isEn
                ? `Resumed pattern "${res.data.item.name}"`
                : `已恢复走向「${res.data.item.name}」运营`,
        });
      }
    },
    onError: err => {
      setInlineNotice(null);
      setFormError(formatApiProblemMessage(err, locale));
    },
  });

  const deletePatternMutation = useMutation({
    mutationFn: async (pattern: PatternDetailView) => {
      return api.deletePattern(pattern.id, trackRef, pattern.rev);
    },
    onSuccess: async (res, deleted) => {
      setPendingDeletePattern(null);
      setFormError(null);
      setSelectedPatternId('');
      setPatternDraft(null);
      hydratedPatKeyRef.current = '';
      setInlineNotice({
        status: 'info',
        title: isEn ? `Deleted pattern "${deleted.name}"` : `已删除走向「${deleted.name}」`,
      });
      await invalidateFromDataChanged(queryClient, session.tenantId, res.meta.dataChanged);
    },
    onError: err => {
      setPendingDeletePattern(null);
      setInlineNotice(null);
      setFormError(formatApiProblemMessage(err, locale));
    },
  });

  const reorderPatternsMutation = useMutation({
    mutationFn: async (vars: { a: PatternDetailView; b: PatternDetailView }) => {
      if (!existingLine) throw new Error('Missing line');
      await api.upsertPattern(existingLine.id, vars.a.id, {
        track: trackRef,
        baseRev: vars.a.rev,
        sortOrder: vars.b.sortOrder,
      });
      return api.upsertPattern(existingLine.id, vars.b.id, {
        track: trackRef,
        baseRev: vars.b.rev,
        sortOrder: vars.a.sortOrder,
      });
    },
    onSuccess: async res => {
      setFormError(null);
      await invalidateFromDataChanged(queryClient, session.tenantId, res.meta.dataChanged);
    },
    onError: err => {
      setFormError(formatApiProblemMessage(err, locale));
    },
  });

  const setStopsMutation = useMutation({
    mutationFn: async (vars: {
      pattern: PatternDetailView;
      stops: Array<{ routeStopId?: string | null; stopId: string; extraProperties?: Record<string, unknown> }>;
    }) => {
      return api.setPatternStops(vars.pattern.id, {
        track: trackRef,
        baseRev: vars.pattern.rev,
        stops: vars.stops,
      });
    },
    onSuccess: async res => {
      setFormError(null);
      await invalidateFromDataChanged(queryClient, session.tenantId, res.meta.dataChanged);
    },
    onError: err => {
      setInlineNotice(null);
      setFormError(formatApiProblemMessage(err, locale));
    },
  });

  // Start adding a new pattern tab
  const handleStartNewPattern = () => {
    const newId = api.newEntityId();
    const nextOrder =
      serverPatterns.reduce((max, p) => Math.max(max, p.sortOrder), 0) + 1;
    setSelectedPatternId(newId);
    setPatternDraft({
      id: newId,
      isNew: true,
      name: '',
      directionKindCode: 'up',
      patternTypeCode: 'regular',
      isPrimary: serverPatterns.length === 0,
      pairedPatternId: '',
      serviceDaysNote: '',
      serviceTypeCode: 'interval',
      serviceTime: '06:00-22:00',
      interval: '10分钟',
      departureTimesText: '',
      startStopLabel: '',
      endStopLabel: '',
      sortOrder: nextOrder,
      rev: 0,
    });
  };

  // Current preview pattern for Right Map + R13 + Landmarks panel
  const previewPattern: PatternDetailView | null = useMemo(() => {
    if (isEdit) {
      return activeServerPattern;
    }
    return {
      id: 'new-draft-pat',
      tenantId: session.tenantId,
      lineId: 'new',
      name: newLinePatternName || (isEn ? 'Outbound' : '常规上行'),
      directionKindCode: newLineDirectionKind,
      patternTypeCode: 'regular',
      isPrimary: true,
      pairedPatternId: null,
      serviceDaysNote: null,
      serviceTypeCode: 'interval',
      serviceTime: null,
      interval: null,
      departureTimes: [],
      startStopLabel: null,
      endStopLabel: null,
      status: 'running',
      sortOrder: 1,
      rev: 1,
      createdAt: '',
      updatedAt: '',
      lineName: lineDraft.name || (isEn ? 'New Line' : '新建线路'),
      lineStatus: 'running',
      effectiveStatus: 'running',
      resolvedStartStopLabel: newLineStops[0]?.stopName ?? null,
      resolvedEndStopLabel: newLineStops[newLineStops.length - 1]?.stopName ?? null,
      sameRouteSingleBind,
      stops: newLineStops,
      r13Warnings: [],
    };
  }, [
    isEdit,
    activeServerPattern,
    session.tenantId,
    newLinePatternName,
    newLineDirectionKind,
    lineDraft.name,
    newLineStops,
    sameRouteSingleBind,
    isEn,
  ]);

  const activeStops = previewPattern?.stops ?? [];
  const patternColorMap = useMemo(
    () => resolveLinePatternColors(serverPatterns),
    [serverPatterns],
  );

  // Live R13 alerts + Single-Bind landmarks for the active pattern
  const liveR13Alerts = useMemo(
    () =>
      previewPattern
        ? evaluateDraftPatternR13(
            lineDraft.name || previewPattern.lineName,
            patternDraft?.name || previewPattern.name,
            activeStops,
            directionMode,
            locale,
          )
        : [],
    [previewPattern, lineDraft.name, patternDraft?.name, activeStops, directionMode, locale],
  );

  const singleBindResult = useMemo(
    () => arbitrateSingleBindLandmarks(activeStops, sameRouteSingleBind),
    [activeStops, sameRouteSingleBind],
  );

  const stopRows = useMemo<RouteStopTableRow[]>(
    () => activeStops.map((stop, index) => ({ id: stop.routeStopId, index, stop })),
    [activeStops],
  );

  const reverseSyncPreviewMutation = useMutation({
    mutationFn: async (vars: {
      pattern: PatternDetailView;
      insertAfterSeq: number;
      stops: RouteStopInputPayload[];
    }) => {
      const res = await api.reverseSyncPreview(vars.pattern.id, {
        track: trackRef,
        insertAfterSeq: vars.insertAfterSeq,
        stops: vars.stops,
      });
      return {
        preview: res.data,
        pendingInsert: { insertAfterSeq: vars.insertAfterSeq, stops: vars.stops },
      };
    },
    onSuccess: data => {
      setFormError(null);
      setReverseSyncDialogState(data);
    },
    onError: err => {
      setInlineNotice(null);
      setFormError(formatApiProblemMessage(err, locale));
    },
  });

  const generateReversePreviewMutation = useMutation({
    mutationFn: async (pattern: PatternDetailView) => {
      return (await api.generateReversePreview(pattern.id, trackRef)).data;
    },
    onSuccess: preview => {
      setFormError(null);
      setGenerateReversePreviewState(preview);
    },
    onError: err => {
      setInlineNotice(null);
      setFormError(formatApiProblemMessage(err, locale));
    },
  });

  const addingStop = setStopsMutation.isPending || reverseSyncPreviewMutation.isPending;
  const handleAddStopSimple = (picked: StopRecord | null) => {
    if (!picked || addingStop || isReadOnly) return;
    if (!isEdit) {
      const nextStops: RouteStopDetailView[] = [
        ...newLineStops,
        {
          routeStopId: `tmp-rs-${Date.now()}-${newLineStops.length + 1}`,
          stopId: picked.id,
          stopName: picked.name,
          direction: picked.direction,
          stopStatus: picked.status,
          lng: picked.lng,
          lat: picked.lat,
          seq: newLineStops.length + 1,
          pass: newLineStops.filter(x => x.stopId === picked.id).length + 1,
          extraProperties: {},
          snappedLandmarks: [],
          metroTransfers: [],
        },
      ];
      setNewLineStops(nextStops);
      return;
    }
    if (!activeServerPattern) return;

    if (syncToPaired && activeServerPattern.pairedPatternId) {
      const parsedPos =
        insertAfterPosition === 'end'
          ? activeServerPattern.stops.length
          : Math.max(0, Math.min(activeServerPattern.stops.length, Number(insertAfterPosition) || 0));
      reverseSyncPreviewMutation.mutate({
        pattern: activeServerPattern,
        insertAfterSeq: parsedPos,
        stops: [{ stopId: picked.id }],
      });
      return;
    }

    setStopsMutation.mutate({
      pattern: activeServerPattern,
      stops: [
        ...activeServerPattern.stops.map(s => ({
          routeStopId: s.routeStopId,
          stopId: s.stopId,
        })),
        { stopId: picked.id },
      ],
    });
  };

  const handleMoveStop = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= activeStops.length) return;
    const next = [...activeStops];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    if (!isEdit) {
      setNewLineStops(next.map((s, i) => ({ ...s, seq: i + 1 })));
      return;
    }
    if (!activeServerPattern) return;
    setStopsMutation.mutate({
      pattern: activeServerPattern,
      stops: next.map(s => ({ routeStopId: s.routeStopId, stopId: s.stopId })),
    });
  };

  const handleDeleteStopRow = (index: number) => {
    const next = activeStops.filter((_, i) => i !== index);
    if (!isEdit) {
      setNewLineStops(next.map((s, i) => ({ ...s, seq: i + 1 })));
      return;
    }
    if (!activeServerPattern) return;
    setStopsMutation.mutate({
      pattern: activeServerPattern,
      stops: next.map(s => ({ routeStopId: s.routeStopId, stopId: s.stopId })),
    });
  };

  const handleReverseStopOrder = () => {
    if (activeStops.length < 2) return;
    const reversed = [...activeStops].reverse();
    if (!isEdit) {
      setNewLineStops(reversed.map((s, i) => ({ ...s, seq: i + 1 })));
      return;
    }
    if (!activeServerPattern) return;
    setStopsMutation.mutate({
      pattern: activeServerPattern,
      stops: reversed.map(s => ({ routeStopId: s.routeStopId, stopId: s.stopId })),
    });
  };

  const handleCopyOut = async (format: CopyOutFormat) => {
    const formatted = formatPatternStopsForCopy(
      activeStops,
      format,
      directionMode,
      codeTables,
      locale,
      routeStopCustomFields,
    );
    await copyTextToClipboard(formatted);
    setInlineNotice({
      status: 'info',
      title: isEn
        ? `Copied ${activeStops.length} stop(s) to clipboard`
        : `已复制 ${activeStops.length} 个停靠站至剪贴板`,
    });
  };

  const swapOppositeMutation = useMutation({
    mutationFn: async (vars: { pattern: PatternDetailView; rowIndex: number; stop: RouteStopDetailView }) => {
      const oppRes = await api.getOppositeStop(vars.stop.stopId, trackRef);
      const opp = oppRes.data.opposite;
      if (!opp) {
        throw new Error(
          isEn
            ? `No <=300m opposite stop found for "${vars.stop.stopName}".`
            : `站点「${vars.stop.stopName}」周边 300 米内未找到可用对向站点。`,
        );
      }
      const nextStops = vars.pattern.stops.map((s, idx) =>
        idx === vars.rowIndex
          ? { stopId: opp.stopId }
          : { routeStopId: s.routeStopId, stopId: s.stopId },
      );
      return api.setPatternStops(vars.pattern.id, {
        track: trackRef,
        baseRev: vars.pattern.rev,
        stops: nextStops,
      });
    },
    onSuccess: async res => {
      setFormError(null);
      setInlineNotice({
        status: 'info',
        title: isEn ? 'Swapped to opposite stop' : '已替换为对向站点',
      });
      await invalidateFromDataChanged(queryClient, session.tenantId, res.meta.dataChanged);
    },
    onError: err => {
      setInlineNotice(null);
      setFormError(formatApiProblemMessage(err, locale));
    },
  });

  const saveRouteStopExtraMutation = useMutation({
    mutationFn: async (vars: {
      pattern: PatternDetailView;
      routeStopId: string;
      initialProps: Record<string, unknown>;
      nextProps: Record<string, unknown>;
    }) => {
      const patch = buildExtraPropertiesDiffPatch(
        routeStopCustomFields,
        vars.initialProps,
        vars.nextProps,
      );
      const stopsPayload = vars.pattern.stops.map(s =>
        s.routeStopId === vars.routeStopId
          ? { routeStopId: s.routeStopId, stopId: s.stopId, extraProperties: patch }
          : { routeStopId: s.routeStopId, stopId: s.stopId },
      );
      return api.setPatternStops(vars.pattern.id, {
        track: trackRef,
        baseRev: vars.pattern.rev,
        stops: stopsPayload,
      });
    },
    onSuccess: async res => {
      setEditingExtraRow(null);
      setFormError(null);
      setInlineNotice({
        status: 'info',
        title: isEn ? 'Route stop properties saved' : '路径站扩展属性已保存',
      });
      await invalidateFromDataChanged(queryClient, session.tenantId, res.meta.dataChanged);
    },
    onError: err => {
      setFormError(formatApiProblemMessage(err, locale));
    },
  });

  if (isEdit && lineDetailQuery.isLoading) {
    return (
      <VStack padding={6} width="100%">
        <Text type="body" color="secondary">
          {isEn ? 'Loading line details…' : '正在加载线路档案…'}
        </Text>
      </VStack>
    );
  }

  return (
    <HStack
      ref={splitContainerRef}
      gap={0}
      width="100%"
      height="100%"
      vAlign="stretch"
      wrap="nowrap"
      style={{ minHeight: 0, overflow: 'hidden' }}
    >
      {/* Left Resizable Editor Pane */}
      <LayoutPanel resizable={leftPanelResize} className="bb-line-editor-pane">
        <Layout
          height="fill"
          header={
            <LayoutHeader padding={4} paddingBlockEnd={0}>
              <VStack gap={3} width="100%">
                <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap" width="100%">
                  <HStack gap={2} vAlign="center" wrap="wrap">
                    <Button
                      label={isEn ? 'Back to Lines' : '返回线路列表'}
                      size="sm"
                      variant="ghost"
                      icon={<Icon icon={ArrowLeftIcon} size="sm" />}
                      onClick={onReturnToLines}
                    />
                    <Heading level={3}>
                      {isEdit
                        ? existingLine?.name || lineDraft.name
                        : isEn
                          ? 'New Transit Line'
                          : '新增公交线路'}
                    </Heading>
                    {isEdit && existingLine && (
                      <Token
                        size="sm"
                        color={isLineSuspended ? 'yellow' : 'green'}
                        label={
                          isLineSuspended
                            ? isEn
                              ? 'Suspended'
                              : '已停运'
                            : isEn
                              ? 'Running'
                              : '运营中'
                        }
                      />
                    )}
                  </HStack>

                  <HStack gap={2} vAlign="center" wrap="wrap">
                    {isEdit && existingLine && canWrite && (
                      <Button
                        label={
                          isLineSuspended
                            ? isEn
                              ? 'Resume Whole Line'
                              : '恢复整线运营'
                            : isEn
                              ? 'Suspend Whole Line'
                              : '整线停运'
                        }
                        size="sm"
                        variant={isLineSuspended ? 'primary' : 'secondary'}
                        icon={
                          <Icon
                            icon={isLineSuspended ? PlayCircleIcon : PauseCircleIcon}
                            size="sm"
                          />
                        }
                        isLoading={lineStatusMutation.isPending}
                        onClick={() =>
                          lineStatusMutation.mutate(isLineSuspended ? 'running' : 'suspended')
                        }
                      />
                    )}
                    {canWrite && (
                      <Button
                        label={
                          isEdit
                            ? isEn
                              ? 'Save Line'
                              : '保存线路档案'
                            : isEn
                              ? 'Create Line'
                              : '创建线路'
                        }
                        size="sm"
                        variant="primary"
                        isDisabled={isEdit && isLineSuspended}
                        isLoading={createLineMutation.isPending || updateLineMutation.isPending}
                        onClick={() => {
                          if (isEdit) updateLineMutation.mutate();
                          else createLineMutation.mutate();
                        }}
                      />
                    )}
                  </HStack>
                </HStack>

                <TabList
                  role="tablist"
                  size="sm"
                  hasDivider
                  value={activeTab}
                  onChange={v => setActiveTab(v === 'patterns' ? 'patterns' : 'profile')}
                >
                  <Tab
                    value="profile"
                    label={isEn ? 'Line Profile & Fare' : '基础档案与票价'}
                    panelId="line-panel-profile"
                  />
                  <Tab
                    value="patterns"
                    label={
                      isEdit
                        ? isEn
                          ? `Patterns & Stops (${serverPatterns.length})`
                          : `走向与停靠 (${serverPatterns.length})`
                        : isEn
                          ? 'Initial Pattern & Stops'
                          : '初始走向与停靠'
                    }
                    panelId="line-panel-patterns"
                  />
                </TabList>
              </VStack>
            </LayoutHeader>
          }
          content={
            <LayoutContent padding={4}>
              <VStack gap={4} width="100%">
                {/* Read-only LINE_SUSPENDED guidance banner */}
                {isLineSuspended && (
                  <Banner
                    status="warning"
                    title={
                      isEn
                        ? 'Line is suspended (LINE_SUSPENDED) — editing locked read-only'
                        : '整线已停运（LINE_SUSPENDED）· 常规编辑已锁定为只读态'
                    }
                    description={
                      isEn
                        ? 'Click "Resume Whole Line" above before modifying line profile, route patterns, or stops.'
                        : '整线停运期间禁止修改线路档案、走向属性及停靠站；请先点击上方「恢复整线运营」后再编辑。'
                    }
                  />
                )}

                {formError && (
                  <Banner
                    status="error"
                    title={formError.title}
                    description={
                      formError.referenceItems && formError.referenceItems.length > 0
                        ? `${formError.description} · ${formError.referenceItems.join('；')}`
                        : formError.description
                    }
                    onDismiss={() => setFormError(null)}
                  />
                )}

                {inlineNotice && (
                  <Banner
                    status={inlineNotice.status}
                    title={inlineNotice.title}
                    description={inlineNotice.description}
                    onDismiss={() => setInlineNotice(null)}
                  />
                )}

                {/* ── TAB 1: Line Profile, Structured Fare & Line Custom Fields ── */}
                {activeTab === 'profile' && (
                  <VStack id="line-panel-profile" role="tabpanel" gap={4} width="100%">
                    <Section padding={4} width="100%" className="bb-editor-section-card">
                      <VStack gap={4} width="100%">
                        <Heading level={4}>{isEn ? 'Basic Profile' : '线路基础信息'}</Heading>
                        <Grid columns={{ minWidth: 200, max: 2, repeat: 'fit' }} columnGap={4} rowGap={4}>
                          <FormField label={isEn ? 'Line Name' : '线路名称'} required>
                            <TextInput
                              label={isEn ? 'Line Name' : '线路名称'}
                              isLabelHidden
                              size="sm"
                              width="100%"
                              isDisabled={isReadOnly}
                              placeholder={isEn ? 'e.g. Route 1' : '例如：1路'}
                              value={lineDraft.name}
                              onChange={v => setLineDraft(d => ({ ...d, name: v }))}
                            />
                          </FormField>
                          <FormField label={isEn ? 'Manage Code' : '内部管理编号'} required>
                            <TextInput
                              label={isEn ? 'Manage Code' : '内部管理编号'}
                              isLabelHidden
                              size="sm"
                              width="100%"
                              isDisabled={isReadOnly}
                              placeholder={isEn ? 'e.g. L001' : '例如：L001'}
                              value={lineDraft.lineNumber}
                              onChange={v => setLineDraft(d => ({ ...d, lineNumber: v }))}
                            />
                          </FormField>
                          <FormField label={isEn ? 'English Name' : '英文线路名'}>
                            <TextInput
                              label={isEn ? 'English Name' : '英文线路名'}
                              isLabelHidden
                              size="sm"
                              width="100%"
                              isDisabled={isReadOnly}
                              placeholder="Route 1"
                              value={lineDraft.enName}
                              onChange={v => setLineDraft(d => ({ ...d, enName: v }))}
                            />
                          </FormField>
                          <FormField label={isEn ? 'Bus Company' : '所属公交公司'}>
                            <Selector
                              label={isEn ? 'Bus Company' : '所属公交公司'}
                              isLabelHidden
                              size="sm"
                              width="100%"
                              isDisabled={isReadOnly}
                              value={lineDraft.companyId}
                              onChange={v => setLineDraft(d => ({ ...d, companyId: v }))}
                              options={companyOptions}
                            />
                          </FormField>
                          <FormField label={isEn ? 'Line Type' : '线路类型'}>
                            <Selector
                              label={isEn ? 'Line Type' : '线路类型'}
                              isLabelHidden
                              size="sm"
                              width="100%"
                              isDisabled={isReadOnly}
                              value={lineDraft.lineTypeCode}
                              onChange={v => setLineDraft(d => ({ ...d, lineTypeCode: v }))}
                              options={lineTypeOptions}
                            />
                          </FormField>
                          <FormField label={isEn ? 'Ticketing Mode' : '售票制'} required>
                            <Selector
                              label={isEn ? 'Ticketing Mode' : '售票制'}
                              isLabelHidden
                              size="sm"
                              width="100%"
                              isDisabled={isReadOnly}
                              value={lineDraft.ticketTypeCode}
                              onChange={v => setLineDraft(d => ({ ...d, ticketTypeCode: v }))}
                              options={ticketTypeOptions}
                            />
                          </FormField>
                        </Grid>
                      </VStack>
                    </Section>

                    {/* Structured Fare Form strictly driven by immutable fareSystemCode */}
                    <Section padding={4} width="100%" className="bb-editor-section-card">
                      <VStack gap={4} width="100%">
                        <Heading level={4}>{isEn ? 'Structured Fare' : '结构化票价'}</Heading>
                        <Grid columns={{ minWidth: 200, max: 2, repeat: 'fit' }} columnGap={4} rowGap={4}>
                          <FormField label={isEn ? 'Fare System' : '票制'} required>
                            <Selector
                              label={isEn ? 'Fare System' : '票制'}
                              isLabelHidden
                              size="sm"
                              width="100%"
                              isDisabled={isReadOnly}
                              value={lineDraft.fareSystemCode}
                              onChange={code =>
                                setLineDraft(d => ({
                                  ...d,
                                  fareSystemCode: code,
                                  ...(code === 'free'
                                    ? { fareMinText: '', fareMaxText: '' }
                                    : code === 'flat'
                                      ? { fareMaxText: '' }
                                      : {}),
                                }))
                              }
                              options={fareSystemOptions}
                            />
                          </FormField>

                          {lineDraft.fareSystemCode === 'free' && (
                            <VStack vAlign="center">
                              <Text type="supporting" color="secondary">
                                {isEn
                                  ? 'Free ride — minimum and maximum fares are automatically cleared.'
                                  : '免费乘车票制下，票价金额将自动留空。'}
                              </Text>
                            </VStack>
                          )}

                          {lineDraft.fareSystemCode === 'flat' && (
                            <FormField label={isEn ? 'Flat Fare (CNY)' : '单一票价（元）'} required>
                              <TextInput
                                label={isEn ? 'Flat Fare (CNY)' : '单一票价（元）'}
                                isLabelHidden
                                size="sm"
                                width="100%"
                                inputMode="decimal"
                                isDisabled={isReadOnly}
                                value={lineDraft.fareMinText}
                                onChange={v => setLineDraft(d => ({ ...d, fareMinText: v }))}
                              />
                            </FormField>
                          )}

                          {(lineDraft.fareSystemCode === 'tiered' ||
                            (lineDraft.fareSystemCode !== 'flat' &&
                              lineDraft.fareSystemCode !== 'free')) && (
                            <>
                              <FormField
                                label={
                                  lineDraft.fareSystemCode === 'tiered'
                                    ? isEn
                                      ? 'Minimum Fare (CNY)'
                                      : '起步价（元）'
                                    : isEn
                                      ? 'Minimum Fare (CNY)'
                                      : '最低票价（元）'
                                }
                                required={lineDraft.fareSystemCode === 'tiered'}
                              >
                                <TextInput
                                  label={
                                    lineDraft.fareSystemCode === 'tiered'
                                      ? isEn
                                        ? 'Minimum Fare (CNY)'
                                        : '起步价（元）'
                                      : isEn
                                        ? 'Minimum Fare (CNY)'
                                        : '最低票价（元）'
                                  }
                                  isLabelHidden
                                  size="sm"
                                  width="100%"
                                  inputMode="decimal"
                                  isDisabled={isReadOnly}
                                  value={lineDraft.fareMinText}
                                  onChange={v => setLineDraft(d => ({ ...d, fareMinText: v }))}
                                />
                              </FormField>
                              <FormField
                                label={isEn ? 'Maximum Fare (CNY)' : '最高票价（元）'}
                                required={lineDraft.fareSystemCode === 'tiered'}
                              >
                                <TextInput
                                  label={isEn ? 'Maximum Fare (CNY)' : '最高票价（元）'}
                                  isLabelHidden
                                  size="sm"
                                  width="100%"
                                  inputMode="decimal"
                                  isDisabled={isReadOnly}
                                  value={lineDraft.fareMaxText}
                                  onChange={v => setLineDraft(d => ({ ...d, fareMaxText: v }))}
                                />
                              </FormField>
                            </>
                          )}

                          <FormField label={isEn ? 'Fare Note (zh-CN)' : '票价说明（中文）'}>
                            <TextInput
                              label={isEn ? 'Fare Note (zh-CN)' : '票价说明（中文）'}
                              isLabelHidden
                              size="sm"
                              width="100%"
                              isDisabled={isReadOnly}
                              placeholder={isEn ? 'e.g. IC card discount' : '例如：刷卡享6折'}
                              value={lineDraft.fareNoteZh}
                              onChange={v => setLineDraft(d => ({ ...d, fareNoteZh: v }))}
                            />
                          </FormField>
                          <FormField label={isEn ? 'Fare Note (en-US)' : '票价说明（英文）'}>
                            <TextInput
                              label={isEn ? 'Fare Note (en-US)' : '票价说明（英文）'}
                              isLabelHidden
                              size="sm"
                              width="100%"
                              isDisabled={isReadOnly}
                              placeholder="40% off with IC card"
                              value={lineDraft.fareNoteEn}
                              onChange={v => setLineDraft(d => ({ ...d, fareNoteEn: v }))}
                            />
                          </FormField>
                        </Grid>
                      </VStack>
                    </Section>

                    {/* Line Dynamic Custom Fields (Diff-Patch) */}
                    {lineCustomFields.length > 0 && (
                      <Section padding={4} width="100%" className="bb-editor-section-card">
                        <VStack gap={4} width="100%">
                          <Heading level={4}>
                            {isEn ? 'Line Custom Fields' : '线路扩展属性'}
                          </Heading>
                          <Grid columns={{ minWidth: 200, max: 2, repeat: 'fit' }} columnGap={4} rowGap={4}>
                            {lineCustomFields.map(field => {
                              const label = getMonolingualLabel(field.labels, locale, field.fieldKey);
                              const rawVal = lineDraft.extraProperties[field.fieldKey];
                              const textVal = Array.isArray(rawVal)
                                ? rawVal.join(', ')
                                : rawVal === null || rawVal === undefined
                                  ? ''
                                  : String(rawVal);

                              if (field.dataType === 'select' && field.codeTableCategory) {
                                const opts = [
                                  { value: '', label: isEn ? 'Unset' : '未设置' },
                                  ...buildCodeTableOptions(
                                    codeTables.filter(c => c.category === field.codeTableCategory),
                                    locale,
                                    { preserveCode: typeof rawVal === 'string' ? rawVal : null },
                                  ),
                                ];
                                return (
                                  <FormField key={field.id} label={label}>
                                    <Selector
                                      label={label}
                                      isLabelHidden
                                      size="sm"
                                      width="100%"
                                      isDisabled={isReadOnly}
                                      value={typeof rawVal === 'string' ? rawVal : ''}
                                      onChange={v =>
                                        setLineDraft(d => ({
                                          ...d,
                                          extraProperties: {
                                            ...d.extraProperties,
                                            [field.fieldKey]: v || null,
                                          },
                                        }))
                                      }
                                      options={opts}
                                    />
                                  </FormField>
                                );
                              }

                              return (
                                <FormField key={field.id} label={label}>
                                  <TextInput
                                    label={label}
                                    isLabelHidden
                                    size="sm"
                                    width="100%"
                                    isDisabled={isReadOnly}
                                    inputMode={field.dataType === 'number' ? 'decimal' : 'text'}
                                    value={textVal}
                                    onChange={v =>
                                      setLineDraft(d => ({
                                        ...d,
                                        extraProperties: {
                                          ...d.extraProperties,
                                          [field.fieldKey]:
                                            field.dataType === 'string_list'
                                              ? v
                                                  .split(/[,，]/)
                                                  .map(s => s.trim())
                                                  .filter(Boolean)
                                              : v,
                                        },
                                      }))
                                    }
                                  />
                                </FormField>
                              );
                            })}
                          </Grid>
                        </VStack>
                      </Section>
                    )}
                  </VStack>
                )}

                {/* ── TAB 2: 1..N RoutePatterns & RouteStops ── */}
                {activeTab === 'patterns' && (
                  <VStack id="line-panel-patterns" role="tabpanel" gap={4} width="100%">
                    {!isEdit ? (
                      <Section padding={4} width="100%" className="bb-editor-section-card">
                        <VStack gap={3} width="100%">
                          <Heading level={4}>
                            {isEn ? 'Initial Route Pattern' : '初始运行走向'}
                          </Heading>
                          <Grid columns={{ minWidth: 200, max: 2, repeat: 'fit' }} columnGap={4} rowGap={3}>
                            <FormField label={isEn ? 'Pattern Name' : '走向名称'} required>
                              <TextInput
                                label={isEn ? 'Pattern Name' : '走向名称'}
                                isLabelHidden
                                size="sm"
                                width="100%"
                                value={newLinePatternName}
                                onChange={setNewLinePatternName}
                              />
                            </FormField>
                            <FormField label={isEn ? 'Direction Kind' : '走向形态'} required>
                              <Selector
                                label={isEn ? 'Direction Kind' : '走向形态'}
                                isLabelHidden
                                size="sm"
                                width="100%"
                                value={newLineDirectionKind}
                                onChange={setNewLineDirectionKind}
                                options={directionKindOptions}
                              />
                            </FormField>
                          </Grid>
                        </VStack>
                      </Section>
                    ) : (
                      <>
                        {/* 1..N RoutePattern Tab Strip */}
                        <HStack
                          gap={2}
                          vAlign="center"
                          hAlign="between"
                          wrap="wrap"
                          width="100%"
                          className="bb-pattern-tab-strip"
                        >
                          <HStack gap={1.5} vAlign="center" wrap="wrap">
                            {serverPatterns.map((pat, idx) => {
                              const isCur = !patternDraft?.isNew && activeServerPattern?.id === pat.id;
                              const color = patternColorMap.get(pat.id) ?? 'var(--color-info)';
                              return (
                                <HStack key={pat.id} gap={0.5} vAlign="center">
                                  <Button
                                    size="sm"
                                    variant={isCur ? 'primary' : 'secondary'}
                                    label={`${pat.name}${pat.isPrimary ? (isEn ? ' ★' : ' · 主') : ''}${pat.status === 'suspended' ? (isEn ? ' (Susp)' : ' · 停运') : ''} (${pat.stops.length})`}
                                    icon={<PatternColorDot color={color} active={isCur} />}
                                    onClick={() => {
                                      hydratedPatKeyRef.current = `${pat.id}:${pat.rev}`;
                                      setSelectedPatternId(pat.id);
                                      setPatternDraft(patternToDraft(pat));
                                      setSelectedRouteStopId(undefined);
                                    }}
                                  />
                                  {isCur && !isReadOnly && serverPatterns.length > 1 && (
                                    <>
                                      <IconButton
                                        label={isEn ? 'Move pattern left' : '走向左移'}
                                        size="sm"
                                        variant="ghost"
                                        isDisabled={idx === 0 || reorderPatternsMutation.isPending}
                                        icon={<Icon icon={ChevronLeftIcon} size="sm" />}
                                        onClick={() =>
                                          reorderPatternsMutation.mutate({
                                            a: serverPatterns[idx],
                                            b: serverPatterns[idx - 1],
                                          })
                                        }
                                      />
                                      <IconButton
                                        label={isEn ? 'Move pattern right' : '走向右移'}
                                        size="sm"
                                        variant="ghost"
                                        isDisabled={
                                          idx === serverPatterns.length - 1 ||
                                          reorderPatternsMutation.isPending
                                        }
                                        icon={<Icon icon={ChevronRightIcon} size="sm" />}
                                        onClick={() =>
                                          reorderPatternsMutation.mutate({
                                            a: serverPatterns[idx],
                                            b: serverPatterns[idx + 1],
                                          })
                                        }
                                      />
                                    </>
                                  )}
                                </HStack>
                              );
                            })}
                          </HStack>

                          <HStack gap={1.5} vAlign="center">
                            {canWrite && (
                              <Button
                                label={isEn ? 'Add Pattern' : '新增走向'}
                                size="sm"
                                variant="secondary"
                                isDisabled={isReadOnly}
                                icon={<Icon icon={PlusIcon} size="sm" />}
                                onClick={handleStartNewPattern}
                              />
                            )}
                            {canWrite && activeServerPattern && !patternDraft?.isNew && (
                              <Button
                                label={isEn ? 'Delete Pattern' : '删除走向'}
                                size="sm"
                                variant="ghost"
                                isDisabled={isReadOnly}
                                icon={<Icon icon={TrashIcon} size="sm" />}
                                onClick={() => setPendingDeletePattern(activeServerPattern)}
                              />
                            )}
                          </HStack>
                        </HStack>

                        {/* Active Pattern Metadata Form */}
                        {patternDraft && (
                          <Section padding={4} width="100%" className="bb-editor-section-card">
                            <VStack gap={4} width="100%">
                              <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap" width="100%">
                                <HStack gap={2} vAlign="center">
                                  <Heading level={4}>
                                    {patternDraft.isNew
                                      ? isEn
                                        ? 'New Route Pattern'
                                        : '新建运行走向'
                                      : isEn
                                        ? 'Pattern Attributes'
                                        : '走向属性配置'}
                                  </Heading>
                                  {!patternDraft.isNew && activeServerPattern && (
                                    <Token
                                      size="sm"
                                      color={
                                        activeServerPattern.effectiveStatus === 'suspended'
                                          ? 'yellow'
                                          : 'green'
                                      }
                                      label={
                                        activeServerPattern.effectiveStatus === 'suspended'
                                          ? isEn
                                            ? 'Suspended'
                                            : '已停运'
                                          : isEn
                                            ? 'Running'
                                            : '运营中'
                                      }
                                    />
                                  )}
                                </HStack>

                                <HStack gap={2} vAlign="center" wrap="wrap">
                                  {!patternDraft.isNew && activeServerPattern && canWrite && (
                                    <Button
                                      label={isEn ? 'Generate Reverse Pattern' : '一键生成反向走向'}
                                      size="sm"
                                      variant="secondary"
                                      isDisabled={
                                        isReadOnly || activeServerPattern.stops.length === 0
                                      }
                                      isLoading={generateReversePreviewMutation.isPending}
                                      icon={<Icon icon={ArrowsRightLeftIcon} size="sm" />}
                                      onClick={() =>
                                        generateReversePreviewMutation.mutate(activeServerPattern)
                                      }
                                    />
                                  )}
                                  {!patternDraft.isNew && activeServerPattern && canWrite && (
                                    <Button
                                      label={
                                        activeServerPattern.status === 'suspended'
                                          ? isEn
                                            ? 'Resume Pattern'
                                            : '恢复该走向'
                                          : isEn
                                            ? 'Suspend Pattern'
                                            : '停运该走向'
                                      }
                                      size="sm"
                                      variant="secondary"
                                      isDisabled={isReadOnly}
                                      isLoading={patternStatusMutation.isPending}
                                      onClick={() =>
                                        patternStatusMutation.mutate({
                                          pattern: activeServerPattern,
                                          nextStatus:
                                            activeServerPattern.status === 'suspended'
                                              ? 'running'
                                              : 'suspended',
                                        })
                                      }
                                    />
                                  )}
                                  {canWrite && (
                                    <Button
                                      label={isEn ? 'Save Pattern' : '保存走向属性'}
                                      size="sm"
                                      variant="primary"
                                      isDisabled={isReadOnly}
                                      isLoading={upsertPatternMutation.isPending}
                                      onClick={() => upsertPatternMutation.mutate(patternDraft)}
                                    />
                                  )}
                                </HStack>
                              </HStack>

                              <Grid columns={{ minWidth: 190, max: 2, repeat: 'fit' }} columnGap={4} rowGap={3}>
                                <FormField label={isEn ? 'Pattern Name' : '走向名称'} required>
                                  <TextInput
                                    label={isEn ? 'Pattern Name' : '走向名称'}
                                    isLabelHidden
                                    size="sm"
                                    width="100%"
                                    isDisabled={isReadOnly}
                                    value={patternDraft.name}
                                    onChange={v => setPatternDraft(p => (p ? { ...p, name: v } : p))}
                                  />
                                </FormField>
                                <FormField label={isEn ? 'Direction Kind' : '走向形态'} required>
                                  <Selector
                                    label={isEn ? 'Direction Kind' : '走向形态'}
                                    isLabelHidden
                                    size="sm"
                                    width="100%"
                                    isDisabled={isReadOnly}
                                    value={patternDraft.directionKindCode}
                                    onChange={v =>
                                      setPatternDraft(p => (p ? { ...p, directionKindCode: v } : p))
                                    }
                                    options={directionKindOptions}
                                  />
                                </FormField>
                                <FormField label={isEn ? 'Pattern Type' : '走向类型'}>
                                  <Selector
                                    label={isEn ? 'Pattern Type' : '走向类型'}
                                    isLabelHidden
                                    size="sm"
                                    width="100%"
                                    isDisabled={isReadOnly}
                                    value={patternDraft.patternTypeCode}
                                    onChange={v =>
                                      setPatternDraft(p => (p ? { ...p, patternTypeCode: v } : p))
                                    }
                                    options={patternTypeOptions}
                                  />
                                </FormField>
                                <FormField label={isEn ? 'Paired Pattern' : '配对走向（对称互绑）'}>
                                  <Selector
                                    label={isEn ? 'Paired Pattern' : '配对走向（对称互绑）'}
                                    isLabelHidden
                                    size="sm"
                                    width="100%"
                                    isDisabled={isReadOnly}
                                    value={patternDraft.pairedPatternId}
                                    onChange={v =>
                                      setPatternDraft(p => (p ? { ...p, pairedPatternId: v } : p))
                                    }
                                    options={pairCandidateOptions}
                                  />
                                </FormField>
                                <FormField label={isEn ? 'Service Days Note' : '运营日说明'}>
                                  <TextInput
                                    label={isEn ? 'Service Days Note' : '运营日说明'}
                                    isLabelHidden
                                    size="sm"
                                    width="100%"
                                    isDisabled={isReadOnly}
                                    placeholder={isEn ? 'Daily / Weekdays' : '例如：每日运营 / 工作日高峰'}
                                    value={patternDraft.serviceDaysNote}
                                    onChange={v =>
                                      setPatternDraft(p => (p ? { ...p, serviceDaysNote: v } : p))
                                    }
                                  />
                                </FormField>
                                <FormField label={isEn ? 'Service Type' : '班次类型'}>
                                  <Selector
                                    label={isEn ? 'Service Type' : '班次类型'}
                                    isLabelHidden
                                    size="sm"
                                    width="100%"
                                    isDisabled={isReadOnly}
                                    value={patternDraft.serviceTypeCode}
                                    onChange={v =>
                                      setPatternDraft(p => (p ? { ...p, serviceTypeCode: v } : p))
                                    }
                                    options={serviceTypeOptions}
                                  />
                                </FormField>
                                <FormField label={isEn ? 'Service Time' : '首末班时间'}>
                                  <TextInput
                                    label={isEn ? 'Service Time' : '首末班时间'}
                                    isLabelHidden
                                    size="sm"
                                    width="100%"
                                    isDisabled={isReadOnly}
                                    placeholder="06:00-22:00"
                                    value={patternDraft.serviceTime}
                                    onChange={v =>
                                      setPatternDraft(p => (p ? { ...p, serviceTime: v } : p))
                                    }
                                  />
                                </FormField>

                                {patternDraft.serviceTypeCode === 'scheduled' ? (
                                  <FormField
                                    label={isEn ? 'Departure Times (ascending HH:mm)' : '定点发车时刻（递增 HH:mm）'}
                                  >
                                    <TextInput
                                      label={isEn ? 'Departure Times' : '定点发车时刻'}
                                      isLabelHidden
                                      size="sm"
                                      width="100%"
                                      isDisabled={isReadOnly}
                                      placeholder="06:30, 07:30, 17:30"
                                      value={patternDraft.departureTimesText}
                                      onChange={v =>
                                        setPatternDraft(p =>
                                          p ? { ...p, departureTimesText: v } : p,
                                        )
                                      }
                                    />
                                  </FormField>
                                ) : (
                                  <FormField label={isEn ? 'Interval' : '发车间隔'}>
                                    <TextInput
                                      label={isEn ? 'Interval' : '发车间隔'}
                                      isLabelHidden
                                      size="sm"
                                      width="100%"
                                      isDisabled={isReadOnly}
                                      placeholder={isEn ? '8-10 min' : '例如：8-10分钟'}
                                      value={patternDraft.interval}
                                      onChange={v =>
                                        setPatternDraft(p => (p ? { ...p, interval: v } : p))
                                      }
                                    />
                                  </FormField>
                                )}

                                <FormField label={isEn ? 'Origin Override' : '起点站名覆写'}>
                                  <TextInput
                                    label={isEn ? 'Origin Override' : '起点站名覆写'}
                                    isLabelHidden
                                    size="sm"
                                    width="100%"
                                    isDisabled={isReadOnly}
                                    value={patternDraft.startStopLabel}
                                    onChange={v =>
                                      setPatternDraft(p => (p ? { ...p, startStopLabel: v } : p))
                                    }
                                  />
                                </FormField>
                                <FormField label={isEn ? 'Destination Override' : '终点站名覆写'}>
                                  <TextInput
                                    label={isEn ? 'Destination Override' : '终点站名覆写'}
                                    isLabelHidden
                                    size="sm"
                                    width="100%"
                                    isDisabled={isReadOnly}
                                    value={patternDraft.endStopLabel}
                                    onChange={v =>
                                      setPatternDraft(p => (p ? { ...p, endStopLabel: v } : p))
                                    }
                                  />
                                </FormField>
                              </Grid>

                              <CheckboxInput
                                label={isEn ? 'Mark as primary pattern' : '设为主走向'}
                                size="sm"
                                isDisabled={isReadOnly}
                                value={patternDraft.isPrimary}
                                onChange={checked =>
                                  setPatternDraft(p =>
                                    p ? { ...p, isPrimary: checked === true } : p,
                                  )
                                }
                              />
                            </VStack>
                          </Section>
                        )}
                      </>
                    )}

                    {/* Route Stops Table Card */}
                    {(!isEdit || (activeServerPattern && !patternDraft?.isNew)) && (
                      <Section padding={4} width="100%" className="bb-editor-section-card">
                        <VStack gap={3} width="100%">
                          <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap" width="100%">
                            <HStack gap={2} vAlign="center">
                              <Heading level={4}>
                                {isEn ? 'Ordered Route Stops' : '有序停靠站表'}
                              </Heading>
                              <Badge label={activeStops.length} variant="info" />
                            </HStack>

                            {/* High-Efficiency Route-Stop Toolbar */}
                            <HStack gap={1.5} vAlign="center" wrap="wrap">
                              {isEdit && activeServerPattern && canWrite && (
                                <>
                                  <Button
                                    label={isEn ? 'Batch Paste' : '批量粘贴'}
                                    size="sm"
                                    variant="secondary"
                                    isDisabled={isReadOnly}
                                    icon={<Icon icon={ClipboardDocumentListIcon} size="sm" />}
                                    onClick={() => setPasteOpen(true)}
                                  />
                                  <Button
                                    label={isEn ? 'Copy Segment' : '区间复制'}
                                    size="sm"
                                    variant="secondary"
                                    isDisabled={isReadOnly}
                                    icon={<Icon icon={DocumentDuplicateIcon} size="sm" />}
                                    onClick={() => setCopySegmentOpen(true)}
                                  />
                                </>
                              )}
                              <Button
                                label={isEn ? 'Copy TSV' : '复制两列 TSV'}
                                size="sm"
                                variant="ghost"
                                isDisabled={activeStops.length === 0}
                                icon={<Icon icon={ClipboardDocumentIcon} size="sm" />}
                                onClick={() => void handleCopyOut('tsv_2col')}
                              />
                              <Button
                                label={isEn ? 'Copy Numbered' : '复制带序号表'}
                                size="sm"
                                variant="ghost"
                                isDisabled={activeStops.length === 0}
                                onClick={() => void handleCopyOut('numbered')}
                              />
                              <Button
                                label={isEn ? 'Copy Arrow List' : '复制箭头串'}
                                size="sm"
                                variant="ghost"
                                isDisabled={activeStops.length === 0}
                                onClick={() => void handleCopyOut('arrow')}
                              />
                              {isEdit && lineId && activeServerPattern && (
                                <Button
                                  label={isEn ? 'Export Pattern CSV' : '导出走向停靠 CSV'}
                                  size="sm"
                                  variant="ghost"
                                  icon={<Icon icon={ArrowDownTrayIcon} size="sm" />}
                                  isLoading={patternExport.isExporting}
                                  onClick={() =>
                                    patternExport.exportData({
                                      dataset: 'lines',
                                      format: 'csv',
                                      track: trackRef,
                                      scope: 'pattern_stops',
                                      filters: {
                                        lineId,
                                        patternId: activeServerPattern.id,
                                      },
                                    })
                                  }
                                />
                              )}
                              {canWrite && (
                                <Button
                                  label={isEn ? 'Reverse Order' : '反转站序'}
                                  size="sm"
                                  variant="ghost"
                                  isDisabled={isReadOnly || activeStops.length < 2}
                                  icon={<Icon icon={ArrowsRightLeftIcon} size="sm" />}
                                  onClick={handleReverseStopOrder}
                                />
                              )}
                            </HStack>
                          </HStack>

                          {/* Quick add stop row + optional paired-pattern mid-segment sync */}
                          <VStack gap={2} width="100%">
                            {isEdit && activeServerPattern?.pairedPatternId && canWrite && (
                              <HStack gap={3} vAlign="center" wrap="wrap" width="100%">
                                <CheckboxInput
                                  label={
                                    isEn
                                      ? 'Sync insert to paired pattern'
                                      : '同步插站至配对走向'
                                  }
                                  size="sm"
                                  isDisabled={isReadOnly}
                                  value={syncToPaired}
                                  onChange={checked => setSyncToPaired(checked === true)}
                                />
                                {syncToPaired && (
                                  <Selector
                                    label={isEn ? 'Insert position' : '插入位置'}
                                    isLabelHidden
                                    size="sm"
                                    width={220}
                                    isDisabled={isReadOnly}
                                    value={insertAfterPosition}
                                    onChange={setInsertAfterPosition}
                                    options={[
                                      {
                                        value: 'end',
                                        label: isEn
                                          ? `Append at end (after #${activeStops.length})`
                                          : `末尾（#${activeStops.length} 之后）`,
                                      },
                                      {
                                        value: '0',
                                        label: isEn ? 'Before #1 (Start)' : '起点前（#1 之前）',
                                      },
                                      ...activeStops.map(s => ({
                                        value: String(s.seq),
                                        label: isEn
                                          ? `After #${s.seq} ${s.stopName}`
                                          : `#${s.seq} ${s.stopName} 之后`,
                                      })),
                                    ]}
                                  />
                                )}
                              </HStack>
                            )}

                            <HStack gap={2} vAlign="center" wrap="wrap" width="100%">
                              <StackItem size="fill" style={{ minWidth: '14rem' }}>
                                <StopPicker
                                  track={trackRef}
                                  locale={locale}
                                  directionMode={directionMode}
                                  codeTables={codeTables}
                                  selected={stopToAdd}
                                  onSelect={setStopToAdd}
                                  onConfirm={handleAddStopSimple}
                                  isSaving={addingStop}
                                  isDisabled={isReadOnly}
                                />
                              </StackItem>
                              <Button
                                label={
                                  isEdit && activeServerPattern?.pairedPatternId && syncToPaired
                                    ? isEn
                                      ? 'Sync Insert Stop'
                                      : '同步插入停靠站'
                                    : isEn
                                      ? 'Add Stop'
                                      : '添加停靠站'
                                }
                                size="sm"
                                variant="secondary"
                                isDisabled={isReadOnly || !stopToAdd || addingStop}
                                isLoading={addingStop}
                                icon={<Icon icon={PlusIcon} size="sm" />}
                                onClick={() => handleAddStopSimple(stopToAdd)}
                              />
                            </HStack>
                          </VStack>

                          {stopRows.length === 0 ? (
                            <EmptyState
                              icon={<Icon icon={ArrowsRightLeftIcon} size="md" />}
                              title={isEn ? 'No route stops yet' : '当前走向暂无停靠站'}
                              description={
                                isEn
                                  ? 'Add stops above or paste a stop sequence.'
                                  : '可从上方添加站点或使用批量粘贴与区间复制快速编排。'
                              }
                            />
                          ) : (
                            <Table<RouteStopTableRow>
                              data={stopRows}
                              idKey="id"
                              density="compact"
                              hasHover
                              columns={[
                                {
                                  key: 'seq',
                                  header: '#',
                                  width: pixel(64),
                                  renderCell: ({ stop }) => (
                                    <HStack gap={1} vAlign="center">
                                      <Text type="label" hasTabularNumbers>
                                        {stop.seq}
                                      </Text>
                                      {stop.pass > 1 && (
                                        <Token size="sm" color="purple" label={`×${stop.pass}`} />
                                      )}
                                    </HStack>
                                  ),
                                },
                                {
                                  key: 'stopName',
                                  header: isEn ? 'Stop / Direction' : '站名 / 方位',
                                  width: proportional(1.8, { minWidth: 150 }),
                                  renderCell: ({ stop }) => {
                                    const dir = formatStopDirectionLabel(
                                      stop.direction,
                                      directionMode,
                                      codeTables,
                                      locale,
                                    );
                                    const extraSummary = formatRouteStopExtraSummary(
                                      stop.extraProperties,
                                      routeStopCustomFields,
                                      codeTables,
                                      locale,
                                    );
                                    return (
                                      <VStack gap={0.5}>
                                        <HStack gap={1.5} vAlign="center" wrap="wrap">
                                          <Button
                                            size="sm"
                                            variant={
                                              selectedRouteStopId === stop.routeStopId
                                                ? 'secondary'
                                                : 'ghost'
                                            }
                                            label={stop.stopName}
                                            onClick={() => {
                                              setSelectedRouteStopId(stop.routeStopId);
                                              setFocusRequest({
                                                routeStopId: stop.routeStopId,
                                                seq: Date.now(),
                                              });
                                            }}
                                          />
                                          {dir && <Token size="sm" color="gray" label={dir} />}
                                        </HStack>
                                        {extraSummary.length > 0 && (
                                          <Text type="supporting" color="secondary">
                                            {extraSummary
                                              .map(e => `${e.label}: ${e.displayValue}`)
                                              .join(' · ')}
                                          </Text>
                                        )}
                                      </VStack>
                                    );
                                  },
                                },
                                {
                                  key: 'actions',
                                  header: isEn ? 'Actions' : '操作',
                                  width: pixel(210),
                                  align: 'end',
                                  renderCell: ({ index, stop }) => (
                                    <HStack gap={0.5} hAlign="end" vAlign="center">
                                      {isEdit && activeServerPattern && canWrite && (
                                        <IconButton
                                          label={isEn ? 'Swap opposite stop' : '换对向站'}
                                          tooltip={isEn ? 'Swap to <=300m opposite stop' : '一键换对向站（≤300m）'}
                                          size="sm"
                                          variant="ghost"
                                          isDisabled={isReadOnly || swapOppositeMutation.isPending}
                                          icon={<Icon icon={ArrowsRightLeftIcon} size="sm" />}
                                          onClick={() =>
                                            swapOppositeMutation.mutate({
                                              pattern: activeServerPattern,
                                              rowIndex: index,
                                              stop,
                                            })
                                          }
                                        />
                                      )}
                                      {isEdit &&
                                        activeServerPattern &&
                                        canWrite &&
                                        routeStopCustomFields.length > 0 && (
                                          <IconButton
                                            label={isEn ? 'Route stop properties' : '路径站属性'}
                                            tooltip={isEn ? 'Edit route-stop custom fields' : '编辑路径站扩展属性'}
                                            size="sm"
                                            variant="ghost"
                                            isDisabled={isReadOnly}
                                            icon={<Icon icon={AdjustmentsHorizontalIcon} size="sm" />}
                                            onClick={() =>
                                              setEditingExtraRow({
                                                stop,
                                                draft: { ...stop.extraProperties },
                                              })
                                            }
                                          />
                                        )}
                                      <IconButton
                                        label={isEn ? 'Move up' : '上移'}
                                        size="sm"
                                        variant="ghost"
                                        isDisabled={isReadOnly || index === 0}
                                        icon={<Icon icon={ArrowUpIcon} size="sm" />}
                                        onClick={() => handleMoveStop(index, -1)}
                                      />
                                      <IconButton
                                        label={isEn ? 'Move down' : '下移'}
                                        size="sm"
                                        variant="ghost"
                                        isDisabled={isReadOnly || index === activeStops.length - 1}
                                        icon={<Icon icon={ArrowDownIcon} size="sm" />}
                                        onClick={() => handleMoveStop(index, 1)}
                                      />
                                      <IconButton
                                        label={isEn ? 'Remove stop' : '移除停靠'}
                                        size="sm"
                                        variant="ghost"
                                        isDisabled={isReadOnly}
                                        icon={<Icon icon={TrashIcon} size="sm" />}
                                        onClick={() => handleDeleteStopRow(index)}
                                      />
                                    </HStack>
                                  ),
                                },
                              ]}
                            />
                          )}
                        </VStack>
                      </Section>
                    )}
                  </VStack>
                )}
              </VStack>
            </LayoutContent>
          }
        />
      </LayoutPanel>

      {/* Resizable Split Handle */}
      <ResizeHandle
        direction="horizontal"
        resizable={leftPanelResize}
        label={isEn ? 'Resize editor and map preview' : '调整线路编排区与地图预览区宽度'}
      />

      {/* Right Resizable Map Preview + Live R13 & Single-Bind Landmarks Panel */}
      <StackItem size="fill" style={{ minWidth: 0, height: '100%' }}>
        <VStack gap={0} className="bb-line-editor-right" width="100%" height="100%">
          <StackItem size="fill" style={{ minHeight: '15rem', width: '100%' }}>
            <RoutePolylineMap
              pattern={previewPattern}
              patterns={isEdit ? serverPatterns : undefined}
              directionMode={directionMode}
              codeTables={codeTables}
              locale={locale}
              themeMode={themeMode}
              selectedRouteStopId={selectedRouteStopId}
              focusRequest={focusRequest}
              onSelectRouteStop={setSelectedRouteStopId}
              onSelectPattern={pid => {
                const hit = serverPatterns.find(p => p.id === pid);
                if (hit) {
                  hydratedPatKeyRef.current = `${hit.id}:${hit.rev}`;
                  setSelectedPatternId(hit.id);
                  setPatternDraft(patternToDraft(hit));
                  setSelectedRouteStopId(undefined);
                }
              }}
            />
          </StackItem>

          <VStack gap={3} padding={3} className="bb-line-right-scroll" width="100%">
            {/* Live R13 Alerts */}
            <VStack gap={1.5} width="100%">
              <HStack hAlign="between" vAlign="center" width="100%">
                <Text type="label" weight="semibold">
                  {isEn ? 'Live R13 Route Checks' : '实时 R13 线路体检告警'}
                </Text>
                <Token
                  size="sm"
                  color={liveR13Alerts.length > 0 ? 'yellow' : 'green'}
                  label={
                    liveR13Alerts.length > 0
                      ? isEn
                        ? `${liveR13Alerts.length} alerts`
                        : `${liveR13Alerts.length} 项告警`
                      : isEn
                        ? 'Clean'
                        : '全部通过'
                  }
                />
              </HStack>
              {liveR13Alerts.length > 0 && (
                <List>
                  {liveR13Alerts.map((alert, idx) => (
                    <ListItem
                      key={`${alert.ruleCode}-${idx}`}
                      label={alert.message}
                      endContent={
                        <Token
                          size="sm"
                          color={alert.severity === 'warn' ? 'yellow' : 'blue'}
                          label={alert.ruleCode}
                        />
                      }
                      onClick={() => {
                        const targetRsId =
                          (alert.details?.fromRouteStopId as string | undefined) ??
                          (alert.details?.routeStopId as string | undefined);
                        if (targetRsId) {
                          setSelectedRouteStopId(targetRsId);
                          setFocusRequest({ routeStopId: targetRsId, seq: Date.now() });
                        }
                      }}
                    />
                  ))}
                </List>
              )}
            </VStack>

            <Divider />

            {/* Auto-Snapped Landmarks honoring sameRouteSingleBind */}
            <VStack gap={1.5} width="100%">
              <HStack hAlign="between" vAlign="center" width="100%">
                <Text type="label" weight="semibold">
                  {isEn ? 'Auto-Snapped Landmarks' : '周边自动吸附地标'}
                </Text>
                <Token
                  size="sm"
                  color={sameRouteSingleBind ? 'blue' : 'gray'}
                  label={
                    sameRouteSingleBind
                      ? isEn
                        ? 'Same-Route Single Bind ON'
                        : '同线唯一绑定：开启'
                      : isEn
                        ? 'Same-Route Single Bind OFF'
                        : '同线唯一绑定：关闭'
                  }
                />
              </HStack>
              {singleBindResult.summary.length === 0 ? (
                <Text type="supporting" color="secondary">
                  {isEn
                    ? 'No auto-snapped landmarks within stop radiation radii.'
                    : '当前走向停靠站周边暂无命中自动吸附地标。'}
                </Text>
              ) : (
                <List>
                  {singleBindResult.summary.map(entry => {
                    const lmName = getMonolingualLabel(
                      entry.landmark.labels,
                      locale,
                      entry.landmark.name,
                    );
                    const catName = getMonolingualLabel(
                      entry.landmark.categoryLabels,
                      locale,
                      entry.landmark.categoryCode,
                    );
                    const metroText = entry.metroTransfers
                      .map(m => getMonolingualLabel(m.labels, locale, m.name))
                      .join(' / ');
                    const suppressedText =
                      entry.suppressedCount > 0
                        ? isEn
                          ? ` · Hidden on ${entry.suppressedCount} farther stop(s)`
                          : ` · 已在 ${entry.suppressedCount} 个更远停靠站去重隐藏`
                        : '';
                    return (
                      <ListItem
                        key={entry.landmarkId}
                        label={`${lmName}（${catName}）`}
                        description={`#${entry.winnerSeq} ${entry.winnerStopName} · ${Math.round(entry.landmark.distanceMeters)}m${metroText ? ` · ${metroText}` : ''}${suppressedText}`}
                        onClick={() => {
                          setSelectedRouteStopId(entry.winnerRouteStopId);
                          setFocusRequest({
                            routeStopId: entry.winnerRouteStopId,
                            seq: Date.now(),
                          });
                        }}
                      />
                    );
                  })}
                </List>
              )}
            </VStack>
          </VStack>
        </VStack>
      </StackItem>

      {/* Multi-Format Batch Paste Dialog */}
      {isEdit && activeServerPattern && (
        <PasteStopsDialog
          isOpen={pasteOpen}
          onClose={() => setPasteOpen(false)}
          pattern={activeServerPattern}
          track={trackRef}
          directionMode={directionMode}
          codeTables={codeTables}
          locale={locale}
          onCommitted={async res => {
            setFormError(null);
            setInlineNotice({
              status: 'info',
              title: isEn
                ? `Inserted ${res.insertedCount} stop(s)${res.skippedCount > 0 ? `, skipped ${res.skippedCount}` : ''}`
                : `已批量写入 ${res.insertedCount} 个停靠站${res.skippedCount > 0 ? `（跳过 ${res.skippedCount} 行未入库）` : ''}`,
            });
            await invalidateFromDataChanged(queryClient, session.tenantId, res.dataChanged);
          }}
        />
      )}

      {/* Cross-Pattern Copy Segment Dialog */}
      {copySegmentOpen && existingLine && activeServerPattern && (
        <CopySegmentDialog
          key={activeServerPattern.id}
          isOpen
          targetLine={existingLine}
          onClose={() => setCopySegmentOpen(false)}
          targetPattern={activeServerPattern}
          track={trackRef}
          locale={locale}
          onCopied={async res => {
            setFormError(null);
            setInlineNotice({
              status: res.unresolvedCount > 0 ? 'warning' : 'info',
              title: isEn
                ? `Copied ${res.copiedCount} stop(s)${res.unresolvedCount > 0 ? ` (${res.unresolvedCount} fell back without opposite)` : ''}`
                : `已区间复制 ${res.copiedCount} 个停靠站${res.unresolvedCount > 0 ? `（${res.unresolvedCount} 站无对向站已回退）` : ''}`,
            });
            await invalidateFromDataChanged(queryClient, session.tenantId, res.dataChanged);
          }}
        />
      )}

      {/* Route-Stop ExtraProperties Inline Edit Dialog (preserves immutable routeStopId) */}
      <Dialog
        isOpen={Boolean(editingExtraRow)}
        onOpenChange={open => {
          if (!open) setEditingExtraRow(null);
        }}
      >
        <VStack gap={4} padding={4} width="100%">
          <DialogHeader
            title={
              editingExtraRow
                ? isEn
                  ? `Stop #${editingExtraRow.stop.seq} ${editingExtraRow.stop.stopName}`
                  : `第 ${editingExtraRow.stop.seq} 站 · ${editingExtraRow.stop.stopName}`
                : ''
            }
            onOpenChange={open => {
              if (!open) setEditingExtraRow(null);
            }}
          />
          {editingExtraRow && (
            <VStack gap={3} width="100%">
              {routeStopCustomFields.map(field => {
                const label = getMonolingualLabel(field.labels, locale, field.fieldKey);
                const rawVal = editingExtraRow.draft[field.fieldKey];
                const textVal = Array.isArray(rawVal)
                  ? rawVal.join(', ')
                  : rawVal === null || rawVal === undefined
                    ? ''
                    : String(rawVal);

                if (field.dataType === 'select' && field.codeTableCategory) {
                  const opts = [
                    { value: '', label: isEn ? 'Unset' : '未设置' },
                    ...buildCodeTableOptions(
                      codeTables.filter(c => c.category === field.codeTableCategory),
                      locale,
                      { preserveCode: typeof rawVal === 'string' ? rawVal : null },
                    ),
                  ];
                  return (
                    <FormField key={field.id} label={label}>
                      <Selector
                        label={label}
                        isLabelHidden
                        size="sm"
                        width="100%"
                        value={typeof rawVal === 'string' ? rawVal : ''}
                        onChange={v =>
                          setEditingExtraRow(prev =>
                            prev
                              ? {
                                  ...prev,
                                  draft: { ...prev.draft, [field.fieldKey]: v || null },
                                }
                              : null,
                          )
                        }
                        options={opts}
                      />
                    </FormField>
                  );
                }

                return (
                  <FormField key={field.id} label={label}>
                    <TextInput
                      label={label}
                      isLabelHidden
                      size="sm"
                      width="100%"
                      inputMode={field.dataType === 'number' ? 'decimal' : 'text'}
                      value={textVal}
                      onChange={v =>
                        setEditingExtraRow(prev =>
                          prev
                            ? {
                                ...prev,
                                draft: {
                                  ...prev.draft,
                                  [field.fieldKey]:
                                    field.dataType === 'string_list'
                                      ? v
                                          .split(/[,，]/)
                                          .map(s => s.trim())
                                          .filter(Boolean)
                                      : v,
                                },
                              }
                            : null,
                        )
                      }
                    />
                  </FormField>
                );
              })}

              <HStack hAlign="end" gap={2} width="100%">
                <Button
                  label={isEn ? 'Cancel' : '取消'}
                  size="sm"
                  variant="ghost"
                  onClick={() => setEditingExtraRow(null)}
                />
                <Button
                  label={isEn ? 'Save Properties' : '保存停靠属性'}
                  size="sm"
                  variant="primary"
                  isLoading={saveRouteStopExtraMutation.isPending}
                  onClick={() => {
                    if (!activeServerPattern || !editingExtraRow) return;
                    saveRouteStopExtraMutation.mutate({
                      pattern: activeServerPattern,
                      routeStopId: editingExtraRow.stop.routeStopId,
                      initialProps: editingExtraRow.stop.extraProperties,
                      nextProps: editingExtraRow.draft,
                    });
                  }}
                />
              </HStack>
            </VStack>
          )}
        </VStack>
      </Dialog>

      {/* Paired-Pattern Mid-Segment Reverse Sync Preview/Confirm Dialog */}
      {isEdit && activeServerPattern && (
        <ReverseSyncDialog
          isOpen={Boolean(reverseSyncDialogState)}
          onClose={() => setReverseSyncDialogState(null)}
          pattern={activeServerPattern}
          pairedPatternName={
            serverPatterns.find(p => p.id === activeServerPattern.pairedPatternId)?.name ??
            (isEn ? 'Paired Pattern' : '配对走向')
          }
          preview={reverseSyncDialogState?.preview ?? null}
          pendingInsert={reverseSyncDialogState?.pendingInsert ?? null}
          directionMode={directionMode}
          codeTables={codeTables}
          track={trackRef}
          locale={locale}
          onCommitted={async (res, dataChanged) => {
            setFormError(null);
            setInlineNotice({
              status: 'info',
              title: isEn
                ? `Synced ${res.insertedSourceCount} stop(s) (paired: +${res.insertedPairedCount}, skipped ${res.skippedPairedCount})`
                : `双走向原子同步成功：当前走向 +${res.insertedSourceCount} 站，配对走向 +${res.insertedPairedCount} 站${res.skippedPairedCount > 0 ? `（跳过 ${res.skippedPairedCount} 站）` : ''}`,
            });
            await invalidateFromDataChanged(queryClient, session.tenantId, dataChanged);
          }}
        />
      )}

      {/* One-Click Reverse Pattern Generation Preview/Confirm Dialog */}
      {isEdit && activeServerPattern && (
        <GenerateReverseDialog
          isOpen={Boolean(generateReversePreviewState)}
          onClose={() => setGenerateReversePreviewState(null)}
          sourcePattern={activeServerPattern}
          preview={generateReversePreviewState}
          directionMode={directionMode}
          codeTables={codeTables}
          track={trackRef}
          locale={locale}
          onGenerated={async (res, dataChanged) => {
            setFormError(null);
            const gen = res.generatedPattern;
            hydratedPatKeyRef.current = `${gen.id}:${gen.rev}`;
            setSelectedPatternId(gen.id);
            setPatternDraft(patternToDraft(gen));
            setInlineNotice({
              status: 'info',
              title: isEn
                ? `Generated paired reverse pattern "${gen.name}" (${gen.stops.length} stops)`
                : `已一键生成配对反向走向「${gen.name}」（共 ${gen.stops.length} 站）`,
            });
            await invalidateFromDataChanged(queryClient, session.tenantId, dataChanged);
          }}
        />
      )}

      {/* Delete Pattern Confirmation Dialog */}
      <Dialog
        isOpen={Boolean(pendingDeletePattern)}
        onOpenChange={open => {
          if (!open) setPendingDeletePattern(null);
        }}
      >
        <VStack gap={4} padding={4} width="100%">
          <DialogHeader
            title={isEn ? 'Delete route pattern?' : '确认删除该运行走向？'}
            onOpenChange={open => {
              if (!open) setPendingDeletePattern(null);
            }}
          />
          <Text type="body">
            {pendingDeletePattern
              ? isEn
                ? `Deleting "${pendingDeletePattern.name}" checks LAST_PATTERN_PROTECTED and M2 signage references (PATTERN_IN_USE).`
                : `删除走向「${pendingDeletePattern.name}」前将校验至少保留一条走向（LAST_PATTERN_PROTECTED）及 M2 站牌引用（PATTERN_IN_USE）。`
              : ''}
          </Text>
          <HStack hAlign="end" gap={2} width="100%">
            <Button
              label={isEn ? 'Cancel' : '取消'}
              size="sm"
              variant="ghost"
              onClick={() => setPendingDeletePattern(null)}
            />
            <Button
              label={isEn ? 'Confirm Delete' : '确认删除'}
              size="sm"
              variant="primary"
              isLoading={deletePatternMutation.isPending}
              onClick={() => {
                if (pendingDeletePattern) deletePatternMutation.mutate(pendingDeletePattern);
              }}
            />
          </HStack>
        </VStack>
      </Dialog>
    </HStack>
  );
}

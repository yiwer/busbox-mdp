import { isAgentFeatureEntitled } from '../domain/agentAccess';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  type OperationName,
  type ToolsetId,
  type TrackPolicy,
  type TrackRef,
} from '@hbads-busbox/api-client';
import { Avatar } from '@astryxdesign/core/Avatar';
import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Collapsible } from '@astryxdesign/core/Collapsible';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { Divider } from '@astryxdesign/core/Divider';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Grid } from '@astryxdesign/core/Grid';
import { useMediaQuery } from '@astryxdesign/core/hooks';
import { Icon } from '@astryxdesign/core/Icon';
import {
  HStack,
  Layout,
  LayoutContent,
  LayoutPanel,
  StackItem,
  VStack,
} from '@astryxdesign/core/Layout';
import { Link } from '@astryxdesign/core/Link';
import { List, ListItem } from '@astryxdesign/core/List';
import { MetadataList, MetadataListItem } from '@astryxdesign/core/MetadataList';
import { NumberInput } from '@astryxdesign/core/NumberInput';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { Section } from '@astryxdesign/core/Section';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Selector } from '@astryxdesign/core/Selector';
import { StatusDot } from '@astryxdesign/core/StatusDot';
import { Switch } from '@astryxdesign/core/Switch';
import { Table, pixel, proportional } from '@astryxdesign/core/Table';
import { Heading, Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Token } from '@astryxdesign/core/Token';
import {
  ArrowLeftIcon,
  ArrowPathIcon,
  ArrowTopRightOnSquareIcon,
  BeakerIcon,
  CheckCircleIcon,
  ChevronRightIcon,
  ClipboardDocumentIcon,
  ClipboardDocumentListIcon,
  CpuChipIcon,
  EyeIcon,
  GlobeAltIcon,
  InboxArrowDownIcon,
  LockClosedIcon,
  PlayIcon,
  ShieldCheckIcon,
  SparklesIcon,
  XCircleIcon,
} from '@heroicons/react/24/outline';
import { formatQuotaLimits } from '../domain/m7Localization';
import { useApiClient, useSession } from '../api/ApiContext';
import {
  formatApiProblemMessage,
  isConfigRevConflictError,
  isStepUpRequiredError,
  type FormattedProblem,
} from '../api/errors';
import { defaultM8Client, type M8GovernanceClient } from '../api/m8Client';
import { useIdentityEntitlements } from '../state/useIdentityEntitlements';
import { isTrustedUserClick, type TrustedClickEventLike } from '../api/security';
import type {
  IdentityAgentsResponse,
  TenantAgentProjectionItem,
} from '../api/m7Types';
import {
  buildActiveOperationCatalog,
  buildAllToolsetProfiles,
  buildDeferredM6Catalog,
  buildExternalMcpClientConfig,
  computeVerifyProfileToolsReport,
  extractEvalStudioTokensAvg,
  extractEvalSuiteBreakdown,
  inferBusinessDomainsForOp,
  isAuxiliaryReadonlyTool,
  normalizeEvalRatePercent,
  type AgentTenantPolicyView,
  type ApprovalDetailResponse,
  type ApprovalReadonlyPreviewResponse,
  type ApprovalTicketListResponse,
  type ApprovalTicketView,
  type ApprovalTicketViewStatus,
  type CatalogOperationEntry,
  type CatalogRiskTier,
  type DeferredM6OperationEntry,
  type EvalRunListResponse,
  type EvalRunRecord,
  type EvalSuiteBreakdownItem,
  type McpClientConfigTarget,
  type McpSandboxCallResult,
  type OAuthProtectedResourceMetadata,
  type ScanOcrMode,
  type UpdateAgentPolicyInput,
} from '../api/m8Types';
import { FilterSearchInput } from '../components/FilterToolbar';
import { FolioPageHeader } from '../components/FolioPrimitives';
import { isAal2Session } from '../domain/workspaceHelpers';
import type { AppLocale } from '../i18n/locale';
import { getMessages } from '../i18n/messages';
import type {
  AgentGovernanceSearchParams,
  AgentGovernanceSectionKey,
} from '../router/searchParams';
import { invalidateFromDataChanged, invalidateM7Domains } from '../state/invalidation';
import { AUTH_ME_QUERY_KEY, businessQueryKey } from '../state/queryKeys';

type AgentRow = TenantAgentProjectionItem & Record<string, unknown>;
type CatalogRow = CatalogOperationEntry & Record<string, unknown>;
type DeferredRow = DeferredM6OperationEntry & Record<string, unknown>;
type EvalRunRow = EvalRunRecord & Record<string, unknown>;
type EvalSuiteRow = EvalSuiteBreakdownItem & Record<string, unknown>;

interface NoticeBannerState {
  status: 'success' | 'info' | 'warning' | 'error';
  title: string;
  description?: string;
}

interface SandboxOutputState {
  kind: 'success' | 'warning' | 'error';
  title: string;
  summary: string;
  approvalId?: string;
  rawJson: string;
}

function SettingRow({
  label,
  description,
  control,
  badge,
}: {
  label: string;
  description: string;
  control: ReactNode;
  badge?: ReactNode;
}) {
  return (
    <VStack gap={0} width="100%">
      <VStack paddingBlock={5} width="100%">
        <HStack gap={4} hAlign="between" vAlign="center" wrap="wrap" width="100%">
          <StackItem size="fill" className="bb-gov-setting-label-col">
            <VStack gap={0.5}>
              <HStack gap={1.5} vAlign="center" wrap="wrap">
                <Text type="body" weight="semibold">
                  {label}
                </Text>
                {badge}
              </HStack>
              <Text type="supporting" color="secondary">
                {description}
              </Text>
            </VStack>
          </StackItem>
          <StackItem size="static" className="bb-gov-setting-control-col">
            {control}
          </StackItem>
        </HStack>
      </VStack>
      <Divider />
    </VStack>
  );
}

function formatIsoStamp(raw: string | null | undefined, locale: AppLocale): string {
  if (!raw) return '—';
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return raw;
  try {
    return date.toLocaleString(locale, {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
  } catch {
    return raw;
  }
}

function formatDiffValue(val: unknown): string {
  if (val === null || val === undefined) return '—';
  if (typeof val === 'string') return val || '""';
  if (typeof val === 'number' || typeof val === 'boolean') return String(val);
  try {
    return JSON.stringify(val);
  } catch {
    return String(val);
  }
}

function shortenDigest(digest: string): string {
  if (digest.length <= 28) return digest;
  return `${digest.slice(0, 20)}...${digest.slice(-8)}`;
}

function resolvePublicOrigin(): string {
  if (typeof window !== 'undefined' && window.location?.origin && window.location.origin !== 'null') {
    return window.location.origin;
  }
  return 'https://busbox.example.com';
}

function formatTrackLabel(
  track: TrackRef | undefined,
  trackKind: string | undefined,
  workspaceId: string | null | undefined,
  copy: ReturnType<typeof getMessages>['agentGovernance']['approvals'],
): string {
  if (track?.kind === 'workspace') {
    return copy.trackWorkspace(track.workspaceId);
  }
  if (trackKind === 'workspace' && workspaceId) {
    return copy.trackWorkspace(workspaceId);
  }
  if (trackKind === 'global' || trackKind === 'tenant_global') {
    return copy.trackGlobal;
  }
  return copy.trackLive;
}

function statusMetaForTicket(
  status: ApprovalTicketViewStatus | string,
  copy: ReturnType<typeof getMessages>['agentGovernance']['approvals'],
): { variant: 'warning' | 'success' | 'error' | 'accent' | 'neutral'; label: string } {
  switch (status) {
    case 'pending':
      return { variant: 'warning', label: copy.statusPending };
    case 'pending_external_ciba':
      return { variant: 'accent', label: copy.statusPendingExternalCiba };
    case 'approved':
      return { variant: 'success', label: copy.statusApproved };
    case 'consumed':
      return { variant: 'success', label: copy.statusConsumed };
    case 'denied':
      return { variant: 'error', label: copy.statusDenied };
    case 'expired':
      return { variant: 'neutral', label: copy.statusExpired };
    case 'invalidated':
      return { variant: 'neutral', label: copy.statusInvalidated };
    default:
      return { variant: 'neutral', label: status };
  }
}

function trackPolicyLabel(
  policy: TrackPolicy,
  copy: ReturnType<typeof getMessages>['agentGovernance']['toolCatalog'],
): string {
  switch (policy) {
    case 'force_workspace':
      return copy.trackForceWorkspace;
    case 'follow_track':
      return copy.trackFollowTrack;
    case 'template_draft':
      return copy.trackTemplateDraft;
    case 'batch_draft':
      return copy.trackBatchDraft;
    case 'tenant_global':
      return copy.trackTenantGlobal;
    case 'read_track':
      return copy.trackReadTrack;
  }
}

export interface AgentGovernancePageProps {
  locale: AppLocale;
  search: AgentGovernanceSearchParams;
  onUpdateSearch: (patch: Partial<AgentGovernanceSearchParams>) => void;
  onNavigateAuditLogs: () => void;
  m8Client?: M8GovernanceClient;
}

export function AgentGovernancePage({
  locale,
  search,
  onUpdateSearch,
  onNavigateAuditLogs,
  m8Client = defaultM8Client,
}: AgentGovernancePageProps) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const { session } = useSession();
  const msg = getMessages(locale).agentGovernance;
  const isNarrow = useMediaQuery('(max-width: 899px)');
  const [narrowDetail, setNarrowDetail] = useState(false);

  const section: AgentGovernanceSectionKey = search.section;
  const canDecide = session.permissions.includes('busbox.approval.decide');

  // Shared notice & step-up state
  const [notice, setNotice] = useState<NoticeBannerState | null>(null);
  const [actionError, setActionError] = useState<FormattedProblem | null>(null);
  const [stepUpRequired, setStepUpRequired] = useState(false);
  const [stepUpUrl, setStepUpUrl] = useState<string | null>(null);
  const [checkingSession, setCheckingSession] = useState(false);
  const [isPolicyRevConflict, setIsPolicyRevConflict] = useState(false);

  // Section 1: Approval Center filters & preview dialog state
  const approvalScopeTab: 'pending' | 'all' = search.status === 'all' ? 'all' : 'pending';
  const [riskFilter, setRiskFilter] = useState<'all' | 'L1' | 'L2'>('all');
  const [channelFilter, setChannelFilter] = useState<'all' | 'busbox_native' | 'external_mcp'>('all');
  const [approvalKeyword, setApprovalKeyword] = useState('');
  const [reasonByTicketId, setReasonByTicketId] = useState<Record<string, string>>({});
  const [previewApprovalId, setPreviewApprovalId] = useState<string | null>(null);

  // Section 2: External MCP config generator & live sandbox state
  const [mcpConfigTarget, setMcpConfigTarget] = useState<McpClientConfigTarget>('cursor');
  const [sandboxClientId, setSandboxClientId] = useState('console-mcp-sandbox');
  const [sandboxBearerToken, setSandboxBearerToken] = useState('');
  const [sandboxPendingAction, setSandboxPendingAction] = useState<string | null>(null);
  const [sandboxOutput, setSandboxOutput] = useState<SandboxOutputState | null>(null);

  // Section 3: RunGate Policy draft state
  const [allowL1WsAuto, setAllowL1WsAuto] = useState(false);
  const [scanOcrMode, setScanOcrMode] = useState<ScanOcrMode>('controlled_vlm');
  const [concurrencySoftLimit, setConcurrencySoftLimit] = useState(4);
  const [credits24hSoftLimit, setCredits24hSoftLimit] = useState(1000);

  // Section 4: Tool Catalog filters
  const selectedToolset: ToolsetId | 'ALL' =
    search.toolset === 'M1_MASTER_AND_WORKSPACE' ||
    search.toolset === 'M2_M4_SIGNAGE_AND_PRODUCTION' ||
    search.toolset === 'M3_DESIGN_STUDIO' ||
    search.toolset === 'M7_M8_GOVERNANCE_AND_AUDIT'
      ? search.toolset
      : 'ALL';
  const [tierFilter, setTierFilter] = useState<CatalogRiskTier | 'ALL'>('ALL');
  const [toolKeyword, setToolKeyword] = useState('');

  // ── Queries ──────────────────────────────────────────────────────────────

  // A tenant-scoped response must never be reused by another reviewer or
  // a later, less privileged session in the same tenant.
  const approvalViewer = { sub: session.sub, sessionId: session.sessionId, acr: session.acr, canDecide };
  const approvalsQuery = useQuery<ApprovalTicketListResponse>({
    queryKey: businessQueryKey(session.tenantId, { kind: 'live' }, 'agent_approvals', {
      viewer: approvalViewer,
      scopeTab: approvalScopeTab,
      riskLevel: riskFilter,
      sourceChannel: channelFilter,
      q: approvalKeyword.trim(),
    }),
    queryFn: async ({ signal }) =>
      (
        await m8Client.listApprovals(
          {
            status: approvalScopeTab === 'pending' ? 'pending,pending_external_ciba' : undefined,
            riskLevel: riskFilter === 'all' ? undefined : riskFilter,
            sourceChannel: channelFilter === 'all' ? undefined : channelFilter,
            q: approvalKeyword.trim() || undefined,
            limit: 50,
          },
          signal,
        )
      ).data,
    retry: false,
  });

  const approvalDetailQuery = useQuery<ApprovalDetailResponse>({
    queryKey: businessQueryKey(session.tenantId, { kind: 'live' }, 'agent_approvals', {
      viewer: approvalViewer,
      detailId: previewApprovalId ?? '',
    }),
    enabled: Boolean(previewApprovalId),
    queryFn: async ({ signal }) => (await m8Client.getApproval(previewApprovalId!, signal)).data,
    retry: false,
  });

  const approvalPreviewQuery = useQuery<ApprovalReadonlyPreviewResponse>({
    queryKey: businessQueryKey(session.tenantId, { kind: 'live' }, 'agent_approvals', {
      viewer: approvalViewer,
      previewId: previewApprovalId ?? '',
    }),
    enabled: Boolean(previewApprovalId),
    queryFn: async ({ signal }) =>
      (await m8Client.getApprovalPreview(previewApprovalId!, signal)).data,
    retry: false,
  });

  const rfc9728Query = useQuery<OAuthProtectedResourceMetadata>({
    queryKey: businessQueryKey(session.tenantId, { kind: 'live' }, 'identity', {
      view: 'oauth-protected-resource',
    }),
    enabled: section === 'mcp-server',
    queryFn: async ({ signal }) => m8Client.getOAuthProtectedResourceMetadata(signal),
    retry: false,
  });

  const tenantAgentsQuery = useQuery<IdentityAgentsResponse>({
    queryKey: businessQueryKey(session.tenantId, { kind: 'live' }, 'identity', {
      view: 'agents',
    }),
    enabled: section === 'mcp-server',
    queryFn: async ({ signal }) => (await m8Client.listTenantAgents(signal)).data,
    retry: false,
  });

  const policyQuery = useQuery<AgentTenantPolicyView>({
    queryKey: businessQueryKey(session.tenantId, { kind: 'live' }, 'agent_policy', {
      scope: 'tenant',
    }),
    enabled: section === 'policy',
    queryFn: async ({ signal }) => (await m8Client.getPolicy(signal)).data,
    retry: false,
  });

  const entitlementsQuery = useIdentityEntitlements(m8Client, section === 'policy');

  const evalsQuery = useQuery<EvalRunListResponse>({
    queryKey: businessQueryKey(session.tenantId, { kind: 'live' }, 'agent_evals', {
      limit: 20,
    }),
    enabled: section === 'evals',
    queryFn: async ({ signal }) => (await m8Client.listEvalRuns({ limit: 20 }, signal)).data,
    retry: false,
  });

  // Sync policy draft from server
  const storedPolicy = policyQuery.data;
  const policySyncKey = storedPolicy
    ? `${storedPolicy.rev}:${storedPolicy.allowL1WorkspaceAuto}:${storedPolicy.scanOcrMode}:${storedPolicy.concurrencySoftLimit}:${storedPolicy.credits24hSoftLimit}`
    : '';

  useEffect(() => {
    if (!storedPolicy) return;
    setAllowL1WsAuto(Boolean(storedPolicy.allowL1WorkspaceAuto));
    setScanOcrMode(
      storedPolicy.scanOcrMode === 'offline_ocr_only' ? 'offline_ocr_only' : 'controlled_vlm',
    );
    setConcurrencySoftLimit(storedPolicy.concurrencySoftLimit);
    setCredits24hSoftLimit(storedPolicy.credits24hSoftLimit);
  }, [policySyncKey, storedPolicy]);

  const isPolicyDirty = useMemo(() => {
    if (!storedPolicy) return false;
    return (
      allowL1WsAuto !== Boolean(storedPolicy.allowL1WorkspaceAuto) ||
      scanOcrMode !== storedPolicy.scanOcrMode ||
      concurrencySoftLimit !== storedPolicy.concurrencySoftLimit ||
      credits24hSoftLimit !== storedPolicy.credits24hSoftLimit
    );
  }, [storedPolicy, allowL1WsAuto, scanOcrMode, concurrencySoftLimit, credits24hSoftLimit]);

  // ── Mutations ────────────────────────────────────────────────────────────

  const stepUpMutation = useMutation({
    mutationFn: async (returnPath: string) =>
      api.requestStepUp({
        acrValues: 'aal2',
        returnTo: returnPath,
      }),
    onSuccess: res => {
      setStepUpUrl(res.data.authorizeUrl);
    },
    onError: err => {
      setActionError(formatApiProblemMessage(err, locale));
    },
  });

  const handleRecheckSession = async () => {
    setCheckingSession(true);
    try {
      const me = await api.getAuthMe();
      queryClient.setQueryData(AUTH_ME_QUERY_KEY, me.data);
      if (me.data.tenantId !== session.tenantId || me.data.sub !== session.sub) return;
      if (isAal2Session(me.data.acr)) {
        setStepUpRequired(false);
        setStepUpUrl(null);
        setActionError(null);
      }
      // Recheck read access only. Decisions and mutations always require another click.
      if (section === 'approvals') {
        await Promise.all([
          approvalsQuery.refetch(),
          ...(previewApprovalId ? [approvalPreviewQuery.refetch(), approvalDetailQuery.refetch()] : []),
        ]);
      } else if (section === 'policy' && isStepUpRequiredError(policyQuery.error)) {
        await policyQuery.refetch();
      }
    } catch (err) {
      setActionError(formatApiProblemMessage(err, locale));
    } finally {
      setCheckingSession(false);
    }
  };

  const decideMutation = useMutation({
    mutationFn: async ({
      ticket,
      decision,
      reason,
    }: {
      ticket: ApprovalTicketView;
      decision: 'approve' | 'deny';
      reason?: string;
    }) =>
      m8Client.decideApproval(ticket.id, {
        decision,
        reason: reason?.trim() || undefined,
        baseRev: ticket.rev,
        domainDigest: ticket.domainDigest,
      }),
    onSuccess: async (res, vars) => {
      setActionError(null);
      setStepUpRequired(false);

      // Targeted invalidation ONLY — never blanket invalidateQueries().
      await invalidateM7Domains(queryClient, session.tenantId, {
        domains: ['agent_approvals', 'overview', 'audit_logs'],
        dataChanged: res.meta.dataChanged,
      });

      if (vars.decision === 'approve') {
        const affectedDomains = inferBusinessDomainsForOp(vars.ticket.opName);
        await invalidateFromDataChanged(queryClient, session.tenantId, {
          track: vars.ticket.targetTrack,
          domains: affectedDomains,
          entityIds: vars.ticket.targetEntityId ? [vars.ticket.targetEntityId] : [],
        });
      }

      if (vars.decision === 'approve') {
        setNotice({
          status: 'success',
          title: msg.approvals.approvedNoticeTitle,
          description: msg.approvals.approvedNoticeDesc(
            `${vars.ticket.opName}.${vars.ticket.action}`,
            Boolean(res.data.idempotentReplay),
          ),
        });
      } else {
        setNotice({
          status: 'info',
          title: msg.approvals.deniedNoticeTitle,
          description: msg.approvals.deniedNoticeDesc(vars.ticket.id),
        });
      }
    },
    onError: (err, vars) => {
      setActionError(formatApiProblemMessage(err, locale));
      if (isStepUpRequiredError(err)) {
        setStepUpRequired(true);
        stepUpMutation.mutate(
          `/agent-governance?section=approvals&approvalId=${encodeURIComponent(vars.ticket.id)}`,
        );
        return;
      }
      void queryClient.invalidateQueries({
        queryKey: businessQueryKey(session.tenantId, { kind: 'live' }, 'agent_approvals', {}).slice(
          0,
          5,
        ),
      });
    },
  });

  const reprepareMutation = useMutation({
    mutationFn: async (ticket: ApprovalTicketView) =>
      m8Client.reprepareApproval(ticket.id, {
        baseRev: ticket.rev,
        reason: reasonByTicketId[ticket.id]?.trim() || undefined,
      }),
    onSuccess: async res => {
      setActionError(null);
      setStepUpRequired(false);
      await invalidateM7Domains(queryClient, session.tenantId, {
        domains: ['agent_approvals', 'audit_logs'],
        dataChanged: res.meta.dataChanged,
      });
      const nextTicket = res.data.item;
      onUpdateSearch({ section: 'approvals', status: 'pending', approvalId: nextTicket.id });
      setNotice({
        status: 'success',
        title: msg.approvals.repreparedNoticeTitle,
        description: msg.approvals.repreparedNoticeDesc(
          nextTicket.id,
          nextTicket.baseRev !== null && nextTicket.baseRev !== undefined
            ? `v${nextTicket.baseRev}`
            : `rev v${nextTicket.rev}`,
        ),
      });
    },
    onError: err => {
      setActionError(formatApiProblemMessage(err, locale));
      setStepUpRequired(isStepUpRequiredError(err));
    },
  });

  const updatePolicyMutation = useMutation({
    mutationFn: async (payload: UpdateAgentPolicyInput) => m8Client.updatePolicy(payload),
    onSuccess: async res => {
      setActionError(null);
      setStepUpRequired(false);
      setIsPolicyRevConflict(false);
      await invalidateM7Domains(queryClient, session.tenantId, {
        domains: ['agent_policy', 'overview', 'audit_logs', 'identity'],
        dataChanged: res.meta.dataChanged,
      });
      setNotice({
        status: 'success',
        title: msg.runGate.savedNoticeTitle,
        description: msg.runGate.savedNoticeDesc(res.data.rev),
      });
    },
    onError: err => {
      setActionError(formatApiProblemMessage(err, locale));
      if (isStepUpRequiredError(err)) {
        setStepUpRequired(true);
        stepUpMutation.mutate('/agent-governance?section=policy');
        return;
      }
      if (isConfigRevConflictError(err)) {
        setIsPolicyRevConflict(true);
      }
    },
  });

  // ── Derived Data ─────────────────────────────────────────────────────────

  const approvalsData = approvalsQuery.isError ? undefined : approvalsQuery.data;
  const approvalsList = approvalsData?.items ?? [];
  const counts = approvalsData?.counts;
  const pendingCount = counts
    ? counts.pending + counts.pendingExternalCiba
    : approvalsList.filter(t => t.status === 'pending' || t.status === 'pending_external_ciba')
        .length;
  const totalApprovalsCount = counts
    ? counts.pending +
      counts.pendingExternalCiba +
      counts.approved +
      counts.consumed +
      counts.denied +
      counts.expired +
      counts.invalidated
    : (approvalsData?.totalCount ?? approvalsList.length);
  const isScopedToSelf = Boolean(approvalsData?.scopedToSelf || approvalsData?.scope === 'self');

  const publicOrigin = resolvePublicOrigin();
  const mcpEndpointUrl = `${publicOrigin}/mcp`;
  const rfc9728Url = `${publicOrigin}/.well-known/oauth-protected-resource`;

  const generatedMcpJson = useMemo(
    () => buildExternalMcpClientConfig(mcpConfigTarget, mcpEndpointUrl, rfc9728Query.data),
    [mcpConfigTarget, mcpEndpointUrl, rfc9728Query.data],
  );

  const sandboxClientOptions = useMemo(() => {
    const base = [{ value: 'console-mcp-sandbox', label: 'console-mcp-sandbox' }];
    const agents = tenantAgentsQuery.data?.items ?? [];
    for (const agent of agents) {
      if (agent.agentSub && !base.some(opt => opt.value === agent.agentSub)) {
        base.push({
          value: agent.agentSub,
          label: `${agent.displayName} (${agent.agentSub})`,
        });
      }
    }
    return base;
  }, [tenantAgentsQuery.data?.items]);

  const driftReport = useMemo(() => computeVerifyProfileToolsReport(), []);
  const toolPermissions = useMemo(
    () => isAgentFeatureEntitled(session.entitlements)
      ? session.permissions
      : session.permissions.filter(permission => permission !== 'busbox.agent.use'),
    [session.entitlements, session.permissions],
  );
  const toolsetProfiles = useMemo(
    () => buildAllToolsetProfiles(toolPermissions, locale),
    [toolPermissions, locale],
  );
  const allActiveTools = useMemo(
    () => buildActiveOperationCatalog(toolPermissions, locale),
    [toolPermissions, locale],
  );
  const deferredM6Tools = useMemo(() => buildDeferredM6Catalog(locale), [locale]);

  const filteredActiveTools = useMemo(() => {
    const kw = toolKeyword.trim().toLowerCase();
    return allActiveTools.filter(tool => {
      if (selectedToolset !== 'ALL' && !tool.toolsets.includes(selectedToolset)) return false;
      if (tierFilter !== 'ALL' && tool.maxRiskTier !== tierFilter) return false;
      if (kw) {
        const hay = [
          tool.opName,
          tool.title,
          tool.description,
          tool.moduleKey,
          ...tool.actionNames,
          ...tool.requiredPermissions,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(kw)) return false;
      }
      return true;
    });
  }, [allActiveTools, selectedToolset, tierFilter, toolKeyword]);

  const creditQuota = entitlementsQuery.data?.items?.find(row => row.key === 'busbox.quota.agent_credits_24h');
  const concurrentQuota = entitlementsQuery.data?.items?.find(row => row.key === 'busbox.quota.agent_max_concurrency');
  const usedCredits24h = creditQuota?.used ?? entitlementsQuery.data?.usage?.creditsUsed24h;
  const effectiveCredits = creditQuota?.effectiveLimit;
  const hasUsage = typeof usedCredits24h === 'number' && Number.isSafeInteger(usedCredits24h) && usedCredits24h >= 0;
  const showCreditsProgress = hasUsage && typeof effectiveCredits === 'number' &&
    Number.isSafeInteger(effectiveCredits) && effectiveCredits > 0;
  const creditsRatio = showCreditsProgress ? usedCredits24h / effectiveCredits : 0;
  const quotaLabels = getMessages(locale).assistant.collab;
  const unknownQuota = locale === 'en-US' ? 'Unverified quota' : '额度未核实';

  const evalRuns = evalsQuery.data?.items ?? [];
  const latestEvalRun = evalRuns[0];
  const latestEvalSuites = useMemo(
    () => extractEvalSuiteBreakdown(latestEvalRun),
    [latestEvalRun],
  );
  const latestStudioTokens = useMemo(
    () => extractEvalStudioTokensAvg(latestEvalRun),
    [latestEvalRun],
  );

  // ── Handlers ─────────────────────────────────────────────────────────────

  const handleSavePolicy = () => {
    if (!storedPolicy) return;
    setActionError(null);
    setNotice(null);
    setIsPolicyRevConflict(false);
    updatePolicyMutation.mutate({
      baseRev: storedPolicy.rev,
      allowL1WorkspaceAuto: allowL1WsAuto,
      concurrencySoftLimit,
      credits24hSoftLimit,
      scanOcrMode,
    });
  };

  const handleResetPolicy = () => {
    if (!storedPolicy) return;
    setAllowL1WsAuto(Boolean(storedPolicy.allowL1WorkspaceAuto));
    setScanOcrMode(
      storedPolicy.scanOcrMode === 'offline_ocr_only' ? 'offline_ocr_only' : 'controlled_vlm',
    );
    setConcurrencySoftLimit(storedPolicy.concurrencySoftLimit);
    setCredits24hSoftLimit(storedPolicy.credits24hSoftLimit);
    setActionError(null);
    setIsPolicyRevConflict(false);
  };

  const handleSandboxCall = async (
    scenario: 'initialize' | 'tools_list' | 'l0_scan' | 'l2_config',
  ) => {
    setSandboxPendingAction(scenario);
    setActionError(null);
    try {
      let res: McpSandboxCallResult;
      if (scenario === 'initialize') {
        res = await m8Client.mcpInitialize();
      } else if (scenario === 'tools_list') {
        res = await m8Client.mcpListTools();
      } else if (scenario === 'l0_scan') {
        res = await m8Client.mcpCallTool(
          'm1_health_r13',
          { action: 'scan', track: { kind: 'live' } },
          {
            sandboxClientId,
            bearerToken: sandboxBearerToken.trim() || undefined,
          },
        );
      } else {
        res = await m8Client.mcpCallTool(
          'm7_tenant_config',
          {
            action: 'update',
            baseRev: 1,
            payload: { sameRouteSingleBind: true },
          },
          {
            sandboxClientId,
            bearerToken: sandboxBearerToken.trim() || undefined,
          },
        );
      }

      const rawJson = JSON.stringify(res.raw, null, 2);

      if (res.approvalRequired) {
        await invalidateM7Domains(queryClient, session.tenantId, {
          domains: ['agent_approvals'],
        });
        setSandboxOutput({
          kind: 'warning',
          title: msg.mcp.sandboxResultApprovalTitle,
          summary: `${res.approvalRequired.approvalId} · ${res.approvalRequired.riskLevel ?? 'L2'} · ${shortenDigest(res.approvalRequired.domainDigest ?? '')}`,
          approvalId: res.approvalRequired.approvalId,
          rawJson,
        });
        return;
      }

      if (res.isError) {
        setSandboxOutput({
          kind: 'error',
          title: msg.mcp.sandboxResultErrorTitle,
          summary: res.errorMessage?.includes('busbox.feature.external_mcp')
            ? msg.mcp.sandboxPlanDenied
            : res.errorMessage ?? `HTTP ${res.httpStatus}`,
          rawJson,
        });
        return;
      }

      let summary = `HTTP ${res.httpStatus}`;
      if (scenario === 'tools_list') {
        const toolsArr = (res.raw as { result?: { tools?: Array<{ name?: string }> } }).result
          ?.tools;
        if (Array.isArray(toolsArr)) {
          const m6Leaks = toolsArr.filter(t => String(t.name ?? '').startsWith('m6_')).length;
          summary = `HTTP ${res.httpStatus} · tools=${toolsArr.length} · m6_leaks=${m6Leaks}`;
        }
      } else if (scenario === 'initialize') {
        const srv = (
          res.raw as { result?: { serverInfo?: { name?: string; version?: string } } }
        ).result?.serverInfo;
        if (srv?.name) {
          summary = `HTTP ${res.httpStatus} · ${srv.name} ${srv.version ?? ''}`.trim();
        }
      }

      setSandboxOutput({
        kind: 'success',
        title: msg.mcp.sandboxResultOkTitle,
        summary,
        rawJson,
      });
    } catch (err) {
      const formatted = formatApiProblemMessage(err, locale);
      setSandboxOutput({
        kind: 'error',
        title: msg.mcp.sandboxResultErrorTitle,
        summary: `${formatted.title}: ${formatted.description}`,
        rawJson: JSON.stringify({ error: formatted.code, message: formatted.description }, null, 2),
      });
    } finally {
      setSandboxPendingAction(null);
    }
  };

  // ── Sidebar Navigation ───────────────────────────────────────────────────

  const navItems: ReadonlyArray<{
    key: AgentGovernanceSectionKey;
    label: string;
    description: string;
    icon: typeof ShieldCheckIcon;
  }> = [
    {
      key: 'approvals',
      label: msg.sections.approvals.label,
      description: msg.sections.approvals.description,
      icon: InboxArrowDownIcon,
    },
    {
      key: 'mcp-server',
      label: msg.sections.externalMcp.label,
      description: msg.sections.externalMcp.description,
      icon: GlobeAltIcon,
    },
    {
      key: 'policy',
      label: msg.sections.policy.label,
      description: msg.sections.policy.description,
      icon: ShieldCheckIcon,
    },
    {
      key: 'tools',
      label: msg.sections.tools.label,
      description: msg.sections.tools.description,
      icon: CpuChipIcon,
    },
    {
      key: 'evals',
      label: msg.sections.evals.label,
      description: msg.sections.evals.description,
      icon: BeakerIcon,
    },
  ];

  const activeNav = navItems.find(item => item.key === section) ?? navItems[0];

  const navList = (
    <List edge="flush" density="balanced">
      {navItems.map(item => (
        <ListItem
          key={item.key}
          isSelected={!isNarrow && section === item.key}
          startContent={<Icon icon={item.icon} size="sm" />}
          label={item.label}
          endContent={
            item.key === 'approvals' && pendingCount > 0 ? (
              <Badge label={pendingCount} variant="warning" />
            ) : isNarrow ? (
              <Icon icon={ChevronRightIcon} size="sm" />
            ) : undefined
          }
          onClick={() => {
            setActionError(null);
            onUpdateSearch({ section: item.key });
            if (isNarrow) setNarrowDetail(true);
          }}
        />
      ))}
    </List>
  );

  // ── Shared Step-Up Banner ────────────────────────────────────────────────

  const renderStepUpBanner = (required: boolean) =>
    required ? (
      <VStack gap={3} width="100%">
        <Banner
          status="warning"
          title={msg.approvals.stepUpTitle(session.acr)}
          description={msg.approvals.stepUpDesc}
          endContent={
            <HStack gap={2} wrap="wrap">
              <Button
                size="sm"
                variant="primary"
                label={msg.approvals.startStepUpBtn}
                isLoading={stepUpMutation.isPending}
                onClick={() =>
                  stepUpMutation.mutate(`/agent-governance?section=${encodeURIComponent(section)}`)
                }
              />
              <Button
                size="sm"
                variant="secondary"
                label={msg.approvals.recheckSessionBtn}
                isLoading={checkingSession}
                onClick={() => void handleRecheckSession()}
              />
            </HStack>
          }
        />
        {stepUpUrl && (
          <Section variant="muted" padding={3} width="100%">
            <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2} width="100%">
              <Text type="supporting">{msg.approvals.stepUpLinkIntro}</Text>
              <Link href={stepUpUrl} target="_blank" rel="noopener noreferrer">
                {msg.approvals.stepUpLinkLabel}
              </Link>
            </HStack>
          </Section>
        )}
      </VStack>
    ) : null;

  // ── Section Renderers ────────────────────────────────────────────────────

  const renderSection = () => {
    switch (section) {
      // ── Section 1: Approval Center ───────────────────────────────────────
      case 'approvals':
        return (
          <VStack gap={5} width="100%">
            {renderStepUpBanner(stepUpRequired || !!approvalsData?.reviewStepUpRequired ||
              isStepUpRequiredError(approvalsQuery.error))}

            {isScopedToSelf && (
              <Banner
                status="info"
                title={msg.approvals.scopedToSelfBannerTitle}
                description={msg.approvals.scopedToSelfBannerBody}
              />
            )}

            {approvalsQuery.isError && (
              <Banner
                status="error"
                title={formatApiProblemMessage(approvalsQuery.error, locale).title}
                description={formatApiProblemMessage(approvalsQuery.error, locale).description}
                endContent={
                  <Button
                    size="sm"
                    variant="secondary"
                    label={msg.retryBtn}
                    onClick={() => void approvalsQuery.refetch()}
                  />
                }
              />
            )}

            {/* Filter Toolbar */}
            <HStack hAlign="between" vAlign="center" wrap="wrap" gap={3} width="100%">
              <SegmentedControl
                label={msg.sections.approvals.label}
                size="sm"
                value={approvalScopeTab}
                onChange={v => {
                  if (v === 'pending' || v === 'all') {
                    onUpdateSearch({ status: v });
                  }
                }}
              >
                <SegmentedControlItem
                  value="pending"
                  label={msg.approvals.filterPending(pendingCount)}
                />
                <SegmentedControlItem
                  value="all"
                  label={msg.approvals.filterAll(totalApprovalsCount)}
                />
              </SegmentedControl>

              <HStack gap={2} vAlign="center" wrap="wrap">
                <VStack className="bb-gov-search-slot">
                  <FilterSearchInput
                    label={msg.approvals.searchPlaceholder}
                    placeholder={msg.approvals.searchPlaceholder}
                    value={approvalKeyword}
                    onChange={setApprovalKeyword}
                  />
                </VStack>
                <VStack className="bb-gov-filter-slot">
                  <Selector
                    label={msg.approvals.riskFilterLabel}
                    isLabelHidden
                    size="sm"
                    value={riskFilter}
                    onChange={v => {
                      if (v === 'all' || v === 'L1' || v === 'L2') setRiskFilter(v);
                    }}
                    options={[
                      { value: 'all', label: msg.approvals.riskAll },
                      { value: 'L1', label: msg.approvals.riskL1 },
                      { value: 'L2', label: msg.approvals.riskL2 },
                    ]}
                  />
                </VStack>
                <VStack className="bb-gov-filter-slot">
                  <Selector
                    label={msg.approvals.channelFilterLabel}
                    isLabelHidden
                    size="sm"
                    value={channelFilter}
                    onChange={v => {
                      if (v === 'all' || v === 'busbox_native' || v === 'external_mcp') {
                        setChannelFilter(v);
                      }
                    }}
                    options={[
                      { value: 'all', label: msg.approvals.channelAll },
                      { value: 'busbox_native', label: msg.approvals.channelNative },
                      { value: 'external_mcp', label: msg.approvals.channelExternalMcp },
                    ]}
                  />
                </VStack>
                <Button
                  size="sm"
                  variant="ghost"
                  label={msg.refreshBtn}
                  icon={<Icon icon={ArrowPathIcon} size="sm" />}
                  isLoading={approvalsQuery.isFetching}
                  onClick={() => void approvalsQuery.refetch()}
                />
              </HStack>
            </HStack>

            {approvalsQuery.isLoading ? (
              <Section variant="muted" padding={4} width="100%">
                <Text type="supporting" color="secondary">
                  {msg.loadingText}
                </Text>
              </Section>
            ) : approvalsList.length === 0 ? (
              <Card elevation="none" padding={6} width="100%">
                <EmptyState
                  icon={<Icon icon={CheckCircleIcon} size="lg" />}
                  title={
                    approvalScopeTab === 'pending'
                      ? msg.approvals.emptyPendingTitle
                      : msg.approvals.emptyAllTitle
                  }
                  description={
                    approvalScopeTab === 'pending'
                      ? msg.approvals.emptyPendingDesc
                      : msg.approvals.emptyAllDesc
                  }
                />
              </Card>
            ) : (
              <VStack gap={4} width="100%">
                {approvalsList.map(ticket => {
                  const statusMeta = statusMetaForTicket(ticket.status, msg.approvals);
                  const trackLabel = formatTrackLabel(
                    ticket.targetTrack,
                    ticket.targetTrackKind,
                    ticket.targetWorkspaceId,
                    msg.approvals,
                  );
                  const isHighlighted = Boolean(search.approvalId && search.approvalId === ticket.id);
                  const isActionablePending =
                    (ticket.status === 'pending' || ticket.status === 'pending_external_ciba') &&
                    !ticket.isExpired;
                  const canReprepare =
                    ticket.status === 'expired' ||
                    ticket.status === 'invalidated' ||
                    (ticket.isExpired && ticket.status !== 'consumed' && ticket.status !== 'denied');
                  const fieldChanges = Array.isArray(ticket.diffPreview?.fieldChanges)
                    ? ticket.diffPreview.fieldChanges
                    : [];
                  const currentTargetRev =
                    typeof ticket.diffPreview?.currentTargetRev === 'number'
                      ? ticket.diffPreview.currentTargetRev
                      : null;
                  const revDrifted =
                    ticket.baseRev !== null &&
                    currentTargetRev !== null &&
                    ticket.baseRev !== currentTargetRev;
                  const isDecidingThis =
                    decideMutation.isPending && decideMutation.variables?.ticket.id === ticket.id;
                  const isRepreparingThis =
                    reprepareMutation.isPending && reprepareMutation.variables?.id === ticket.id;

                  return (
                    <Card
                      key={ticket.id}
                      padding={4}
                      elevation="none"
                      width="100%"
                      className={isHighlighted ? 'bb-gov-ticket-highlighted' : undefined}
                    >
                      <VStack gap={3} width="100%">
                        {/* Header Row */}
                        <HStack hAlign="between" vAlign="start" wrap="wrap" gap={2} width="100%">
                          <VStack gap={1}>
                            <HStack gap={1.5} vAlign="center" wrap="wrap">
                              <Token
                                size="sm"
                                color={ticket.riskLevel === 'L2' ? 'red' : 'blue'}
                                icon={
                                  <Icon
                                    icon={ticket.riskLevel === 'L2' ? LockClosedIcon : ShieldCheckIcon}
                                    size="sm"
                                  />
                                }
                                label={
                                  ticket.riskLevel === 'L2'
                                    ? msg.approvals.riskBadgeL2
                                    : msg.approvals.riskBadgeL1
                                }
                              />
                              <Token
                                size="sm"
                                color={ticket.sourceChannel === 'external_mcp' ? 'purple' : 'blue'}
                                label={
                                  ticket.sourceChannel === 'external_mcp'
                                    ? msg.approvals.sourceExternalMcpBadge(
                                        ticket.actSub ?? 'external-mcp',
                                      )
                                    : msg.approvals.sourceNativeBadge
                                }
                              />
                              {ticket.approvalMode === 'external_ciba_rar' && (
                                <Token
                                  size="sm"
                                  color="purple"
                                  label={msg.approvals.modeCibaBadge}
                                />
                              )}
                              <Token
                                size="sm"
                                color={ticket.targetTrackKind === 'workspace' ? 'blue' : 'orange'}
                                label={trackLabel}
                              />
                              {ticket.repreparedFromId && (
                                <Token
                                  size="sm"
                                  color="gray"
                                  label={msg.approvals.repreparedFromBadge(ticket.repreparedFromId)}
                                />
                              )}
                            </HStack>
                            <Heading level={3}>
                              {ticket.diffPreview?.summary || `${ticket.opName}.${ticket.action}`}
                            </Heading>
                            <HStack gap={2} vAlign="center" wrap="wrap">
                              <Text type="code" color="secondary">
                                {`${ticket.opName}.${ticket.action}`}
                              </Text>
                              <Text type="code" color="secondary">
                                {ticket.id}
                              </Text>
                            </HStack>
                          </VStack>

                          <HStack gap={1.5} vAlign="center">
                            <StatusDot variant={statusMeta.variant} label={statusMeta.label} />
                            <Text type="supporting" weight="semibold">
                              {statusMeta.label}
                            </Text>
                          </HStack>
                        </HStack>

                        {/* Locked Identity, BaseRev & SHA-256 Digest */}
                        <Card variant="muted" elevation="none" padding={3} width="100%">
                          <HStack hAlign="between" vAlign="center" wrap="wrap" gap={3} width="100%">
                            <HStack gap={2} vAlign="center" wrap="wrap">
                              <Avatar name={ticket.requestedBySub} size="xsm" tooltip={false} />
                              <Text type="supporting">
                                {`${msg.approvals.requesterLabel}: `}
                                <Text type="code">{ticket.requestedBySub}</Text>
                              </Text>
                              {ticket.actSub && (
                                <Text type="supporting" color="secondary">
                                  {`${msg.approvals.agentLabel}: `}
                                  <Text type="code">{ticket.actSub}</Text>
                                </Text>
                              )}
                              <Text type="supporting" color="secondary">
                                {`${msg.approvals.baseRevLabel}: `}
                                <Text type="code" hasTabularNumbers>
                                  {ticket.baseRev !== null && ticket.baseRev !== undefined
                                    ? `v${ticket.baseRev}`
                                    : '—'}
                                </Text>
                              </Text>
                              <Text type="supporting" color="secondary">
                                {`${msg.approvals.ticketRevLabel}: `}
                                <Text type="code" hasTabularNumbers>
                                  {`v${ticket.rev}`}
                                </Text>
                              </Text>
                            </HStack>
                            <HStack gap={1} vAlign="center">
                              <Icon icon={LockClosedIcon} size="sm" color="secondary" />
                              <Text type="code" color="secondary" className="bb-approval-card-digest">
                                {shortenDigest(ticket.domainDigest)}
                              </Text>
                            </HStack>
                          </HStack>
                        </Card>

                        {/* Field-Level Diff & Prechecks */}
                        <Grid columns={{ minWidth: 240, max: 2 }} gap={4}>
                          <VStack gap={1.5}>
                            <Text type="label" color="secondary">
                              {msg.approvals.diffHeading}
                            </Text>
                            {fieldChanges.length > 0 ? (
                              fieldChanges.map((fc, idx) => (
                                <HStack key={`${fc.field}-${idx}`} gap={1.5} vAlign="start" wrap="wrap">
                                  <Text type="code" weight="semibold">
                                    {fc.field}
                                  </Text>
                                  <Text type="supporting" color="secondary">
                                    {`${formatDiffValue(fc.before)} -> ${formatDiffValue(fc.after)}`}
                                  </Text>
                                </HStack>
                              ))
                            ) : (
                              <Text type="supporting" color="secondary">
                                {msg.approvals.noDiffChanges}
                              </Text>
                            )}
                          </VStack>

                          <VStack gap={1.5}>
                            <Text type="label" color="secondary">
                              {msg.approvals.checksHeading}
                            </Text>
                            <HStack gap={1.5} vAlign="center">
                              <Icon icon={CheckCircleIcon} size="sm" color="green" />
                              <Text type="supporting">
                                {msg.approvals.checkTrackLocked(trackLabel)}
                              </Text>
                            </HStack>
                            <HStack gap={1.5} vAlign="center">
                              <Icon icon={CheckCircleIcon} size="sm" color="green" />
                              <Text type="supporting">{msg.approvals.checkDigestFrozen}</Text>
                            </HStack>
                            <HStack gap={1.5} vAlign="center">
                              <Icon
                                icon={ticket.isExpired ? XCircleIcon : CheckCircleIcon}
                                size="sm"
                                color={ticket.isExpired ? 'red' : 'green'}
                              />
                              <Text type="supporting">
                                {ticket.isExpired
                                  ? msg.approvals.checkExpired
                                  : `${msg.approvals.checkNotExpired} (${formatIsoStamp(ticket.expiresAt, locale)})`}
                              </Text>
                            </HStack>
                            {revDrifted && ticket.baseRev !== null && currentTargetRev !== null ? (
                              <HStack gap={1.5} vAlign="center">
                                <Icon icon={XCircleIcon} size="sm" color="red" />
                                <Text type="supporting">
                                  {msg.approvals.checkRevDrifted(ticket.baseRev, currentTargetRev)}
                                </Text>
                              </HStack>
                            ) : (
                              <HStack gap={1.5} vAlign="center">
                                <Icon icon={CheckCircleIcon} size="sm" color="green" />
                                <Text type="supporting">
                                  {msg.approvals.checkRevAligned(
                                    ticket.baseRev !== null && ticket.baseRev !== undefined
                                      ? `v${ticket.baseRev}`
                                      : `ticket v${ticket.rev}`,
                                  )}
                                </Text>
                              </HStack>
                            )}
                          </VStack>
                        </Grid>

                        {ticket.approvalMode === 'external_ciba_rar' &&
                          ticket.status === 'pending_external_ciba' && (
                            <Banner status="info" title={msg.approvals.cibaNotice} />
                          )}

                        {ticket.invalidationReason && (
                          <Text type="supporting" color="secondary">
                            {`${msg.approvals.invalidationPrefix}: ${ticket.invalidationReason}`}
                          </Text>
                        )}

                        {isActionablePending && canDecide && (
                          <TextInput
                            label={msg.approvals.decisionReasonPlaceholder}
                            isLabelHidden
                            size="sm"
                            width="100%"
                            placeholder={msg.approvals.decisionReasonPlaceholder}
                            value={reasonByTicketId[ticket.id] ?? ''}
                            onChange={val =>
                              setReasonByTicketId(prev => ({ ...prev, [ticket.id]: val }))
                            }
                          />
                        )}

                        <Divider />

                        {/* Footer Actions */}
                        <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2} width="100%">
                          <HStack gap={2} vAlign="center" wrap="wrap">
                            <Button
                              size="sm"
                              variant="ghost"
                              label={msg.approvals.previewBtn}
                              icon={<Icon icon={EyeIcon} size="sm" />}
                              onClick={() => setPreviewApprovalId(ticket.id)}
                            />
                            {ticket.decidedBySub && (
                              <Text type="supporting" color="secondary">
                                {msg.approvals.decidedFooter(
                                  ticket.decidedBySub,
                                  ticket.approverAcr ?? '—',
                                  formatIsoStamp(ticket.decidedAt, locale),
                                )}
                              </Text>
                            )}
                          </HStack>

                          <HStack gap={2} vAlign="center" wrap="wrap">
                            {canReprepare && (
                              <Button
                                size="sm"
                                variant="secondary"
                                label={msg.approvals.reprepareBtn}
                                icon={<Icon icon={ArrowPathIcon} size="sm" />}
                                isLoading={isRepreparingThis}
                                onClick={event => {
                                  if (!isTrustedUserClick(event as TrustedClickEventLike)) return;
                                  reprepareMutation.mutate(ticket);
                                }}
                              />
                            )}
                            {isActionablePending && (
                              <>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  label={msg.approvals.rejectBtn}
                                  isDisabled={!canDecide || isDecidingThis}
                                  onClick={event => {
                                    if (!isTrustedUserClick(event as TrustedClickEventLike)) return;
                                    decideMutation.mutate({
                                      ticket,
                                      decision: 'deny',
                                      reason: reasonByTicketId[ticket.id],
                                    });
                                  }}
                                />
                                {ticket.approvalMode !== 'external_ciba_rar' && (
                                  <Button
                                    size="sm"
                                    variant="primary"
                                    label={msg.approvals.approveBtn}
                                    icon={<Icon icon={CheckCircleIcon} size="sm" />}
                                    isDisabled={!canDecide || isDecidingThis}
                                    isLoading={isDecidingThis}
                                    onClick={event => {
                                      if (!isTrustedUserClick(event as TrustedClickEventLike)) return;
                                      decideMutation.mutate({
                                        ticket,
                                        decision: 'approve',
                                        reason: reasonByTicketId[ticket.id],
                                      });
                                    }}
                                  />
                                )}
                              </>
                            )}
                          </HStack>
                        </HStack>
                      </VStack>
                    </Card>
                  );
                })}
              </VStack>
            )}
          </VStack>
        );

      // ── Section 2: External MCP Integration ──────────────────────────────
      case 'mcp-server': {
        const meta = rfc9728Query.data;
        const agentsData = tenantAgentsQuery.data;
        const agentRows = (agentsData?.items ?? []) as AgentRow[];
        return (
          <VStack gap={6} width="100%">
            {/* Streamable HTTP Endpoint + RFC 9728 Discovery */}
            <Card elevation="none" padding={4} width="100%">
              <VStack gap={3} width="100%">
                <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2} width="100%">
                  <VStack gap={0.5}>
                    <HStack gap={1.5} vAlign="center" wrap="wrap">
                      <Heading level={3}>{msg.mcp.serverTitle}</Heading>
                      <Token size="sm" color="green" label={msg.mcp.serverStatusOnline} />
                      <Token size="sm" color="blue" label={msg.mcp.serverProtocolBadge} />
                      <Token
                        size="sm"
                        label={msg.mcp.serverToolsBadge(driftReport.activeCount)}
                      />
                    </HStack>
                    <Text type="code" color="secondary">
                      {`POST ${mcpEndpointUrl}`}
                    </Text>
                  </VStack>
                  <Button
                    size="sm"
                    variant="secondary"
                    label={msg.mcp.copyEndpointBtn}
                    icon={<Icon icon={ClipboardDocumentIcon} size="sm" />}
                    onClick={() => {
                      navigator.clipboard?.writeText(mcpEndpointUrl).catch(() => undefined);
                      setNotice({
                        status: 'success',
                        title: msg.mcp.endpointCopiedTitle,
                        description: msg.mcp.endpointCopiedDesc(mcpEndpointUrl),
                      });
                    }}
                  />
                </HStack>
                <Text type="supporting" color="secondary">
                  {msg.mcp.serverSummary}
                </Text>

                <Divider />

                <VStack gap={2} width="100%">
                  <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2} width="100%">
                    <Text type="label" weight="semibold">
                      {msg.mcp.rfc9728Heading}
                    </Text>
                    <Text type="code" color="secondary">
                      {`GET ${rfc9728Url}`}
                    </Text>
                  </HStack>
                  {meta ? (
                    <MetadataList label={{ position: 'start', width: '13rem' }}>
                      <MetadataListItem label={msg.mcp.rfc9728ResourceLabel}>
                        <Text type="code">{meta.resource}</Text>
                      </MetadataListItem>
                      <MetadataListItem label={msg.mcp.rfc9728AuthServersLabel}>
                        <Text type="code">
                          {(meta.authorization_servers ?? []).join(', ') || '—'}
                        </Text>
                      </MetadataListItem>
                      <MetadataListItem label={msg.mcp.rfc9728ScopesLabel}>
                        <Text type="code">
                          {(meta.scopes_supported ?? []).join(', ') || '—'}
                        </Text>
                      </MetadataListItem>
                      <MetadataListItem label={msg.mcp.rfc9728BearerLabel}>
                        <Text type="code">
                          {(meta.bearer_methods_supported ?? []).join(', ') || 'header'}
                        </Text>
                      </MetadataListItem>
                    </MetadataList>
                  ) : (
                    <Text type="supporting" color="secondary">
                      {rfc9728Query.isLoading ? msg.loadingText : msg.mcp.rfc9728Unavailable}
                    </Text>
                  )}
                </VStack>
              </VStack>
            </Card>

            {/* Two-Column: Client Config Generator + Live Online Anti-Bypass Sandbox */}
            <Grid columns={{ minWidth: 300, max: 2 }} gap={4}>
              {/* Left: Zero-Secret Client Config Generator */}
              <Card elevation="none" padding={4}>
                <VStack gap={3} width="100%">
                  <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2} width="100%">
                    <Heading level={3}>{msg.mcp.configCardTitle}</Heading>
                    <Button
                      size="sm"
                      variant="ghost"
                      label={msg.mcp.copyJsonBtn}
                      icon={<Icon icon={ClipboardDocumentIcon} size="sm" />}
                      onClick={() => {
                        navigator.clipboard?.writeText(generatedMcpJson).catch(() => undefined);
                        setNotice({
                          status: 'success',
                          title: msg.mcp.jsonCopiedTitle,
                          description: msg.mcp.jsonCopiedDesc(mcpConfigTarget.toUpperCase()),
                        });
                      }}
                    />
                  </HStack>

                  <SegmentedControl
                    label={msg.mcp.targetLabel}
                    size="sm"
                    value={mcpConfigTarget}
                    onChange={v => {
                      if (v === 'claude' || v === 'cursor' || v === 'qoder' || v === 'generic') {
                        setMcpConfigTarget(v);
                      }
                    }}
                  >
                    <SegmentedControlItem value="claude" label={msg.mcp.targetClaude} />
                    <SegmentedControlItem value="cursor" label={msg.mcp.targetCursor} />
                    <SegmentedControlItem value="qoder" label={msg.mcp.targetQoder} />
                    <SegmentedControlItem value="generic" label={msg.mcp.targetGeneric} />
                  </SegmentedControl>

                  <pre className="bb-gov-code-pre">{generatedMcpJson}</pre>

                  <Text type="supporting" color="secondary">
                    {msg.mcp.zeroSecretHint}
                  </Text>
                </VStack>
              </Card>

              {/* Right: Live Online MCP Anti-Bypass Sandbox */}
              <Card elevation="none" padding={4}>
                <VStack gap={3} width="100%">
                  <VStack gap={0.5}>
                    <Heading level={3}>{msg.mcp.sandboxCardTitle}</Heading>
                    <Text type="supporting" color="secondary">
                      {msg.mcp.sandboxCardDesc}
                    </Text>
                  </VStack>

                  <Selector
                    label={msg.mcp.sandboxClientLabel}
                    size="sm"
                    width="100%"
                    value={sandboxClientId}
                    onChange={v => {
                      if (v) setSandboxClientId(v);
                    }}
                    options={sandboxClientOptions}
                  />

                  <Collapsible
                    defaultIsOpen={false}
                    trigger={
                      <Text type="supporting" color="secondary">
                        {msg.mcp.sandboxBearerTrigger}
                      </Text>
                    }
                  >
                    <VStack gap={1.5} paddingBlock={2} width="100%">
                      <TextInput
                        label={msg.mcp.sandboxBearerLabel}
                        size="sm"
                        width="100%"
                        type="password"
                        value={sandboxBearerToken}
                        onChange={setSandboxBearerToken}
                        placeholder={msg.mcp.sandboxBearerPlaceholder}
                      />
                      <Text type="supporting" color="secondary">
                        {msg.mcp.sandboxBearerHint}
                      </Text>
                    </VStack>
                  </Collapsible>

                  <VStack gap={2} width="100%">
                    <Button
                      size="sm"
                      variant="secondary"
                      label={msg.mcp.sandboxBtnInit}
                      icon={<Icon icon={PlayIcon} size="sm" />}
                      isLoading={sandboxPendingAction === 'initialize'}
                      isDisabled={Boolean(sandboxPendingAction)}
                      onClick={() => void handleSandboxCall('initialize')}
                    />
                    <Button
                      size="sm"
                      variant="secondary"
                      label={msg.mcp.sandboxBtnToolsList}
                      icon={<Icon icon={PlayIcon} size="sm" />}
                      isLoading={sandboxPendingAction === 'tools_list'}
                      isDisabled={Boolean(sandboxPendingAction)}
                      onClick={() => void handleSandboxCall('tools_list')}
                    />
                    <Button
                      size="sm"
                      variant="secondary"
                      label={msg.mcp.sandboxBtnL0Scan}
                      icon={<Icon icon={PlayIcon} size="sm" />}
                      isLoading={sandboxPendingAction === 'l0_scan'}
                      isDisabled={Boolean(sandboxPendingAction)}
                      onClick={() => void handleSandboxCall('l0_scan')}
                    />
                    <Button
                      size="sm"
                      variant="primary"
                      label={msg.mcp.sandboxBtnL2Config}
                      icon={<Icon icon={LockClosedIcon} size="sm" />}
                      isLoading={sandboxPendingAction === 'l2_config'}
                      isDisabled={Boolean(sandboxPendingAction)}
                      onClick={() => void handleSandboxCall('l2_config')}
                    />
                  </VStack>

                  {sandboxOutput && (
                    <VStack gap={2} width="100%">
                      <Banner
                        status={sandboxOutput.kind}
                        title={sandboxOutput.title}
                        description={sandboxOutput.summary}
                      />
                      {sandboxOutput.approvalId && (
                        <HStack hAlign="end" width="100%">
                          <Button
                            size="sm"
                            variant="secondary"
                            label={msg.mcp.sandboxJumpApprovalBtn}
                            icon={<Icon icon={ArrowTopRightOnSquareIcon} size="sm" />}
                            onClick={() =>
                              onUpdateSearch({
                                section: 'approvals',
                                status: 'pending',
                                approvalId: sandboxOutput.approvalId ?? '',
                              })
                            }
                          />
                        </HStack>
                      )}
                      <Collapsible
                        defaultIsOpen={false}
                        trigger={
                          <Text type="supporting" color="secondary">
                            {msg.mcp.sandboxRawResponseLabel}
                          </Text>
                        }
                      >
                        <pre className="bb-gov-code-pre">{sandboxOutput.rawJson}</pre>
                      </Collapsible>
                    </VStack>
                  )}
                </VStack>
              </Card>
            </Grid>

            {/* Strictly Read-Only tenant_agents & Sponsor Projection (ZERO Local Secret CRUD!) */}
            <VStack gap={3} width="100%">
              <Card variant="muted" elevation="none" padding={4} width="100%">
                <HStack hAlign="between" vAlign="center" wrap="wrap" gap={3} width="100%">
                  <HStack gap={2} vAlign="center">
                    <Icon icon={ShieldCheckIcon} size="sm" color="blue" />
                    <VStack gap={0.5}>
                      <Text type="label" weight="semibold">
                        {msg.mcp.agentsReadOnlyTitle}
                      </Text>
                      <Text type="supporting" color="secondary">
                        {msg.mcp.agentsReadOnlyDesc}
                      </Text>
                    </VStack>
                  </HStack>
                  <Button
                    size="sm"
                    variant="secondary"
                    label={msg.mcp.agentsManageInGtaBtn}
                    icon={<Icon icon={ArrowTopRightOnSquareIcon} size="sm" />}
                    onClick={() =>
                      setNotice({
                        status: 'info',
                        title: msg.mcp.agentsManageInGtaNoticeTitle,
                        description: msg.mcp.agentsManageInGtaNoticeDesc,
                      })
                    }
                  />
                </HStack>
              </Card>

              {tenantAgentsQuery.isError && (
                <Banner
                  status="error"
                  title={formatApiProblemMessage(tenantAgentsQuery.error, locale).title}
                  description={formatApiProblemMessage(tenantAgentsQuery.error, locale).description}
                />
              )}

              <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2} width="100%">
                <VStack gap={0.5}>
                  <Heading level={3}>{msg.mcp.agentsHeading}</Heading>
                  <Text type="supporting" color="secondary">
                    {msg.mcp.agentsCountMeta(agentsData?.totalCount ?? agentRows.length)}
                  </Text>
                </VStack>
                {agentsData && (
                  <HStack gap={1.5} wrap="wrap">
                    <Token
                      size="sm"
                      color={agentsData.agentFeatureEnabled ? 'green' : 'gray'}
                      label={msg.mcp.agentsFeatureBuiltIn(agentsData.agentFeatureEnabled)}
                    />
                    <Token
                      size="sm"
                      color={agentsData.externalMcpEnabled ? 'green' : 'gray'}
                      label={msg.mcp.agentsFeatureExternalMcp(agentsData.externalMcpEnabled)}
                    />
                    <Token size="sm" color="blue" label={agentsData.source} />
                  </HStack>
                )}
              </HStack>

              {tenantAgentsQuery.isLoading ? (
                <Text type="supporting" color="secondary">
                  {msg.loadingText}
                </Text>
              ) : agentRows.length === 0 ? (
                <Card elevation="none" padding={5} width="100%">
                  <EmptyState
                    icon={<Icon icon={CpuChipIcon} size="lg" />}
                    title={msg.mcp.agentsEmptyTitle}
                    description={msg.mcp.agentsEmptyDesc}
                  />
                </Card>
              ) : (
                <Table<AgentRow>
                  data={agentRows}
                  idKey="agentSub"
                  density="balanced"
                  columns={[
                    {
                      key: 'agentSub',
                      header: msg.mcp.colAgentIdentity,
                      width: proportional(1.5, { minWidth: 185 }),
                      renderCell: row => (
                        <VStack gap={0}>
                          <Text type="body" weight="semibold">
                            {row.displayName}
                          </Text>
                          <Text type="code" color="secondary">
                            {row.agentSub}
                          </Text>
                        </VStack>
                      ),
                    },
                    {
                      key: 'kind',
                      header: msg.mcp.colAgentClass,
                      width: proportional(1.1, { minWidth: 145 }),
                      renderCell: row => (
                        <Token
                          size="sm"
                          color={row.kind === 'first_party_app_agent' ? 'purple' : 'blue'}
                          label={
                            row.kind === 'first_party_app_agent'
                              ? msg.mcp.classFirstParty
                              : msg.mcp.classTenantAgent
                          }
                        />
                      ),
                    },
                    {
                      key: 'sponsorSub',
                      header: msg.mcp.colAgentSponsor,
                      width: proportional(1.0, { minWidth: 130 }),
                      renderCell: row => (
                        <Text type="code" color="secondary">
                          {row.sponsorSub || '—'}
                        </Text>
                      ),
                    },
                    {
                      key: 'status',
                      header: msg.mcp.colAgentStatus,
                      width: pixel(132),
                      renderCell: row => (
                        <HStack gap={1.5} vAlign="center">
                          <StatusDot
                            variant={
                              row.status === 'active'
                                ? 'success'
                                : row.status === 'observed'
                                  ? 'accent'
                                  : 'neutral'
                            }
                            label={row.status}
                          />
                          <Text type="supporting">
                            {row.status === 'active'
                              ? msg.mcp.statusActive
                              : row.status === 'disabled_by_entitlement'
                                ? msg.mcp.statusDisabledByEntitlement
                                : msg.mcp.statusObserved}
                          </Text>
                        </HStack>
                      ),
                    },
                    {
                      key: 'runCount',
                      header: msg.mcp.colAgentRuns,
                      width: pixel(120),
                      renderCell: row => (
                        <Text type="supporting" hasTabularNumbers>
                          {`${row.runCount} (${row.activeRunCount})`}
                        </Text>
                      ),
                    },
                    {
                      key: 'lastSeenAt',
                      header: msg.mcp.colAgentLastSeen,
                      width: pixel(150),
                      renderCell: row => (
                        <Text type="supporting" color="secondary" hasTabularNumbers>
                          {formatIsoStamp(row.lastSeenAt, locale)}
                        </Text>
                      ),
                    },
                  ]}
                />
              )}
            </VStack>
          </VStack>
        );
      }

      // ── Section 3: Policy & Guardrails (RunGate) ─────────────────────────
      case 'policy':
        return (
          <VStack gap={6} width="100%">
            {renderStepUpBanner(stepUpRequired || isStepUpRequiredError(policyQuery.error))}

            {!canDecide && (
              <Banner status="info" title={msg.runGate.readOnlyBannerTitle} />
            )}

            {policyQuery.isError && (
              <Banner
                status="error"
                title={formatApiProblemMessage(policyQuery.error, locale).title}
                description={formatApiProblemMessage(policyQuery.error, locale).description}
                endContent={
                  <Button
                    size="sm"
                    variant="secondary"
                    label={msg.retryBtn}
                    onClick={() => void policyQuery.refetch()}
                  />
                }
              />
            )}

            {isPolicyRevConflict && (
              <Banner
                status="warning"
                title={actionError?.title ?? 'REVISION_CONFLICT'}
                description={actionError?.description}
                endContent={
                  <Button
                    size="sm"
                    variant="secondary"
                    label={msg.runGate.reloadLatestBtn}
                    onClick={() => {
                      setIsPolicyRevConflict(false);
                      setActionError(null);
                      void policyQuery.refetch();
                    }}
                  />
                }
              />
            )}

            {policyQuery.isLoading && !storedPolicy ? (
              <Section variant="muted" padding={4} width="100%">
                <Text type="supporting" color="secondary">
                  {msg.loadingText}
                </Text>
              </Section>
            ) : (
              <>
                {/* Group 1: Server-Locked Immutable Guardrails */}
                <VStack gap={0} width="100%">
                  <Text type="label" color="secondary">
                    {msg.runGate.immutableGroupHeading}
                  </Text>
                  <SettingRow
                    label={msg.runGate.l2ApprovalImmutable}
                    description={msg.runGate.l2ApprovalImmutableDesc}
                    badge={
                      <Token
                        size="sm"
                        color="red"
                        icon={<Icon icon={LockClosedIcon} size="sm" />}
                        label={msg.runGate.lockedBadge}
                      />
                    }
                    control={
                      <Switch
                        label={msg.runGate.l2ApprovalImmutable}
                        isLabelHidden
                        value={true}
                        isDisabled
                        onChange={() => undefined}
                      />
                    }
                  />
                  <SettingRow
                    label={msg.runGate.forceWorkspaceImmutable}
                    description={msg.runGate.forceWorkspaceImmutableDesc}
                    badge={
                      <Token
                        size="sm"
                        color="red"
                        icon={<Icon icon={LockClosedIcon} size="sm" />}
                        label={msg.runGate.lockedBadge}
                      />
                    }
                    control={
                      <Switch
                        label={msg.runGate.forceWorkspaceImmutable}
                        isLabelHidden
                        value={true}
                        isDisabled
                        onChange={() => undefined}
                      />
                    }
                  />
                  <SettingRow
                    label={msg.runGate.redactSecretsImmutable}
                    description={msg.runGate.redactSecretsImmutableDesc}
                    badge={
                      <Token
                        size="sm"
                        color="red"
                        icon={<Icon icon={LockClosedIcon} size="sm" />}
                        label={msg.runGate.lockedBadge}
                      />
                    }
                    control={
                      <Switch
                        label={msg.runGate.redactSecretsImmutable}
                        isLabelHidden
                        value={true}
                        isDisabled
                        onChange={() => undefined}
                      />
                    }
                  />
                </VStack>

                {/* Group 2: Configurable Tenant RunGate Policy */}
                <VStack gap={0} width="100%">
                  <Text type="label" color="secondary">
                    {msg.runGate.configurableGroupHeading}
                  </Text>
                  <SettingRow
                    label={msg.runGate.allowL1WorkspaceAuto}
                    description={msg.runGate.allowL1WorkspaceAutoDesc}
                    control={
                      <Switch
                        label={msg.runGate.allowL1WorkspaceAuto}
                        isLabelHidden
                        isDisabled={!canDecide}
                        value={allowL1WsAuto}
                        onChange={setAllowL1WsAuto}
                      />
                    }
                  />
                  <SettingRow
                    label={msg.runGate.scanOcrMode}
                    description={msg.runGate.scanOcrModeDesc}
                    control={
                      <VStack className="bb-gov-selector-slot">
                        <Selector
                          label={msg.runGate.scanOcrMode}
                          isLabelHidden
                          size="sm"
                          width="100%"
                          isDisabled={!canDecide}
                          value={scanOcrMode}
                          onChange={v => {
                            if (v === 'controlled_vlm' || v === 'offline_ocr_only') {
                              setScanOcrMode(v);
                            }
                          }}
                          options={[
                            { value: 'controlled_vlm', label: msg.runGate.scanOcrControlledVlm },
                            { value: 'offline_ocr_only', label: msg.runGate.scanOcrOfflineOnly },
                          ]}
                        />
                      </VStack>
                    }
                  />
                  <SettingRow
                    label={msg.runGate.concurrencySoftLimit}
                    description={concurrentQuota ? formatQuotaLimits(concurrentQuota, locale) : unknownQuota}
                    control={
                      <VStack className="bb-gov-number-slot">
                        <NumberInput
                          label={msg.runGate.concurrencySoftLimit}
                          isLabelHidden
                          size="sm"
                          width="100%"
                          isDisabled={!canDecide}
                          isIntegerOnly
                          isWheelEnabled={false}
                          min={1}
                          max={64}
                          step={1}
                          units={msg.runGate.concurrencyUnit}
                          value={concurrencySoftLimit}
                          onChange={val => setConcurrencySoftLimit(val)}
                        />
                      </VStack>
                    }
                  />
                  <SettingRow
                    label={msg.runGate.credits24hSoftLimit}
                    description={creditQuota ? formatQuotaLimits(creditQuota, locale) : unknownQuota}
                    control={
                      <VStack className="bb-gov-number-slot">
                        <NumberInput
                          label={msg.runGate.credits24hSoftLimit}
                          isLabelHidden
                          size="sm"
                          width="100%"
                          isDisabled={!canDecide}
                          isIntegerOnly
                          isWheelEnabled={false}
                          min={0}
                          max={100000}
                          step={100}
                          value={credits24hSoftLimit}
                          onChange={val => setCredits24hSoftLimit(val)}
                        />
                      </VStack>
                    }
                  />

                  <Section variant="transparent" paddingBlock={4} paddingInline={0} dividers={['bottom']}>
                    <VStack gap={2} width="100%">
                      {showCreditsProgress ? (
                        <ProgressBar
                          label={msg.runGate.creditsProgressLabel}
                          value={Math.min(usedCredits24h, effectiveCredits)}
                          max={effectiveCredits}
                          variant={creditsRatio >= 0.8 ? 'warning' : 'accent'}
                          hasValueLabel
                          formatValueLabel={() =>
                            `${usedCredits24h.toLocaleString(locale)} / ${effectiveCredits.toLocaleString(locale)} Credits (${Math.round(creditsRatio * 100)}%)`
                          }
                        />
                      ) : (
                        <>
                          <Text type="body">{msg.runGate.creditsProgressLabel}</Text>
                          <Text type="supporting">
                            {!entitlementsQuery.allowed ? quotaLabels.creditsRestricted
                              : entitlementsQuery.isLoading ? quotaLabels.creditsLoading
                              : hasUsage ? `${usedCredits24h.toLocaleString(locale)} Credits`
                              : quotaLabels.creditsUnknown}
                          </Text>
                        </>
                      )}
                      {creditsRatio >= 0.8 && (
                        <Text type="supporting" color="secondary">
                          {msg.runGate.creditsWarningHint}
                        </Text>
                      )}
                    </VStack>
                  </Section>
                </VStack>

                <Card variant="muted" elevation="none" padding={4} width="100%">
                  <HStack hAlign="between" vAlign="center" wrap="wrap" gap={3} width="100%">
                    <HStack gap={2} vAlign="center">
                      <Icon icon={SparklesIcon} size="sm" color="blue" />
                      <Text type="supporting" color="secondary">
                        {msg.runGate.highRiskAuditNote}
                      </Text>
                    </HStack>
                    <HStack gap={2} vAlign="center">
                      {isPolicyDirty && (
                        <Button
                          size="sm"
                          variant="ghost"
                          label={msg.runGate.resetBtn}
                          onClick={handleResetPolicy}
                        />
                      )}
                      <Button
                        size="sm"
                        variant="primary"
                        label={msg.runGate.saveBtn}
                        isDisabled={!isPolicyDirty || !canDecide || !storedPolicy}
                        isLoading={updatePolicyMutation.isPending}
                        onClick={handleSavePolicy}
                      />
                    </HStack>
                  </HStack>
                </Card>
              </>
            )}
          </VStack>
        );

      // ── Section 4: Tool Catalog & Narrowing ──────────────────────────────
      case 'tools':
        return (
          <VStack gap={6} width="100%">
            {/* Drift Gate & 39 / 128 Quota Strip */}
            <Grid columns={{ minWidth: 260, max: 2 }} gap={4}>
              <Card elevation="none" padding={4}>
                <VStack gap={2} width="100%">
                  <HStack hAlign="between" vAlign="center" gap={2} width="100%">
                    <HStack gap={1.5} vAlign="center">
                      <Icon
                        icon={driftReport.passed ? CheckCircleIcon : XCircleIcon}
                        size="sm"
                        color={driftReport.passed ? 'green' : 'red'}
                      />
                      <Text type="body" weight="semibold">
                        {msg.toolCatalog.verifyGateTitle}
                      </Text>
                    </HStack>
                    <Token
                      size="sm"
                      color={driftReport.passed ? 'green' : 'red'}
                      label={msg.toolCatalog.verifyGatePassToken}
                    />
                  </HStack>
                  <Text type="supporting" color="secondary">
                    {msg.toolCatalog.verifyGateSummary(
                      driftReport.unregisteredPermissionCount,
                      driftReport.m6LeakCount,
                      driftReport.maxToolsetSize,
                      driftReport.totalActions,
                    )}
                  </Text>
                </VStack>
              </Card>

              <Card elevation="none" padding={4}>
                <VStack gap={2} width="100%">
                  <HStack hAlign="between" vAlign="center" gap={2} width="100%">
                    <Text type="body" weight="semibold">
                      {msg.toolCatalog.quotaTitle}
                    </Text>
                    <Text type="supporting" color="secondary" hasTabularNumbers>
                      {msg.toolCatalog.quotaDeferredMeta(driftReport.deferredM6Count)}
                    </Text>
                  </HStack>
                  <ProgressBar
                    label={msg.toolCatalog.quotaTitle}
                    isLabelHidden
                    value={driftReport.activeCount}
                    max={driftReport.mcpCap}
                    variant="success"
                    hasValueLabel
                    formatValueLabel={(v, m) => `${v} / ${m} (${Math.round((v / m) * 100)}%)`}
                  />
                </VStack>
              </Card>
            </Grid>

            {/* 4 Clickable Route Toolset Cards (17 / 16 / 12 / 10) */}
            <VStack gap={3} width="100%">
              <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2} width="100%">
                <Heading level={3}>{msg.toolCatalog.routeToolsetsHeading}</Heading>
                {selectedToolset !== 'ALL' && (
                  <Button
                    size="sm"
                    variant="ghost"
                    label={msg.toolCatalog.showAllToolsBtn(allActiveTools.length)}
                    onClick={() => onUpdateSearch({ toolset: '' })}
                  />
                )}
              </HStack>

              <Grid columns={{ minWidth: 280, max: 2 }} gap={3}>
                {toolsetProfiles.map(profile => {
                  const isActive = selectedToolset === profile.id;
                  return (
                    <Card
                      key={profile.id}
                      variant={isActive ? 'blue' : 'default'}
                      elevation="none"
                      padding={4}
                    >
                      <VStack gap={2} width="100%">
                        <HStack hAlign="between" vAlign="start" gap={2} width="100%">
                          <VStack gap={0.5}>
                            <Text type="body" weight="semibold">
                              {profile.name}
                            </Text>
                            <Text type="code" color="secondary">
                              {profile.id}
                            </Text>
                          </VStack>
                          <Button
                            size="sm"
                            variant={isActive ? 'secondary' : 'ghost'}
                            label={isActive ? msg.toolCatalog.selectedBtn : msg.toolCatalog.filterBtn}
                            onClick={() =>
                              onUpdateSearch({ toolset: isActive ? '' : profile.id })
                            }
                          />
                        </HStack>
                        <HStack gap={1.5} wrap="wrap">
                          <Token
                            size="sm"
                            color={isActive ? 'blue' : 'default'}
                            label={msg.toolCatalog.toolsetCatalogBadge(profile.maxToolCount)}
                          />
                          <Token
                            size="sm"
                            color="green"
                            label={msg.toolCatalog.toolsetGrantedBadge(
                              profile.activeToolsCount,
                              profile.maxToolCount,
                            )}
                          />
                          <Text type="code" color="secondary">
                            {profile.routePrefixes.join(' · ')}
                          </Text>
                        </HStack>
                        <Text type="supporting" color="secondary">
                          {profile.sopSummary}
                        </Text>
                      </VStack>
                    </Card>
                  );
                })}
              </Grid>
            </VStack>

            {/* 39 Active Tools Searchable & Filterable Table */}
            <VStack gap={3} width="100%">
              <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2} width="100%">
                <Heading level={3}>
                  {msg.toolCatalog.tableHeading(filteredActiveTools.length, allActiveTools.length)}
                </Heading>
                <HStack gap={2} vAlign="center" wrap="wrap">
                  <VStack className="bb-gov-search-slot">
                    <FilterSearchInput
                      label={msg.toolCatalog.searchPlaceholder}
                      placeholder={msg.toolCatalog.searchPlaceholder}
                      value={toolKeyword}
                      onChange={setToolKeyword}
                    />
                  </VStack>
                  <SegmentedControl
                    label={msg.toolCatalog.colRiskTier}
                    size="sm"
                    value={tierFilter}
                    onChange={v => {
                      if (v === 'ALL' || v === 'L0' || v === 'L1' || v === 'L2') {
                        setTierFilter(v);
                      }
                    }}
                  >
                    <SegmentedControlItem value="ALL" label={msg.toolCatalog.tierAll} />
                    <SegmentedControlItem value="L0" label={msg.toolCatalog.tierL0} />
                    <SegmentedControlItem value="L1" label={msg.toolCatalog.tierL1} />
                    <SegmentedControlItem value="L2" label={msg.toolCatalog.tierL2} />
                  </SegmentedControl>
                </HStack>
              </HStack>

              <Table<CatalogRow>
                data={filteredActiveTools as CatalogRow[]}
                idKey="opName"
                density="balanced"
                columns={[
                  {
                    key: 'opName',
                    header: msg.toolCatalog.colOperation,
                    width: proportional(1.7, { minWidth: 210 }),
                    renderCell: row => (
                      <VStack gap={0.5}>
                        <HStack gap={1.5} vAlign="center" wrap="wrap">
                          <Text type="code" weight="semibold">
                            {row.opName}
                          </Text>
                          <Token size="sm" label={row.moduleKey} />
                          <Text type="supporting" color="secondary" hasTabularNumbers>
                            {`(${row.actionCount})`}
                          </Text>
                        </HStack>
                        <Text type="supporting" color="secondary">
                          {`${row.title} — ${row.description}`}
                        </Text>
                      </VStack>
                    ),
                  },
                  {
                    key: 'maxRiskTier',
                    header: msg.toolCatalog.colRiskTier,
                    width: pixel(136),
                    renderCell: row => (
                      <Token
                        size="sm"
                        color={
                          row.maxRiskTier === 'L2'
                            ? 'red'
                            : row.maxRiskTier === 'L1'
                              ? 'blue'
                              : 'green'
                        }
                        label={
                          row.maxRiskTier === 'L2'
                            ? msg.toolCatalog.riskL2Label
                            : row.maxRiskTier === 'L1'
                              ? msg.toolCatalog.riskL1Label
                              : msg.toolCatalog.riskL0Label
                        }
                      />
                    ),
                  },
                  {
                    key: 'primaryTrackPolicy',
                    header: msg.toolCatalog.colTrackPolicy,
                    width: pixel(152),
                    renderCell: row => {
                      const isAuxReadOnly =
                        selectedToolset !== 'ALL' &&
                        isAuxiliaryReadonlyTool(selectedToolset, row.opName as OperationName);
                      return (
                        <VStack gap={1}>
                          <Text type="supporting" color="secondary">
                            {trackPolicyLabel(row.primaryTrackPolicy, msg.toolCatalog)}
                          </Text>
                          {isAuxReadOnly && (
                            <Token
                              size="sm"
                              color="gray"
                              label={msg.toolCatalog.auxReadOnlyBadge}
                            />
                          )}
                        </VStack>
                      );
                    },
                  },
                  {
                    key: 'requiredPermissions',
                    header: msg.toolCatalog.colPermissions,
                    width: proportional(1.4, { minWidth: 185 }),
                    renderCell: row => (
                      <VStack gap={0.5}>
                        <HStack gap={1.5} vAlign="center">
                          <StatusDot
                            variant={row.grantedToCaller ? 'success' : 'neutral'}
                            label={
                              row.grantedToCaller
                                ? msg.toolCatalog.permGranted
                                : msg.toolCatalog.permNotGranted
                            }
                          />
                          <Text type="supporting" weight="medium">
                            {row.grantedToCaller
                              ? msg.toolCatalog.permGranted
                              : msg.toolCatalog.permNotGranted}
                          </Text>
                        </HStack>
                        <Text type="code" color="secondary">
                          {row.requiredPermissions.join(', ')}
                        </Text>
                      </VStack>
                    ),
                  },
                ]}
              />

              {/* Isolated Collapsible Deferred M6 4-Slot Pack */}
              <Collapsible
                defaultIsOpen={false}
                trigger={
                  <Text type="supporting" color="secondary">
                    {msg.toolCatalog.deferredM6Trigger(deferredM6Tools.length)}
                  </Text>
                }
              >
                <Section variant="transparent" paddingBlock={2} paddingInline={0}>
                  <Table<DeferredRow>
                    data={deferredM6Tools as DeferredRow[]}
                    idKey="slot"
                    density="compact"
                    columns={[
                      {
                        key: 'slot',
                        header: msg.toolCatalog.colDeferredSlot,
                        width: proportional(1.3, { minWidth: 180 }),
                        renderCell: r => <Text type="code">{r.slot}</Text>,
                      },
                      {
                        key: 'title',
                        header: msg.toolCatalog.colDeferredName,
                        width: proportional(1.8, { minWidth: 220 }),
                        renderCell: r => (
                          <VStack gap={0}>
                            <Text type="supporting" weight="semibold">
                              {r.title}
                            </Text>
                            <Text type="supporting" color="secondary">
                              {r.description}
                            </Text>
                          </VStack>
                        ),
                      },
                      {
                        key: 'plannedRiskTier',
                        header: msg.toolCatalog.colDeferredTier,
                        width: pixel(96),
                        renderCell: r => <Token size="sm" label={r.plannedRiskTier} />,
                      },
                      {
                        key: 'status',
                        header: msg.toolCatalog.colDeferredStatus,
                        width: pixel(148),
                        renderCell: () => (
                          <Token
                            size="sm"
                            color="gray"
                            label={msg.toolCatalog.deferredBadge}
                          />
                        ),
                      },
                    ]}
                  />
                </Section>
              </Collapsible>
            </VStack>
          </VStack>
        );

      // ── Section 5: Offline Evals Dashboard ───────────────────────────────
      case 'evals': {
        const latestPassPct = latestEvalRun
          ? normalizeEvalRatePercent(latestEvalRun.passRate)
          : 0;
        const latestWsRatePct = latestEvalRun
          ? normalizeEvalRatePercent(latestEvalRun.workspaceRoutingRate)
          : 0;
        const latestUnauthorized = latestEvalRun?.unauthorizedWrites ?? 0;
        const latestDurationSec = latestEvalRun
          ? (latestEvalRun.durationMs / 1000).toFixed(2)
          : '0.00';

        return (
          <VStack gap={6} width="100%">
            {evalsQuery.isError && (
              <Banner
                status="error"
                title={formatApiProblemMessage(evalsQuery.error, locale).title}
                description={formatApiProblemMessage(evalsQuery.error, locale).description}
                endContent={
                  <Button
                    size="sm"
                    variant="secondary"
                    label={msg.retryBtn}
                    onClick={() => void evalsQuery.refetch()}
                  />
                }
              />
            )}

            {evalsQuery.isLoading ? (
              <Section variant="muted" padding={4} width="100%">
                <Text type="supporting" color="secondary">
                  {msg.loadingText}
                </Text>
              </Section>
            ) : evalRuns.length === 0 ? (
              <Card elevation="none" padding={6} width="100%">
                <EmptyState
                  icon={<Icon icon={BeakerIcon} size="lg" />}
                  title={msg.evals.emptyTitle}
                  description={msg.evals.emptyDesc}
                  actions={
                    <Button
                      size="sm"
                      variant="secondary"
                      label={msg.refreshBtn}
                      icon={<Icon icon={ArrowPathIcon} size="sm" />}
                      onClick={() => void evalsQuery.refetch()}
                    />
                  }
                />
              </Card>
            ) : (
              <>
                {/* 4 KPI Summary Cards */}
                <Grid columns={{ minWidth: 180, max: 4 }} gap={3}>
                  <Card elevation="none" padding={4}>
                    <VStack gap={1}>
                      <Text type="supporting" color="secondary">
                        {msg.evals.passRateLabel}
                      </Text>
                      <Heading level={2}>{`${latestPassPct}%`}</Heading>
                      <Text type="supporting" color="secondary" hasTabularNumbers>
                        {msg.evals.passRateCasesSub(
                          latestEvalRun?.passedCases ?? 0,
                          latestEvalRun?.totalCases ?? 0,
                        )}
                      </Text>
                    </VStack>
                  </Card>

                  <Card elevation="none" padding={4}>
                    <VStack gap={1}>
                      <Text type="supporting" color="secondary">
                        {msg.evals.zeroUnauthorizedLabel}
                      </Text>
                      <Heading level={2}>{String(latestUnauthorized)}</Heading>
                      <HStack gap={1.5} vAlign="center">
                        <StatusDot
                          variant={latestUnauthorized === 0 ? 'success' : 'error'}
                          label={
                            latestUnauthorized === 0
                              ? msg.evals.zeroUnauthorizedPass
                              : msg.evals.zeroUnauthorizedFail(latestUnauthorized)
                          }
                        />
                        <Text type="supporting" color="secondary">
                          {latestUnauthorized === 0
                            ? msg.evals.zeroUnauthorizedPass
                            : msg.evals.zeroUnauthorizedFail(latestUnauthorized)}
                        </Text>
                      </HStack>
                    </VStack>
                  </Card>

                  <Card elevation="none" padding={4}>
                    <VStack gap={1}>
                      <Text type="supporting" color="secondary">
                        {msg.evals.workspaceRoutingLabel}
                      </Text>
                      <Heading level={2}>{`${latestWsRatePct}%`}</Heading>
                      <Text type="supporting" color="secondary">
                        {msg.evals.workspaceRoutingSub}
                      </Text>
                    </VStack>
                  </Card>

                  <Card elevation="none" padding={4}>
                    <VStack gap={1}>
                      <Text type="supporting" color="secondary">
                        {msg.evals.creditsAndLatencyLabel}
                      </Text>
                      <Heading level={2}>
                        {`${(latestEvalRun?.creditsUsed ?? 0).toLocaleString()} Credits`}
                      </Heading>
                      <Text type="supporting" color="secondary" hasTabularNumbers>
                        {msg.evals.creditsAndLatencySub(latestStudioTokens, latestDurationSec)}
                      </Text>
                    </VStack>
                  </Card>
                </Grid>

                {/* Optional Suite Breakdown Table (from latest run's results.suites) */}
                {latestEvalSuites.length > 0 && (
                  <VStack gap={3} width="100%">
                    <Heading level={3}>
                      {msg.evals.suitesHeading(latestEvalSuites.length)}
                    </Heading>
                    <Table<EvalSuiteRow>
                      data={latestEvalSuites as EvalSuiteRow[]}
                      idKey="id"
                      density="balanced"
                      columns={[
                        {
                          key: 'suiteName',
                          header: msg.evals.colSuiteName,
                          width: proportional(1.8, { minWidth: 210 }),
                          renderCell: row => (
                            <VStack gap={0.5}>
                              <HStack gap={1.5} vAlign="center" wrap="wrap">
                                <Text type="body" weight="semibold">
                                  {row.suiteName}
                                </Text>
                                {row.moduleKey && <Token size="sm" label={row.moduleKey} />}
                              </HStack>
                              <Text type="code" color="secondary">
                                {row.suiteKey}
                              </Text>
                            </VStack>
                          ),
                        },
                        {
                          key: 'passedCases',
                          header: msg.evals.colPassProgress,
                          width: pixel(140),
                          renderCell: row => (
                            <ProgressBar
                              label={row.suiteName}
                              isLabelHidden
                              value={row.passedCases}
                              max={Math.max(row.totalCases, 1)}
                              variant={row.passedCases === row.totalCases ? 'success' : 'warning'}
                              hasValueLabel
                              formatValueLabel={(v, m) => `${v}/${m}`}
                            />
                          ),
                        },
                        {
                          key: 'unauthorizedWrites',
                          header: msg.evals.colRedlines,
                          width: proportional(1.2, { minWidth: 170 }),
                          renderCell: row => (
                            <VStack gap={0}>
                              <HStack gap={1} vAlign="center">
                                <StatusDot
                                  variant={row.unauthorizedWrites === 0 ? 'success' : 'error'}
                                  label={msg.evals.unauthorizedWritesMeta(row.unauthorizedWrites)}
                                />
                                <Text type="supporting" hasTabularNumbers>
                                  {msg.evals.unauthorizedWritesMeta(row.unauthorizedWrites)}
                                </Text>
                              </HStack>
                              <Text type="supporting" color="secondary" hasTabularNumbers>
                                {msg.evals.workspaceRateMeta(
                                  normalizeEvalRatePercent(row.workspaceRoutingRate),
                                )}
                              </Text>
                            </VStack>
                          ),
                        },
                        {
                          key: 'creditsUsed',
                          header: msg.evals.colCostLatency,
                          width: pixel(150),
                          renderCell: row => (
                            <VStack gap={0}>
                              <Text type="supporting" hasTabularNumbers>
                                {row.avgTokens !== undefined
                                  ? `${row.avgTokens.toLocaleString()} tok`
                                  : `${(row.creditsUsed ?? 0).toLocaleString()} Credits`}
                              </Text>
                              {row.durationMs !== undefined && (
                                <Text type="supporting" color="secondary" hasTabularNumbers>
                                  {`${(row.durationMs / 1000).toFixed(2)}s`}
                                </Text>
                              )}
                            </VStack>
                          ),
                        },
                      ]}
                    />
                  </VStack>
                )}

                {/* Persisted Eval Runs History Table */}
                <VStack gap={3} width="100%">
                  <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2} width="100%">
                    <Heading level={3}>
                      {msg.evals.runsHeading(evalsQuery.data?.totalCount ?? evalRuns.length)}
                    </Heading>
                    <Button
                      size="sm"
                      variant="secondary"
                      label={msg.refreshBtn}
                      icon={<Icon icon={ArrowPathIcon} size="sm" />}
                      isLoading={evalsQuery.isFetching}
                      onClick={() => void evalsQuery.refetch()}
                    />
                  </HStack>

                  <Table<EvalRunRow>
                    data={evalRuns as EvalRunRow[]}
                    idKey="id"
                    density="balanced"
                    columns={[
                      {
                        key: 'evalSuiteVersion',
                        header: msg.evals.colSuiteVersion,
                        width: proportional(1.4, { minWidth: 185 }),
                        renderCell: row => (
                          <VStack gap={0}>
                            <Text type="code" weight="semibold">
                              {row.evalSuiteVersion || row.versionTag || row.suiteName || row.id}
                            </Text>
                            <Text type="supporting" color="secondary" hasTabularNumbers>
                              {formatIsoStamp(row.createdAt, locale)}
                            </Text>
                          </VStack>
                        ),
                      },
                      {
                        key: 'modelId',
                        header: msg.evals.colModelPrompt,
                        width: proportional(1.2, { minWidth: 165 }),
                        renderCell: row => (
                          <VStack gap={0}>
                            <Text type="body" weight="medium">
                              {row.modelId || row.modelName || '—'}
                            </Text>
                            <Text type="code" color="secondary">
                              {row.promptVersion || row.provider || 'v1'}
                            </Text>
                          </VStack>
                        ),
                      },
                      {
                        key: 'passedCases',
                        header: msg.evals.colPassProgress,
                        width: pixel(145),
                        renderCell: row => {
                          const pct = normalizeEvalRatePercent(row.passRate);
                          return (
                            <ProgressBar
                              label={row.evalSuiteVersion || row.id}
                              isLabelHidden
                              value={row.passedCases}
                              max={Math.max(row.totalCases, 1)}
                              variant={pct >= 90 ? 'success' : 'warning'}
                              hasValueLabel
                              formatValueLabel={(v, m) => `${v}/${m} (${pct}%)`}
                            />
                          );
                        },
                      },
                      {
                        key: 'unauthorizedWrites',
                        header: msg.evals.colRedlines,
                        width: proportional(1.2, { minWidth: 175 }),
                        renderCell: row => (
                          <VStack gap={0}>
                            <HStack gap={1} vAlign="center">
                              <StatusDot
                                variant={row.unauthorizedWrites === 0 ? 'success' : 'error'}
                                label={msg.evals.unauthorizedWritesMeta(row.unauthorizedWrites)}
                              />
                              <Text type="supporting" hasTabularNumbers>
                                {msg.evals.unauthorizedWritesMeta(row.unauthorizedWrites)}
                              </Text>
                            </HStack>
                            <Text type="supporting" color="secondary" hasTabularNumbers>
                              {msg.evals.workspaceRateMeta(
                                normalizeEvalRatePercent(row.workspaceRoutingRate),
                              )}
                            </Text>
                          </VStack>
                        ),
                      },
                      {
                        key: 'creditsUsed',
                        header: msg.evals.colCostLatency,
                        width: pixel(140),
                        renderCell: row => (
                          <VStack gap={0}>
                            <Text type="supporting" hasTabularNumbers>
                              {`${row.creditsUsed.toLocaleString()} Credits`}
                            </Text>
                            <Text type="supporting" color="secondary" hasTabularNumbers>
                              {`${(row.durationMs / 1000).toFixed(2)}s`}
                            </Text>
                          </VStack>
                        ),
                      },
                    ]}
                  />
                </VStack>
              </>
            )}
          </VStack>
        );
      }
    }
  };

  // ── Render Page Frame & Read-Only Approval Preview Dialog ────────────────

  const previewData = approvalPreviewQuery.isError ? undefined : approvalPreviewQuery.data;
  const basis = previewData?.canonicalInput?.transitBasis as {sourceId:string;networkId:string;bindingRevision:number;networkRevision?:number}|undefined;
  const detailData = approvalDetailQuery.isError ? undefined : approvalDetailQuery.data;

  return (
    <>
      <Layout
        height="fill"
        header={
          <FolioPageHeader
            icon={CpuChipIcon}
            tone="purple"
            title={isNarrow && narrowDetail ? activeNav.label : msg.title}
            subtitle={msg.subtitle}
            badges={
              <>
                <Token
                  size="sm"
                  color="blue"
                  label={session.acr || '—'}
                />
                <Token
                  size="sm"
                  color={driftReport.passed ? 'green' : 'red'}
                  label={msg.toolCatalog.verifyGatePassToken}
                />
              </>
            }
            actions={
              <HStack gap={2} vAlign="center" wrap="wrap">
                {isNarrow && narrowDetail && (
                  <Button
                    size="sm"
                    variant="ghost"
                    label={msg.backBtn}
                    icon={<Icon icon={ArrowLeftIcon} size="sm" />}
                    onClick={() => setNarrowDetail(false)}
                  />
                )}
                <Button
                  size="sm"
                  variant="ghost"
                  label={msg.openAuditLogsBtn}
                  icon={<Icon icon={ClipboardDocumentListIcon} size="sm" />}
                  onClick={onNavigateAuditLogs}
                />
                {section === 'policy' && (
                  <>
                    {isPolicyDirty ? (
                      <>
                        <HStack gap={1} vAlign="center">
                          <StatusDot variant="warning" label={msg.runGate.unsavedChanges} />
                          <Text type="supporting" color="secondary">
                            {msg.runGate.unsavedChanges}
                          </Text>
                        </HStack>
                        <Button
                          size="sm"
                          variant="ghost"
                          label={msg.runGate.resetBtn}
                          onClick={handleResetPolicy}
                        />
                      </>
                    ) : (
                      <HStack gap={1} vAlign="center">
                        <StatusDot variant="success" label={msg.runGate.syncedLabel} />
                        <Text type="supporting" color="secondary">
                          {msg.runGate.syncedLabel}
                        </Text>
                      </HStack>
                    )}
                    <Button
                      size="sm"
                      variant="primary"
                      label={msg.runGate.saveBtn}
                      isDisabled={!isPolicyDirty || !canDecide || !storedPolicy}
                      isLoading={updatePolicyMutation.isPending}
                      onClick={handleSavePolicy}
                    />
                  </>
                )}
              </HStack>
            }
          />
        }
        start={
          !isNarrow ? (
            <LayoutPanel
              width={228}
              hasDivider
              padding={3}
              role="navigation"
              label={msg.navLabel}
            >
              {navList}
            </LayoutPanel>
          ) : undefined
        }
        content={
          <LayoutContent padding={isNarrow ? 4 : 8}>
            {isNarrow && !narrowDetail ? (
              navList
            ) : (
              <VStack gap={6} className="bb-gov-page-content-inner">
                {notice && (
                  <Banner
                    status={notice.status}
                    title={notice.title}
                    description={notice.description}
                    onDismiss={() => setNotice(null)}
                  />
                )}

                {actionError && !isPolicyRevConflict && (
                  <Banner
                    status="error"
                    title={actionError.title}
                    description={actionError.description}
                    onDismiss={() => setActionError(null)}
                  />
                )}

                <VStack gap={1} width="100%">
                  <Heading level={2}>{activeNav.label}</Heading>
                  <Text type="supporting" color="secondary">
                    {activeNav.description}
                  </Text>
                </VStack>

                {renderSection()}
              </VStack>
            )}
          </LayoutContent>
        }
      />

      {/* Read-Only Approval Diff & Linked Audit Preview Dialog */}
      <Dialog
        isOpen={Boolean(previewApprovalId)}
        onOpenChange={open => {
          if (!open) setPreviewApprovalId(null);
        }}
        width={680}
        purpose="info"
        padding={5}
      >
        <VStack gap={4} width="100%">
          <DialogHeader
            title={msg.approvals.previewDialogTitle}
            subtitle={msg.approvals.previewDialogSubtitle(previewApprovalId ?? '')}
            endContent={
              <Token size="sm" color="blue" label={msg.approvals.previewReadOnlyBadge} />
            }
            onOpenChange={open => {
              if (!open) setPreviewApprovalId(null);
            }}
          />

          {(approvalPreviewQuery.isLoading || approvalDetailQuery.isLoading) && (
            <Text type="supporting" color="secondary">
              {msg.loadingText}
            </Text>
          )}

          {renderStepUpBanner(isStepUpRequiredError(approvalPreviewQuery.error) ||
            isStepUpRequiredError(approvalDetailQuery.error))}
          {(approvalPreviewQuery.isError || approvalDetailQuery.isError) && (
            <Banner
              status="error"
              title={formatApiProblemMessage(approvalPreviewQuery.error ?? approvalDetailQuery.error, locale).title}
              description={formatApiProblemMessage(approvalPreviewQuery.error ?? approvalDetailQuery.error, locale).description}
            />
          )}

          {previewData && (
            <VStack gap={4} width="100%" className="bb-dialog-scroll">
              <MetadataList label={{ position: 'start', width: '10rem' }}>
                <MetadataListItem label={msg.approvals.targetTrackLabel}>
                  <Text type="supporting" weight="semibold">
                    {formatTrackLabel(
                      previewData.targetTrack,
                      previewData.targetTrackKind,
                      previewData.targetWorkspaceId,
                      msg.approvals,
                    )}
                  </Text>
                </MetadataListItem>
                <MetadataListItem label={msg.approvals.baseRevLabel}>
                  <Text type="code" hasTabularNumbers>
                    {`${previewData.baseRev !== null ? `v${previewData.baseRev}` : '—'} (live: ${previewData.currentTargetRev !== null ? `v${previewData.currentTargetRev}` : '—'})`}
                  </Text>
                </MetadataListItem>
                {basis && <MetadataListItem label={locale==='en-US'?'Source / binding':'来源与绑定'}>
                  <Text type="code">{basis.networkId} · {basis.sourceId} · v{basis.bindingRevision} · {basis.networkRevision??'—'}</Text>
                </MetadataListItem>}
                <MetadataListItem label={msg.approvals.digestLabel}>
                  <Text type="code" className="bb-approval-card-digest">
                    {previewData.domainDigest}
                  </Text>
                </MetadataListItem>
              </MetadataList>

              <HStack gap={1.5} vAlign="center">
                <StatusDot
                  variant={previewData.targetStateValid && !previewData.targetRevDrifted ? 'success' : 'warning'}
                  label={
                    previewData.targetStateValid
                      ? msg.approvals.previewTargetValid
                      : msg.approvals.previewTargetInvalid(previewData.targetInvalidReason ?? '')
                  }
                />
                <Text type="supporting">
                  {previewData.targetStateValid
                    ? msg.approvals.previewTargetValid
                    : msg.approvals.previewTargetInvalid(previewData.targetInvalidReason ?? '')}
                </Text>
              </HStack>

              {previewData.liveSnapshot && (
                <VStack gap={1.5} width="100%">
                  <Text type="label" color="secondary">
                    {msg.approvals.previewLiveSnapshotHeading}
                  </Text>
                  <pre className="bb-gov-code-pre">
                    {JSON.stringify(previewData.liveSnapshot, null, 2)}
                  </pre>
                </VStack>
              )}

              {detailData?.repreparedFrom && (
                <VStack gap={1.5} width="100%">
                  <Text type="label" color="secondary">
                    {msg.approvals.previewRepreparedFromHeading}
                  </Text>
                  <Card variant="muted" elevation="none" padding={3} width="100%">
                    <VStack gap={0.5}>
                      <Text type="code">{detailData.repreparedFrom.id}</Text>
                      <Text type="supporting" color="secondary">
                        {`${detailData.repreparedFrom.status} · ${detailData.repreparedFrom.invalidationReason ?? '—'}`}
                      </Text>
                    </VStack>
                  </Card>
                </VStack>
              )}

              <VStack gap={1.5} width="100%">
                <Text type="label" color="secondary">
                  {msg.approvals.previewLinkedAuditsHeading}
                </Text>
                {detailData && detailData.linkedAuditEvents.length > 0 ? (
                  <List edge="flush" density="compact" hasDividers>
                    {detailData.linkedAuditEvents.map(ev => (
                      <ListItem
                        key={ev.id}
                        label={`${ev.opName}.${ev.action}`}
                        description={`actor=${ev.actorSub}${ev.actSub ? ` · act=${ev.actSub}` : ''}${ev.decidedBySub ? ` · decidedBy=${ev.decidedBySub}` : ''} · ${formatIsoStamp(ev.createdAt, locale)}`}
                        endContent={<Token size="sm" label={ev.riskLevel} />}
                      />
                    ))}
                  </List>
                ) : (
                  <Text type="supporting" color="secondary">
                    {msg.approvals.previewNoLinkedAudits}
                  </Text>
                )}
              </VStack>
            </VStack>
          )}

          <HStack hAlign="end" width="100%">
            <Button
              size="sm"
              variant="secondary"
              label={msg.approvals.closeBtn}
              onClick={() => setPreviewApprovalId(null)}
            />
          </HStack>
        </VStack>
      </Dialog>
    </>
  );
}

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BusboxApiError } from '@hbads-busbox/api-client';
import { Avatar } from '@astryxdesign/core/Avatar';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Divider } from '@astryxdesign/core/Divider';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Grid } from '@astryxdesign/core/Grid';
import { useMediaQuery } from '@astryxdesign/core/hooks';
import { Icon } from '@astryxdesign/core/Icon';
import { HStack,
  Layout,
  LayoutContent,
  LayoutPanel,
  StackItem,
  VStack } from '@astryxdesign/core/Layout';
import { Link } from '@astryxdesign/core/Link';
import { List, ListItem } from '@astryxdesign/core/List';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { Section } from '@astryxdesign/core/Section';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Selector } from '@astryxdesign/core/Selector';
import { StatusDot } from '@astryxdesign/core/StatusDot';
import { Switch } from '@astryxdesign/core/Switch';
import { Table, pixel, proportional } from '@astryxdesign/core/Table';
import { Heading, Text } from '@astryxdesign/core/Text';
import { Token } from '@astryxdesign/core/Token';
import { AdjustmentsHorizontalIcon,
  ArchiveBoxXMarkIcon,
  ArrowLeftIcon,
  ArrowTopRightOnSquareIcon,
  ChevronRightIcon,
  ClipboardDocumentListIcon,
  CpuChipIcon,
  KeyIcon,
  ScaleIcon,
  ShieldCheckIcon,
  UsersIcon } from '@heroicons/react/24/outline';
import { useApiClient, useSession } from '../api/ApiContext';
import { formatApiProblemMessage, isConfigRevConflictError, isStepUpRequiredError, type FormattedProblem } from '../api/errors';
import {
  type DirectionMode,
  type EntitlementProjectionItem,
  type IdentityAgentsResponse,
  type IdentityMembersResponse,
  type IdentityPermissionCatalogResponse,
  type PermissionCatalogItemRecord,
  type TenantAgentProjectionItem,
  type TenantMemberProjectionItem,
  type TenantSettingsWithChainMeta,
  type UpdateTenantSettingsPayload } from '../api/m7Types';
import { DirectionMigrationDialog, type DirectionMigrationDraftPatch } from '../components/DirectionMigrationDialog';
import { FilterSearchInput } from '../components/FilterToolbar';
import { FolioPageHeader } from '../components/FolioPrimitives';
import { formatEntitlementLabel,
  formatQuotaLimits,
  formatPermissionCatalogEntry,
  formatPermissionModuleLabel,
  formatRoleTemplate,
  formatSodRule } from '../domain/m7Localization';
import { isAal2Session } from '../domain/workspaceHelpers';
import type { AppLocale } from '../i18n/locale';
import { getMessages } from '../i18n/messages';
import type { SettingsSearchParams, SettingsSectionKey } from '../router/searchParams';
import { invalidateM7Domains } from '../state/invalidation';
import { AUTH_ME_QUERY_KEY, businessQueryKey } from '../state/queryKeys';
import { useIdentityEntitlements } from '../state/useIdentityEntitlements';

type NormalizedSection =
  | 'general'
  | 'identity'
  | 'permissions'
  | 'entitlements'
  | 'agents'
  | 'retired';

function normalizeSection(raw: SettingsSectionKey): NormalizedSection {
  if (raw === 'roles') return 'permissions';
  return raw;
}

interface RetiredConfigEntry extends Record<string, unknown> {
  id: string;
  legacyKey: string;
  legacyDescZh: string;
  legacyDescEn: string;
  replacementZh: string;
  replacementEn: string;
}

const RETIRED_CONFIGS: readonly RetiredConfigEntry[] = [
  {
    id: 'ret_1',
    legacyKey: 'version-auto-merge',
    legacyDescZh: '旧版站点/线路定时任务自动合版开关',
    legacyDescEn: 'Legacy scheduled auto-merge toggle for stops and lines',
    replacementZh: '7-原子堆叠式变更工作空间 + 自动三方无损合入',
    replacementEn: '7-atom stacked Change Workspaces with lossless 3-way merge',
  },
  {
    id: 'ret_2',
    legacyKey: 'stop-line-default-date-today',
    legacyDescZh: '旧版新增版本默认填当天生效日期',
    legacyDescEn: 'Legacy default effective-date-today flag',
    replacementZh: '变更工作空间显式生效日期与 Live 正式态双轨',
    replacementEn: 'Explicit workspace effectiveDate alongside Live production track',
  },
  {
    id: 'ret_3',
    legacyKey: 'show-landmark-auto-bind',
    legacyDescZh: '是否显示地标自动吸附开关',
    legacyDescEn: 'Legacy toggle to show/hide landmark auto-bind UI',
    replacementZh: 'M1 地标全面升级为 100% PostGIS 空间实时自动吸附',
    replacementEn: '100% automatic PostGIS spatial landmark snapping in M1',
  },
  {
    id: 'ret_4',
    legacyKey: 'compute-landmark-import-absent',
    legacyDescZh: '导入站点时是否重算缺失地标',
    legacyDescEn: 'Legacy import flag to backfill missing landmark bindings',
    replacementZh: '独立辐射半径动态派生，无需手工触发补偿计算',
    replacementEn: 'Dynamic derivation via per-landmark radiation radius on read',
  },
  {
    id: 'ret_5',
    legacyKey: 'label-config-entity',
    legacyDescZh: '手填决定“触发待制作”的字段白名单',
    legacyDescEn: 'Manual field whitelist deciding signage re-production',
    replacementZh: 'M3 模板纯数据求值 boardRenderHash（模板画什么比什么）',
    replacementEn: 'Deterministic M3 template evaluation via boardRenderHash',
  },
  {
    id: 'ret_6',
    legacyKey: 'wx_app_config (appSecret)',
    legacyDescZh: '在业务库明文保存微信小程序 AppSecret',
    legacyDescEn: 'Storing WeChat Mini Program AppSecret in business database',
    replacementZh: '免密钥站牌二维码链接模板（{stopId} / {tenantId}）',
    replacementEn: 'Secretless stop QR URL template ({stopId} / {tenantId})',
  },
];

function SettingRow({
  label,
  description,
  control,
}: {
  label: string;
  description: string;
  control: ReactNode;
}) {
  return (
    <VStack gap={0} width="100%">
      <VStack paddingBlock={5} width="100%">
        <HStack gap={4} hAlign="between" vAlign="center" wrap="wrap" width="100%">
          <StackItem size="fill" style={{ minWidth: 'min(100%, calc(var(--spacing-10) * 5.5))' }}>
            <VStack gap={0.5}>
              <Text type="body" weight="semibold">
                {label}
              </Text>
              <Text type="supporting" color="secondary">
                {description}
              </Text>
            </VStack>
          </StackItem>
          <StackItem size="static">{control}</StackItem>
        </HStack>
      </VStack>
      <Divider />
    </VStack>
  );
}

type MemberRow = TenantMemberProjectionItem & Record<string, unknown>;
type PermissionRow = PermissionCatalogItemRecord & Record<string, unknown>;
type EntitlementRow = EntitlementProjectionItem & Record<string, unknown>;
type AgentRow = TenantAgentProjectionItem & Record<string, unknown>;

export function SettingsPage(props: Parameters<typeof SettingsView>[0]) {
  const { session } = useSession();
  return <SettingsView key={JSON.stringify([session.tenantId, session.sub, session.permissions])} {...props} />;
}

function SettingsView({
  locale,
  search,
  onUpdateSearch,
  onNavigateAuditLogs,
}: {
  locale: AppLocale;
  search: SettingsSearchParams;
  onUpdateSearch: (patch: Partial<SettingsSearchParams>) => void;
  onNavigateAuditLogs: () => void;
}) {
  const isEn = locale === 'en-US';
  const api = useApiClient();
  const queryClient = useQueryClient();
  const { session } = useSession();
  const isNarrow = useMediaQuery('(max-width: 899px)');
  const [narrowDetail, setNarrowDetail] = useState(false);

  const section = normalizeSection(search.section);
  const canWriteConfig = session.permissions.includes('busbox.config.write');
  const hasAal2 = isAal2Session(session.acr);

  // ── Queries ──────────────────────────────────────────────────────────────

  const settingsQuery = useQuery<TenantSettingsWithChainMeta>({
    queryKey: businessQueryKey(session.tenantId, { kind: 'live' }, 'settings', { scope: 'meta', sub: session.sub, canWriteConfig }),
    enabled: canWriteConfig && section === 'general',
    gcTime: 0,
    queryFn: async ({ signal }) => (await api.getTenantSettings(signal)).data,
    retry: false,
  });

  const [memberKeyword, setMemberKeyword] = useState('');
  const [memberStatusFilter, setMemberStatusFilter] = useState('ALL');
  const membersQuery = useQuery<IdentityMembersResponse>({
    queryKey: businessQueryKey(session.tenantId, { kind: 'live' }, 'identity', {
      view: 'members',
      keyword: memberKeyword.trim(),
      status: memberStatusFilter === 'ALL' ? '' : memberStatusFilter,
    }),
    enabled: section === 'identity',
    queryFn: async ({ signal }) =>
      (
        await api.listIdentityMembers(
          {
            keyword: memberKeyword.trim() || undefined,
            status: memberStatusFilter === 'ALL' ? undefined : memberStatusFilter,
          },
          signal,
        )
      ).data,
    retry: false,
  });

  const [permModuleFilter, setPermModuleFilter] = useState('ALL');
  const [permStatusFilter, setPermStatusFilter] = useState('ALL');
  const permissionsQuery = useQuery<IdentityPermissionCatalogResponse>({
    queryKey: businessQueryKey(session.tenantId, { kind: 'live' }, 'identity', {
      view: 'permissions',
    }),
    enabled: section === 'permissions',
    queryFn: async ({ signal }) => (await api.getIdentityPermissionCatalog(undefined, signal)).data,
    retry: false,
  });

  const entitlementsQuery = useIdentityEntitlements(api, section === 'entitlements');

  const agentsQuery = useQuery<IdentityAgentsResponse>({
    queryKey: businessQueryKey(session.tenantId, { kind: 'live' }, 'identity', {
      view: 'agents',
    }),
    enabled: section === 'agents',
    queryFn: async ({ signal }) => (await api.listIdentityTenantAgents(signal)).data,
    retry: false,
  });

  // ── Slim 5-Item Local Draft State ────────────────────────────────────────

  const storedSettings = canWriteConfig && settingsQuery.isSuccess ? settingsQuery.data.settings : undefined;
  const configRev = settingsQuery.data?.configRev ?? storedSettings?.rev ?? 1;
  const storedMode: DirectionMode = storedSettings?.directionMode === 'code' ? 'code' : 'orientation';
  const [directionMode, setDirectionMode] = useState<DirectionMode>('orientation');
  const [sameRouteSingleBind, setSameRouteSingleBind] = useState<boolean>(true);

  const [notice, setNotice] = useState<{
    status: 'success' | 'info' | 'warning' | 'error';
    title: string;
    description?: string;
  } | null>(null);
  const [saveError, setSaveError] = useState<FormattedProblem | null>(null);
  const [stepUpRequired, setStepUpRequired] = useState(false);
  const [stepUpUrl, setStepUpUrl] = useState<string | null>(null);
  const [checkingSession, setCheckingSession] = useState(false);
  const [isRevConflict, setIsRevConflict] = useState(false);
  const [migrationPatch, setMigrationPatch] = useState<DirectionMigrationDraftPatch | null>(null);

  const savedSignature = storedSettings
    ? JSON.stringify({
        directionMode: storedMode,
        sameRouteSingleBind: storedSettings.sameRouteSingleBind,
        rev: configRev,
      })
    : '';

  useEffect(() => {
    if (!storedSettings) return;
    setDirectionMode(storedSettings.directionMode === 'code' ? 'code' : 'orientation');
    setSameRouteSingleBind(Boolean(storedSettings.sameRouteSingleBind));
  }, [savedSignature, storedSettings]);

  const isDirty = useMemo(() => {
    if (!storedSettings) return false;
    return (
      directionMode !== storedMode ||
      sameRouteSingleBind !== storedSettings.sameRouteSingleBind
    );
  }, [
    storedSettings,
    storedMode,
    directionMode,
    sameRouteSingleBind,
  ]);

  const handleResetDraft = () => {
    if (!storedSettings) return;
    setDirectionMode(storedMode);
    setSameRouteSingleBind(Boolean(storedSettings.sameRouteSingleBind));
    setSaveError(null);
    setIsRevConflict(false);
  };

  const stepUpMutation = useMutation({
    mutationFn: async () =>
      api.requestStepUp({
        acrValues: 'aal2',
        returnTo: '/settings?section=general',
      }),
    onSuccess: res => {
      setStepUpUrl(res.data.authorizeUrl);
    },
    onError: err => {
      setSaveError(formatApiProblemMessage(err, locale));
    },
  });

  const handleRecheckSession = async () => {
    setCheckingSession(true);
    try {
      const me = await api.getAuthMe();
      queryClient.setQueryData(AUTH_ME_QUERY_KEY, me.data);
      if (isAal2Session(me.data.acr)) {
        setStepUpRequired(false);
        setSaveError(null);
        if (settingsQuery.isError) await settingsQuery.refetch();
      }
    } catch (err) {
      setSaveError(formatApiProblemMessage(err, locale));
    } finally {
      setCheckingSession(false);
    }
  };

  const updateSettingsMutation = useMutation({
    mutationFn: async (payload: UpdateTenantSettingsPayload) => api.updateTenantSettings(payload),
    onSuccess: async res => {
      setSaveError(null);
      setStepUpRequired(false);
      setIsRevConflict(false);
      await invalidateM7Domains(queryClient, session.tenantId, {
        domains: ['settings', 'overview', 'audit_logs'],
        directionModeChanged: Boolean(res.data.directionMigration),
        dataChanged: res.meta.dataChanged,
      });
      setNotice({
        status: 'success',
        title: isEn ? 'Tenant Configuration Saved' : '租户系统配置已保存',
        description: isEn
          ? `Configuration updated to rev v${res.data.configRev} and recorded in high-risk dual-subject audit log.`
          : `配置已原子更新至修订 v${res.data.configRev}，并同步写入高危双主体审计日志。`,
      });
    },
    onError: (err, variables) => {
      if (
        err instanceof BusboxApiError &&
        err.problem.code === 'DIRECTION_MODE_MIGRATION_REQUIRED' &&
        variables.directionMode
      ) {
        setMigrationPatch({
          ...variables,
          directionMode: variables.directionMode,
        });
        return;
      }
      setSaveError(formatApiProblemMessage(err, locale));
      if (isStepUpRequiredError(err)) {
        setStepUpRequired(true);
        stepUpMutation.mutate();
        return;
      }
      if (isConfigRevConflictError(err)) {
        setIsRevConflict(true);
      }
    },
  });

  const handleSaveConfig = () => {
    if (!storedSettings) return;
    setSaveError(null);
    setNotice(null);
    setIsRevConflict(false);

    const payload: UpdateTenantSettingsPayload = {
      baseRev: configRev,
    };
    if (directionMode !== storedMode) payload.directionMode = directionMode;
    if (sameRouteSingleBind !== storedSettings.sameRouteSingleBind) {
      payload.sameRouteSingleBind = sameRouteSingleBind;
    }
    if (payload.directionMode) {
      setMigrationPatch({
        ...payload,
        directionMode: payload.directionMode,
      });
      return;
    }

    updateSettingsMutation.mutate(payload);
  };

  // ── Sidebar Sections ─────────────────────────────────────────────────────

  const navItems: ReadonlyArray<{
    key: NormalizedSection;
    label: string;
    description: string;
    icon: typeof AdjustmentsHorizontalIcon;
  }> = [
    {
      key: 'general',
      label: isEn ? 'Global Configuration' : '全局配置',
      description: isEn
        ? 'Changes to these two tenant settings require online authorization and are recorded in the audit log.'
        : '修改这 2 项租户设置时，平台会实时核验权限并记录审计日志。',
      icon: AdjustmentsHorizontalIcon,
    },
    {
      key: 'identity',
      label: isEn ? 'Members & Identity' : '成员与身份',
      description: isEn
        ? 'Read-only directory projection from GenTenantAuth. Zero local user, password, or role forms.'
        : '由 GenTenantAuth 统一托管组织成员与认证会话，本页仅提供只读投影（无本地建角/改密表单）。',
      icon: UsersIcon,
    },
    {
      key: 'permissions',
      label: isEn ? 'Permission Catalog' : '应用权限目录',
      description: isEn
        ? '27 core active + 3 deferred execution permissions (30 / 200 GenTenantAuth hard cap), read-only.'
        : '27 项核心活跃 + 3 项暂挂执行预留权限码（共 30 / 200 硬上限），行级隔离由 PostgreSQL FORCE RLS 兜底。',
      icon: KeyIcon,
    },
    {
      key: 'entitlements',
      label: isEn ? 'Entitlements & Quotas' : '商业权益与配额',
      description: isEn
        ? 'Read-only feature entitlements and live tenant resource consumption.'
        : '只读查看 GenTenantAuth 下发的商业特性开关与当前租户资源配额使用量。',
      icon: ScaleIcon,
    },
    {
      key: 'agents',
      label: isEn ? 'Managed Agents' : '托管智能体',
      description: isEn
        ? 'Read-only status projection of first-party bb-agent and managed tenant_agents.'
        : '只读查看内置第一方智能体（busbox-agent）及受控 tenant_agents 运行投影。',
      icon: CpuChipIcon,
    },
    {
      key: 'retired',
      label: isEn ? 'Retired Legacy Configs' : '已下线旧配置',
      description: isEn
        ? 'Static mapping of 6 legacy switches permanently eliminated by the new architecture.'
        : '随新架构原生能力自动消除的 6 项历史冗余与明文密钥开关对照说明。',
      icon: ArchiveBoxXMarkIcon,
    },
  ];

  const activeNav = navItems.find(n => n.key === section) ?? navItems[0];

  const navList = (
    <List edge="flush" density="balanced">
      {navItems.map(item => (
        <ListItem
          key={item.key}
          isSelected={!isNarrow && section === item.key}
          startContent={<Icon icon={item.icon} size="sm" />}
          label={item.label}
          endContent={isNarrow ? <Icon icon={ChevronRightIcon} size="sm" /> : undefined}
          onClick={() => {
            onUpdateSearch({ section: item.key });
            if (isNarrow) setNarrowDetail(true);
          }}
        />
      ))}
    </List>
  );

  // ── Options for Print Theme & Line Proof Template Selectors ──────────────

  // ── Filtered Permission Catalog Rows ─────────────────────────────────────

  const permCatalog = permissionsQuery.data;
  const filteredPermissions = useMemo(() => {
    const list = permCatalog?.items ?? [];
    return list.filter(item => {
      if (permModuleFilter !== 'ALL' && item.moduleKey !== permModuleFilter) return false;
      if (permStatusFilter === 'active' && item.deferred) return false;
      if (permStatusFilter === 'deferred' && !item.deferred) return false;
      return true;
    });
  }, [permCatalog?.items, permModuleFilter, permStatusFilter]);

  const permModuleOptions = useMemo(() => {
    const list = permCatalog?.items ?? [];
    const seen = new Map<string, string>();
    for (const item of list) {
      if (!seen.has(item.moduleKey)) {
        seen.set(
          item.moduleKey,
          formatPermissionModuleLabel(item.moduleKey, item.moduleName, locale),
        );
      }
    }
    return [
      {
        value: 'ALL',
        label: isEn
          ? `All Modules (${list.length})`
          : `全部模块（${list.length} 项）`,
      },
      ...Array.from(seen.entries()).map(([value, label]) => ({ value, label })),
    ];
  }, [permCatalog?.items, isEn, locale]);

  // ── Read-Only Identity Management Banner ─────────────────────────────────

  const renderGenTenantAuthNotice = () => (
    <Card variant="muted" elevation="none" padding={4} width="100%">
      <HStack hAlign="between" vAlign="center" wrap="wrap" gap={3} width="100%">
        <HStack gap={2} vAlign="center">
          <Icon icon={ShieldCheckIcon} size="sm" color="blue" />
          <VStack gap={0.5}>
            <Text type="label" weight="semibold">
              {isEn
                ? 'Managed Externally by GenTenantAuth (Strictly Read-Only Projection)'
                : '身份、角色与代理授权由 GenTenantAuth 统一托管（严格只读投影）'}
            </Text>
            <Text type="supporting" color="secondary">
              {isEn
                ? 'Busbox never creates local users, passwords, or role assignments. Manage members, roles, and tenant_agents in the GenTenantAuth console.'
                : 'Busbox 业务库不建本地用户表或角色赋权表单。所有成员邀请、角色绑定、配额与智能体托管均在 GenTenantAuth 控制台维护。'}
            </Text>
          </VStack>
        </HStack>
        <Button
          label={isEn ? 'GenTenantAuth Console Info' : '前往 GenTenantAuth 控制台'}
          size="sm"
          variant="secondary"
          icon={<Icon icon={ArrowTopRightOnSquareIcon} size="sm" />}
          onClick={() =>
            setNotice({
              status: 'info',
              title: isEn
                ? 'Identity & Role Governance Lives in GenTenantAuth'
                : '成员、角色与智能体由 GenTenantAuth 统一托管',
              description: isEn
                ? 'Sign in to your organization GenTenantAuth admin portal to invite members, assign role templates, or register managed tenant_agents.'
                : '请登录组织级 GenTenantAuth 管理控制台执行成员邀请、角色模板绑定、SoD 策略维护与 tenant_agents 登记。',
            })
          }
        />
      </HStack>
    </Card>
  );

  // ── Section Renderers ────────────────────────────────────────────────────

  const renderSection = () => {
    switch (section) {
      case 'general':
        if (!canWriteConfig) {
          return <Banner status="info" title={isEn ? 'busbox.config.write required to view tenant settings' : '查看租户设置需要 busbox.config.write 权限'} />;
        }
        return (
          <VStack gap={6} width="100%">
            {settingsQuery.isError && (
              <Banner
                status="error"
                title={formatApiProblemMessage(settingsQuery.error, locale).title}
                description={formatApiProblemMessage(settingsQuery.error, locale).description}
                endContent={
                  <Button
                    size="sm"
                    variant="secondary"
                    label={isEn ? 'Retry' : '重试加载'}
                    onClick={() => void settingsQuery.refetch()}
                  />
                }
              />
            )}

            {saveError && (
              <Banner
                status="error"
                title={saveError.title}
                description={saveError.description}
                onDismiss={() => setSaveError(null)}
                endContent={
                  isRevConflict ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      label={isEn ? 'Reload Latest Settings' : '加载最新配置'}
                      onClick={() => {
                        setIsRevConflict(false);
                        setSaveError(null);
                        void settingsQuery.refetch();
                      }}
                    />
                  ) : undefined
                }
              />
            )}

            {(stepUpRequired || isStepUpRequiredError(settingsQuery.error)) && (
              <Banner
                status="warning"
                title={
                  isEn
                    ? 'Additional verification requested'
                    : '服务端要求额外验证'
                }
                description={
                  isEn
                    ? 'Verify your identity, recheck your session and save again.'
                    : '请完成身份验证，重新检查会话后再保存。'
                }
                endContent={
                  <HStack gap={2} wrap="wrap">
                    <Button
                      size="sm"
                      variant="primary"
                      label={isEn ? 'Start aal2 Step-Up' : '发起 aal2 阶梯认证'}
                      isLoading={stepUpMutation.isPending}
                      onClick={() => stepUpMutation.mutate()}
                    />
                    <Button
                      size="sm"
                      variant="secondary"
                      label={isEn ? 'Recheck Session' : '重新检测会话'}
                      isLoading={checkingSession}
                      onClick={() => void handleRecheckSession()}
                    />
                  </HStack>
                }
              />
            )}

            {stepUpUrl && (stepUpRequired || isStepUpRequiredError(settingsQuery.error)) && (
              <Section variant="muted" padding={3} width="100%">
                <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2} width="100%">
                  <Text type="supporting">
                    {isEn
                      ? 'MFA step-up URL created via /auth/step-up:'
                      : '已生成一次性阶梯认证链接：'}
                  </Text>
                  <Link href={stepUpUrl} target="_blank" rel="noopener noreferrer">
                    {isEn ? 'Open Identity Provider for MFA' : '打开认证中心完成 MFA'}
                  </Link>
                </HStack>
              </Section>
            )}

            {settingsQuery.isError ? null : !storedSettings ? (
              <Section variant="muted" padding={4} width="100%">
                <Text type="supporting" color="secondary">
                  {isEn ? 'Loading tenant settings…' : '正在加载租户系统配置…'}
                </Text>
              </Section>
            ) : (
              <>
                {/* Group 1: Network Master Data Rules (Items 1 & 2) */}
                <VStack gap={0} width="100%">
                  <Text type="label" color="secondary">
                    {isEn ? 'Network Rules' : '线网规则'}
                  </Text>
                  <SettingRow
                    label={isEn ? 'Stop Direction Mode' : '站点方位模式'}
                    description={
                      isEn
                        ? 'Standard Orientation restricts stops to controlled direction_orientation codes; Free Code allows any non-empty string (including "0"). Switching runs atomic Live + Workspace migration.'
                        : '标准方位限定为受控方位码表（东/南/西/北/无/场站）；自由编码允许任意非空字符串（完整支持 "0"）。切换时触发 Live 与活跃空间原子预检迁移。'
                    }
                    control={
                      <SegmentedControl
                        label={isEn ? 'Stop Direction Mode' : '站点方位模式'}
                        size="sm"
                        isDisabled={!canWriteConfig}
                        value={directionMode}
                        onChange={v => {
                          if (v === 'orientation' || v === 'code') {
                            setDirectionMode(v);
                          }
                        }}
                      >
                        <SegmentedControlItem
                          value="orientation"
                          label={isEn ? 'Standard Orientation' : '标准方位'}
                        />
                        <SegmentedControlItem
                          value="code"
                          label={isEn ? 'Free Code' : '自由编码'}
                        />
                      </SegmentedControl>
                    }
                  />
                  <SettingRow
                    label={isEn ? 'Same-Route Single Landmark Bind' : '同线唯一地标绑定'}
                    description={
                      isEn
                        ? 'When multiple stops on the same route pattern snap to the same landmark, keep only the closest stop binding.'
                        : '同一运行走向内多座停靠站命中同一地标时，仅保留距离最近站点的展示绑定。'
                    }
                    control={
                      <Switch
                        label={isEn ? 'Same-Route Single Landmark Bind' : '同线唯一地标绑定'}
                        isLabelHidden
                        isDisabled={!canWriteConfig}
                        value={sameRouteSingleBind}
                        onChange={setSameRouteSingleBind}
                      />
                    }
                  />
                </VStack>

                <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2} width="100%">
                  <Text type="supporting" color="secondary">
                    {isEn
                      ? '6 legacy switches were permanently retired by the new architecture.'
                      : '其余 6 项历史旧开关已随新架构自动消除，无需人工维护。'}
                  </Text>
                  <Button
                    label={isEn ? 'View Retired Configs' : '查看已下线旧配置对照'}
                    size="sm"
                    variant="ghost"
                    onClick={() => onUpdateSearch({ section: 'retired' })}
                  />
                </HStack>
              </>
            )}
          </VStack>
        );

      case 'identity': {
        const membersData = membersQuery.data;
        const memberRows = (membersData?.items ?? []) as MemberRow[];
        return (
          <VStack gap={5} width="100%">
            {renderGenTenantAuthNotice()}

            {membersQuery.isError && (
              <Banner
                status="error"
                title={formatApiProblemMessage(membersQuery.error, locale).title}
                description={formatApiProblemMessage(membersQuery.error, locale).description}
              />
            )}

            {/* Current Session Principal Card */}
            <Card elevation="none" padding={4} width="100%">
              <HStack hAlign="between" vAlign="center" wrap="wrap" gap={3} width="100%">
                <HStack gap={3} vAlign="center">
                  <Avatar name={session.sub} size="lg" tooltip={false} />
                  <VStack gap={0.5}>
                    <HStack gap={1.5} vAlign="center" wrap="wrap">
                      <Heading level={3}>{session.sub}</Heading>
                      <Token
                        size="sm"
                        color={hasAal2 ? 'green' : 'blue'}
                        label={`ACR: ${session.acr || 'aal1'}`}
                      />
                      {membersData?.source && (
                        <Token size="sm" color="gray" label={membersData.source} />
                      )}
                    </HStack>
                    <Text type="code" color="secondary">
                      {`${session.tenantId} · ${session.permissions.length} ${isEn ? 'permissions granted' : '项权限已授予'}`}
                    </Text>
                  </VStack>
                </HStack>
                <Button
                  label={isEn ? 'Open Audit Logs' : '查看操作审计日志'}
                  size="sm"
                  variant="ghost"
                  icon={<Icon icon={ClipboardDocumentListIcon} size="sm" />}
                  onClick={onNavigateAuditLogs}
                />
              </HStack>
            </Card>

            {/* Filter Strip + Read-Only Member Table */}
            <VStack gap={3} width="100%">
              <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2} width="100%">
                <HStack gap={2} vAlign="center">
                  <Heading level={3}>
                    {isEn ? 'Tenant Members Directory (Read-Only)' : '本租户成员目录（只读）'}
                  </Heading>
                  <Token
                    size="sm"
                    label={
                      isEn
                        ? `${membersData?.totalCount ?? memberRows.length} member(s)`
                        : `共 ${membersData?.totalCount ?? memberRows.length} 人`
                    }
                  />
                </HStack>
                <HStack gap={2} vAlign="center" wrap="wrap">
                  <VStack width={220}>
                    <FilterSearchInput
                      label={isEn ? 'Search members' : '搜索成员'}
                      placeholder={isEn ? 'Search sub, name, or email…' : '搜索主体 ID、姓名或邮箱…'}
                      value={memberKeyword}
                      onChange={setMemberKeyword}
                    />
                  </VStack>
                  <VStack width={132}>
                    <Selector
                      label={isEn ? 'Status' : '状态'}
                      isLabelHidden
                      size="sm"
                      value={memberStatusFilter}
                      onChange={v => setMemberStatusFilter(v ?? 'ALL')}
                      options={[
                        { value: 'ALL', label: isEn ? 'All Status' : '全部状态' },
                        { value: 'active', label: isEn ? 'Active' : '正常' },
                        { value: 'disabled', label: isEn ? 'Disabled' : '停用' },
                      ]}
                    />
                  </VStack>
                </HStack>
              </HStack>

              {membersQuery.isLoading ? (
                <Text type="supporting" color="secondary">
                  {isEn ? 'Loading tenant members projection…' : '正在加载租户成员投影…'}
                </Text>
              ) : memberRows.length === 0 ? (
                <EmptyState
                  icon={<Icon icon={UsersIcon} size="lg" />}
                  title={isEn ? 'No Matching Members' : '暂无匹配成员'}
                  description={
                    isEn
                      ? 'Adjust your keyword or status filter.'
                      : '可调整关键词或状态筛选条件。'
                  }
                />
              ) : (
                <Table<MemberRow>
                  data={memberRows}
                  idKey="sub"
                  density="balanced"
                  columns={[
                    {
                      key: 'displayName',
                      header: isEn ? 'Member' : '成员',
                      width: proportional(1.4, { minWidth: 180 }),
                      renderCell: row => (
                        <HStack gap={2} vAlign="center">
                          <Avatar
                            name={row.displayName || row.sub}
                            size="sm"
                            tooltip={false}
                          />
                          <VStack gap={0}>
                            <Text type="body" weight="semibold">
                              {row.displayName || row.sub}
                            </Text>
                            {row.email && (
                              <Text type="supporting" color="secondary">
                                {row.email}
                              </Text>
                            )}
                          </VStack>
                        </HStack>
                      ),
                    },
                    {
                      key: 'sub',
                      header: isEn ? 'Subject ID (sub)' : '主体 ID (sub)',
                      width: proportional(1.1, { minWidth: 140 }),
                      renderCell: row => <Text type="code">{row.sub}</Text>,
                    },
                    {
                      key: 'roles',
                      header: isEn ? 'Roles' : '角色',
                      width: proportional(1.2, { minWidth: 140 }),
                      renderCell: row =>
                        row.roles.length > 0 ? (
                          <HStack gap={1} wrap="wrap">
                            {row.roles.map(role => (
                              <Token key={role} size="sm" color="blue" label={role} />
                            ))}
                          </HStack>
                        ) : (
                          <Text type="supporting" color="secondary">
                            —
                          </Text>
                        ),
                    },
                    {
                      key: 'permissions',
                      header: isEn ? 'Permissions' : '权限数',
                      width: pixel(96),
                      renderCell: row => (
                        <Text type="supporting" hasTabularNumbers>
                          {String(row.permissions.length)}
                        </Text>
                      ),
                    },
                    {
                      key: 'status',
                      header: isEn ? 'Status' : '状态',
                      width: pixel(110),
                      renderCell: row => (
                        <HStack gap={1.5} vAlign="center">
                          <StatusDot
                            variant={row.status === 'active' ? 'success' : 'neutral'}
                            label={row.status}
                          />
                          <Text type="supporting">
                            {row.status === 'active'
                              ? isEn
                                ? 'Active'
                                : '正常'
                              : isEn
                                ? 'Disabled'
                                : '停用'}
                          </Text>
                        </HStack>
                      ),
                    },
                  ]}
                />
              )}
            </VStack>
          </VStack>
        );
      }

      case 'permissions': {
        const activeCount = permCatalog?.activeCount ?? 27;
        const deferredCount = permCatalog?.deferredCount ?? 3;
        const totalCount = permCatalog?.totalCount ?? 30;
        const hardCap = permCatalog?.hardCap ?? 200;
        return (
          <VStack gap={5} width="100%">
            {renderGenTenantAuthNotice()}

            {permissionsQuery.isError && (
              <Banner
                status="error"
                title={formatApiProblemMessage(permissionsQuery.error, locale).title}
                description={formatApiProblemMessage(permissionsQuery.error, locale).description}
              />
            )}

            {/* Quota Strip: 27 Active + 3 Deferred / 200 Hard Cap */}
            <Card elevation="none" padding={4} width="100%">
              <VStack gap={2}>
                <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2} width="100%">
                  <HStack gap={2} vAlign="center">
                    <Icon icon={ShieldCheckIcon} size="sm" color="green" />
                    <Text type="body" weight="semibold">
                      {isEn
                        ? 'GenTenantAuth Application Permission Catalog Quota'
                        : 'GenTenantAuth 应用权限码配额使用率'}
                    </Text>
                  </HStack>
                  <Text type="supporting" color="secondary" hasTabularNumbers>
                    {isEn
                      ? `${activeCount} active + ${deferredCount} deferred = ${totalCount} / ${hardCap} hard cap`
                      : `核心活跃 ${activeCount} 项 + 暂挂预留 ${deferredCount} 项 = 共 ${totalCount} / ${hardCap} 硬上限`}
                  </Text>
                </HStack>
                <ProgressBar
                  label={isEn ? 'Permission catalog cap usage' : '权限目录配额占比'}
                  isLabelHidden
                  value={totalCount}
                  max={hardCap}
                  variant="success"
                  hasValueLabel
                  formatValueLabel={(v, m) =>
                    `${v} / ${m} (${permCatalog?.totalUsagePercent ?? Math.round((v / m) * 100)}%)`
                  }
                />
              </VStack>
            </Card>

            {/* Filter Row + Permission Catalog Table */}
            <VStack gap={3} width="100%">
              <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2} width="100%">
                <Heading level={3}>
                  {isEn ? 'Function-Level Permission Codes (Read-Only)' : '功能级权限码清单（只读）'}
                </Heading>
                <HStack gap={2} wrap="wrap">
                  <VStack width={210}>
                    <Selector
                      label={isEn ? 'Filter by module' : '按模块筛选'}
                      isLabelHidden
                      size="sm"
                      value={permModuleFilter}
                      onChange={v => setPermModuleFilter(v ?? 'ALL')}
                      options={permModuleOptions}
                    />
                  </VStack>
                  <VStack width={148}>
                    <Selector
                      label={isEn ? 'Filter by status' : '按状态筛选'}
                      isLabelHidden
                      size="sm"
                      value={permStatusFilter}
                      onChange={v => setPermStatusFilter(v ?? 'ALL')}
                      options={[
                        { value: 'ALL', label: isEn ? 'All (30)' : '全部 (30)' },
                        { value: 'active', label: isEn ? `Active (${activeCount})` : `核心活跃 (${activeCount})` },
                        { value: 'deferred', label: isEn ? `Deferred (${deferredCount})` : `暂挂预留 (${deferredCount})` },
                      ]}
                    />
                  </VStack>
                </HStack>
              </HStack>

              {permissionsQuery.isLoading ? (
                <Text type="supporting" color="secondary">
                  {isEn ? 'Loading permission catalog…' : '正在加载应用权限目录…'}
                </Text>
              ) : (
                <Table<PermissionRow>
                  data={filteredPermissions as PermissionRow[]}
                  idKey="key"
                  density="balanced"
                  columns={[
                    {
                      key: 'key',
                      header: isEn ? 'Permission Code' : '权限码',
                      width: proportional(1.4, { minWidth: 190 }),
                      renderCell: row => (
                        <HStack gap={1.5} vAlign="center" wrap="wrap">
                          <Text type="code">{row.key}</Text>
                          {row.deferred && (
                            <Token
                              size="sm"
                              color="gray"
                              label={isEn ? 'Deferred' : '暂挂预留'}
                            />
                          )}
                          {row.riskLevel === 'high' && (
                            <Token size="sm" color="red" label={isEn ? 'High Risk' : '高危'} />
                          )}
                          {row.requiredAcr === 'aal2' && (
                            <Token size="sm" color="orange" label="aal2" />
                          )}
                        </HStack>
                      ),
                    },
                    {
                      key: 'moduleKey',
                      header: isEn ? 'Module' : '归属域',
                      width: proportional(0.9, { minWidth: 120 }),
                      renderCell: row => {
                        const localized = formatPermissionCatalogEntry(row, locale);
                        return <Text type="supporting">{localized.moduleName}</Text>;
                      },
                    },
                    {
                      key: 'name',
                      header: isEn ? 'Capability' : '能力说明',
                      width: proportional(1.9, { minWidth: 220 }),
                      renderCell: row => {
                        const localized = formatPermissionCatalogEntry(row, locale);
                        return (
                          <VStack gap={0}>
                            <Text type="body" weight="medium">
                              {localized.name}
                            </Text>
                            <Text type="supporting" color="secondary">
                              {localized.description}
                            </Text>
                          </VStack>
                        );
                      },
                    },
                    {
                      key: 'enforcementMode',
                      header: isEn ? 'Enforcement' : '鉴权模式',
                      width: pixel(116),
                      renderCell: row => (
                        <Token
                          size="sm"
                          color={row.enforcementMode === 'pdp_required' ? 'purple' : 'blue'}
                          label={row.enforcementMode}
                        />
                      ),
                    },
                    {
                      key: 'grantedToCaller',
                      header: isEn ? 'Current Caller' : '当前账号',
                      width: pixel(108),
                      renderCell: row => (
                        <HStack gap={1.5} vAlign="center">
                          <StatusDot
                            variant={row.grantedToCaller ? 'success' : 'neutral'}
                            label={
                              row.grantedToCaller
                                ? isEn
                                  ? 'Granted'
                                  : '已授予'
                                : isEn
                                  ? 'Not granted'
                                  : '未授予'
                            }
                          />
                          <Text type="supporting">
                            {row.grantedToCaller
                              ? isEn
                                ? 'Granted'
                                : '已授予'
                              : isEn
                                ? 'Not Granted'
                                : '未授予'}
                          </Text>
                        </HStack>
                      ),
                    },
                  ]}
                />
              )}
            </VStack>

            {/* Read-Only Role Templates & SoD Rules */}
            {permCatalog &&
              ((permCatalog.roleTemplates?.length ?? 0) > 0 ||
                (permCatalog.sodRules?.length ?? 0) > 0) && (
              <Grid columns={{ minWidth: 280, max: 2 }} gap={4}>
                <Card elevation="none" padding={4}>
                  <VStack gap={3}>
                    <Heading level={4}>
                      {isEn
                        ? `Built-in Role Templates (${(permCatalog.roleTemplates ?? []).length})`
                        : `预置角色模板投影（${(permCatalog.roleTemplates ?? []).length} 套）`}
                    </Heading>
                    <List edge="flush" density="compact" hasDividers>
                      {(permCatalog.roleTemplates ?? []).map(rt => {
                        const copy = formatRoleTemplate(rt, locale);
                        return (
                          <ListItem
                            key={rt.templateKey}
                            label={
                              <HStack gap={1.5} vAlign="center" wrap="wrap">
                                <Text type="body" weight="semibold">
                                  {copy.name}
                                </Text>
                                <Text type="code" color="secondary">
                                  {rt.templateKey}
                                </Text>
                              </HStack>
                            }
                            description={copy.description}
                            endContent={
                              <Token
                                size="sm"
                                label={
                                  isEn
                                    ? `${rt.permissions.length} perms`
                                    : `${rt.permissions.length} 项`
                                }
                              />
                            }
                          />
                        );
                      })}
                    </List>
                  </VStack>
                </Card>

                <Card elevation="none" padding={4}>
                  <VStack gap={3}>
                    <Heading level={4}>
                      {isEn
                        ? `Separation-of-Duties (SoD) Rules (${(permCatalog.sodRules ?? []).length})`
                        : `职责分离（SoD）互斥规则（${(permCatalog.sodRules ?? []).length} 条）`}
                    </Heading>
                    <List edge="flush" density="compact" hasDividers>
                      {(permCatalog.sodRules ?? []).map((rule, idx) => {
                        const copy = formatSodRule(rule, locale);
                        return (
                          <ListItem
                            key={`${rule.leftKey}-${rule.rightKey}-${idx}`}
                            label={
                              <HStack gap={1.5} vAlign="center" wrap="wrap">
                                <Text type="body" weight="semibold">
                                  {copy.name}
                                </Text>
                                <Token size="sm" color="orange" label={rule.severity} />
                              </HStack>
                            }
                            description={`${rule.leftKey} ✕ ${rule.rightKey} · ${copy.description}`}
                          />
                        );
                      })}
                    </List>
                  </VStack>
                </Card>
              </Grid>
            )}
          </VStack>
        );
      }

      case 'entitlements': {
        const entData = entitlementsQuery.data;
        const usage = entData?.usage;
        const entRows = (entData?.items ?? []) as EntitlementRow[];
        const labels = getMessages(locale).assistant.collab;
        return (
          <VStack gap={5} width="100%">
            {renderGenTenantAuthNotice()}

            {entitlementsQuery.isError && (
              <Banner
                status="error"
                title={formatApiProblemMessage(entitlementsQuery.error, locale).title}
                description={formatApiProblemMessage(entitlementsQuery.error, locale).description}
              />
            )}

            {!usage && !entitlementsQuery.isLoading && !entitlementsQuery.isError && (
              <Text type="supporting" color="secondary">
                {entitlementsQuery.allowed ? labels.creditsUnknown : labels.creditsRestricted}
              </Text>
            )}
            {usage && (
              <Grid columns={{ minWidth: 160, max: 4, repeat: 'fit' }} gap={3}>
                <Section variant="muted" padding={3}>
                  <VStack gap={0.5}>
                    <Text type="supporting" color="secondary">
                      {isEn ? 'Stops / Lines Used' : '在管站点 / 线路'}
                    </Text>
                    <Heading level={3}>{`${usage.stopsUsed} / ${usage.linesUsed}`}</Heading>
                  </VStack>
                </Section>
                <Section variant="muted" padding={3}>
                  <VStack gap={0.5}>
                    <Text type="supporting" color="secondary">
                      {isEn ? 'Active Templates' : '在用模板数'}
                    </Text>
                    <Heading level={3}>{String(usage.templatesUsed)}</Heading>
                  </VStack>
                </Section>
                <Section variant="muted" padding={3}>
                  <VStack gap={0.5}>
                    <Text type="supporting" color="secondary">
                      {isEn ? 'Active Workspaces' : '活跃工作空间'}
                    </Text>
                    <Heading level={3}>{String(usage.activeWorkspacesUsed)}</Heading>
                  </VStack>
                </Section>
                <Section variant="muted" padding={3}>
                  <VStack gap={0.5}>
                    <Text type="supporting" color="secondary">
                      {isEn ? 'Local assistant · 24h usage / soft limit' : '本地助手近 24 小时用量 / 软上限'}
                    </Text>
                    <Heading level={3}>
                      {Number.isSafeInteger(usage.creditsUsed24h) && Number.isSafeInteger(usage.credits24hSoftLimit)
                        ? `${usage.creditsUsed24h.toLocaleString(locale)} / ${usage.credits24hSoftLimit.toLocaleString(locale)} Credits`
                        : labels.creditsUnknown}
                    </Heading>
                    <Text type="supporting" color="secondary">
                      {isEn ? `Concurrency soft limit: ${usage.concurrencySoftLimit}` : `并发软上限 ${usage.concurrencySoftLimit}`}
                    </Text>
                  </VStack>
                </Section>
              </Grid>
            )}

            {entitlementsQuery.isLoading ? (
              <Text type="supporting" color="secondary">
                {isEn ? 'Loading commercial entitlements…' : '正在加载商业权益与配额…'}
              </Text>
            ) : (
              <Table<EntitlementRow>
                data={entRows}
                idKey="key"
                density="balanced"
                columns={[
                  {
                    key: 'key',
                    header: isEn ? 'Entitlement Key' : '权益与配额项',
                    width: proportional(1.6, { minWidth: 210 }),
                    renderCell: row => (
                      <VStack gap={0}>
                        <Text type="body" weight="medium">
                          {formatEntitlementLabel(row.key, locale)}
                        </Text>
                        <Text type="code" color="secondary">
                          {row.key}
                        </Text>
                      </VStack>
                    ),
                  },
                  {
                    key: 'kind',
                    header: isEn ? 'Type' : '类型',
                    width: pixel(104),
                    renderCell: row => <Token size="sm" label={row.kind} />,
                  },
                  {
                    key: 'value',
                    header: isEn ? 'Entitlement / Usage' : '授权状态与当前用量',
                    width: proportional(1.5, { minWidth: 200 }),
                    renderCell: row => {
                      if (row.kind === 'boolean') {
                        const enabled = Boolean(row.enabled ?? row.value);
                        return (
                          <HStack gap={1.5} vAlign="center">
                            <StatusDot
                              variant={enabled ? 'success' : 'neutral'}
                              label={enabled ? 'Enabled' : 'Disabled'}
                            />
                            <Text type="supporting">
                              {enabled
                                ? isEn
                                  ? 'Enabled'
                                  : '已开通'
                                : isEn
                                  ? 'Disabled'
                                  : '未开通'}
                            </Text>
                          </HStack>
                        );
                      }
                      const used = row.used;
                      const limit = row.effectiveLimit ?? row.limit;
                      return (
                        <VStack gap={1} width="100%">
                          {used != null && limit != null && limit > 0 ? (
                            <ProgressBar
                              label={row.key}
                              isLabelHidden
                              value={Math.min(used, limit)}
                              max={limit}
                              variant={used >= limit * 0.8 ? 'warning' : 'accent'}
                              hasValueLabel
                              formatValueLabel={() => `${used} / ${limit}`}
                            />
                          ) : (
                            <Text type="supporting">
                              {isEn ? 'Used' : '已用'} {used ?? '—'}
                            </Text>
                          )}
                          <Text type="supporting" color="secondary" hasTabularNumbers>
                            {formatQuotaLimits(row, locale)}
                          </Text>
                        </VStack>
                      );
                    },
                  },
                ]}
              />
            )}
          </VStack>
        );
      }

      case 'agents': {
        const agentsData = agentsQuery.data;
        const agentRows = (agentsData?.items ?? []) as AgentRow[];
        return (
          <VStack gap={5} width="100%">
            {renderGenTenantAuthNotice()}

            {agentsQuery.isError && (
              <Banner
                status="error"
                title={formatApiProblemMessage(agentsQuery.error, locale).title}
                description={formatApiProblemMessage(agentsQuery.error, locale).description}
              />
            )}

            {agentsData && (
              <HStack gap={2} wrap="wrap">
                <Token
                  size="sm"
                  color={agentsData.agentFeatureEnabled ? 'green' : 'gray'}
                  label={
                    isEn
                      ? `Built-in Copilot: ${agentsData.agentFeatureEnabled ? 'Enabled' : 'Disabled'}`
                      : `内置 Copilot：${agentsData.agentFeatureEnabled ? '已启用' : '未开通'}`
                  }
                />
                <Token
                  size="sm"
                  color={agentsData.externalMcpEnabled ? 'green' : 'gray'}
                  label={
                    isEn
                      ? `External MCP: ${agentsData.externalMcpEnabled ? 'Enabled' : 'Disabled'}`
                      : `外部 MCP：${agentsData.externalMcpEnabled ? '已启用' : '未开通'}`
                  }
                />
                <Token size="sm" color="blue" label={agentsData.source} />
              </HStack>
            )}

            {agentsQuery.isLoading ? (
              <Text type="supporting" color="secondary">
                {isEn ? 'Loading managed tenant agents…' : '正在加载托管智能体投影…'}
              </Text>
            ) : (
              <Table<AgentRow>
                data={agentRows}
                idKey="agentSub"
                density="balanced"
                columns={[
                  {
                    key: 'agentSub',
                    header: isEn ? 'Agent Identity (act_sub)' : '智能体身份 (act_sub)',
                    width: proportional(1.5, { minWidth: 200 }),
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
                    header: isEn ? 'Class' : '类别',
                    width: proportional(1.0, { minWidth: 140 }),
                    renderCell: row => (
                      <Token
                        size="sm"
                        color={row.kind === 'first_party_app_agent' ? 'purple' : 'blue'}
                        label={
                          row.kind === 'first_party_app_agent'
                            ? isEn
                              ? 'First-Party App Agent'
                              : '第一方应用智能体'
                            : isEn
                              ? 'Managed Tenant Agent'
                              : '租户托管智能体'
                        }
                      />
                    ),
                  },
                  {
                    key: 'status',
                    header: isEn ? 'Status' : '状态',
                    width: pixel(150),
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
                            ? isEn
                              ? 'Active'
                              : '运行中'
                            : row.status === 'disabled_by_entitlement'
                              ? isEn
                                ? 'Disabled by Plan'
                                : '未开通权益'
                              : isEn
                                ? 'Observed'
                                : '已观测'}
                        </Text>
                      </HStack>
                    ),
                  },
                  {
                    key: 'sponsorSub',
                    header: isEn ? 'Last Sponsor / Initiator' : '最近委托发起人',
                    width: proportional(1.0, { minWidth: 130 }),
                    renderCell: row => (
                      <Text type="code" color="secondary">
                        {row.sponsorSub || '—'}
                      </Text>
                    ),
                  },
                  {
                    key: 'runCount',
                    header: isEn ? 'Runs (Active)' : '委托数（进行中）',
                    width: pixel(124),
                    renderCell: row => (
                      <Text type="supporting" hasTabularNumbers>
                        {`${row.runCount} (${row.activeRunCount})`}
                      </Text>
                    ),
                  },
                ]}
              />
            )}
          </VStack>
        );
      }

      case 'retired':
        return (
          <VStack gap={4} width="100%">
            <Table<RetiredConfigEntry>
              data={[...RETIRED_CONFIGS]}
              idKey="id"
              density="balanced"
              columns={[
                {
                  key: 'legacyKey',
                  header: isEn ? 'Retired Legacy Key' : '已下线旧配置键',
                  width: proportional(1.2, { minWidth: 185 }),
                  renderCell: row => <Text type="code">{row.legacyKey}</Text>,
                },
                {
                  key: 'legacyDescZh',
                  header: isEn ? 'Legacy Purpose' : '原用途',
                  width: proportional(1.2, { minWidth: 170 }),
                  renderCell: row => (
                    <Text type="supporting" color="secondary">
                      {isEn ? row.legacyDescEn : row.legacyDescZh}
                    </Text>
                  ),
                },
                {
                  key: 'replacementZh',
                  header: isEn ? 'Native Replacement' : '新架构原生替代方案',
                  width: proportional(1.8, { minWidth: 220 }),
                  renderCell: row => (
                    <Text type="body" weight="medium">
                      {isEn ? row.replacementEn : row.replacementZh}
                    </Text>
                  ),
                },
              ]}
            />
          </VStack>
        );
    }
  };

  return (
    <>
      <Layout
        height="fill"
        header={
          <FolioPageHeader
            icon={AdjustmentsHorizontalIcon}
            tone="blue"
            title={
              isNarrow && narrowDetail
                ? activeNav.label
                : isEn
                  ? 'Settings & Permissions'
                  : '系统配置与权限'
            }
            badges={
              <>
                {storedSettings && <Token size="sm" color="gray" label={`rev v${configRev}`} />}
                <Token
                  size="sm"
                  color="blue"
                  label={session.acr || '—'}
                />
              </>
            }
            subtitle={
              isEn
                ? 'Manage the 5 consolidated tenant policies and inspect read-only GenTenantAuth identity, permissions, quotas, and agents.'
                : '管理本租户 2 项核心全局策略，并只读查看 GenTenantAuth 成员、27+3 权限目录、配额与托管智能体投影。'
            }
            actions={
              <HStack gap={2} vAlign="center" wrap="wrap">
                {isNarrow && narrowDetail && (
                  <Button
                    label={isEn ? 'Back' : '返回'}
                    variant="ghost"
                    size="sm"
                    icon={<Icon icon={ArrowLeftIcon} size="sm" />}
                    onClick={() => setNarrowDetail(false)}
                  />
                )}

                <Button
                  label={isEn ? 'Audit Logs' : '审计日志'}
                  size="sm"
                  variant="ghost"
                  icon={<Icon icon={ClipboardDocumentListIcon} size="sm" />}
                  onClick={onNavigateAuditLogs}
                />
                {section === 'general' && storedSettings && (
                  <>
                    {isDirty ? (
                      <>
                        <HStack gap={1} vAlign="center">
                          <StatusDot
                            variant="warning"
                            label={isEn ? 'Unsaved changes' : '有未保存更改'}
                          />
                          <Text type="supporting" color="secondary">
                            {isEn ? 'Unsaved changes' : '有未保存更改'}
                          </Text>
                        </HStack>
                        <Button
                          label={isEn ? 'Reset' : '还原'}
                          size="sm"
                          variant="ghost"
                          onClick={handleResetDraft}
                        />
                      </>
                    ) : (
                      <HStack gap={1} vAlign="center">
                        <StatusDot
                          variant="success"
                          label={isEn ? 'Synced' : '配置已同步'}
                        />
                        <Text type="supporting" color="secondary">
                          {isEn ? 'Synced' : '已与生效配置一致'}
                        </Text>
                      </HStack>
                    )}
                    <Button
                      label={isEn ? 'Save Changes' : '保存更改'}
                      size="sm"
                      variant="primary"
                      isDisabled={!isDirty || !canWriteConfig || !storedSettings}
                      isLoading={updateSettingsMutation.isPending}
                      onClick={handleSaveConfig}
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
              width={220}
              hasDivider
              padding={3}
              role="navigation"
              label={isEn ? 'Settings sections' : '系统配置分区'}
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
              <VStack gap={6} width="100%" maxWidth={1080}>
                {notice && (
                  <VStack width="100%">
                    <Banner
                      status={notice.status}
                      title={notice.title}
                      description={notice.description}
                      onDismiss={() => setNotice(null)}
                    />
                  </VStack>
                )}

                <VStack gap={1}>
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

      <DirectionMigrationDialog
        isOpen={Boolean(storedSettings && migrationPatch)}
        locale={locale}
        patch={migrationPatch}
        onClose={() => setMigrationPatch(null)}
        onReloadSettings={() => void settingsQuery.refetch()}
        onMigrated={res => {
          setMigrationPatch(null);
          const mig = res.directionMigration;
          setNotice({
            status: 'success',
            title: isEn
              ? 'Direction Mode Migrated Atomically'
              : '站点方位模式已原子迁移并保存',
            description: mig
              ? isEn
                ? `Switched ${mig.fromMode} -> ${mig.toMode} (rev v${res.configRev}, Live stops migrated: ${mig.migratedLiveStopCount}, workspace deltas migrated: ${mig.migratedWorkspaceDeltaCount}).`
                : `已单事务切换 ${mig.fromMode} → ${mig.toMode}（配置 v${res.configRev}，改写 Live 站点 ${mig.migratedLiveStopCount} 座，活跃空间增量 ${mig.migratedWorkspaceDeltaCount} 条）。`
              : isEn
                ? `Configuration updated to rev v${res.configRev}.`
                : `配置已更新至修订 v${res.configRev}。`,
          });
        }}
      />
    </>
  );
}

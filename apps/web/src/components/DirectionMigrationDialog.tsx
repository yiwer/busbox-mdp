import { useCallback, useEffect, useMemo, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { Divider } from '@astryxdesign/core/Divider';
import { Grid } from '@astryxdesign/core/Grid';
import { Icon } from '@astryxdesign/core/Icon';
import { HStack, Layout, LayoutContent, LayoutFooter, StackItem, VStack } from '@astryxdesign/core/Layout';
import { Link } from '@astryxdesign/core/Link';
import { Section } from '@astryxdesign/core/Section';
import { Selector } from '@astryxdesign/core/Selector';
import { Heading, Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Token } from '@astryxdesign/core/Token';
import {
  ArrowPathIcon,
  ExclamationTriangleIcon,
  MagnifyingGlassIcon,
  ShieldCheckIcon,
  SparklesIcon,
} from '@heroicons/react/24/outline';
import { useApiClient, useSession } from '../api/ApiContext';
import {
  formatApiProblemMessage,
  isConfigRevConflictError,
  isDirectionPreflightStaleError,
  isStepUpRequiredError,
  type FormattedProblem,
} from '../api/errors';
import type {
  DirectionMigrationPreflightResult,
  DirectionMode,
  UpdateTenantSettingsPayload,
  UpdateTenantSettingsResult,
} from '../api/m7Types';
import { formatOrientationLabel } from '../domain/m7Localization';
import { isAal2Session } from '../domain/workspaceHelpers';
import type { AppLocale } from '../i18n/locale';
import { invalidateM7Domains } from '../state/invalidation';
import { AUTH_ME_QUERY_KEY } from '../state/queryKeys';

const PAGE_SIZE = 20;

export interface DirectionMigrationDraftPatch
  extends Omit<UpdateTenantSettingsPayload, 'directionMode' | 'directionMigration'> {
  directionMode: DirectionMode;
}

export function DirectionMigrationDialog({
  isOpen,
  locale,
  patch,
  onClose,
  onReloadSettings,
  onMigrated,
}: {
  isOpen: boolean;
  locale: AppLocale;
  patch: DirectionMigrationDraftPatch | null;
  onClose: () => void;
  onReloadSettings: () => void;
  onMigrated: (result: UpdateTenantSettingsResult) => void;
}) {
  const isEn = locale === 'en-US';
  const api = useApiClient();
  const queryClient = useQueryClient();
  const { session } = useSession();

  const [preflight, setPreflight] = useState<DirectionMigrationPreflightResult | null>(null);
  const [preflightLoading, setPreflightLoading] = useState(false);
  const [mappings, setMappings] = useState<Record<string, string>>({});
  const [mappingsDirtySinceCheck, setMappingsDirtySinceCheck] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(0);
  const [error, setError] = useState<FormattedProblem | null>(null);
  const [isStale, setIsStale] = useState(false);
  const [isRevConflict, setIsRevConflict] = useState(false);
  const [stepUpRequired, setStepUpRequired] = useState(false);
  const [stepUpUrl, setStepUpUrl] = useState<string | null>(null);
  const [checkingSession, setCheckingSession] = useState(false);

  const targetMode = patch?.directionMode ?? 'orientation';

  const runPreflight = useCallback(
    async (nextTarget: DirectionMode, currentMappings: Record<string, string>) => {
      setPreflightLoading(true);
      setError(null);
      setIsStale(false);
      try {
        const res = await api.preflightDirectionMode({
          targetDirectionMode: nextTarget,
          ...(Object.keys(currentMappings).length > 0 ? { mappings: currentMappings } : {}),
        });
        const report = res.data;
        setPreflight(report);
        setMappingsDirtySinceCheck(false);
        setMappings(prev => {
          const next: Record<string, string> = {};
          for (const item of report.items) {
            const existing = prev[item.key];
            if (existing !== undefined) {
              next[item.key] = existing;
            } else if (!item.requiresMapping) {
              next[item.key] = item.resolvedDirection;
            }
          }
          return next;
        });
      } catch (err) {
        setError(formatApiProblemMessage(err, locale));
      } finally {
        setPreflightLoading(false);
      }
    },
    [api, locale],
  );

  useEffect(() => {
    if (isOpen && patch) {
      setPreflight(null);
      setMappings({});
      setMappingsDirtySinceCheck(false);
      setSearchQuery('');
      setPage(0);
      setError(null);
      setIsStale(false);
      setIsRevConflict(false);
      setStepUpRequired(false);
      setStepUpUrl(null);
      void runPreflight(patch.directionMode, {});
    }
  }, [isOpen, patch, runPreflight]);

  const orientationOptions = useMemo(() => {
    const base = preflight?.allowedOrientations ?? [];
    return [
      {
        value: '',
        label: isEn ? 'Select standard orientation…' : '请选择标准方位…',
      },
      ...base.map(opt => ({
        value: opt.code,
        label: formatOrientationLabel(opt.code, opt.labels, locale),
      })),
    ];
  }, [preflight?.allowedOrientations, isEn, locale]);

  const filteredItems = useMemo(() => {
    const items = preflight?.items ?? [];
    const kw = searchQuery.trim().toLowerCase();
    return items
      .filter(item => {
        if (!kw) return true;
        const hay = [
          item.stopName,
          item.stopId,
          item.currentDirection,
          ...item.workspaces.map(w => w.name),
        ]
          .join(' ')
          .toLowerCase();
        return hay.includes(kw);
      })
      .slice()
      .sort((a, b) => Number(b.requiresMapping) - Number(a.requiresMapping));
  }, [preflight?.items, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const pageItems = filteredItems.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);

  const missingMappingKeys = useMemo(() => {
    if (!preflight) return [];
    const missing: string[] = [];
    for (const item of preflight.items) {
      const val = (mappings[item.key] ?? (item.requiresMapping ? '' : item.resolvedDirection)).trim();
      if (!val) {
        missing.push(item.key);
      }
    }
    return missing;
  }, [preflight, mappings]);

  const effectiveMappings = useMemo(() => {
    const out: Record<string, string> = {};
    for (const item of preflight?.items ?? []) {
      const val = mappings[item.key] ?? (item.requiresMapping ? '' : item.resolvedDirection);
      if (val !== undefined && val.trim() !== '') {
        out[item.key] = val.trim();
      }
    }
    return out;
  }, [preflight?.items, mappings]);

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
      setError(formatApiProblemMessage(err, locale));
    },
  });

  const handleRecheckSession = async () => {
    setCheckingSession(true);
    try {
      const me = await api.getAuthMe();
      queryClient.setQueryData(AUTH_ME_QUERY_KEY, me.data);
      if (isAal2Session(me.data.acr)) {
        setStepUpRequired(false);
        setError(null);
      }
    } catch (err) {
      setError(formatApiProblemMessage(err, locale));
    } finally {
      setCheckingSession(false);
    }
  };

  const commitMutation = useMutation({
    mutationFn: async () => {
      if (!patch || !preflight) {
        throw new Error('Migration preflight is not loaded');
      }
      const hasAffectedStops =
        preflight.liveStopCount > 0 || preflight.affectedWorkspaceDeltaCount > 0;
      const payload: UpdateTenantSettingsPayload = {
        ...patch,
        baseRev: preflight.configRev ?? patch.baseRev,
        directionMode: patch.directionMode,
        ...(hasAffectedStops
          ? {
              directionMigration: {
                preflightDigest: preflight.preflightDigest,
                expectedChainRev: preflight.chainRev,
                mappings: effectiveMappings,
                useDefaultMapping: false,
              },
            }
          : {}),
      };
      return api.updateTenantSettings(payload);
    },
    onSuccess: async res => {
      setError(null);
      setIsStale(false);
      setIsRevConflict(false);
      setStepUpRequired(false);
      await invalidateM7Domains(queryClient, session.tenantId, {
        domains: ['settings', 'overview', 'audit_logs'],
        directionModeChanged: true,
        dataChanged: res.meta.dataChanged,
      });
      onMigrated(res.data);
    },
    onError: err => {
      const formatted = formatApiProblemMessage(err, locale);
      setError(formatted);
      if (isStepUpRequiredError(err)) {
        setStepUpRequired(true);
        stepUpMutation.mutate();
        return;
      }
      if (isDirectionPreflightStaleError(err)) {
        setIsStale(true);
        return;
      }
      if (isConfigRevConflictError(err)) {
        setIsRevConflict(true);
      }
    },
  });

  const handleFillDefaults = () => {
    if (!preflight) return;
    const filled: Record<string, string> = { ...mappings };
    for (const item of preflight.items) {
      if (!filled[item.key] || !filled[item.key].trim()) {
        filled[item.key] = item.proposedDirection;
      }
    }
    setMappings(filled);
    setMappingsDirtySinceCheck(true);
  };

  const targetModeLabel =
    targetMode === 'orientation'
      ? isEn
        ? 'Standard Orientation'
        : '标准方位模式'
      : isEn
        ? 'Free Direction Code'
        : '自由编码模式';

  const blockingServerIssues =
    !mappingsDirtySinceCheck &&
    Boolean(
      preflight &&
        (preflight.conflicts.length > 0 ||
          preflight.unresolvedWorkspaceConflicts.length > 0 ||
          preflight.invalidMappingIssues.length > 0),
    );

  const canConfirm =
    Boolean(patch && preflight) &&
    !preflightLoading &&
    !isStale &&
    !isRevConflict &&
    missingMappingKeys.length === 0 &&
    !blockingServerIssues;

  return (
    <Dialog
      isOpen={isOpen && Boolean(patch)}
      purpose="form"
      width={860}
      padding={0}
      onOpenChange={open => {
        if (!open) onClose();
      }}
    >
      <Layout
        height="auto"
        header={
          <DialogHeader
            title={
              isEn
                ? `Switch Direction Mode to ${targetModeLabel}`
                : `切换站点方位模式为「${targetModeLabel}」`
            }
            onOpenChange={open => {
              if (!open) onClose();
            }}
          />
        }
        content={
          <LayoutContent padding={5}>
            <VStack gap={4} width="100%" className="bb-dialog-scroll">
              <Text type="body" color="secondary">
                {targetMode === 'orientation'
                  ? isEn
                    ? 'Review all Live stops and active workspace stop deltas. Every stop direction (including "0") must map to a valid orientation code with zero duplicate (name, direction) collisions.'
                    : '请核对 Live 正式库与所有活跃变更工作空间中的站点方位。每个既有方位值（含 "0"）均须显式映射到有效标准方位，且同视图内（站名，新方位）不得重名冲突。'
                  : isEn
                    ? 'Switching to Free Direction Code preserves existing direction values across Live stops and active workspace deltas in a single atomic transaction.'
                    : '切换至自由编码模式后，将在同一事务内保留并迁移 Live 与活跃工作空间的既有方位值，支持任意非空字符串（完整支持 "0"）。'}
              </Text>

              {stepUpRequired && (
                <Banner
                  status="warning"
                  title={
                    isEn
                      ? `High-Risk L2* Configuration Change Requires aal2 Step-Up (current: ${session.acr || 'aal1'})`
                      : `高危 L2* 系统配置迁移需完成 aal2 阶梯认证（当前等级：${session.acr || 'aal1'}）`
                  }
                  description={
                    isEn
                      ? 'Complete MFA step-up via /auth/step-up if prompted when committing atomic direction migration.'
                      : '服务端要求额外验证，请完成验证后重新确认迁移。'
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

              {stepUpUrl && stepUpRequired && (
                <Section variant="muted" padding={3} width="100%">
                  <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2} width="100%">
                    <Text type="supporting">
                      {isEn
                        ? 'Step-up MFA URL generated via /auth/step-up:'
                        : '已生成一次性阶梯认证链接：'}
                    </Text>
                    <Link href={stepUpUrl} target="_blank" rel="noopener noreferrer">
                      {isEn ? 'Open Identity Provider for MFA' : '打开认证中心完成 MFA'}
                    </Link>
                  </HStack>
                </Section>
              )}

              {error && (
                <Banner
                  status="error"
                  title={error.title}
                  description={error.description}
                  endContent={
                    isRevConflict ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        label={isEn ? 'Reload Settings' : '刷新最新配置'}
                        onClick={() => {
                          onReloadSettings();
                          onClose();
                        }}
                      />
                    ) : isStale ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        label={isEn ? 'Re-run Preflight' : '重新预检'}
                        onClick={() => patch && void runPreflight(patch.directionMode, effectiveMappings)}
                      />
                    ) : undefined
                  }
                />
              )}

              {preflightLoading && !preflight ? (
                <Section variant="muted" padding={4} width="100%">
                  <Text type="supporting" color="secondary">
                    {isEn
                      ? 'Scanning Live stops and active workspace delta chain…'
                      : '正在扫描 Live 正式站点与所有活跃工作空间增量链…'}
                  </Text>
                </Section>
              ) : preflight ? (
                <>
                  {/* Impact Summary Cards */}
                  <Grid columns={{ minWidth: 145, max: 4, repeat: 'fit' }} columnGap={3} rowGap={3}>
                    <Section variant="muted" padding={3}>
                      <VStack gap={0.5}>
                        <Text type="supporting" color="secondary">
                          {isEn ? 'Live Stops' : 'Live 正式站点'}
                        </Text>
                        <Heading level={3}>{String(preflight.liveStopCount)}</Heading>
                      </VStack>
                    </Section>
                    <Section variant="muted" padding={3}>
                      <VStack gap={0.5}>
                        <Text type="supporting" color="secondary">
                          {isEn ? 'Active Workspace Deltas' : '活跃空间站点增量'}
                        </Text>
                        <Heading level={3}>{String(preflight.affectedWorkspaceDeltaCount)}</Heading>
                      </VStack>
                    </Section>
                    <Section variant="muted" padding={3}>
                      <VStack gap={0.5}>
                        <Text type="supporting" color="secondary">
                          {isEn ? 'Active Workspaces / WS-Only' : '活跃空间 / 仅空间站点'}
                        </Text>
                        <Heading level={3}>
                          {`${preflight.activeWorkspaceCount} / ${preflight.workspaceOnlyStopCount}`}
                        </Heading>
                      </VStack>
                    </Section>
                    <Section variant="muted" padding={3}>
                      <VStack gap={0.5}>
                        <Text type="supporting" color="secondary">
                          {isEn ? 'Config / Chain Rev' : '配置 / 队列链版本'}
                        </Text>
                        <Heading level={3}>
                          {`v${preflight.configRev} / v${preflight.chainRev}`}
                        </Heading>
                      </VStack>
                    </Section>
                  </Grid>

                  {/* Collision / Unresolved Workspace Conflict Alerts */}
                  {preflight.conflicts.length > 0 && (
                    <Banner
                      status="error"
                      title={
                        isEn
                          ? `${preflight.conflicts.length} Duplicate (Stop Name, Direction) Collision(s) Detected`
                          : `检测到 ${preflight.conflicts.length} 处（站名，新方位）重复冲突`
                      }
                      description={preflight.conflicts
                        .slice(0, 3)
                        .map(c =>
                          isEn
                            ? `[${c.viewKind}${c.workspaceName ? `: ${c.workspaceName}` : ''}] "${c.normalizedName}" -> ${c.targetDirection} (${c.conflictingStopIds.join(', ')})`
                            : `[${c.viewKind === 'live' ? 'Live' : c.workspaceName || '工作空间'}] 「${c.normalizedName}」→ ${c.targetDirection}（冲突站 ID：${c.conflictingStopIds.join('、')}）`,
                        )
                        .join(' ; ')}
                    />
                  )}

                  {preflight.unresolvedWorkspaceConflicts.length > 0 && (
                    <Banner
                      status="error"
                      title={
                        isEn
                          ? `${preflight.unresolvedWorkspaceConflicts.length} Unresolved Workspace Stop Conflict(s) Block Migration`
                          : `存在 ${preflight.unresolvedWorkspaceConflicts.length} 项未裁决工作空间站点冲突，阻断迁移`
                      }
                      description={
                        isEn
                          ? 'Resolve all active workspace stop conflicts before switching direction mode.'
                          : '请先在变更工作空间工作台裁决全部站点字段冲突后再执行方位模式切换。'
                      }
                    />
                  )}

                  {preflight.invalidMappingIssues.length > 0 && (
                    <Banner
                      status="warning"
                      title={
                        isEn
                          ? `${preflight.invalidMappingIssues.length} Invalid Mapping Value(s)`
                          : `存在 ${preflight.invalidMappingIssues.length} 项无效映射值`
                      }
                      description={preflight.invalidMappingIssues.slice(0, 3).join(' ; ')}
                    />
                  )}

                  {/* Toolbar: Search + Quick Actions */}
                  {preflight.items.length > 0 && (
                    <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2} width="100%">
                      <StackItem size="fill" style={{ minWidth: 'min(100%, calc(var(--spacing-10) * 6))' }}>
                        <TextInput
                          type="search"
                          size="sm"
                          width="100%"
                          startIcon={MagnifyingGlassIcon}
                          label={isEn ? 'Filter stops or workspaces' : '搜索站名、原方位、站点 ID 或工作空间'}
                          isLabelHidden
                          placeholder={
                            isEn
                              ? 'Search stop name, direction, ID, or workspace…'
                              : '搜索站名、原方位、站点 ID 或工作空间…'
                          }
                          value={searchQuery}
                          onChange={val => {
                            setSearchQuery(val);
                            setPage(0);
                          }}
                        />
                      </StackItem>
                      <HStack gap={2} vAlign="center" wrap="wrap">
                        {targetMode === 'orientation' && missingMappingKeys.length > 0 && (
                          <Button
                            size="sm"
                            variant="secondary"
                            icon={<Icon icon={SparklesIcon} size="sm" />}
                            label={
                              isEn
                                ? `Apply Suggested (${missingMappingKeys.length})`
                                : `填充建议映射 (${missingMappingKeys.length})`
                            }
                            onClick={handleFillDefaults}
                          />
                        )}
                        <Button
                          size="sm"
                          variant="secondary"
                          icon={<Icon icon={ArrowPathIcon} size="sm" />}
                          isLoading={preflightLoading}
                          label={isEn ? 'Re-verify Preflight' : '重新预检校验'}
                          onClick={() => patch && void runPreflight(patch.directionMode, effectiveMappings)}
                        />
                      </HStack>
                    </HStack>
                  )}

                  {/* Mapping Rows */}
                  {preflight.items.length === 0 ? (
                    <Section variant="muted" padding={4} width="100%">
                      <HStack gap={2} vAlign="center">
                        <Icon icon={ShieldCheckIcon} size="sm" color="green" />
                        <Text type="supporting">
                          {isEn
                            ? 'No existing stops or workspace stop deltas require remapping. Ready to switch immediately.'
                            : '当前租户暂无需要映射的正式站点或活跃工作空间增量，可直接切换保存。'}
                        </Text>
                      </HStack>
                    </Section>
                  ) : pageItems.length === 0 ? (
                    <Text type="supporting" color="secondary">
                      {isEn ? 'No stops match your search filter.' : '没有匹配的站点记录。'}
                    </Text>
                  ) : (
                    <VStack gap={2} width="100%">
                      {pageItems.map(item => {
                        const currentMapped =
                          mappings[item.key] ?? (item.requiresMapping ? '' : item.resolvedDirection);
                        const needsInput = item.requiresMapping && !currentMapped.trim();
                        const scopeBadges = [
                          ...(item.inLive ? [isEn ? 'Live' : 'Live 正式库'] : []),
                          ...item.workspaces.map(w => w.name),
                        ];
                        return (
                          <Card key={item.key} variant="muted" elevation="none" padding={3} width="100%">
                            <HStack hAlign="between" vAlign="center" wrap="wrap" gap={3} width="100%">
                              <StackItem size="fill" style={{ minWidth: 'min(100%, calc(var(--spacing-10) * 6))' }}>
                                <VStack gap={1}>
                                  <HStack gap={1.5} vAlign="center" wrap="wrap">
                                    <Text type="body" weight="semibold">
                                      {item.stopName}
                                    </Text>
                                    <Text type="code" color="secondary">
                                      {item.stopId}
                                    </Text>
                                    <Token
                                      size="sm"
                                      color="gray"
                                      label={
                                        isEn
                                          ? `From: ${item.currentDirection}`
                                          : `原值：${item.currentDirection}`
                                      }
                                    />
                                    {needsInput && (
                                      <Token
                                        size="sm"
                                        color="orange"
                                        label={isEn ? 'Mapping Required' : '须指定映射'}
                                      />
                                    )}
                                  </HStack>
                                  <HStack gap={1} wrap="wrap">
                                    {scopeBadges.map(badge => (
                                      <Token key={`${item.key}-${badge}`} size="sm" color="blue" label={badge} />
                                    ))}
                                    {item.requiresMapping && (
                                      <Text type="supporting" color="secondary">
                                        {isEn
                                          ? `Suggested: ${item.proposedDirection}`
                                          : `建议：${item.proposedDirection}`}
                                      </Text>
                                    )}
                                  </HStack>
                                </VStack>
                              </StackItem>
                              <StackItem size="static">
                                <VStack width={210}>
                                  {targetMode === 'orientation' ? (
                                    <Selector
                                      label={
                                        isEn
                                          ? `Target orientation for ${item.stopName} (${item.currentDirection})`
                                          : `${item.stopName}（原值 ${item.currentDirection}）的目标标准方位`
                                      }
                                      isLabelHidden
                                      size="sm"
                                      width="100%"
                                      value={currentMapped}
                                      options={orientationOptions}
                                      onChange={val => {
                                        setMappings(prev => ({
                                          ...prev,
                                          [item.key]: val ?? '',
                                        }));
                                        setMappingsDirtySinceCheck(true);
                                      }}
                                    />
                                  ) : (
                                    <TextInput
                                      label={
                                        isEn
                                          ? `Target code for ${item.stopName} (${item.currentDirection})`
                                          : `${item.stopName}（原值 ${item.currentDirection}）的目标自由编码`
                                      }
                                      isLabelHidden
                                      size="sm"
                                      width="100%"
                                      value={currentMapped}
                                      onChange={val => {
                                        setMappings(prev => ({
                                          ...prev,
                                          [item.key]: val,
                                        }));
                                        setMappingsDirtySinceCheck(true);
                                      }}
                                    />
                                  )}
                                </VStack>
                              </StackItem>
                            </HStack>
                          </Card>
                        );
                      })}
                    </VStack>
                  )}

                  {totalPages > 1 && (
                    <HStack hAlign="end" vAlign="center" gap={2} width="100%">
                      <Button
                        size="sm"
                        variant="ghost"
                        label={isEn ? 'Previous' : '上一页'}
                        isDisabled={safePage === 0}
                        onClick={() => setPage(p => Math.max(0, p - 1))}
                      />
                      <Text type="supporting" hasTabularNumbers>
                        {`${safePage + 1} / ${totalPages}`}
                      </Text>
                      <Button
                        size="sm"
                        variant="ghost"
                        label={isEn ? 'Next' : '下一页'}
                        isDisabled={safePage + 1 >= totalPages}
                        onClick={() => setPage(p => Math.min(totalPages - 1, p + 1))}
                      />
                    </HStack>
                  )}

                  <Divider />

                  <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2} width="100%">
                    <HStack gap={1.5} vAlign="center">
                      {missingMappingKeys.length > 0 ? (
                        <>
                          <Icon icon={ExclamationTriangleIcon} size="sm" color="orange" />
                          <Text type="supporting" color="secondary">
                            {isEn
                              ? `${missingMappingKeys.length} direction mapping(s) still required.`
                              : `仍有 ${missingMappingKeys.length} 项方位映射待补全。`}
                          </Text>
                        </>
                      ) : (
                        <>
                          <Icon icon={ShieldCheckIcon} size="sm" color="green" />
                          <Text type="supporting" color="secondary">
                            {isEn
                              ? `Preflight digest ready (${preflight.preflightDigest.slice(0, 12)}…)`
                              : `预检摘要已锁定（${preflight.preflightDigest.slice(0, 12)}…），将单事务原子提交`}
                          </Text>
                        </>
                      )}
                    </HStack>
                    <Badge label={preflight.affectedStopCount} variant="info" />
                  </HStack>
                </>
              ) : null}
            </VStack>
          </LayoutContent>
        }
        footer={
          <LayoutFooter padding={3} hasDivider>
            <HStack hAlign="end" gap={2} width="100%">
              <Button
                label={isEn ? 'Cancel' : '取消'}
                size="sm"
                variant="ghost"
                onClick={onClose}
              />
              <Button
                label={isEn ? 'Confirm & Migrate Atomically' : '确认原子迁移并保存'}
                size="sm"
                variant="primary"
                isDisabled={!canConfirm}
                isLoading={commitMutation.isPending}
                onClick={() => commitMutation.mutate()}
              />
            </HStack>
          </LayoutFooter>
        }
      />
    </Dialog>
  );
}

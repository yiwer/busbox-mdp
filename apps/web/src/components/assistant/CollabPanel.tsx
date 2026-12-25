import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Icon } from '@astryxdesign/core/Icon';
import { HStack, StackItem, VStack } from '@astryxdesign/core/Layout';
import { Link } from '@astryxdesign/core/Link';
import { List, ListItem } from '@astryxdesign/core/List';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { ScrollableArea } from '@astryxdesign/core/ScrollableArea';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { StatusDot } from '@astryxdesign/core/StatusDot';
import { Text } from '@astryxdesign/core/Text';
import { Token } from '@astryxdesign/core/Token';
import {
  ArrowTopRightOnSquareIcon,
  CheckCircleIcon,
  CpuChipIcon,
  GlobeAltIcon,
} from '@heroicons/react/24/outline';
import {
  M8_CONTRACT_COUNTS,
  type M8ToolsetProfileRecord,
} from '../../api/m8Types';
import type { AppLocale } from '../../i18n/locale';
import { getMessages } from '../../i18n/messages';
import { useApiClient, useSession } from '../../api/ApiContext';
import { useIdentityEntitlements } from '../../state/useIdentityEntitlements';
import { canUseAssistant } from '../../domain/assistantAccess';
import { formatQuotaLimits } from '../../domain/m7Localization';
import type { IdentityEntitlementsResponse } from '../../api/m7Types';
import type {
  AssistantCommittedChange,
  AssistantToolCallRecord,
  CollabPanelTabKey,
} from '../../state/assistantStore';

export interface CollabPanelProps {
  locale: AppLocale;
  activeTab: CollabPanelTabKey;
  onTabChange: (tab: CollabPanelTabKey) => void;
  routeLabel: string;
  trackLabel: string;
  toolsetProfile: M8ToolsetProfileRecord;
  turnCount: number;
  toolCalls: readonly AssistantToolCallRecord[];
  pendingApprovalsCount: number;
  approvedApprovalsCount?: number;
  committedChanges: readonly AssistantCommittedChange[];
  sessionCredits: number | null;
  traceId?: string | null;
  onNavigateAuditLogs?: () => void;
  onNavigateGovernance?: () => void;
}

function accountLink(raw?: string | null): string | undefined {
  if (!raw || !URL.canParse(raw)) return;
  const url = new URL(raw);
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) return;
  if (/^\/t\/[a-zA-Z0-9_-]+\/account$/.test(url.pathname)) return url.href;
}

function isCreditCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

function tenantCredits(data?: IdentityEntitlementsResponse | null) {
  const row = data?.items?.find(item => item.key === 'busbox.quota.agent_credits_24h');
  const used = data?.usage?.creditsUsed24h;
  if (!row || !isCreditCount(used) || row.used !== used || !isCreditCount(row.limit)) return null;
  // 旧版投影没有 effectiveLimit。显式 null 不能回退成已购额度。
  const soft = row.softLimit ?? data?.usage?.credits24hSoftLimit;
  const cap = isCreditCount(soft) ? Math.min(row.limit, soft) : row.limit;
  const limit = row.effectiveLimit === undefined ? cap : row.effectiveLimit;
  const reserved = row.reserved === undefined ? data?.usage?.creditsReserved ?? 0 : row.reserved;
  if (!isCreditCount(limit) || limit > cap || !isCreditCount(reserved)) return null;
  const available = Math.max(0, limit - used - reserved);
  const remaining = row.remaining === undefined ? available : row.remaining;
  if (!isCreditCount(remaining) || remaining > available) return null;
  return { used, limit, remaining, reserved, row };
}

function AssistantUsage({ locale }: { locale: AppLocale }) {
  const msg = getMessages(locale).assistant.collab;
  const { session } = useSession();
  const api = useApiClient();
  const canUse = canUseAssistant(session);
  const { data, allowed, isLoading } = useIdentityEntitlements(api, canUse);
  const link = canUse ? accountLink(session.gtaAccountUrl) : undefined;
  const credits = tenantCredits(data);
  return (
    <VStack gap={2} width="100%">
      <Text type="label" weight="semibold">{msg.credits24hLabel}</Text>
      {!canUse || !allowed ? (
        <Text type="supporting" color="secondary">{msg.creditsRestricted}</Text>
      ) : !credits ? (
        <Text type="supporting" color="secondary">{isLoading ? msg.creditsLoading : msg.creditsUnknown}</Text>
      ) : (
        <>
          <Text type="body" weight="semibold" hasTabularNumbers>
            {credits.remaining === 0 ? msg.creditsExhausted : msg.creditsRemaining(credits.remaining)}
          </Text>
          {credits.limit > 0 && (
            <ProgressBar
              label={msg.credits24hLabel}
              isLabelHidden
              value={credits.limit - credits.remaining}
              max={credits.limit}
              variant={credits.remaining / credits.limit <= 0.2 ? 'warning' : 'success'}
            />
          )}
          <Text type="supporting" color="secondary" hasTabularNumbers>
            {msg.creditsValueLabel(credits.used, credits.limit)}
          </Text>
          {credits.reserved > 0 && (
            <Text type="supporting" color="secondary" hasTabularNumbers>
              {formatQuotaLimits(credits.row, locale)}
            </Text>
          )}
        </>
      )}
      {link ? (
        <Link href={link} target="_blank" rel="noopener noreferrer" type="supporting">
          {msg.personalUsageLink}
        </Link>
      ) : canUse && (
        <Text type="supporting" color="secondary">{msg.personalUsageHint}</Text>
      )}
    </VStack>
  );
}

function toolCallDotVariant(
  status: AssistantToolCallRecord['status'],
): 'success' | 'error' | 'accent' | 'neutral' {
  switch (status) {
    case 'complete':
      return 'success';
    case 'error':
      return 'error';
    case 'running':
      return 'accent';
    default:
      return 'neutral';
  }
}

/**
 * 4-tab Collaboration Inspector (`Overview` / `Trace` / `Capabilities` / `Changes`).
 * Shared between the global `AssistantDrawer` and the standalone `/assistant` 3-pane workspace.
 */
export function CollabPanel({
  locale,
  activeTab,
  onTabChange,
  routeLabel,
  trackLabel,
  toolsetProfile,
  turnCount,
  toolCalls,
  pendingApprovalsCount,
  approvedApprovalsCount = 0,
  committedChanges,
  sessionCredits,
  traceId,
  onNavigateAuditLogs,
  onNavigateGovernance,
}: CollabPanelProps) {
  const msg = getMessages(locale).assistant.collab;

  return (
    <VStack gap={3} height="100%" minHeight={0} width="100%">
      <SegmentedControl
        label={msg.viewLabel}
        size="sm"
        value={activeTab}
        onChange={value => onTabChange(value as CollabPanelTabKey)}
      >
        <SegmentedControlItem value="overview" label={msg.tabOverview} />
        <SegmentedControlItem value="trace" label={msg.tabTrace} />
        <SegmentedControlItem value="caps" label={msg.tabCaps} />
        <SegmentedControlItem value="changes" label={msg.tabChanges} />
      </SegmentedControl>

      <StackItem size="fill" className="bb-assistant-collab-scroll">
        <ScrollableArea label={msg.contentLabel} height="100%">
          {activeTab === 'overview' && (
            <VStack gap={3} width="100%">
              <Card elevation="none" padding={3}>
                <VStack gap={2} width="100%">
                  <Text type="label" weight="semibold">
                    {msg.metricsHeading}
                  </Text>
                  <HStack hAlign="between" vAlign="center" width="100%">
                    <Text type="supporting" color="secondary">
                      {msg.turnsAndToolsLabel}
                    </Text>
                    <Text type="supporting" weight="semibold" hasTabularNumbers>
                      {msg.turnsAndToolsValue(turnCount, toolCalls.length)}
                    </Text>
                  </HStack>
                  <HStack hAlign="between" vAlign="center" width="100%">
                    <Text type="supporting" color="secondary">
                      {msg.pendingApprovalsLabel}
                    </Text>
                    <Token
                      size="sm"
                      color={pendingApprovalsCount > 0 ? 'orange' : 'gray'}
                      label={String(pendingApprovalsCount)}
                    />
                  </HStack>
                  <HStack hAlign="between" vAlign="center" width="100%">
                    <Text type="supporting" color="secondary">
                      {msg.approvedApprovalsLabel}
                    </Text>
                    <Token
                      size="sm"
                      color={approvedApprovalsCount > 0 ? 'green' : 'gray'}
                      label={String(approvedApprovalsCount)}
                    />
                  </HStack>
                  <HStack hAlign="between" vAlign="center" width="100%">
                    <Text type="supporting" color="secondary">
                      {msg.committedChangesLabel}
                    </Text>
                    <Text type="supporting" weight="semibold" hasTabularNumbers>
                      {committedChanges.length}
                    </Text>
                  </HStack>
                </VStack>
              </Card>

              <Card elevation="none" padding={3}>
                <VStack gap={2} width="100%">
                  {sessionCredits !== null && (
                    <HStack hAlign="between" vAlign="center" gap={2} width="100%">
                      <Text type="label" weight="semibold">{msg.sessionCreditsLabel}</Text>
                      <Text type="body" hasTabularNumbers>{sessionCredits}</Text>
                    </HStack>
                  )}
                  <AssistantUsage locale={locale} />
                  {traceId && (
                    <HStack hAlign="between" vAlign="center" gap={2} width="100%">
                      <Text type="supporting" color="secondary">
                        {msg.traceIdLabel}
                      </Text>
                      <Text type="code" maxLines={1}>
                        {traceId}
                      </Text>
                    </HStack>
                  )}
                </VStack>
              </Card>
            </VStack>
          )}

          {activeTab === 'trace' && (
            <VStack gap={2} width="100%">
              <HStack hAlign="between" vAlign="center" width="100%" wrap="wrap">
                <Text type="label" weight="semibold">
                  {msg.traceHeading}
                </Text>
                {traceId && <Text type="code">{traceId}</Text>}
              </HStack>
              {toolCalls.length === 0 ? (
                <Text type="supporting" color="secondary">
                  {msg.traceEmpty}
                </Text>
              ) : (
                <List edge="flush" density="compact" hasDividers>
                  {toolCalls.map(call => (
                    <ListItem
                      key={call.key ?? call.toolCallId}
                      startContent={
                        <StatusDot
                          variant={toolCallDotVariant(call.status)}
                          label={call.status ?? 'complete'}
                        />
                      }
                      label={<Text type="code">{call.name}</Text>}
                      description={call.summary || call.target}
                      endContent={
                        <HStack gap={1} vAlign="center">
                          <Token size="sm" color="gray" label={call.riskLevel} />
                          <Text type="supporting" color="secondary" hasTabularNumbers>
                            {call.duration ?? '—'}
                          </Text>
                        </HStack>
                      }
                    />
                  ))}
                </List>
              )}
            </VStack>
          )}

          {activeTab === 'caps' && (
            <VStack gap={3} width="100%">
              <HStack gap={1.5} vAlign="center">
                <Icon icon={CpuChipIcon} size="sm" color="blue" />
                <Text type="label" weight="semibold">
                  {msg.capsHeading(toolsetProfile.activeToolsCount, M8_CONTRACT_COUNTS.activeTools)}
                </Text>
              </HStack>

              <Card elevation="none" padding={3}>
                <VStack gap={1.5} width="100%">
                  <Text type="supporting" color="secondary">
                    {msg.activeToolsetLabel}
                  </Text>
                  <HStack gap={1.5} vAlign="center" wrap="wrap">
                    <Text type="code">{toolsetProfile.id}</Text>
                    <Token
                      size="sm"
                      color="blue"
                      label={`${toolsetProfile.activeToolsCount}/${toolsetProfile.maxToolCount}`}
                    />
                  </HStack>
                  <Text type="supporting" weight="medium">
                    {toolsetProfile.name}
                  </Text>
                  <Text type="supporting" color="secondary">
                    {`${msg.routeContextLabel}: ${routeLabel} · ${trackLabel}`}
                  </Text>
                </VStack>
              </Card>

              <Card elevation="none" padding={3}>
                <VStack gap={1} width="100%">
                  <Text type="label" weight="semibold">
                    {msg.sopHeading}
                  </Text>
                  <Text type="supporting" color="secondary">
                    {toolsetProfile.sopSummary}
                  </Text>
                </VStack>
              </Card>

              <VStack gap={1.5} width="100%">
                <Text type="label" weight="semibold">
                  {msg.mountedToolsHeading}
                </Text>
                {toolsetProfile.activeTools.length === 0 ? (
                  <Text type="supporting" color="secondary">
                    {msg.noMountedTools}
                  </Text>
                ) : (
                  <HStack gap={1} wrap="wrap" width="100%">
                    {toolsetProfile.activeTools.map(tool => (
                      <Token key={tool} size="sm" color="gray" label={tool} />
                    ))}
                  </HStack>
                )}
              </VStack>

              {onNavigateGovernance && (
                <Button
                  label={msg.openToolCatalogBtn}
                  size="sm"
                  variant="secondary"
                  icon={<Icon icon={GlobeAltIcon} size="sm" />}
                  onClick={onNavigateGovernance}
                />
              )}
            </VStack>
          )}

          {activeTab === 'changes' && (
            <VStack gap={2} width="100%">
              <HStack hAlign="between" vAlign="center" width="100%">
                <Text type="label" weight="semibold">
                  {msg.changesHeading}
                </Text>
                {onNavigateAuditLogs && (
                  <Button
                    label={msg.viewAuditLogsBtn}
                    size="sm"
                    variant="ghost"
                    icon={<Icon icon={ArrowTopRightOnSquareIcon} size="sm" />}
                    onClick={onNavigateAuditLogs}
                  />
                )}
              </HStack>
              {committedChanges.length === 0 ? (
                <Text type="supporting" color="secondary">
                  {msg.changesEmpty}
                </Text>
              ) : (
                <List edge="flush" density="compact" hasDividers>
                  {committedChanges.map(change => (
                    <ListItem
                      key={change.id}
                      align="start"
                      startContent={<Icon icon={CheckCircleIcon} size="sm" color="green" />}
                      label={change.title}
                      description={
                        <VStack gap={0.5}>
                          <Text type="supporting" color="secondary">
                            {change.detail}
                          </Text>
                          <Text type="code" color="secondary">
                            {`${change.committedAt} · act_sub=${change.actSub}`}
                          </Text>
                        </VStack>
                      }
                      endContent={
                        onNavigateAuditLogs ? (
                          <Button
                            label={msg.viewAuditLogsBtn}
                            size="sm"
                            variant="ghost"
                            isIconOnly
                            icon={<Icon icon={ArrowTopRightOnSquareIcon} size="sm" />}
                            onClick={onNavigateAuditLogs}
                          />
                        ) : undefined
                      }
                    />
                  ))}
                </List>
              )}
            </VStack>
          )}
        </ScrollableArea>
      </StackItem>
    </VStack>
  );
}

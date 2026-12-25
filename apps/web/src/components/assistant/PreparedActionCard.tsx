import type { MouseEvent } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Divider } from '@astryxdesign/core/Divider';
import { Icon } from '@astryxdesign/core/Icon';
import { HStack, StackItem, VStack } from '@astryxdesign/core/Layout';
import { MetadataList, MetadataListItem } from '@astryxdesign/core/MetadataList';
import { StatusDot } from '@astryxdesign/core/StatusDot';
import { Text } from '@astryxdesign/core/Text';
import { Token } from '@astryxdesign/core/Token';
import {
  ArrowTopRightOnSquareIcon,
  ExclamationTriangleIcon,
  LockClosedIcon,
  ShieldCheckIcon,
} from '@heroicons/react/24/outline';
import type { TrackRef } from '@hbads-busbox/api-client';
import { normalizeApprovalStatus } from '../../api/agentClient';
import { isTrustedUserClick } from '../../api/security';
import type { ApprovalTicketStatus } from '../../api/m8Types';
import type { AppLocale } from '../../i18n/locale';
import { getMessages } from '../../i18n/messages';
import type { AssistantApprovalCardRecord } from '../../state/assistantStore';

export function areTracksEqual(a: TrackRef, b: TrackRef): boolean {
  if (a.kind !== b.kind) return false;
  if (a.kind === 'workspace' && b.kind === 'workspace') {
    return a.workspaceId === b.workspaceId;
  }
  return true;
}

export function formatTrackRefLabel(
  track: TrackRef,
  locale: AppLocale,
  workspaceLabel?: string,
): string {
  const msg = getMessages(locale).approvalCard;
  if (track.kind === 'live') {
    return msg.trackLive;
  }
  return msg.trackWorkspace(workspaceLabel || track.workspaceId);
}

function statusTokenMeta(
  rawStatus: ApprovalTicketStatus | string,
  locale: AppLocale,
): { label: string; color: 'blue' | 'green' | 'red' | 'yellow' | 'gray' | 'purple' } {
  const msg = getMessages(locale).approvalCard;
  const status = normalizeApprovalStatus(rawStatus);
  switch (status) {
    case 'pending':
      return { label: msg.statusPending, color: 'blue' };
    case 'pending_external_ciba':
      return { label: msg.statusPendingExternalCiba, color: 'purple' };
    case 'approved':
      return { label: msg.statusApproved, color: 'green' };
    case 'consumed':
      return { label: msg.statusConsumed, color: 'green' };
    case 'rejected':
      return { label: msg.statusRejected, color: 'red' };
    case 'expired':
      return { label: msg.statusExpired, color: 'yellow' };
    case 'invalidated':
      return { label: msg.statusInvalidated, color: 'gray' };
  }
}

export interface PreparedActionCardProps {
  locale: AppLocale;
  card: AssistantApprovalCardRecord;
  /** Current page track; used ONLY to warn the user if they switched tracks since preparation. */
  currentPageTrack?: TrackRef;
  currentPageTrackLabel?: string;
  approvalBlock?: string | null;
  onApprove?: (card: AssistantApprovalCardRecord) => void;
  onReject?: (card: AssistantApprovalCardRecord) => void;
  onReprepare?: (card: AssistantApprovalCardRecord) => void;
  onOpenGovernance?: (approvalId: string) => void;
}

/**
 * Target-locked L1 / L2 approval card rendered across the Assistant Drawer, Standalone Workspace,
 * and Approval Center.
 *
 * Security invariant (PRD-M8 §2.1 & §2.2):
 * The card permanently displays and verifies the `targetTrack`, `targetId`, `baseRev`, and
 * `domainDigest` frozen at preparation time. Switching the active page track NEVER mutates the
 * card's target; instead, a drift warning is shown and retargeting requires explicit Re-prepare.
 */
export function PreparedActionCard({
  locale,
  card,
  currentPageTrack,
  currentPageTrackLabel,
  approvalBlock,
  onApprove,
  onReject,
  onReprepare,
  onOpenGovernance,
}: PreparedActionCardProps) {
  const msg = getMessages(locale).approvalCard;
  const statusMeta = statusTokenMeta(card.status, locale);
  const isPendingNative = card.status === 'pending' && card.mode !== 'external_ciba_rar';
  const isStaleOrExpired = card.status === 'invalidated' || card.status === 'expired';
  const lockedTrackText = formatTrackRefLabel(card.targetTrack, locale, card.targetTrackLabel);
  const hasTrackDrifted =
    currentPageTrack !== undefined && !areTracksEqual(card.targetTrack, currentPageTrack);
  const currentTrackText = currentPageTrack
    ? formatTrackRefLabel(currentPageTrack, locale, currentPageTrackLabel)
    : '';
  const shortDigest =
    card.domainDigest.length > 26
      ? `${card.domainDigest.slice(0, 18)}…${card.domainDigest.slice(-6)}`
      : card.domainDigest;

  const guardTrustedAction = (
    event: MouseEvent<HTMLButtonElement> | undefined,
    fn: () => void,
  ) => {
    // 红线 4：严防脚本伪造 `.click()` / synthetic click，仅响应真实人类点击事件 (`isTrusted === true`)
    if (!isTrustedUserClick(event)) {
      return;
    }
    fn();
  };

  return (
    <Card padding={4}>
      <VStack gap={3} width="100%">
        {/* Card Header: Title + Risk & Status Tokens */}
        <VStack gap={1.5} width="100%">
          <HStack gap={2} vAlign="center" hAlign="between" wrap="wrap" width="100%">
            <StackItem size="fill">
              <Text type="label" weight="semibold">
                {card.title}
              </Text>
            </StackItem>
            <HStack gap={1} vAlign="center" wrap="wrap">
              <Token
                size="sm"
                color={card.riskLevel === 'L2' ? 'red' : 'blue'}
                icon={
                  <Icon
                    icon={card.riskLevel === 'L2' ? LockClosedIcon : ShieldCheckIcon}
                    size="sm"
                  />
                }
                label={card.riskLevel === 'L2' ? msg.riskL2 : msg.riskL1}
              />
              <Token size="sm" color={statusMeta.color} label={statusMeta.label} />
            </HStack>
          </HStack>

          <HStack gap={1.5} vAlign="center" wrap="wrap">
            <Token
              size="sm"
              color={card.targetTrack.kind === 'workspace' ? 'blue' : 'green'}
              label={`${msg.lockedTargetLabel}: ${lockedTrackText}`}
            />
            {card.requiresAal2 && (
              <Token size="sm" color="orange" label={msg.aal2RequiredBadge} />
            )}
          </HStack>
        </VStack>

        {/* Track Drift Guard Warning */}
        {hasTrackDrifted && (
          <VStack gap={1} className="bb-approval-card-drift">
            <HStack gap={1.5} vAlign="center">
              <Icon icon={ExclamationTriangleIcon} size="sm" color="yellow" />
              <Text type="supporting" weight="semibold">
                {msg.trackDriftWarningTitle}
              </Text>
            </HStack>
            <Text type="supporting" color="secondary">
              {msg.trackDriftWarningBody(lockedTrackText, currentTrackText)}
            </Text>
          </VStack>
        )}

        {/* Frozen Target Identity & Digest */}
        <MetadataList label={{ position: 'start', width: '5.5rem' }}>
          <MetadataListItem label={msg.targetTrackLabel}>
            <Text type="supporting" weight="semibold">
              {lockedTrackText}
            </Text>
          </MetadataListItem>
          <MetadataListItem label={msg.targetIdLabel}>
            <HStack gap={1.5} vAlign="center" wrap="wrap">
              <Text type="code">{card.targetId}</Text>
              {card.targetLabel && (
                <Text type="supporting" color="secondary">
                  {card.targetLabel}
                </Text>
              )}
            </HStack>
          </MetadataListItem>
          <MetadataListItem label={msg.baseRevLabel}>
            <Text type="code" hasTabularNumbers>
              v{card.baseRev}
            </Text>
          </MetadataListItem>
          <MetadataListItem label={msg.digestLabel}>
            <Text type="code" className="bb-approval-card-digest">
              {shortDigest}
            </Text>
          </MetadataListItem>
          <MetadataListItem label={msg.sourceLabel}>
            <Text type="supporting" color="secondary">
              {card.mode === 'external_ciba_rar' ? msg.sourceExternalMcp : msg.sourceNative}
            </Text>
          </MetadataListItem>
        </MetadataList>

        {/* Field-Level Before / After Diff */}
        {card.changes.length > 0 && (
          <>
            <Divider />
            <MetadataList label={{ position: 'start', width: '5.5rem' }}>
              {card.changes.map(change => (
                <MetadataListItem key={`${change.label}:${change.to}`} label={change.label}>
                  {change.isUnchanged ? (
                    <Text type="supporting" color="secondary">
                      {`${change.to}${msg.unchangedSuffix}`}
                    </Text>
                  ) : (
                    <HStack gap={1.5} vAlign="center" wrap="wrap">
                      {change.from != null && change.from !== '' && (
                        <Text type="supporting" color="secondary" hasStrikethrough>
                          {change.from}
                        </Text>
                      )}
                      {change.from != null && change.from !== '' && (
                        <Text type="supporting" color="secondary">
                          →
                        </Text>
                      )}
                      <Text type="supporting" weight="semibold">
                        {change.to}
                      </Text>
                    </HStack>
                  )}
                </MetadataListItem>
              ))}
            </MetadataList>
          </>
        )}

        {/* Prechecks */}
        {card.checks.length > 0 && (
          <VStack gap={1.5} width="100%">
            {card.checks.map(check => (
              <HStack key={check.label} gap={2} vAlign="center">
                <StatusDot
                  variant={check.isPassed ? 'success' : 'error'}
                  label={check.isPassed ? msg.checkPassed : msg.checkFailed}
                />
                <Text type="supporting" color="secondary">
                  {check.label}
                </Text>
              </HStack>
            ))}
          </VStack>
        )}

        {/* Invalidation Reason */}
        {card.invalidationReason && (
          <Text type="supporting" color="secondary">
            {`${msg.invalidationReasonLabel}: ${card.invalidationReason}`}
          </Text>
        )}

        <Divider />

        {/* Audit Footer & Actions */}
        <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap" width="100%">
          <Text type="supporting" color="secondary">
            <Text type="code">{card.approvalId}</Text> · {msg.dualAuditFooter}
          </Text>
          <HStack gap={1.5} vAlign="center" wrap="wrap">
            {onOpenGovernance && (
              <Button
                label={msg.openGovernanceBtn}
                variant="ghost"
                size="sm"
                icon={<Icon icon={ArrowTopRightOnSquareIcon} size="sm" />}
                onClick={() => onOpenGovernance(card.approvalId)}
              />
            )}
            {isPendingNative && onReject && (
              <Button
                label={msg.rejectBtn}
                variant="ghost"
                size="sm"
                isDisabled={card.isProcessing}
                onClick={event => guardTrustedAction(event, () => onReject(card))}
              />
            )}
            {isStaleOrExpired && onReprepare ? (
              <Button
                label={msg.reprepareBtn}
                variant="secondary"
                size="sm"
                isLoading={card.isProcessing}
                onClick={event => guardTrustedAction(event, () => onReprepare(card))}
              />
            ) : (
              isPendingNative && approvalBlock ? (
                <Text type="supporting" color="secondary">{approvalBlock}</Text>
              ) : isPendingNative && onApprove && (
                <Button
                  label={card.confirmLabel ?? msg.approveBtn}
                  variant="primary"
                  size="sm"
                  isLoading={card.isProcessing}
                  onClick={event => guardTrustedAction(event, () => onApprove(card))}
                />
              )
            )}
          </HStack>
        </HStack>
      </VStack>
    </Card>
  );
}

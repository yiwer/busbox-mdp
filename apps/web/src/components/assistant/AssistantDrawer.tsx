import { useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import {
  ChatLayout,
  ChatMessage,
  ChatMessageList,
  ChatSystemMessage,
} from '@astryxdesign/core/Chat';
import { Divider } from '@astryxdesign/core/Divider';
import { Drawer } from '@astryxdesign/core/Drawer';
import { Icon } from '@astryxdesign/core/Icon';
import { IconButton } from '@astryxdesign/core/IconButton';
import { HStack, Layout, LayoutContent, StackItem, VStack } from '@astryxdesign/core/Layout';
import { Markdown } from '@astryxdesign/core/Markdown';
import { Section } from '@astryxdesign/core/Section';
import { Heading, Text } from '@astryxdesign/core/Text';
import { Token } from '@astryxdesign/core/Token';
import {
  ArrowsPointingOutIcon,
  CpuChipIcon,
  SparklesIcon,
  ViewColumnsIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import type { AgUiClientToolRequestEvent, AgUiStateDeltaEvent } from '../../api/agentTypes';
import { AgentApiClient, defaultAgentClient } from '../../api/agentClient';
import { M8_CONTRACT_COUNTS } from '../../api/m8Types';
import type { AppLocale } from '../../i18n/locale';
import { getMessages } from '../../i18n/messages';
import { FolioIconTile } from '../FolioPrimitives';
import { AssistantMessageStream } from './AssistantMessageStream';
import { BusboxChatComposer } from './BusboxChatComposer';
import { CollabPanel } from './CollabPanel';
import { useAssistantExecution, useAssistantOwner } from './useAssistantExecution';

export interface AssistantDrawerProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  pathname: string;
  track: string;
  workspaceDisplayName?: string;
  locale: AppLocale;
  selectedEntityIds?: string[];
  agentClient?: AgentApiClient;
  onTrackChange?: (nextTrack: string) => void;
  onNavigatePath: (path: string, search?: Record<string, string>) => void;
  onOpenStandalone: () => void;
  onOpenGovernance: (approvalId?: string) => void;
  onOpenAuditLogs: () => void;
  onStateDelta?: (event: AgUiStateDeltaEvent) => void;
  onClientToolRequest?: (
    event: AgUiClientToolRequestEvent,
  ) => Promise<{ ok: boolean; output?: Record<string, unknown>; errorMessage?: string }> | void;
}

/**
 * Global right-hand Busbox Assistant collaboration drawer (`Ctrl+J` / `Cmd+J`).
 *
 * Shares the exact active session, streaming turns, pending approvals, and live AG-UI SSE
 * subscription with the standalone `/assistant` workbench via `useAssistantStore` +
 * `useAssistantExecution`, enabling zero-loss transitions between Drawer and `/assistant`.
 */
export function AssistantDrawer(props: AssistantDrawerProps) {
  const ownerKey = useAssistantOwner(props.agentClient);
  if (!ownerKey) {
    const msg = getMessages(props.locale).assistant;
    return (
      <Drawer
        isOpen={props.isOpen}
        onOpenChange={props.onOpenChange}
        label={msg.drawerAriaLabel}
        side="end"
        width="27rem"
        padding={4}
      >
        <VStack gap={3}>
          <Text type="body">{msg.noPermissionNotice}</Text>
          <Button label={msg.closeDrawer} onClick={() => props.onOpenChange(false)} />
        </VStack>
      </Drawer>
    );
  }
  return <EnabledAssistantDrawer {...props} />;
}

function EnabledAssistantDrawer({
  isOpen,
  onOpenChange,
  pathname,
  track,
  workspaceDisplayName,
  locale,
  selectedEntityIds,
  agentClient = defaultAgentClient,
  onTrackChange,
  onNavigatePath,
  onOpenStandalone,
  onOpenGovernance,
  onOpenAuditLogs,
  onStateDelta,
  onClientToolRequest,
}: AssistantDrawerProps) {
  const msg = getMessages(locale).assistant;
  const [showCollabView, setShowCollabView] = useState(false);

  const exec = useAssistantExecution({
    locale,
    pathname,
    track,
    workspaceDisplayName,
    selectedEntityIds,
    agentClient,
    sessionKind: 'drawer',
    onTrackChange,
    onStateDelta,
    onClientToolRequest,
  });

  return (
    <Drawer
      key={exec.ownerKey}
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      label={msg.drawerAriaLabel}
      side="end"
      hasScrim={false}
      width="27rem"
      padding={0}
    >
      <Layout
        height="fill"
        header={
          <VStack gap={0} width="100%">
            <HStack gap={2} vAlign="center" padding={4} width="100%">
              <StackItem size="fill">
                <HStack gap={2} vAlign="center" wrap="wrap">
                  <FolioIconTile icon={SparklesIcon} tone="purple" size="sm" />
                  <Heading level={3}>{msg.drawerTitle}</Heading>
                  <Token
                    size="sm"
                    color="purple"
                    label={msg.tagline}
                    description={msg.taglineDescription}
                  />
                </HStack>
              </StackItem>
              <HStack gap={1} vAlign="center">
                <IconButton
                  label={showCollabView ? msg.backToChat : msg.toggleCollabPanel}
                  tooltip={showCollabView ? msg.backToChat : msg.toggleCollabPanel}
                  variant={showCollabView ? 'secondary' : 'ghost'}
                  size="sm"
                  icon={<Icon icon={ViewColumnsIcon} size="sm" />}
                  onClick={() => setShowCollabView(v => !v)}
                />
                <IconButton
                  label={msg.openStandalone}
                  tooltip={msg.openStandalone}
                  variant="ghost"
                  size="sm"
                  icon={<Icon icon={ArrowsPointingOutIcon} size="sm" />}
                  onClick={onOpenStandalone}
                />
                <IconButton
                  label={msg.closeDrawer}
                  tooltip={msg.closeDrawer}
                  variant="ghost"
                  size="sm"
                  icon={<Icon icon={XMarkIcon} size="sm" />}
                  onClick={() => onOpenChange(false)}
                />
              </HStack>
            </HStack>

            {/* Live PageContext & Route-Narrowed Toolset Bar */}
            <Section variant="muted" dividers={['top', 'bottom']} paddingBlock={2} paddingInline={4}>
              <VStack gap={1.5} width="100%">
                <HStack hAlign="between" vAlign="center" gap={1.5} wrap="wrap" width="100%">
                  <StackItem size="fill" className="bb-assistant-context-chip">
                    <HStack gap={1} vAlign="center" wrap="wrap">
                      <Icon icon={CpuChipIcon} size="sm" />
                      <Text type="supporting" weight="semibold">
                        {exec.toolsetProfile.name}
                      </Text>
                      <Token
                        size="sm"
                        color="blue"
                        label={msg.mountedToolsBadge(
                          exec.toolsetProfile.activeToolsCount,
                          M8_CONTRACT_COUNTS.activeTools,
                        )}
                      />
                    </HStack>
                  </StackItem>
                  <StackItem size="static">
                    <Button
                      label={
                        exec.pendingApprovalsCount > 0
                          ? `${msg.openGovernance} (${exec.pendingApprovalsCount})`
                          : msg.openGovernance
                      }
                      size="sm"
                      variant="ghost"
                      onClick={() => onOpenGovernance()}
                    />
                  </StackItem>
                </HStack>
                <HStack gap={1.5} vAlign="center" wrap="wrap" width="100%">
                  <Token
                    size="sm"
                    color={exec.currentTrackRef.kind === 'workspace' ? 'blue' : 'green'}
                    label={exec.currentTrackLabel}
                  />
                  <Text type="code" color="secondary" maxLines={1}>
                    {pathname}
                  </Text>
                </HStack>
              </VStack>
            </Section>
          </VStack>
        }
        content={
          <LayoutContent padding={0} isScrollable={false}>
            <VStack gap={0} height="100%" minHeight={0} width="100%" className="bb-assistant-drawer-body">
              {showCollabView ? (
                <VStack padding={3} height="100%" minHeight={0} width="100%">
                  <CollabPanel
                    locale={locale}
                    activeTab={exec.collabTab}
                    onTabChange={exec.setCollabTab}
                    routeLabel={pathname}
                    trackLabel={exec.currentTrackLabel}
                    toolsetProfile={exec.toolsetProfile}
                    turnCount={exec.turns.length}
                    toolCalls={exec.allToolCalls}
                    pendingApprovalsCount={exec.pendingApprovalsCount}
                    approvedApprovalsCount={exec.approvedApprovalsCount}
                    committedChanges={exec.committedChanges}
                    sessionCredits={exec.totalCreditsUsed}
                    traceId={exec.lastTraceId}
                    onNavigateAuditLogs={onOpenAuditLogs}
                    onNavigateGovernance={() => onOpenGovernance()}
                  />
                </VStack>
              ) : (
                <StackItem size="fill" className="bb-assistant-chat-wrap">
                  <ChatLayout
                    density="balanced"
                    composer={
                      <BusboxChatComposer
                        locale={locale}
                        value={exec.draft}
                        onChange={exec.setDraft}
                        onSubmit={(text, attachment) => void exec.handleSubmit(text, attachment)}
                        running={exec.isStreaming || Boolean(exec.uploadingFileName)}
                        onStop={() => void exec.handleStopRun()}
                        onSteer={exec.activeRunId ? exec.handleSteerRun : undefined}
                        contextSlot={
                          exec.uploadingFileName ? (
                            <Text type="supporting" color="secondary" maxLines={1}>
                              {msg.uploadingAttachment}
                            </Text>
                          ) : exec.includePageContext ? (
                            <Button
                              label={msg.includePageContextLabel}
                              tooltip={msg.includePageContextTooltip(pathname)}
                              size="sm"
                              variant="ghost"
                              onClick={() => exec.setIncludePageContext(false)}
                            />
                          ) : (
                            <Button
                              label={msg.addPageContextLabel}
                              size="sm"
                              variant="ghost"
                              onClick={() => exec.setIncludePageContext(true)}
                            />
                          )
                        }
                      />
                    }
                  >
                    <ChatMessageList density="balanced">
                      <ChatSystemMessage variant="divider">
                        {msg.greetingDivider(exec.toolsetProfile.name)}
                      </ChatSystemMessage>

                      {exec.turns.length === 0 && (
                        <ChatMessage sender="assistant">
                          <VStack gap={2} width="100%" className="bb-assistant-msg-col">
                            <Markdown density="compact" contentWidth="100%">
                              {msg.greetingMarkdown(exec.toolsetProfile.activeToolsCount)}
                            </Markdown>
                          </VStack>
                        </ChatMessage>
                      )}

                      <AssistantMessageStream
                        agentClient={agentClient}
                        locale={locale}
                        turns={exec.turns}
                        currentPageTrack={exec.currentTrackRef}
                        workspaceDisplayName={workspaceDisplayName}
                        activeWorkspaces={exec.activeWorkspaces}
                        hasWorkspaceWritePermission={exec.hasWorkspaceWritePermission}
                        reconnectCount={exec.reconnectCount}
                        stepUpPrompt={exec.stepUpPrompt}
                        checkingStepUp={exec.checkingStepUp}
                        onRecheckStepUp={() => void exec.handleRecheckStepUp()}
                        onDismissStepUp={() => exec.setStepUpPrompt(null)}
                        onApproveCard={target => void exec.handleApproveCard(target)}
                        onRejectCard={target => void exec.handleRejectCard(target)}
                        onReprepareCard={(turnId, target) =>
                          void exec.handleReprepareCard(turnId, target)
                        }
                        onOpenGovernance={approvalId => onOpenGovernance(approvalId)}
                        onNavigatePath={onNavigatePath}
                        onPipelineDatasetChange={exec.handlePipelineDatasetChange}
                        onPipelineTrackChange={exec.handlePipelineTrackChange}
                        onPipelineLowConfidenceConfirm={exec.handlePipelineLowConfidenceConfirm}
                        onRunPipelinePreview={turnId => void exec.handleRunPipelinePreview(turnId)}
                        onReplacePipelineFile={(turnId, file) =>
                          void exec.handleReplacePipelineFile(turnId, file)
                        }
                        onCommitPipelineImport={turnId =>
                          void exec.handleCommitPipelineImport(turnId)
                        }
                        onSelectWorkspaceRecovery={exec.handleSelectWorkspaceRecovery}
                        onCreateWorkspaceRecovery={exec.handleCreateWorkspaceRecovery}
                      />
                    </ChatMessageList>
                  </ChatLayout>
                </StackItem>
              )}
              <Divider />
            </VStack>
          </LayoutContent>
        }
      />
    </Drawer>
  );
}

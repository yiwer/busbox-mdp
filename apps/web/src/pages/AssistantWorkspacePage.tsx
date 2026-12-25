import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import {
  ChatLayout,
  ChatMessageList,
  ChatSystemMessage,
} from '@astryxdesign/core/Chat';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { Drawer, DrawerHeader } from '@astryxdesign/core/Drawer';
import { DropdownMenu, type DropdownMenuOption } from '@astryxdesign/core/DropdownMenu';
import { useMediaQuery } from '@astryxdesign/core/hooks';
import { Icon } from '@astryxdesign/core/Icon';
import {
  HStack,
  Layout,
  LayoutContent,
  LayoutFooter,
  LayoutHeader,
  LayoutPanel,
  StackItem,
  VStack,
} from '@astryxdesign/core/Layout';
import { List, ListItem } from '@astryxdesign/core/List';
import { ScrollableArea } from '@astryxdesign/core/ScrollableArea';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Heading, Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Token } from '@astryxdesign/core/Token';
import {
  ArrowLeftIcon,
  ArrowsPointingInIcon,
  Bars3BottomLeftIcon,
  CheckIcon,
  EllipsisHorizontalIcon,
  GlobeAltIcon,
  PencilSquareIcon,
  SparklesIcon,
  ViewColumnsIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import { AgentApiClient, defaultAgentClient } from '../api/agentClient';
import type { AgentSessionRecord } from '../api/agentTypes';
import { useSession } from '../api/ApiContext';
import { M8_CONTRACT_COUNTS } from '../api/m8Types';
import {
  AssistantMessageStream,
  BusboxChatComposer,
  CollabPanel,
  useAssistantExecution,
  useAssistantOwner,
} from '../components/assistant';
import { FolioIconTile } from '../components/FolioPrimitives';
import type { AppLocale } from '../i18n/locale';
import { getMessages } from '../i18n/messages';
import type { AssistantSearchParams } from '../router/searchParams';
import {
  useAssistantStore,
  type AssistantTurnRecord,
} from '../state/assistantStore';
import { businessQueryKey, domainQueryPrefix } from '../state/queryKeys';
import { useUiStore } from '../state/uiStore';

type SessionScopeFilter = 'all' | 'active' | 'archived';

interface StarterPromptSpec {
  id: string;
  title: string;
  prompt: string;
}

function formatSessionTimestamp(raw: string | undefined, locale: AppLocale): string {
  if (!raw) return '—';
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return raw;
  try {
    return date.toLocaleString(locale, {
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

function buildFallbackSessionMarkdown(
  sess: AgentSessionRecord,
  turns: readonly AssistantTurnRecord[],
  locale: AppLocale,
): string {
  const headerTitle =
    locale === 'en-US'
      ? `# Busbox Agent Session Export: ${sess.title}`
      : `# Busbox Agent 会话导出：${sess.title}`;
  const lines: string[] = [headerTitle, ''];
  for (const turn of turns) {
    lines.push(`## ${locale === 'en-US' ? 'User' : '用户'} (${turn.createdAt})`);
    lines.push(turn.userText);
    lines.push('');
    lines.push(`### Busbox Agent (${turn.toolCalls.length} tools)`);
    for (const call of turn.toolCalls) {
      lines.push(`- \`${call.name}\` (${call.summary || call.target || ''}, ${call.duration ?? '—'})`);
    }
    if (turn.markdown) {
      lines.push('');
      lines.push(turn.markdown);
    }
    lines.push('');
  }
  return lines.join('\n');
}

function triggerMarkdownDownload(filename: string, markdown: string): void {
  if (typeof document === 'undefined' || typeof URL.createObjectURL !== 'function') {
    return;
  }
  const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export interface AssistantWorkspacePageProps {
  locale: AppLocale;
  search: AssistantSearchParams;
  agentClient?: AgentApiClient;
  onUpdateSearch: (patch: Partial<AssistantSearchParams>) => void;
  onTrackChange: (nextTrack: string) => void;
  onNavigatePath: (path: string, search?: Record<string, string>) => void;
  onDockToSide: (returnRoute: string) => void;
  onOpenGovernance: (approvalId?: string) => void;
  onOpenAuditLogs: () => void;
}

/**
 * Standalone full-screen 3-pane "Busbox Agent" workbench (`/assistant`).
 *
 * - Left pane: Multi-session manager (new, keyword search, Pinned / Recent / Archived groups,
 *   inline rename, pin/unpin, archive/unarchive, safe-confirmed delete, Markdown export).
 * - Center pane: Clean streaming chat canvas with empty-only onboarding (<= 4 role-matched starter
 *   prompts that vanish on Turn 1), single-border `BusboxChatComposer`, Attachment/Sandbox/DataIO
 *   pipeline cards, `409 WORKSPACE_REQUIRED_FOR_BATCH` inline recovery, `PreparedActionCard`s, and
 *   clickable `ui.navigate` link cards.
 * - Right pane: Live 4-tab `CollabPanel` (`Overview` / `Trace` / `Capabilities` / `Changes`).
 * - Shares live session state, turns, pending approvals, and in-flight SSE streams with `Ctrl+J`
 *   `AssistantDrawer` via `useAssistantStore` + `useAssistantExecution`.
 */
export function AssistantWorkspacePage(props: AssistantWorkspacePageProps) {
  const ownerKey = useAssistantOwner(props.agentClient);
  if (!ownerKey) {
    return (
      <Card padding={4}>
        <Text type="body">{getMessages(props.locale).assistant.noPermissionNotice}</Text>
      </Card>
    );
  }
  return <EnabledAssistantWorkspace key={ownerKey} {...props} />;
}

function EnabledAssistantWorkspace({
  locale,
  search,
  agentClient = defaultAgentClient,
  onUpdateSearch,
  onTrackChange,
  onNavigatePath,
  onDockToSide,
  onOpenGovernance,
  onOpenAuditLogs,
}: AssistantWorkspacePageProps) {
  const { session } = useSession();
  const queryClient = useQueryClient();
  const setNotice = useUiStore(s => s.setNotice);
  const msg = getMessages(locale).assistant;
  const wsMsg = msg.workspace;

  const isNarrowSessions = useMediaQuery('(max-width: 63.9375rem)');
  const isNarrowCollab = useMediaQuery('(max-width: 74.9375rem)');
  const isMobile = useMediaQuery('(max-width: 39.9375rem)');
  const canDockSessions = !isNarrowSessions;
  const canDockCollab = !isNarrowCollab;

  const [showSessionsPane, setShowSessionsPane] = useState(true);
  const [showCollabPane, setShowCollabPane] = useState(true);
  const [sessionsDrawerOpen, setSessionsDrawerOpen] = useState(false);
  const [collabDrawerOpen, setCollabDrawerOpen] = useState(false);

  const [searchKeyword, setSearchKeyword] = useState('');
  const [sessionScope, setSessionScope] = useState<SessionScopeFilter>('all');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<AgentSessionRecord | null>(null);

  const setActiveSessionId = useAssistantStore(s => s.setActiveSessionId);
  const clearSessionTurns = useAssistantStore(s => s.clearSessionTurns);
  const lastNonAssistantRoute = useAssistantStore(s => s.lastNonAssistantRoute);
  const turnsBySession = useAssistantStore(s => s.turnsBySession);

  const exec = useAssistantExecution({
    locale,
    pathname: '/assistant',
    track: search.track,
    agentClient,
    sessionKind: 'general',
    onTrackChange,
  });

  const sessionsKey = businessQueryKey(session.tenantId, { kind: 'live' }, 'agent_sessions', {
    scope: 'all', sub: session.sub, sessionId: session.sessionId, allowed: exec.hasAgentUsePermission,
  });
  const sessionsQuery = useQuery<AgentSessionRecord[]>({
    queryKey: sessionsKey,
    gcTime: 0,
    enabled: exec.hasAgentUsePermission,
    queryFn: async ({ signal }) => {
      try {
        const res = await agentClient.listSessions({ limit: 100 }, signal);
        return res.data.items ?? [];
      } catch {
        return [];
      }
    },
    staleTime: 15_000,
    retry: false,
  });

  const recentSessions = useMemo(
    () => exec.hasAgentUsePermission && sessionsQuery.isSuccess ? sessionsQuery.data : [],
    [exec.hasAgentUsePermission, sessionsQuery.isSuccess, sessionsQuery.data],
  );

  // 收藏链接可能指向第一页之外的会话。核实前隐藏输入框，避免把内容发给之前选中的会话。
  const requestedId = search.sessionId;
  const resolvingLink = !!requestedId && requestedId !== exec.activeSessionId;
  const listed = recentSessions.some(item => item.id === requestedId);
  const linkedSession = useQuery({
    queryKey: businessQueryKey(session.tenantId, { kind: 'live' }, 'agent_sessions', {
      scope: 'bookmark', id: requestedId, sub: session.sub, sessionId: session.sessionId,
    }),
    enabled: exec.hasAgentUsePermission && resolvingLink && !listed && sessionsQuery.isSuccess,
    queryFn: async ({ signal }) => {
      if (!requestedId) return null;
      const { data } = await agentClient.getSession(requestedId, signal);
      return data?.id === requestedId && data.tenantId === session.tenantId && data.ownerSub === session.sub
        ? data : null;
    },
    retry: false,
    gcTime: 0,
  });
  const serverSessions = useMemo(
    () => !listed && linkedSession.isSuccess && linkedSession.data
      ? [linkedSession.data, ...recentSessions] : recentSessions,
    [listed, linkedSession.isSuccess, linkedSession.data, recentSessions],
  );

  useEffect(() => {
    if (!search.sessionId || search.sessionId === exec.activeSessionId) return;
    if (serverSessions.some(item => item.id === search.sessionId)) setActiveSessionId(search.sessionId);
  }, [search.sessionId, exec.activeSessionId, serverSessions, setActiveSessionId]);

  // Keep an active session handed off from AssistantDrawer visible even before list refetch completes
  const allSessions = useMemo<AgentSessionRecord[]>(() => {
    if (
      exec.activeSessionId &&
      !serverSessions.some(s => s.id === exec.activeSessionId)
    ) {
      const localTurns = turnsBySession[exec.activeSessionId] ?? [];
      const firstPrompt = localTurns[0]?.userText;
      const synthetic: AgentSessionRecord = {
        id: exec.activeSessionId,
        tenantId: session.tenantId,
        ownerSub: session.sub,
        title: firstPrompt ? firstPrompt.slice(0, 36) : wsMsg.newSessionDefaultTitle,
        pinned: false,
        archived: false,
        sessionKind: 'general',
        lastRoute: '/assistant',
        rev: 1,
        turnCount: localTurns.length,
        lastPreview: localTurns.at(-1)?.userText,
        createdAt: localTurns[0]?.createdAt ?? new Date().toISOString(),
        updatedAt: localTurns.at(-1)?.createdAt ?? new Date().toISOString(),
      };
      return [synthetic, ...serverSessions];
    }
    return serverSessions;
  }, [
    exec.activeSessionId,
    serverSessions,
    turnsBySession,
    session.tenantId,
    session.sub,
    wsMsg.newSessionDefaultTitle,
  ]);

  // If no session is selected yet, default to the first non-archived session from server
  useEffect(() => {
    if (!exec.activeSessionId && !search.sessionId && serverSessions.length > 0) {
      const preferred = serverSessions.find(s => !s.archived) ?? serverSessions[0];
      if (preferred) {
        setActiveSessionId(preferred.id);
      }
    }
  }, [exec.activeSessionId, search.sessionId, serverSessions, setActiveSessionId]);

  const activeSession = useMemo(
    () => allSessions.find(s => s.id === exec.activeSessionId) ?? null,
    [allSessions, exec.activeSessionId],
  );

  // Mutations for session CRUD
  const createSessionMutation = useMutation({
    mutationFn: async () =>
      agentClient.createSession({
        title: wsMsg.newSessionDefaultTitle,
        sessionKind: 'general',
        lastRoute: '/assistant',
      }),
    onSuccess: res => {
      const created = res.data;
      queryClient.setQueryData<AgentSessionRecord[]>(
        sessionsKey,
        prev => [created, ...(prev ?? []).filter(s => s.id !== created.id)],
      );
      setActiveSessionId(created.id);
      onUpdateSearch({ sessionId: created.id });
      setSessionScope('all');
      if (!canDockSessions) {
        setSessionsDrawerOpen(false);
      }
    },
  });

  const updateSessionMutation = useMutation({
    mutationFn: async ({
      sessionId,
      patch,
    }: {
      sessionId: string;
      patch: { title?: string; pinned?: boolean; archived?: boolean; baseRev?: number };
    }) => agentClient.updateSession(sessionId, patch),
    onSuccess: res => {
      const updated = res.data;
      queryClient.setQueryData<AgentSessionRecord[]>(
        sessionsKey,
        prev =>
          (prev ?? []).map(item => (item.id === updated.id ? { ...item, ...updated } : item)),
      );
      void queryClient.invalidateQueries({
        queryKey: domainQueryPrefix(session.tenantId, { kind: 'live' }, 'agent_sessions'),
      });
    },
  });

  const deleteSessionMutation = useMutation({
    mutationFn: async (sessionId: string) => agentClient.deleteSession(sessionId),
    onSuccess: (_res, deletedId) => {
      const remaining = allSessions.filter(s => s.id !== deletedId);
      queryClient.setQueryData<AgentSessionRecord[]>(
        sessionsKey,
        prev => (prev ?? []).filter(item => item.id !== deletedId),
      );
      clearSessionTurns(deletedId);
      if (exec.activeSessionId === deletedId) {
        const nextActive = remaining.find(s => !s.archived) ?? remaining[0] ?? null;
        setActiveSessionId(nextActive ? nextActive.id : null);
        onUpdateSearch({ sessionId: nextActive ? nextActive.id : '' });
      }
      setDeleteTarget(null);
      void queryClient.invalidateQueries({
        queryKey: domainQueryPrefix(session.tenantId, { kind: 'live' }, 'agent_sessions'),
      });
    },
  });

  const handleExportSessionMarkdown = async (sess: AgentSessionRecord) => {
    try {
      const exported = await agentClient.exportSessionMarkdown(sess.id);
      const localTurns = turnsBySession[sess.id] ?? [];
      const markdown =
        exported.markdown && exported.markdown.trim().length > 0
          ? exported.markdown
          : buildFallbackSessionMarkdown(sess, localTurns, locale);
      triggerMarkdownDownload(
        exported.filename || `busbox-agent-${sess.id}.md`,
        markdown,
      );
      setNotice({
        status: 'success',
        title: wsMsg.exportSuccessNotice(sess.title),
      });
    } catch {
      const localTurns = turnsBySession[sess.id] ?? [];
      triggerMarkdownDownload(
        `busbox-agent-${sess.id}.md`,
        buildFallbackSessionMarkdown(sess, localTurns, locale),
      );
      setNotice({
        status: 'success',
        title: wsMsg.exportSuccessNotice(sess.title),
      });
    }
  };

  const commitInlineRename = (sess: AgentSessionRecord) => {
    const trimmed = renameDraft.trim();
    setRenamingId(null);
    if (!trimmed || trimmed === sess.title) return;
    updateSessionMutation.mutate({
      sessionId: sess.id,
      patch: { title: trimmed, baseRev: sess.rev },
    });
  };

  // Grouped sessions: Pinned / Recent / Archived
  const groupedSessions = useMemo(() => {
    const kw = searchKeyword.trim().toLowerCase();
    const filtered = allSessions.filter(s => {
      if (sessionScope === 'active' && s.archived) return false;
      if (sessionScope === 'archived' && !s.archived) return false;
      if (!kw) return true;
      return (
        s.title.toLowerCase().includes(kw) ||
        (s.lastPreview ?? '').toLowerCase().includes(kw)
      );
    });

    const pinned = filtered.filter(s => !s.archived && s.pinned);
    const recent = filtered.filter(s => !s.archived && !s.pinned);
    const archived = filtered.filter(s => s.archived);

    return [
      { key: 'pinned', label: wsMsg.groupPinned, items: pinned },
      { key: 'recent', label: wsMsg.groupRecent, items: recent },
      { key: 'archived', label: wsMsg.groupArchived, items: archived },
    ].filter(group => group.items.length > 0);
  }, [allSessions, searchKeyword, sessionScope, wsMsg]);

  // Role-matched starter prompts (strictly <= 4, rendered ONLY when turns.length === 0)
  const starterPrompts = useMemo<StarterPromptSpec[]>(() => {
    const perms = new Set(session.permissions);
    const candidates: StarterPromptSpec[] = [];
    if (perms.has('busbox.stop.read') || perms.has('busbox.line.read')) {
      candidates.push({
        id: 'r13',
        title: wsMsg.starterPromptR13Title,
        prompt: wsMsg.starterPromptR13Text,
      });
    }
    if (perms.has('busbox.workspace.read')) {
      candidates.push({
        id: 'workspace',
        title: wsMsg.starterPromptWorkspaceTitle,
        prompt: wsMsg.starterPromptWorkspaceText,
      });
    }
    if (perms.has('busbox.production.read')) {
      candidates.push({
        id: 'production',
        title: wsMsg.starterPromptProductionTitle,
        prompt: wsMsg.starterPromptProductionText,
      });
    }
    if (perms.has('busbox.template.read') || perms.has('busbox.schema.read')) {
      candidates.push({
        id: 'template',
        title: wsMsg.starterPromptTemplateTitle,
        prompt: wsMsg.starterPromptTemplateText,
      });
    }
    if (candidates.length < 4) {
      candidates.push({
        id: 'overview',
        title: wsMsg.starterPromptOverviewTitle,
        prompt: wsMsg.starterPromptOverviewText,
      });
    }
    return candidates.slice(0, 4);
  }, [session.permissions, wsMsg]);

  const sessionMenuItems = (sess: AgentSessionRecord): DropdownMenuOption[] => [
    {
      label: sess.pinned ? wsMsg.actionUnpin : wsMsg.actionPin,
      isDisabled: sess.archived,
      onClick: () =>
        updateSessionMutation.mutate({
          sessionId: sess.id,
          patch: { pinned: !sess.pinned, baseRev: sess.rev },
        }),
    },
    {
      label: wsMsg.actionRename,
      onClick: () => {
        setRenamingId(sess.id);
        setRenameDraft(sess.title);
      },
    },
    {
      label: wsMsg.actionExportMd,
      onClick: () => void handleExportSessionMarkdown(sess),
    },
    { type: 'divider' },
    {
      label: sess.archived ? wsMsg.actionUnarchive : wsMsg.actionArchive,
      onClick: () =>
        updateSessionMutation.mutate({
          sessionId: sess.id,
          patch: { archived: !sess.archived, pinned: false, baseRev: sess.rev },
        }),
    },
    {
      label: wsMsg.actionDelete,
      variant: 'destructive',
      onClick: () => setDeleteTarget(sess),
    },
  ];

  const quickReturnItems: DropdownMenuOption[] = [
    { label: wsMsg.quickReturnOverview, onClick: () => onNavigatePath('/overview') },
    { label: wsMsg.quickReturnStops, onClick: () => onNavigatePath('/stops') },
    { label: wsMsg.quickReturnLines, onClick: () => onNavigatePath('/lines') },
    { label: wsMsg.quickReturnWorkspaces, onClick: () => onNavigatePath('/workspaces') },
  ];

  const sessionsPaneContent = (
    <VStack gap={3} height="100%" minHeight={0} width="100%">
      <HStack hAlign="between" vAlign="center" width="100%">
        <Heading level={4}>{wsMsg.sessionsHeading}</Heading>
        <Button
          label={wsMsg.newSessionBtn}
          tooltip={wsMsg.newSessionBtn}
          size="sm"
          variant="ghost"
          isIconOnly
          isLoading={createSessionMutation.isPending}
          icon={<Icon icon={PencilSquareIcon} size="sm" />}
          onClick={() => createSessionMutation.mutate()}
        />
      </HStack>

      <TextInput
        label={wsMsg.searchAriaLabel}
        isLabelHidden
        size="sm"
        hasClear
        value={searchKeyword}
        onChange={setSearchKeyword}
        onKeyDown={e => {
          if (e.key === 'Escape' && searchKeyword) {
            e.stopPropagation();
            setSearchKeyword('');
          }
        }}
        placeholder={wsMsg.searchPlaceholder}
      />

      <SegmentedControl
        label={wsMsg.scopeLabel}
        size="sm"
        value={sessionScope}
        onChange={value => setSessionScope(value as SessionScopeFilter)}
      >
        <SegmentedControlItem value="all" label={wsMsg.scopeAll} />
        <SegmentedControlItem value="active" label={wsMsg.scopeActive} />
        <SegmentedControlItem value="archived" label={wsMsg.scopeArchived} />
      </SegmentedControl>

      <StackItem size="fill" className="bb-assistant-collab-scroll">
        <ScrollableArea label={wsMsg.sessionsLandmark} height="100%">
          <VStack gap={3} width="100%">
            {groupedSessions.length === 0 ? (
              <Text type="supporting" color="secondary">
                {searchKeyword
                  ? wsMsg.emptySearch
                  : sessionScope === 'archived'
                    ? wsMsg.emptyArchived
                    : wsMsg.emptySessions}
              </Text>
            ) : (
              groupedSessions.map(group => (
                <List
                  key={group.key}
                  edge="flush"
                  density="compact"
                  header={<Heading level={5}>{group.label}</Heading>}
                >
                  {group.items.map(sess => {
                    const isRenaming = renamingId === sess.id;
                    const localTurnCount = turnsBySession[sess.id]?.length ?? sess.turnCount ?? 0;
                    const metaLine = `${formatSessionTimestamp(sess.updatedAt, locale)} · ${wsMsg.turnsCount(localTurnCount)}`;
                    return (
                      <ListItem
                        key={sess.id}
                        isSelected={sess.id === exec.activeSessionId}
                        label={
                          isRenaming ? (
                            <HStack gap={1} vAlign="center" width="100%">
                              <StackItem size="fill">
                                <TextInput
                                  label={wsMsg.renameInputLabel}
                                  isLabelHidden
                                  size="sm"
                                  value={renameDraft}
                                  onChange={setRenameDraft}
                                  onKeyDown={e => {
                                    if (e.key === 'Enter') {
                                      e.preventDefault();
                                      commitInlineRename(sess);
                                    } else if (e.key === 'Escape') {
                                      e.preventDefault();
                                      setRenamingId(null);
                                    }
                                  }}
                                />
                              </StackItem>
                              <Button
                                label={wsMsg.renameSave}
                                size="sm"
                                variant="ghost"
                                isIconOnly
                                icon={<Icon icon={CheckIcon} size="sm" />}
                                onClick={() => commitInlineRename(sess)}
                              />
                              <Button
                                label={wsMsg.renameCancel}
                                size="sm"
                                variant="ghost"
                                isIconOnly
                                icon={<Icon icon={XMarkIcon} size="sm" />}
                                onClick={() => setRenamingId(null)}
                              />
                            </HStack>
                          ) : (
                            <Text type="supporting" weight="medium" maxLines={1}>
                              {sess.title}
                            </Text>
                          )
                        }
                        description={isRenaming ? undefined : metaLine}
                        onClick={
                          isRenaming
                            ? undefined
                            : () => {
                                setActiveSessionId(sess.id);
                                onUpdateSearch({ sessionId: sess.id });
                                if (!canDockSessions) {
                                  setSessionsDrawerOpen(false);
                                }
                              }
                        }
                        endContent={
                          isRenaming ? undefined : (
                            <DropdownMenu
                              hasChevron={false}
                              alignment="end"
                              button={{
                                label: wsMsg.sessionActionsAria(sess.title),
                                variant: 'ghost',
                                size: 'sm',
                                isIconOnly: true,
                                icon: <Icon icon={EllipsisHorizontalIcon} size="sm" />,
                              }}
                              items={sessionMenuItems(sess)}
                            />
                          )
                        }
                      />
                    );
                  })}
                </List>
              ))
            )}
          </VStack>
        </ScrollableArea>
      </StackItem>
    </VStack>
  );

  const collabPaneContent = (
    <CollabPanel
      locale={locale}
      activeTab={exec.collabTab}
      onTabChange={exec.setCollabTab}
      routeLabel="/assistant"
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
  );

  const isSessionsVisible = canDockSessions ? showSessionsPane : sessionsDrawerOpen;
  const isCollabVisible = canDockCollab ? showCollabPane : collabDrawerOpen;

  const activeWorkspaceName = useMemo(() => {
    if (exec.currentTrackRef.kind !== 'workspace') return undefined;
    const targetWsId = exec.currentTrackRef.workspaceId;
    const matched = exec.activeWorkspaces.find(w => w.id === targetWsId);
    return matched?.name || matched?.title || targetWsId;
  }, [exec.currentTrackRef, exec.activeWorkspaces]);

  if (resolvingLink) {
    const unavailable = !listed && (linkedSession.isError || linkedSession.data === null);
    return (
      <VStack gap={3} padding={4}>
        <Text type="body">{unavailable
          ? locale === 'en-US' ? 'Session not found or access denied' : '会话不存在或无权查看'
          : locale === 'en-US' ? 'Checking session…' : '正在核实会话…'}</Text>
        {unavailable && (
          <Button
            label={locale === 'en-US' ? 'Back to sessions' : '返回会话列表'}
            variant="secondary"
            onClick={() => onUpdateSearch({ sessionId: '' })}
          />
        )}
      </VStack>
    );
  }

  return (
    <>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={isMobile ? 3 : 4}>
            <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2} width="100%">
              <HStack gap={2} vAlign="center" wrap="wrap">
                <Button
                  label={
                    isSessionsVisible
                      ? wsMsg.toggleSessionsCollapse
                      : wsMsg.toggleSessionsExpand
                  }
                  tooltip={
                    isSessionsVisible
                      ? wsMsg.toggleSessionsCollapse
                      : wsMsg.toggleSessionsExpand
                  }
                  size="sm"
                  variant={isSessionsVisible && !canDockSessions ? 'secondary' : 'ghost'}
                  isIconOnly
                  icon={<Icon icon={Bars3BottomLeftIcon} size="sm" />}
                  onClick={() =>
                    canDockSessions
                      ? setShowSessionsPane(v => !v)
                      : setSessionsDrawerOpen(v => !v)
                  }
                />
                <FolioIconTile icon={SparklesIcon} tone="purple" size="sm" />
                <HStack gap={1.5} vAlign="center" wrap="wrap">
                  <Heading level={2}>{wsMsg.title}</Heading>
                  <Token
                    size="sm"
                    color="blue"
                    label={msg.mountedToolsBadge(
                      exec.toolsetProfile.activeToolsCount,
                      M8_CONTRACT_COUNTS.activeTools,
                    )}
                  />
                  <Token
                    size="sm"
                    color={exec.currentTrackRef.kind === 'workspace' ? 'blue' : 'green'}
                    label={exec.currentTrackLabel}
                  />
                </HStack>
              </HStack>

              <HStack gap={1.5} vAlign="center" wrap="wrap">
                <DropdownMenu
                  alignment="end"
                  button={{
                    label: wsMsg.returnToConsole,
                    size: 'sm',
                    variant: 'ghost',
                    icon: <Icon icon={ArrowLeftIcon} size="sm" />,
                  }}
                  items={quickReturnItems}
                />
                <Button
                  label={
                    exec.pendingApprovalsCount > 0
                      ? `${msg.openGovernance} (${exec.pendingApprovalsCount})`
                      : msg.openGovernance
                  }
                  size="sm"
                  variant="ghost"
                  icon={<Icon icon={GlobeAltIcon} size="sm" />}
                  onClick={() => onOpenGovernance()}
                />
                <Button
                  label={msg.dockToSide}
                  size="sm"
                  variant="secondary"
                  icon={<Icon icon={ArrowsPointingInIcon} size="sm" />}
                  onClick={() => onDockToSide(lastNonAssistantRoute || '/overview')}
                />
                <Button
                  label={
                    isCollabVisible
                      ? wsMsg.toggleCollabCollapse
                      : wsMsg.toggleCollabExpand
                  }
                  tooltip={
                    isCollabVisible
                      ? wsMsg.toggleCollabCollapse
                      : wsMsg.toggleCollabExpand
                  }
                  size="sm"
                  variant={isCollabVisible && !canDockCollab ? 'secondary' : 'ghost'}
                  isIconOnly
                  icon={<Icon icon={ViewColumnsIcon} size="sm" />}
                  onClick={() =>
                    canDockCollab
                      ? setShowCollabPane(v => !v)
                      : setCollabDrawerOpen(v => !v)
                  }
                />
              </HStack>
            </HStack>
          </LayoutHeader>
        }
        start={
          canDockSessions && showSessionsPane ? (
            <LayoutPanel
              width={240}
              hasDivider
              padding={3}
              isScrollable={false}
              role="navigation"
              label={wsMsg.sessionsLandmark}
            >
              {sessionsPaneContent}
            </LayoutPanel>
          ) : undefined
        }
        content={
          <LayoutContent padding={0} isScrollable={false}>
            <VStack
              height="100%"
              minHeight={0}
              width="100%"
              hAlign="center"
              className="bb-assistant-center-shell"
            >
              <VStack
                height="100%"
                minHeight={0}
                width="100%"
                className="bb-assistant-center-col"
              >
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
                        ) : (
                          <Text type="supporting" color="secondary" maxLines={1}>
                            {isMobile ? wsMsg.contextHintCompact : wsMsg.contextHintFull}
                          </Text>
                        )
                      }
                    />
                  }
                >
                  <ChatMessageList density="balanced">
                    <ChatSystemMessage variant="divider">
                      {activeSession?.title ?? wsMsg.newSessionDefaultTitle}
                    </ChatSystemMessage>

                    {/* Empty onboarding state ONLY when active session has 0 turns; vanishes on Turn 1 */}
                    {exec.turns.length === 0 && (
                      <VStack gap={4} paddingBlock={4} width="100%" className="bb-assistant-onboarding">
                        <VStack gap={1.5} width="100%">
                          <HStack gap={2} vAlign="center">
                            <FolioIconTile icon={SparklesIcon} tone="purple" size="md" />
                            <Heading level={3}>{wsMsg.onboardingHeading}</Heading>
                          </HStack>
                          <Text type="body" color="secondary">
                            {wsMsg.onboardingSubtitle(exec.toolsetProfile.activeToolsCount)}
                          </Text>
                        </VStack>

                        {starterPrompts.length > 0 && (
                          <VStack gap={2} width="100%">
                            <Text type="label" weight="semibold" color="secondary">
                              {wsMsg.starterPromptsHeading}
                            </Text>
                            <HStack gap={2} wrap="wrap" width="100%" className="bb-assistant-starter-grid">
                              {starterPrompts.map(item => (
                                <Card
                                  key={item.id}
                                  elevation="none"
                                  padding={3}
                                  className="bb-assistant-starter-card"
                                >
                                  <VStack gap={1.5} width="100%">
                                    <Text type="label" weight="semibold">
                                      {item.title}
                                    </Text>
                                    <Text type="supporting" color="secondary" maxLines={2}>
                                      {item.prompt}
                                    </Text>
                                    <HStack hAlign="end" width="100%">
                                      <Button
                                        label={item.title}
                                        size="sm"
                                        variant="secondary"
                                        isDisabled={exec.isStreaming}
                                        onClick={() => void exec.handleSubmit(item.prompt)}
                                      />
                                    </HStack>
                                  </VStack>
                                </Card>
                              ))}
                            </HStack>
                          </VStack>
                        )}
                      </VStack>
                    )}

                    <AssistantMessageStream
                      agentClient={agentClient}
                      locale={locale}
                      turns={exec.turns}
                      currentPageTrack={exec.currentTrackRef}
                      workspaceDisplayName={activeWorkspaceName}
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
                      onCommitPipelineImport={turnId => void exec.handleCommitPipelineImport(turnId)}
                      onSelectWorkspaceRecovery={exec.handleSelectWorkspaceRecovery}
                      onCreateWorkspaceRecovery={exec.handleCreateWorkspaceRecovery}
                    />
                  </ChatMessageList>
                </ChatLayout>
              </VStack>
            </VStack>
          </LayoutContent>
        }
        end={
          canDockCollab && showCollabPane ? (
            <LayoutPanel
              width={284}
              hasDivider
              padding={3}
              isScrollable={false}
              label={wsMsg.collabLandmark}
            >
              {collabPaneContent}
            </LayoutPanel>
          ) : undefined
        }
      />

      {/* Responsive Mobile / Tablet Sessions Drawer */}
      {!canDockSessions && (
        <Drawer
          isOpen={sessionsDrawerOpen}
          onOpenChange={setSessionsDrawerOpen}
          label={wsMsg.sessionsLandmark}
          side="start"
          width={isMobile ? '100%' : '18rem'}
          padding={0}
        >
          <Layout
            height="fill"
            header={
              <DrawerHeader
                hasDivider
                title={wsMsg.sessionsHeading}
                onOpenChange={setSessionsDrawerOpen}
              />
            }
            content={
              <LayoutContent padding={3} isScrollable={false}>
                {sessionsPaneContent}
              </LayoutContent>
            }
          />
        </Drawer>
      )}

      {/* Responsive Mobile / Tablet Collaboration Drawer */}
      {!canDockCollab && (
        <Drawer
          isOpen={collabDrawerOpen}
          onOpenChange={setCollabDrawerOpen}
          label={wsMsg.collabLandmark}
          side="end"
          width={isMobile ? '100%' : '20rem'}
          padding={0}
        >
          <Layout
            height="fill"
            header={
              <DrawerHeader
                hasDivider
                title={wsMsg.collabLandmark}
                onOpenChange={setCollabDrawerOpen}
              />
            }
            content={
              <LayoutContent padding={3} isScrollable={false}>
                {collabPaneContent}
              </LayoutContent>
            }
          />
        </Drawer>
      )}

      {/* Safe Delete Session Confirmation Dialog */}
      <Dialog
        isOpen={Boolean(deleteTarget)}
        onOpenChange={open => {
          if (!open) setDeleteTarget(null);
        }}
        width={440}
        padding={0}
      >
        <Layout
          height="auto"
          header={
            <DialogHeader
              title={wsMsg.deleteConfirmTitle}
              onOpenChange={open => {
                if (!open) setDeleteTarget(null);
              }}
            />
          }
          content={
            <LayoutContent padding={5}>
              <Text type="body" color="secondary">
                {deleteTarget ? wsMsg.deleteConfirmBody(deleteTarget.title) : ''}
              </Text>
            </LayoutContent>
          }
          footer={
            <LayoutFooter hasDivider padding={4}>
              <HStack gap={2} hAlign="end" width="100%">
                <Button
                  label={wsMsg.deleteCancelBtn}
                  size="sm"
                  variant="secondary"
                  onClick={() => setDeleteTarget(null)}
                />
                <Button
                  label={wsMsg.deleteConfirmBtn}
                  size="sm"
                  variant="destructive"
                  isLoading={deleteSessionMutation.isPending}
                  onClick={() => {
                    if (deleteTarget) {
                      deleteSessionMutation.mutate(deleteTarget.id);
                    }
                  }}
                />
              </HStack>
            </LayoutFooter>
          }
        />
      </Dialog>
    </>
  );
}

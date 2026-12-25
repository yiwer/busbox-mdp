import { useEffect, useRef, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AppShell } from '@astryxdesign/core/AppShell';
import { Button } from '@astryxdesign/core/Button';
import { Icon } from '@astryxdesign/core/Icon';
import { IconButton } from '@astryxdesign/core/IconButton';
import { HStack,
  Layout,
  LayoutContent,
  StackItem,
  VStack } from '@astryxdesign/core/Layout';
import { NavIcon } from '@astryxdesign/core/NavIcon';
import { Selector } from '@astryxdesign/core/Selector';
import { SideNav, SideNavHeading, SideNavItem, SideNavSection } from '@astryxdesign/core/SideNav';
import { StatusDot } from '@astryxdesign/core/StatusDot';
import { Text } from '@astryxdesign/core/Text';
import { Token } from '@astryxdesign/core/Token';
import { ArrowPathIcon,
  ArrowRightOnRectangleIcon,
  ArrowsRightLeftIcon,
  CircleStackIcon,
  Cog6ToothIcon,
  CpuChipIcon,
  GlobeAltIcon,
  HomeIcon,
  MapPinIcon,
  MoonIcon,
  ShieldCheckIcon,
  SparklesIcon,
  Square3Stack3DIcon,
  SunIcon,
} from '@heroicons/react/24/outline';
import { ArrowsRightLeftIcon as ArrowsRightLeftIconSolid,
  CircleStackIcon as CircleStackIconSolid,
  Cog6ToothIcon as Cog6ToothIconSolid,
  CpuChipIcon as CpuChipIconSolid,
  HomeIcon as HomeIconSolid,
  MapPinIcon as MapPinIconSolid,
  ShieldCheckIcon as ShieldCheckIconSolid,
  SparklesIcon as SparklesIconSolid,
  Square3Stack3DIcon as Square3Stack3DIconSolid } from '@heroicons/react/24/solid';
import { useApiClient, useSession } from '../api/ApiContext';
import type { WorkspaceSummary } from '../api/types';
import type { AppLocale } from '../i18n/locale';
import { getMessages } from '../i18n/messages';
import { businessQueryKey } from '../state/queryKeys';
import { useUiStore } from '../state/uiStore';
import { AssistantDrawer } from './assistant/AssistantDrawer';

export type NavRouteId =
  | '/supply'
  | '/overview'
  | '/assistant'
  | '/master-data'
  | '/stops'
  | '/lines'
  | '/workspaces'
  | '/settings'
  | '/audit-logs'
  | '/agent-governance';

export function ConsoleShell({
  pathname,
  track,
  locale,
  onNavigate,
  onNavigatePath,
  onTrackChange,
  onLocaleChange,
  children,
}: {
  pathname: string;
  track: string;
  locale: AppLocale;
  onNavigate: (to: NavRouteId) => void;
  onNavigatePath?: (path: string, search?: Record<string, string>) => void;
  onTrackChange: (nextTrack: string) => void;
  onLocaleChange: (nextLocale: AppLocale) => void;
  children: ReactNode;
}) {
  const api = useApiClient();
  const { session, refreshSession, isRefreshing, logout, isLoggingOut } = useSession();
  const sidebarCollapsed = useUiStore(s => s.sidebarCollapsed);
  const setSidebarCollapsed = useUiStore(s => s.setSidebarCollapsed);
  const themeMode = useUiStore(s => s.themeMode);
  const toggleThemeMode = useUiStore(s => s.toggleThemeMode);
  const assistantDrawerOpen = useUiStore(s => s.assistantDrawerOpen);
  const setAssistantDrawerOpen = useUiStore(s => s.setAssistantDrawerOpen);
  const toggleAssistantDrawer = useUiStore(s => s.toggleAssistantDrawer);
  const msg = getMessages(locale);
  const isStudioRoute = pathname.startsWith('/studio/');
  const isAssistantRoute = pathname === '/assistant' || pathname.startsWith('/assistant/');
  const prevAssistantRouteRef = useRef(false);
  const savedCollapseBeforeAssistantRef = useRef(false);

  // Entering `/assistant` auto-collapses SideNav to narrow icon rail (keeping navigation back to
  // all modules with zero horizontal overflow) and restores prior collapse state on leave.
  useEffect(() => {
    if (isAssistantRoute && !prevAssistantRouteRef.current) {
      savedCollapseBeforeAssistantRef.current = useUiStore.getState().sidebarCollapsed;
      setSidebarCollapsed(true);
    } else if (!isAssistantRoute && prevAssistantRouteRef.current) {
      setSidebarCollapsed(savedCollapseBeforeAssistantRef.current);
    }
    prevAssistantRouteRef.current = isAssistantRoute;
  }, [isAssistantRoute, setSidebarCollapsed]);

  const workspacesQuery = useQuery<WorkspaceSummary[]>({
    queryKey: businessQueryKey(session.tenantId, { kind: 'live' }, 'workspaces', { status: 'active' }),
    queryFn: async ({ signal }) => {
      try {
        const res = await api.listWorkspaces(signal);
        return res.data.items.filter(w => !w.status || w.status === 'active');
      } catch {
        return [];
      }
    },
    staleTime: 60_000,
    retry: false,
  });

  const activeWorkspaces = workspacesQuery.data ?? [];
  const activeWorkspace = activeWorkspaces.find(w => w.id === track);
  const isWorkspaceTrack = track !== 'live';

  const trackOptions = [
    { value: 'live', label: msg.nav.liveTrack },
    ...activeWorkspaces.map(w => ({
      value: w.id,
      label: w.name || w.title || `${msg.nav.workspaceTrackPrefix} ${w.id.slice(0, 8)}`,
    })),
    ...(isWorkspaceTrack && !activeWorkspace
      ? [{ value: track, label: `${msg.nav.workspaceTrackPrefix}: ${track}` }]
      : []),
  ];

  const workspaceDisplayName = activeWorkspace
    ? activeWorkspace.name || activeWorkspace.title || track
    : track;

  const sep = locale === 'en-US' ? ': ' : '：';

  const workspaceStrip = isWorkspaceTrack ? (
    <HStack
      className="bb-workspace-strip"
      padding={2}
      hAlign="between"
      vAlign="center"
      gap={3}
      wrap="wrap"
      width="100%"
    >
      <HStack gap={2} vAlign="center" wrap="wrap">
        <StatusDot variant="accent" label={workspaceDisplayName} />
        <Text type="label" weight="semibold">
          {`${msg.nav.workspaceBannerPrefix}${sep}${workspaceDisplayName}`}
        </Text>
        <Token size="sm" color="blue" label={track} />
      </HStack>
      <Button
        label={msg.nav.switchToLive}
        size="sm"
        variant="secondary"
        onClick={() => onTrackChange('live')}
      />
    </HStack>
  ) : undefined;

  return (
    <AppShell
      height="fill"
      contentPadding={0}
      mobileNav={isStudioRoute ? false : undefined}
      sideNav={
        isStudioRoute ? undefined : (
        <SideNav
          className="bb-sidenav"
          aria-label={msg.brandName}
          collapsible
          resizable={{
            defaultWidth: 260,
            minWidth: 220,
            maxWidth: 320,
            isCollapsed: sidebarCollapsed,
            onCollapseChange: setSidebarCollapsed,
          }}
          header={
            <SideNavHeading
              className="bb-sidenav-heading"
              data-workspace={isWorkspaceTrack ? 'active' : 'live'}
              icon={<NavIcon icon={<Icon icon={CircleStackIcon} size="sm" />} />}
              heading={locale === 'en-US' ? 'Busbox MDP' : '线网主数据'}
              subheading={isWorkspaceTrack ? workspaceDisplayName : msg.nav.liveTrack}
            />
          }
          footerIcons={
            <IconButton
              label={`${msg.nav.assistantDrawer} (${msg.nav.assistantShortcut})`}
              tooltip={`${msg.nav.assistantDrawer} (${msg.nav.assistantShortcut})`}
              size="sm"
              variant={assistantDrawerOpen ? 'secondary' : 'ghost'}
              icon={<Icon icon={SparklesIcon} size="sm" />}
              onClick={toggleAssistantDrawer}
            />
          }
          footer={
            sidebarCollapsed ? undefined : (
            <VStack gap={3} width="100%" className="bb-sidenav-footer-wrap">
              <Button
                label={`${msg.nav.assistantDrawer} (${msg.nav.assistantShortcut})`}
                size="sm"
                variant={assistantDrawerOpen ? 'primary' : 'secondary'}
                width="100%"
                icon={<Icon icon={SparklesIcon} size="sm" />}
                onClick={toggleAssistantDrawer}
              />
              <VStack gap={2} width="100%">
                <Selector
                  label={msg.nav.liveTrack}
                  isLabelHidden
                  size="sm"
                  width="100%"
                  value={track}
                  onChange={onTrackChange}
                  options={trackOptions}
                />
                <HStack gap={1.5} vAlign="center" hAlign="between" width="100%">
                  <StackItem size="fill">
                    <Selector
                      label={msg.nav.languageLabel}
                      isLabelHidden
                      size="sm"
                      width="100%"
                      startIcon={GlobeAltIcon}
                      value={locale}
                      onChange={next => onLocaleChange(next === 'en-US' ? 'en-US' : 'zh-CN')}
                      options={[
                        { value: 'zh-CN', label: '简体中文' },
                        { value: 'en-US', label: 'English' },
                      ]}
                    />
                  </StackItem>
                  <IconButton
                    label={themeMode === 'light' ? msg.nav.themeDark : msg.nav.themeLight}
                    tooltip={themeMode === 'light' ? msg.nav.themeDark : msg.nav.themeLight}
                    size="sm"
                    variant="ghost"
                    icon={<Icon icon={themeMode === 'light' ? MoonIcon : SunIcon} size="sm" />}
                    onClick={toggleThemeMode}
                  />
                </HStack>
              </VStack>

              <VStack gap={1.5} width="100%">
                <HStack hAlign="between" vAlign="center" gap={2} width="100%">
                  <Text type="supporting" color="primary" weight="medium" maxLines={1}>
                    {session.sub}
                  </Text>
                  <Token
                    size="sm"
                    color="gray"
                    label={`${msg.nav.sessionVer}${session.sessionVersion}`}
                  />
                </HStack>
                <Text type="supporting" color="secondary" maxLines={1}>
                  {msg.nav.tenantLabel}: {session.tenantId}
                </Text>
                <HStack gap={1.5} vAlign="center" width="100%">
                  <Button
                    label={msg.nav.refreshSession}
                    size="sm"
                    variant="ghost"
                    isLoading={isRefreshing}
                    icon={<Icon icon={ArrowPathIcon} size="sm" />}
                    onClick={() => void refreshSession()}
                  />
                  <Button
                    label={msg.nav.signOut}
                    size="sm"
                    variant="ghost"
                    isLoading={isLoggingOut}
                    icon={<Icon icon={ArrowRightOnRectangleIcon} size="sm" />}
                    onClick={() => void logout()}
                  />
                </HStack>
              </VStack>
            </VStack>
            )
          }
        >
          <SideNavSection title={msg.nav.groupWorkbench}>
            <SideNavItem
              size="sm"
              label={msg.nav.overview}
              icon={HomeIcon}
              selectedIcon={HomeIconSolid}
              isSelected={pathname === '/overview' || pathname === '/'}
              onClick={() => onNavigate('/overview')}
            />
            <SideNavItem
              size="sm"
              label={msg.nav.assistant}
              icon={SparklesIcon}
              selectedIcon={SparklesIconSolid}
              isSelected={isAssistantRoute}
              onClick={() => {
                setAssistantDrawerOpen(false);
                onNavigate('/assistant');
              }}
            />
          </SideNavSection>

          <SideNavSection title={msg.nav.groupOperations}>
            <SideNavItem
              size="sm"
              label={msg.nav.stops}
              icon={MapPinIcon}
              selectedIcon={MapPinIconSolid}
              isSelected={pathname.startsWith('/stops') && !pathname.endsWith('/sign-layout')}
              onClick={() => onNavigate('/stops')}
            />
            <SideNavItem
              size="sm"
              label={msg.nav.lines}
              icon={ArrowsRightLeftIcon}
              selectedIcon={ArrowsRightLeftIconSolid}
              isSelected={pathname.startsWith('/lines')}
              onClick={() => onNavigate('/lines')}
            />




          </SideNavSection>

          <SideNavSection title={msg.nav.groupPlanning}>
            <SideNavItem
              size="sm"
              label={locale === 'en-US' ? 'Supply' : '供数与回执'}
              icon={CircleStackIcon}
              selectedIcon={CircleStackIconSolid}
              isSelected={pathname === '/supply'}
              onClick={() => onNavigate('/supply')}
            />
            <SideNavItem
              size="sm"
              label={msg.nav.workspaces}
              icon={Square3Stack3DIcon}
              selectedIcon={Square3Stack3DIconSolid}
              isSelected={pathname.startsWith('/workspaces')}
              onClick={() => onNavigate('/workspaces')}
            />

            <SideNavItem
              size="sm"
              label={msg.nav.masterData}
              icon={CircleStackIcon}
              selectedIcon={CircleStackIconSolid}
              isSelected={pathname.startsWith('/master-data')}
              onClick={() => onNavigate('/master-data')}
            />
          </SideNavSection>



          <SideNavSection title={msg.nav.groupGovernance}>
            <SideNavItem
              size="sm"
              label={msg.nav.agentGovernance}
              icon={CpuChipIcon}
              selectedIcon={CpuChipIconSolid}
              isSelected={pathname.startsWith('/agent-governance')}
              onClick={() => onNavigate('/agent-governance')}
            />
            <SideNavItem
              size="sm"
              label={msg.nav.settings}
              icon={Cog6ToothIcon}
              selectedIcon={Cog6ToothIconSolid}
              isSelected={pathname.startsWith('/settings')}
              onClick={() => onNavigate('/settings')}
            />
            <SideNavItem
              size="sm"
              label={msg.nav.auditLogs}
              icon={ShieldCheckIcon}
              selectedIcon={ShieldCheckIconSolid}
              isSelected={pathname.startsWith('/audit-logs')}
              onClick={() => onNavigate('/audit-logs')}
            />
          </SideNavSection>
        </SideNav>
        )
      }
    >
      <Layout
        height="fill"
        header={workspaceStrip}
        content={
          <LayoutContent padding={0}>
            {children}
          </LayoutContent>
        }
      />
      {assistantDrawerOpen ? (
        <AssistantDrawer
          isOpen={assistantDrawerOpen}
          onOpenChange={setAssistantDrawerOpen}
          pathname={pathname}
          track={track}
          workspaceDisplayName={isWorkspaceTrack ? workspaceDisplayName : undefined}
          locale={locale}
          onTrackChange={onTrackChange}
          onNavigatePath={(path, search) => {
            if (onNavigatePath) {
              onNavigatePath(path, search);
            } else {
              onNavigate('/overview');
            }
          }}
          onOpenStandalone={() => {
            setAssistantDrawerOpen(false);
            onNavigate('/assistant');
          }}
          onOpenGovernance={approvalId => {
            if (onNavigatePath) {
              onNavigatePath(
                '/agent-governance',
                approvalId ? { section: 'approvals', approvalId } : { section: 'approvals' },
              );
            } else {
              onNavigate('/agent-governance');
            }
          }}
          onOpenAuditLogs={() => onNavigate('/audit-logs')}
        />
      ) : null}
    </AppShell>
  );
}

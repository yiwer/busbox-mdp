import { TransitLanding,useReturnLocation } from './TransitLanding';
import { useEffect } from 'react';
import { Outlet,
  RouterProvider,
  createRouter,
  createRoute,
  createRootRoute,
  defaultParseSearch,
  redirect,
  useLocation,
  useNavigate,
  type RouterHistory } from '@tanstack/react-router';
import { Theme } from '@astryxdesign/core/theme';
import { InternationalizationProvider } from '@astryxdesign/core/i18n';
import zhCN from '@astryxdesign/core/locales/zh-CN.generated.js';
import { defaultThemeSlug, themes } from '../astryx-themes';
import { AuthGuard } from '../auth/AuthGuard';
import { ConsoleShell, type NavRouteId } from '../components/ConsoleShell';
import type { StopPassingPattern } from '../components/StopOverviewCard';
import type { AppLocale } from '../i18n/locale';
import { AgentGovernancePage } from '../pages/AgentGovernancePage';
import { AssistantWorkspacePage } from '../pages/AssistantWorkspacePage';
import { AuditLogsPage } from '../pages/AuditLogsPage';
import { MasterDataPage } from '../pages/MasterDataPage';
import { LineEditorPage } from '../pages/LineEditorPage';
import { LinesPage } from '../pages/LinesPage';
import { OverviewRouteView, DataPage } from '../pages/OverviewPage';
import { SettingsPage } from '../pages/SettingsPage';
import { StopEditorPage } from '../pages/StopEditorPage';
import { StopsPage } from '../pages/StopsPage';
import { WorkspacesPage } from '../pages/WorkspacesPage';
import { useUiStore } from '../state/uiStore';
import { DEFAULT_AGENT_GOVERNANCE_SEARCH,
  DEFAULT_ASSISTANT_SEARCH,
  DEFAULT_AUDIT_LOGS_SEARCH,
  DEFAULT_LINES_SEARCH,
  DEFAULT_OVERVIEW_SEARCH,
  DEFAULT_SETTINGS_SEARCH,
  DEFAULT_STOPS_SEARCH,
  DEFAULT_WORKSPACES_SEARCH,
  deserializeLinesReturnSearch,
  deserializeStopsReturnSearch,
  parseAgentGovernanceSearch,
  parseAssistantSearch,
  parseAuditLogsSearch,
  parseLineEditorSearch,
  parseLinesSearch,
  parseMasterDataSearch,
  parseOverviewSearch,
  parseRootSearch,
  parseSettingsSearch,
  parseStopEditorSearch,
  parseStopsSearch,
  parseWorkspacesSearch,
  serializeLinesReturnSearch,
  serializeStopsReturnSearch,
  type AgentGovernanceSearchParams,
  type AssistantSearchParams,
  type AuditLogsSearchParams,
  type LinesSearchParams,
  type MasterDataSearchParams,
  type SettingsSearchParams,
  type StopsSearchParams,
  type WorkspacesSearchParams } from './searchParams';

function RootShellComponent() {
  const rootSearch = rootRoute.useSearch();
  const location = useLocation();
  const navigate = useNavigate();
  const themeMode = useUiStore(s => s.themeMode);
  const toggleAssistantDrawer = useUiStore(s => s.toggleAssistantDrawer);

  // Global Ctrl+J / Cmd+J keyboard shortcut toggles the right-hand Assistant Drawer.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === 'j') {
        event.preventDefault();
        toggleAssistantDrawer();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [toggleAssistantDrawer]);

  const locale: AppLocale = rootSearch.lang;
  const track = rootSearch.track;
  const currentLocation = `${location.pathname}${location.searchStr ?? ''}`;

  const handleNavigate = (to: NavRouteId) => {
    if (to === '/supply') {
      void navigate({ to, search: { track, lang: locale } });
      return;
    }
    if (to === '/overview') {
      void navigate({
        to: '/overview',
        search: { ...DEFAULT_OVERVIEW_SEARCH, track, lang: locale },
      });
      return;
    }
    if (to === '/master-data') {
      void navigate({
        to: '/master-data',
        search: {
          track,
          lang: locale,
          section: 'regions',
          q: '',
          status: 'all',
          category: '',
          scope: 'all',
          cityId: '',
          districtId: '',
        },
      });
      return;
    }
    if (to === '/stops') {
      void navigate({
        to: '/stops',
        search: {
          ...DEFAULT_STOPS_SEARCH,
          track,
          lang: locale,
        },
      });
      return;
    }
    if (to === '/lines') {
      void navigate({
        to: '/lines',
        search: {
          ...DEFAULT_LINES_SEARCH,
          track,
          lang: locale,
        },
      });
      return;
    }
    if (to === '/workspaces') {
      void navigate({
        to: '/workspaces',
        search: {
          ...DEFAULT_WORKSPACES_SEARCH,
          track,
          lang: locale,
        },
      });
      return;
    }
    if (to === '/settings') {
      void navigate({
        to: '/settings',
        search: {
          ...DEFAULT_SETTINGS_SEARCH,
          track,
          lang: locale,
        },
      });
      return;
    }
    if (to === '/audit-logs') {
      void navigate({
        to: '/audit-logs',
        search: {
          ...DEFAULT_AUDIT_LOGS_SEARCH,
          track,
          lang: locale,
        },
      });
      return;
    }
    if (to === '/assistant') {
      void navigate({
        to: '/assistant',
        search: {
          ...DEFAULT_ASSISTANT_SEARCH,
          track,
          lang: locale,
        },
      });
      return;
    }
    if (to === '/agent-governance') {
      void navigate({
        to: '/agent-governance',
        search: {
          ...DEFAULT_AGENT_GOVERNANCE_SEARCH,
          track,
          lang: locale,
        },
      });
    }
  };

  const handleNavigatePath = (rawPath: string, extraSearch?: Record<string, string>) => {
    const normalized = rawPath.trim().replace(/^#/, '/');
    const path = normalized.startsWith('/') ? normalized : `/${normalized}`;
    const mergedTrack = extraSearch?.track || track;
    if (path === '/agent-governance' || path.startsWith('/agent-governance')) {
      void navigate({
        to: '/agent-governance',
        search: parseAgentGovernanceSearch({
          ...DEFAULT_AGENT_GOVERNANCE_SEARCH,
          ...(extraSearch ?? {}),
          track: mergedTrack,
          lang: locale,
        }),
      });
      return;
    }
    if (path === '/assistant' || path.startsWith('/assistant')) {
      void navigate({
        to: '/assistant',
        search: parseAssistantSearch({
          ...DEFAULT_ASSISTANT_SEARCH,
          ...(extraSearch ?? {}),
          track: mergedTrack,
          lang: locale,
        }),
      });
      return;
    }
    if (path.startsWith('/change-plans') || path.startsWith('/workspaces')) {
      void navigate({
        to: '/workspaces',
        search: parseWorkspacesSearch({
          ...DEFAULT_WORKSPACES_SEARCH,
          ...(extraSearch ?? {}),
          track: mergedTrack,
          lang: locale,
        }),
      });
      return;
    }
    const knownRoutes: readonly NavRouteId[] = [
      '/overview',
      '/master-data',
      '/stops',
      '/lines',
      '/workspaces',
      '/settings',
      '/audit-logs',
    ];
    const matched = knownRoutes.find(route => path === route || path.startsWith(`${route}/`));
    if (matched) {
      handleNavigate(matched);
      return;
    }
    handleNavigate('/overview');
  };

  const handleTrackChange = (nextTrack: string) => {
    void navigate({
      to: '.',
      search: prev => ({ ...prev, track: nextTrack }),
    });
  };

  const handleLocaleChange = (nextLocale: AppLocale) => {
    void navigate({
      to: '.',
      search: prev => ({ ...prev, lang: nextLocale }),
    });
  };

  return (
    <Theme theme={themes[defaultThemeSlug]} mode={themeMode}>
      <InternationalizationProvider
        locale={locale}
        messages={{ 'zh-CN': zhCN }}
        overrides={{ 'zh-CN': { '@astryx.numberInput.invalidNumber': '请输入有效数字' } }}
      >
        <AuthGuard locale={locale} currentLocation={currentLocation}>
          {new URLSearchParams(location.searchStr).has('transitLocation') ?
            <TransitLanding raw={location.searchStr}/> :
          <ConsoleShell
            pathname={location.pathname}
            track={track}
            locale={locale}
            onNavigate={handleNavigate}
            onNavigatePath={handleNavigatePath}
            onTrackChange={handleTrackChange}
            onLocaleChange={handleLocaleChange}
          >
            <Outlet key={track} />
          </ConsoleShell>}
        </AuthGuard>
      </InternationalizationProvider>
    </Theme>
  );
}

const rootRoute = createRootRoute({
  validateSearch: parseRootSearch,
  component: RootShellComponent,
});

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  beforeLoad: ({ search }) => {
    throw redirect({
      to: '/overview',
      search: {
        ...DEFAULT_OVERVIEW_SEARCH,
        track: search.track,
        lang: search.lang,
      },
    });
  },
});

function MasterDataRouteView() {
  const search = masterDataRoute.useSearch();
  const navigate = useNavigate({ from: masterDataRoute.fullPath });

  const handleUpdateSearch = (patch: Partial<MasterDataSearchParams>) => {
    void navigate({
      search: prev => ({ ...prev, ...patch }),
    });
  };

  return (
    <MasterDataPage
      locale={search.lang}
      search={search}
      onUpdateSearch={handleUpdateSearch}
    />
  );
}

const masterDataRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/master-data',
  validateSearch: parseMasterDataSearch,
  component: MasterDataRouteView,
});

function StopsRouteView() {
  const search = stopsRoute.useSearch();
  const navigate = useNavigate({ from: stopsRoute.fullPath });

  const handleUpdateSearch = (patch: Partial<StopsSearchParams>) => {
    void navigate({
      search: prev => ({ ...prev, ...patch }),
    });
  };

  const handleOpenNewStop = () => {
    const encoded = serializeStopsReturnSearch(search);
    void navigate({
      to: '/stops/new',
      search: { track: search.track, lang: search.lang, returnSearch: encoded },
    });
  };

  const handleOpenEditStop = (stopId: string) => {
    const encoded = serializeStopsReturnSearch(search);
    void navigate({
      to: '/stops/$stopId/edit',
      params: { stopId },
      search: { track: search.track, lang: search.lang, returnSearch: encoded },
    });
  };

  const handleOpenLinePattern = (item: StopPassingPattern) => {
    void navigate({
      to: '/lines/$lineId/edit',
      params: { lineId: item.lineId },
      search: {
        track: search.track,
        lang: search.lang,
        patternId: item.patternId,
        routeStopId: item.routeStopId,
        returnSearch: '',
      },
    });
  };

  return (
    <StopsPage
      locale={search.lang}
      search={search}
      onUpdateSearch={handleUpdateSearch}
      onOpenNewStop={handleOpenNewStop}
      onOpenEditStop={handleOpenEditStop}
      onOpenLinePattern={handleOpenLinePattern}
    />
  );
}

const stopsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/stops',
  validateSearch: parseStopsSearch,
  component: StopsRouteView,
});

function StopNewRouteView() {
  const search = stopNewRoute.useSearch();
  const navigate = useNavigate();

  const handleReturn = () => {
    const restored = deserializeStopsReturnSearch(search.returnSearch, {
      track: search.track,
      lang: search.lang,
    });
    void navigate({ to: '/stops', search: restored });
  };

  const handleSwitchStop = (targetStopId: string) => {
    void navigate({
      to: '/stops/$stopId/edit',
      params: { stopId: targetStopId },
      search: {
        track: search.track,
        lang: search.lang,
        returnSearch: search.returnSearch,
      },
    });
  };

  const handleOpenLinePattern = (item: StopPassingPattern) => {
    void navigate({
      to: '/lines/$lineId/edit',
      params: { lineId: item.lineId },
      search: {
        track: search.track,
        lang: search.lang,
        patternId: item.patternId,
        routeStopId: item.routeStopId,
        returnSearch: '',
      },
    });
  };

  return (
    <StopEditorPage
      locale={search.lang}
      track={search.track}
      onReturnToStops={handleReturn}
      onSwitchStop={handleSwitchStop}
      onOpenLinePattern={handleOpenLinePattern}
    />
  );
}

const stopNewRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/stops/new',
  validateSearch: parseStopEditorSearch,
  component: StopNewRouteView,
});

function StopEditRouteView() {
  const { stopId } = stopEditRoute.useParams();
  const search = stopEditRoute.useSearch();
  const navigate = useNavigate();

  const backToOrigin=useReturnLocation(search.returnSearch,search.track);
  const handleReturn = () => {
    if(backToOrigin())return;

    const restored = deserializeStopsReturnSearch(search.returnSearch, {
      track: search.track,
      lang: search.lang,
    });
    void navigate({ to: '/stops', search: restored });
  };

  const handleSwitchStop = (targetStopId: string) => {
    void navigate({
      to: '/stops/$stopId/edit',
      params: { stopId: targetStopId },
      search: {
        track: search.track,
        lang: search.lang,
        returnSearch: search.returnSearch,
      },
    });
  };

  const handleOpenLinePattern = (item: StopPassingPattern) => {
    void navigate({
      to: '/lines/$lineId/edit',
      params: { lineId: item.lineId },
      search: {
        track: search.track,
        lang: search.lang,
        patternId: item.patternId,
        routeStopId: item.routeStopId,
        returnSearch: '',
      },
    });
  };

  return (
    <StopEditorPage
      key={stopId}
      locale={search.lang}
      track={search.track}
      stopId={stopId}
      onReturnToStops={handleReturn}
      onSwitchStop={handleSwitchStop}
      onOpenLinePattern={handleOpenLinePattern}
    />
  );
}

const stopEditRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/stops/$stopId/edit',
  validateSearch: parseStopEditorSearch,
  component: StopEditRouteView,
});

function LinesRouteView() {
  const search = linesRoute.useSearch();
  const navigate = useNavigate({ from: linesRoute.fullPath });

  const handleUpdateSearch = (patch: Partial<LinesSearchParams>) => {
    void navigate({
      search: prev => ({ ...prev, ...patch }),
    });
  };

  const handleOpenNewLine = () => {
    const encoded = serializeLinesReturnSearch(search);
    void navigate({
      to: '/lines/new',
      search: {
        track: search.track,
        lang: search.lang,
        patternId: '',
        routeStopId: '',
        returnSearch: encoded,
      },
    });
  };

  const handleOpenEditLine = (lineId: string, patternId?: string) => {
    const encoded = serializeLinesReturnSearch(search);
    void navigate({
      to: '/lines/$lineId/edit',
      params: { lineId },
      search: {
        track: search.track,
        lang: search.lang,
        patternId: patternId ?? '',
        routeStopId: '',
        returnSearch: encoded,
      },
    });
  };

  return (
    <LinesPage
      locale={search.lang}
      search={search}
      onUpdateSearch={handleUpdateSearch}
      onOpenNewLine={handleOpenNewLine}
      onOpenEditLine={handleOpenEditLine}
    />
  );
}

const linesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/lines',
  validateSearch: parseLinesSearch,
  component: LinesRouteView,
});

function LineNewRouteView() {
  const search = lineNewRoute.useSearch();
  const navigate = useNavigate();

  const handleReturn = () => {
    const restored = deserializeLinesReturnSearch(search.returnSearch, {
      track: search.track,
      lang: search.lang,
    });
    void navigate({ to: '/lines', search: restored });
  };

  const handleCreated = (newLineId: string) => {
    void navigate({
      to: '/lines/$lineId/edit',
      params: { lineId: newLineId },
      search: {
        track: search.track,
        lang: search.lang,
        patternId: '',
        routeStopId: '',
        returnSearch: search.returnSearch,
      },
    });
  };

  return (
    <LineEditorPage
      locale={search.lang}
      track={search.track}
      onReturnToLines={handleReturn}
      onCreatedNavigateEdit={handleCreated}
    />
  );
}

const lineNewRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/lines/new',
  validateSearch: parseLineEditorSearch,
  component: LineNewRouteView,
});

function LineEditRouteView() {
  const { lineId } = lineEditRoute.useParams();
  const search = lineEditRoute.useSearch();
  const navigate = useNavigate();

  const backToOrigin=useReturnLocation(search.returnSearch,search.track);
  const handleReturn = () => {
    if(backToOrigin())return;

    const restored = deserializeLinesReturnSearch(search.returnSearch, {
      track: search.track,
      lang: search.lang,
    });
    void navigate({ to: '/lines', search: restored });
  };

  const handleCreated = (newLineId: string) => {
    void navigate({
      to: '/lines/$lineId/edit',
      params: { lineId: newLineId },
      search: {
        track: search.track,
        lang: search.lang,
        patternId: '',
        routeStopId: '',
        returnSearch: search.returnSearch,
      },
    });
  };

  return (
    <LineEditorPage
      locale={search.lang}
      track={search.track}
      lineId={lineId}
      initialPatternId={search.patternId || undefined}
      initialRouteStopId={search.routeStopId || undefined}
      onReturnToLines={handleReturn}
      onCreatedNavigateEdit={handleCreated}
    />
  );
}

const lineEditRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/lines/$lineId/edit',
  validateSearch: parseLineEditorSearch,
  component: LineEditRouteView,
});

function WorkspacesRouteView() {
  const search = workspacesRoute.useSearch();
  const navigate = useNavigate({ from: workspacesRoute.fullPath });

  const handleUpdateSearch = (patch: Partial<WorkspacesSearchParams>) => {
    void navigate({
      search: prev => ({ ...prev, ...patch }),
    });
  };

  const handleSwitchTrack = (nextTrack: string) => {
    void navigate({
      search: prev => ({ ...prev, track: nextTrack }),
    });
  };

  return (
    <WorkspacesPage
      locale={search.lang}
      search={search}
      onUpdateSearch={handleUpdateSearch}
      onSwitchTrack={handleSwitchTrack}
    />
  );
}

const workspacesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/workspaces',
  validateSearch: parseWorkspacesSearch,
  component: WorkspacesRouteView,
});

const overviewRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/overview',
  validateSearch: parseOverviewSearch,
  component: OverviewRouteView,
});

function SettingsRouteView() {
  const search = settingsRoute.useSearch();
  const navigate = useNavigate({ from: settingsRoute.fullPath });
  const rootNavigate = useNavigate();

  const handleUpdateSearch = (patch: Partial<SettingsSearchParams>) => {
    void navigate({
      search: prev => ({ ...prev, ...patch }),
    });
  };

  return (
    <SettingsPage
      locale={search.lang}
      search={search}
      onUpdateSearch={handleUpdateSearch}
      onNavigateAuditLogs={() =>
        void rootNavigate({
          to: '/audit-logs',
          search: { ...DEFAULT_AUDIT_LOGS_SEARCH, track: search.track, lang: search.lang },
        })
      }
    />
  );
}

const settingsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/settings',
  validateSearch: parseSettingsSearch,
  component: SettingsRouteView,
});

function AuditLogsRouteView() {
  const search = auditLogsRoute.useSearch();
  const navigate = useNavigate({ from: auditLogsRoute.fullPath });

  const handleUpdateSearch = (patch: Partial<AuditLogsSearchParams>) => {
    void navigate({
      search: prev => ({ ...prev, ...patch }),
    });
  };

  return (
    <AuditLogsPage
      locale={search.lang}
      search={search}
      onUpdateSearch={handleUpdateSearch}
    />
  );
}

const auditLogsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/audit-logs',
  validateSearch: parseAuditLogsSearch,
  component: AuditLogsRouteView,
});

// ── Phase 4 Routes: Busbox Agent (/assistant) & Agent Governance (/agent-governance) ─

function AssistantRouteView() {
  const search = assistantRoute.useSearch();
  const routeNavigate = useNavigate({ from: assistantRoute.fullPath });
  const rootNavigate = useNavigate();
  const setAssistantDrawerOpen = useUiStore(s => s.setAssistantDrawerOpen);

  const handleUpdateSearch = (patch: Partial<AssistantSearchParams>) => {
    void routeNavigate({
      search: prev => ({ ...prev, ...patch }),
    });
  };

  const handleTrackChange = (nextTrack: string) => {
    void routeNavigate({
      search: prev => ({ ...prev, track: nextTrack }),
    });
  };

  const handleNavigatePath = (rawPath: string, extraSearch?: Record<string, string>) => {
    const normalized = rawPath.trim().replace(/^#/, '/');
    const path = normalized.startsWith('/') ? normalized : `/${normalized}`;
    const mergedTrack = extraSearch?.track || search.track;
    const lang = search.lang;
    if (path.startsWith('/agent-governance')) {
      void rootNavigate({
        to: '/agent-governance',
        search: parseAgentGovernanceSearch({
          ...DEFAULT_AGENT_GOVERNANCE_SEARCH,
          ...(extraSearch ?? {}),
          track: mergedTrack,
          lang,
        }),
      });
      return;
    }
    if (path.startsWith('/change-plans') || path.startsWith('/workspaces')) {
      void rootNavigate({
        to: '/workspaces',
        search: parseWorkspacesSearch({
          ...DEFAULT_WORKSPACES_SEARCH,
          ...(extraSearch ?? {}),
          track: mergedTrack,
          lang,
        }),
      });
      return;
    }
    if (path.startsWith('/stops')) {
      void rootNavigate({
        to: '/stops',
        search: parseStopsSearch({ ...DEFAULT_STOPS_SEARCH, ...(extraSearch ?? {}), track: mergedTrack, lang }),
      });
      return;
    }
    if (path.startsWith('/lines')) {
      void rootNavigate({
        to: '/lines',
        search: parseLinesSearch({ ...DEFAULT_LINES_SEARCH, ...(extraSearch ?? {}), track: mergedTrack, lang }),
      });
      return;
    }
    if (path.startsWith('/master-data')) {
      void rootNavigate({
        to: '/master-data',
        search: parseMasterDataSearch({ track: mergedTrack, lang, ...(extraSearch ?? {}) }),
      });
      return;
    }
    if (path.startsWith('/settings')) {
      void rootNavigate({
        to: '/settings',
        search: parseSettingsSearch({ ...DEFAULT_SETTINGS_SEARCH, ...(extraSearch ?? {}), track: mergedTrack, lang }),
      });
      return;
    }
    if (path.startsWith('/audit-logs')) {
      void rootNavigate({
        to: '/audit-logs',
        search: parseAuditLogsSearch({
          ...DEFAULT_AUDIT_LOGS_SEARCH,
          ...(extraSearch ?? {}),
          track: mergedTrack,
          lang,
        }),
      });
      return;
    }
    void rootNavigate({
      to: '/overview',
      search: { ...DEFAULT_OVERVIEW_SEARCH, track: mergedTrack, lang },
    });
  };

  return (
    <AssistantWorkspacePage
      locale={search.lang}
      search={search}
      onUpdateSearch={handleUpdateSearch}
      onTrackChange={handleTrackChange}
      onNavigatePath={handleNavigatePath}
      onDockToSide={returnRoute => {
        setAssistantDrawerOpen(true);
        handleNavigatePath(returnRoute || '/overview');
      }}
      onOpenGovernance={approvalId =>
        void rootNavigate({
          to: '/agent-governance',
          search: {
            ...DEFAULT_AGENT_GOVERNANCE_SEARCH,
            section: 'approvals',
            approvalId: approvalId ?? '',
            track: search.track,
            lang: search.lang,
          },
        })
      }
      onOpenAuditLogs={() =>
        void rootNavigate({
          to: '/audit-logs',
          search: { ...DEFAULT_AUDIT_LOGS_SEARCH, track: search.track, lang: search.lang },
        })
      }
    />
  );
}

const assistantRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/assistant',
  validateSearch: parseAssistantSearch,
  component: AssistantRouteView,
});

function AgentGovernanceRouteView() {
  const search = agentGovernanceRoute.useSearch();
  const navigate = useNavigate({ from: agentGovernanceRoute.fullPath });
  const rootNavigate = useNavigate();

  const handleUpdateSearch = (patch: Partial<AgentGovernanceSearchParams>) => {
    void navigate({
      search: prev => ({ ...prev, ...patch }),
    });
  };

  return (
    <AgentGovernancePage
      locale={search.lang}
      search={search}
      onUpdateSearch={handleUpdateSearch}
      onNavigateAuditLogs={() =>
        void rootNavigate({
          to: '/audit-logs',
          search: { ...DEFAULT_AUDIT_LOGS_SEARCH, track: search.track, lang: search.lang },
        })
      }
    />
  );
}

const agentGovernanceRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/agent-governance',
  validateSearch: parseAgentGovernanceSearch,
  component: AgentGovernanceRouteView,
});

const dataRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/supply',
  validateSearch: parseRootSearch,
  component: DataPage,
});

const routeTree = rootRoute.addChildren([
  dataRoute,
  indexRoute,
  overviewRoute,
  assistantRoute,
  masterDataRoute,
  stopsRoute,
  stopNewRoute,
  stopEditRoute,
  linesRoute,
  lineNewRoute,
  lineEditRoute,
  workspacesRoute,
  settingsRoute,
  auditLogsRoute,
  agentGovernanceRoute,
]);

export function createConsoleRouter(history?: RouterHistory) {
  return createRouter({
    routeTree,
    history,
    defaultPreload: 'intent',
    parseSearch: raw => {
      const search: Record<string, unknown> = defaultParseSearch(raw);
      if ('workspaceId' in search || 'workspace_id' in search) {
        try {
          search.track = parseRootSearch(search).track;
          delete search.workspaceId;
          delete search.workspace_id;
        } catch {
          // Keep conflicting values intact so root validation blocks the route.
        }
      }
      return search;
    },
  });
}

export function ConsoleRouterProvider({ history }: { history?: RouterHistory }) {
  const router = createConsoleRouter(history);
  return <RouterProvider router={router} />;
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof createConsoleRouter>;
  }
}

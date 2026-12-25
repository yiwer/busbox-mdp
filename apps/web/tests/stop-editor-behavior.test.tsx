import { createMemoryHistory } from '@tanstack/react-router';
import { QueryClient } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { ConsoleApiClient } from '../src/api/client';
import { ConsoleApp } from '../src/App';
import { DEFAULT_STOPS_SEARCH, serializeStopsReturnSearch } from '../src/router/searchParams';
import { useStopMapStore } from '../src/state/stopMapStore';
import { createAmapStubController } from './helpers/amapStub';
import { createStatefulStopsServer } from './helpers/stopsServerMock';

describe('Slice 5: Standalone Create/Edit Stop Page (/stops/new & /stops/$stopId/edit)', () => {
  beforeEach(() => {
    useStopMapStore.getState().resetMapUiState();
  });

  it('defaults to browse mode, enforces explicit "地图选点" auto-exiting on valid pick/drag, highlights peers with green double-ring, and auto-fills region & road via server /api/v2/geo/regeo', async () => {
    const server = createStatefulStopsServer({ directionMode: 'orientation', regeoBehavior: 'ok' });
    const amap = createAmapStubController();
    const client = new ConsoleApiClient({
      fetchImpl: server.fetchMock as unknown as typeof fetch,
      getCsrfToken: () => 'csrf-t07',
    });
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const history = createMemoryHistory({
      initialEntries: ['/stops/new?track=live'],
    });

    render(
      <ConsoleApp
        apiClient={client}
        queryClient={queryClient}
        history={history}
        amapLoader={amap.loader}
      />,
    );

    // Group 1 ("基本信息") and Group 2 ("坐标与行政区划") are expanded by default;
    // NO "(必填)" or "(选填)" suffixes and NO "人工锁定区划" toggle!
    const nameInput = await screen.findByLabelText('站名');
    expect(screen.getByLabelText('经度')).toBeInTheDocument();
    expect(screen.queryByText(/\(必填\)|（必填）|\(选填\)|（选填）/)).not.toBeInTheDocument();
    expect(screen.queryByText(/锁定区划/)).not.toBeInTheDocument();

    // Remaining 4 collapsible groups are collapsed by default with summaries visible
    expect(screen.getByRole('button', { name: /站台与服务信息/ })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
    expect(screen.getByRole('button', { name: /扩展属性/ })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
    expect(screen.getByRole('button', { name: /周边自动吸附与换乘参考/ })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
    expect(screen.getByRole('button', { name: /R13 数据体检/ })).toHaveAttribute(
      'aria-expanded',
      'false',
    );

    await waitFor(() => expect(amap.maps.length).toBe(1));
    const map = amap.latestMap();

    // Fill same name as existing stop to verify green double-ring peer highlighting
    fireEvent.change(nameInput, { target: { value: '三阳广场' } });

    // Browse mode default: clicking map MUST NOT pick coords or call regeo!
    expect(useStopMapStore.getState().isEditorPicking).toBe(false);
    act(() => {
      map.simulateClick(120.3012, 31.5768);
    });
    expect(server.getCounts().regeoCalls).toBe(0);
    expect((screen.getByLabelText('经度') as HTMLInputElement).value).toBe('');

    // Activate explicit "地图选点" -> click valid coordinate -> sets coords, AUTO-EXITS pick mode, and calls server /api/v2/geo/regeo!
    const pickBtn = screen.getByRole('button', { name: /地图选点/ });
    fireEvent.click(pickBtn);
    expect(useStopMapStore.getState().isEditorPicking).toBe(true);

    act(() => {
      map.simulateClick(120.3012, 31.5768);
    });

    await waitFor(() => expect(useStopMapStore.getState().isEditorPicking).toBe(false));
    await waitFor(() => expect(server.getCounts().regeoCalls).toBe(1));

    // Regeo auto-filled region & matched recommended road "中山路"
    expect(await screen.findByText(/江苏省无锡市梁溪区崇安寺街道中山路/)).toBeInTheDocument();

    // Same-name peer stops highlighted with green double-ring (style === 3); zero polylines or circles
    await waitFor(() => {
      const mass = map.activeMassMarks()[0];
      expect(mass?.data.some(p => p.stopId === 'stop-001' && p.style === 3)).toBe(true);
    });

    // Re-enter pick mode -> drag draft pin -> updates coords & auto-exits pick mode!
    fireEvent.click(screen.getByRole('button', { name: /地图选点/ }));
    await waitFor(() => expect(map.activeMarkers().some(m => m.draggable)).toBe(true));
    const pin = map.activeMarkers().find(m => m.draggable)!;
    act(() => {
      pin.moveAndDragEnd(120.312, 31.552);
    });
    await waitFor(() => expect(useStopMapStore.getState().isEditorPicking).toBe(false));
    await waitFor(() => expect(server.getCounts().regeoCalls).toBe(2));
  });

  it('silently degrades on regeo timeout/failure without blocking save, and live-refreshes preview-snap, metro transfers, opposite stop & R13 hints on coordinate move', async () => {
    const server = createStatefulStopsServer({
      directionMode: 'orientation',
      regeoBehavior: 'degraded',
    });
    const amap = createAmapStubController();
    const client = new ConsoleApiClient({
      fetchImpl: server.fetchMock as unknown as typeof fetch,
      getCsrfToken: () => 'csrf-t07',
    });
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const history = createMemoryHistory({
      initialEntries: ['/stops/stop-001/edit?track=live'],
    });

    render(
      <ConsoleApp
        apiClient={client}
        queryClient={queryClient}
        history={history}
        amapLoader={amap.loader}
      />,
    );

    // Wait for existing stop to load and initial opposite + snap queries to run
    await waitFor(() => {
      expect((screen.getByLabelText('站名') as HTMLInputElement).value).toBe('三阳广场');
    });
    await waitFor(() => expect(server.getCounts().oppositeCalls).toBeGreaterThanOrEqual(1));

    // Expand Collapsible Group 5 ("周边自动吸附与换乘参考") -> sees Sanyang Plaza subway + Line 1 + opposite stop
    const snapGroupBtn = screen.getByRole('button', { name: /周边自动吸附与换乘参考/ });
    fireEvent.click(snapGroupBtn);
    expect(await screen.findByText('三阳广场站')).toBeInTheDocument();
    expect(screen.getByText(/1号线/)).toBeInTheDocument();

    // Expand Collapsible Group 6 ("R13 数据体检")
    const r13GroupBtn = screen.getByRole('button', { name: /R13 数据体检/ });
    fireEvent.click(r13GroupBtn);

    // Move stop coordinates to near People's Hospital (120.312, 31.552) while regeo returns degraded:true!
    await waitFor(() => expect(amap.maps.length).toBe(1));
    fireEvent.click(screen.getByRole('button', { name: /地图选点/ }));
    act(() => {
      amap.latestMap().simulateClick(120.312, 31.552);
    });

    // Regeo degraded silently (NO error banner!) AND preview-snap live-refreshes to 人民医院!
    await waitFor(() => expect(server.getCounts().regeoCalls).toBe(1));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(await screen.findByText('人民医院')).toBeInTheDocument();

    // Clear English name -> R13 live hint immediately flags R13_MISSING_EN_NAME (non-blocking)
    const enInput = screen.getByLabelText('英文站名');
    fireEvent.change(enInput, { target: { value: '' } });
    expect(await screen.findByText(/R13_MISSING_EN_NAME/)).toBeInTheDocument();

    // Save still succeeds despite degraded regeo & non-blocking R13 warning!
    fireEvent.click(screen.getByRole('button', { name: /保存站点修改/ }));
    await waitFor(() => expect(history.location.pathname).toBe('/stops'));
    const updated = server.getStops().find(s => s.id === 'stop-001');
    expect(updated?.lng).toBe(120.312);
    expect(updated?.lat).toBe(31.552);
  });

  it('completes full code-mode direction="0" create->edit->return loop, handles 409 REVISION_CONFLICT refresh recovery, STOP_IN_USE delete, and restores original /stops search state', async () => {
    const server = createStatefulStopsServer({ directionMode: 'code', regeoBehavior: 'network_error' });
    const amap = createAmapStubController();
    const client = new ConsoleApiClient({
      fetchImpl: server.fetchMock as unknown as typeof fetch,
      getCsrfToken: () => 'csrf-t07',
    });
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

    const savedReturn = serializeStopsReturnSearch({
      ...DEFAULT_STOPS_SEARCH,
      track: 'ws-spring',
      view: 'table',
      q: '中心',
      districtIds: 'dist-lx',
      directions: '0',
      page: 2,
      cursor: 'cur-2',
      selectedId: 'stop-001',
    });

    const history = createMemoryHistory({
      initialEntries: [`/stops/new?track=ws-spring&returnSearch=${encodeURIComponent(savedReturn)}`],
    });

    const firstRender = render(
      <ConsoleApp
        apiClient={client}
        queryClient={queryClient}
        history={history}
        amapLoader={amap.loader}
      />,
    );

    // 1. Create stop with direction = "0" in code mode (must NOT treat "0" as empty!)
    const nameInput = await screen.findByLabelText('站名');
    const codeInput = await screen.findByLabelText(/站点编码/);
    fireEvent.change(nameInput, { target: { value: '中心枢纽站' } });
    fireEvent.change(codeInput, { target: { value: '0' } });

    // Expand Platform & Service collapsible group -> sole facility field is platformTypeCode (monolingual, no raw code)
    fireEvent.click(screen.getByRole('button', { name: /站台与服务信息/ }));
    expect(await screen.findByRole('combobox', { name: '站台类型' })).toBeInTheDocument();
    expect(screen.getByText('港湾式站台')).toBeInTheDocument();
    expect(screen.queryByText(/bay_shelter|pole_only/)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /确认新建站点/ }));

    // Returns to /stops restoring original track, view=table, filters (directions=0, districtIds=dist-lx), page=2, cursor, selectedId!
    await waitFor(() => expect(history.location.pathname).toBe('/stops'));
    expect(history.location.search).toContain('track=ws-spring');
    expect(history.location.search).toContain('view=table');
    expect(history.location.search).toContain('districtIds=dist-lx');
    expect(history.location.search).toContain('directions=');
    expect(history.location.search).toContain('page=2');
    expect(history.location.search).toContain('selectedId=stop-001');

    // Verify backend persisted direction === "0" verbatim
    const createdStop = server.getStops().find(s => s.name === '中心枢纽站');
    expect(createdStop?.direction).toBe('0');

    firstRender.unmount();

    // 2. Open stop-001 in edit mode -> simulate concurrent rev bump -> hit 409 REVISION_CONFLICT -> click Refresh Latest -> save succeeds!
    const editHistory = createMemoryHistory({
      initialEntries: ['/stops/stop-001/edit?track=live'],
    });
    const qc2 = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <ConsoleApp
        apiClient={client}
        queryClient={qc2}
        history={editHistory}
        amapLoader={amap.loader}
      />,
    );

    const editNameInput = await screen.findByLabelText('站名');
    await waitFor(() => expect((editNameInput as HTMLInputElement).value).toBe('三阳广场'));
    // Direction "0" preserved in edit form input!
    expect((screen.getByLabelText(/站点编码/) as HTMLInputElement).value).toBe('0');

    // External concurrent edit bumps rev from 2 -> 3
    server.bumpStopRevExternally('stop-001', { remark: '其他人刚改过' });

    fireEvent.change(editNameInput, { target: { value: '三阳广场主站' } });
    fireEvent.click(screen.getByRole('button', { name: /保存站点修改/ }));

    // Clear 409 REVISION_CONFLICT prompt guiding refresh
    expect(await screen.findByText(/REVISION_CONFLICT/)).toBeInTheDocument();
    const refreshBtn = screen.getByRole('button', { name: /刷新最新数据/ });
    fireEvent.click(refreshBtn);

    // After refresh, conflict banner clears and latest rev is loaded
    await waitFor(() => {
      expect(screen.queryByText(/REVISION_CONFLICT/)).not.toBeInTheDocument();
    });

    // 3. Delete in-use stop from editor clearly shows STOP_IN_USE reference list!
    fireEvent.click(screen.getByRole('button', { name: /删除站点/ }));
    expect(await screen.findByText(/STOP_IN_USE/)).toBeInTheDocument();
    expect((await screen.findAllByText(/1路 · 常规上行/)).length).toBeGreaterThanOrEqual(1);
    expect((await screen.findAllByText(/#1 号牌/)).length).toBeGreaterThanOrEqual(1);
    expect((await screen.findAllByText(/春季调线/)).length).toBeGreaterThanOrEqual(1);

    // 4. Re-saving after refreshing latest rev succeeds cleanly with direction="0" preserved!
    fireEvent.change(screen.getByLabelText('站名'), { target: { value: '三阳广场主站' } });
    fireEvent.click(screen.getByRole('button', { name: /保存站点修改/ }));
    await waitFor(() => expect(editHistory.location.pathname).toBe('/stops'));
    const savedAfterConflict = server.getStops().find(s => s.id === 'stop-001');
    expect(savedAfterConflict?.name).toBe('三阳广场主站');
    expect(savedAfterConflict?.direction).toBe('0');
    expect(savedAfterConflict?.rev).toBe(4);
  });
});

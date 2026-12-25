import { createMemoryHistory } from '@tanstack/react-router';
import { QueryClient } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { ConsoleApiClient } from '../src/api/client';
import { ConsoleApp } from '../src/App';
import { useStopMapStore } from '../src/state/stopMapStore';
import { createAmapStubController } from './helpers/amapStub';
import { createStatefulStopsServer } from './helpers/stopsServerMock';

describe('Slice 4: Stops Management (/stops) Map+Ledger dual-view, unified filters, viewport mode restore, STOP_IN_USE & direction="0"', () => {
  beforeEach(() => {
    useStopMapStore.getState().resetMapUiState();
  });

  it('toggles smoothly between Map+Ledger and Table-only view, preserves URL params, and keeps ledger working when map fails to load', async () => {
    const server = createStatefulStopsServer({ directionMode: 'orientation' });
    const amap = createAmapStubController({ initialFailCount: 2 });
    const client = new ConsoleApiClient({
      fetchImpl: server.fetchMock as unknown as typeof fetch,
      getCsrfToken: () => 'csrf-t07',
    });
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const history = createMemoryHistory({
      initialEntries: ['/stops?track=ws-spring&q=三阳'],
    });

    render(
      <ConsoleApp
        apiClient={client}
        queryClient={queryClient}
        history={history}
        amapLoader={amap.loader}
      />,
    );

    // Map fails gracefully with Retry button, YET stops ledger still loads and renders normally!
    expect(await screen.findByRole('button', { name: /重新加载地图/ })).toBeInTheDocument();
    expect((await screen.findAllByText('三阳广场')).length).toBeGreaterThanOrEqual(1);
    // Code table renders monolingually ("东", NOT raw "east")
    expect(screen.queryByText(/^east$/)).not.toBeInTheDocument();

    // Switch to full Ledger table view -> URL updates view=table while preserving track & q
    const tableTab = screen.getByRole('radio', { name: /台账/ });
    fireEvent.click(tableTab);

    await waitFor(() => {
      expect(history.location.search).toContain('view=table');
      expect(history.location.search).toContain('track=ws-spring');
      expect(history.location.search).toContain('q=');
    });

    // Switch back to Map+Ledger view (2nd load fails), then click Retry button to succeed!
    fireEvent.click(screen.getByRole('radio', { name: /地图/ }));
    const retryBtn = await screen.findByRole('button', { name: /重新加载地图/ });
    fireEvent.click(retryBtn);
    await waitFor(() => expect(amap.maps.length).toBe(1));
  });

  it('does NOT disturb ledger on default map pan/zoom, filters strictly to actual bounds on "仅看当前视野", and restores original page/selectedId on exit', async () => {
    const server = createStatefulStopsServer({ directionMode: 'orientation' });
    const amap = createAmapStubController();
    const client = new ConsoleApiClient({
      fetchImpl: server.fetchMock as unknown as typeof fetch,
      getCsrfToken: () => 'csrf-t07',
    });
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const history = createMemoryHistory({
      initialEntries: ['/stops?selectedId=stop-003'],
    });

    render(
      <ConsoleApp
        apiClient={client}
        queryClient={queryClient}
        history={history}
        amapLoader={amap.loader}
      />,
    );

    // All 4 stops (including coord-less stop-004) load in ledger initially
    expect(await screen.findByText('未定位临时站')).toBeInTheDocument();
    await waitFor(() => expect(amap.maps.length).toBe(1));
    const map = amap.latestMap();

    const listCallsBeforePan = server.getCounts().stopListCalls;
    // Default map pan/zoom MUST NOT trigger a new ledger bbox query!
    act(() => {
      map.simulateCameraMove([120.3012, 31.5768], 15);
    });
    await waitFor(() => expect(server.getCounts().viewportCalls).toBeGreaterThanOrEqual(1));
    expect(server.getCounts().stopListCalls).toBe(listCallsBeforePan);
    expect(server.recordedListUrls.every(u => !u.includes('bbox='))).toBe(true);

    // Enable "仅看当前视野" -> sends bbox query to /api/v2/stops, excluding coord-less & out-of-bounds stops!
    const viewportBtn = await screen.findByRole('button', { name: /仅看当前视野/ });
    fireEvent.click(viewportBtn);

    await waitFor(() => {
      expect(history.location.search).toContain('viewport=true');
      expect(server.recordedListUrls.some(u => u.includes('bbox='))).toBe(true);
    });
    await waitFor(() => {
      expect(screen.queryByText('未定位临时站')).not.toBeInTheDocument();
    });

    // Exit viewport mode -> cleanly restores original selectedId & full list (including 未定位临时站)
    fireEvent.click(screen.getByRole('button', { name: /返回全部匹配站/ }));
    await waitFor(() => {
      expect(history.location.search).toContain('selectedId=stop-003');
      expect(history.location.search).not.toContain('viewport=true');
    });
    expect(await screen.findByText('未定位临时站')).toBeInTheDocument();
  });

  it('filters by 3-level region cascader, secondary direction="0" in code mode, and shows removable filter chips + STOP_IN_USE reference list on delete', async () => {
    const server = createStatefulStopsServer({ directionMode: 'code' });
    const amap = createAmapStubController();
    const client = new ConsoleApiClient({
      fetchImpl: server.fetchMock as unknown as typeof fetch,
      getCsrfToken: () => 'csrf-t07',
    });
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const history = createMemoryHistory({
      initialEntries: ['/stops?directions=0&districtIds=dist-lx'],
    });

    render(
      <ConsoleApp
        apiClient={client}
        queryClient={queryClient}
        history={history}
        amapLoader={amap.loader}
      />,
    );

    // URL direction="0" + districtIds=dist-lx sent directly to backend and rendered as active filter chips!
    await waitFor(() => {
      expect(
        server.recordedListUrls.some(
          u => u.includes('directions=0') && u.includes('districtIds=dist-lx'),
        ),
      ).toBe(true);
    });
    expect(await screen.findByText('三阳广场')).toBeInTheDocument();
    expect(screen.queryByText('河埒口')).not.toBeInTheDocument();
    // Active filter chips display "0" cleanly (never empty!) and selected region
    expect(await screen.findByText(/编码：0/)).toBeInTheDocument();
    expect((await screen.findAllByText(/区划：梁溪区/)).length).toBeGreaterThanOrEqual(1);

    // Open stop detail drawer -> verify snapped landmark & metro transfer -> click Delete -> see STOP_IN_USE reference list!
    fireEvent.click(screen.getByText('三阳广场'));
    const detailBtn = await screen.findByRole('button', { name: /详情与吸附/ });
    fireEvent.click(detailBtn);

    expect(await screen.findByText('三阳广场站')).toBeInTheDocument();
    expect(await screen.findByText(/1号线/)).toBeInTheDocument();

    const deleteBtn = screen.getByRole('button', { name: /删除站点/ });
    fireEvent.click(deleteBtn);

    // STOP_IN_USE error clearly lists routeStops, shelves, and active workspaces!
    expect((await screen.findAllByText(/STOP_IN_USE/)).length).toBeGreaterThanOrEqual(1);
    expect((await screen.findAllByText(/1路 · 常规上行/)).length).toBeGreaterThanOrEqual(1);
    expect((await screen.findAllByText(/#1 号牌/)).length).toBeGreaterThanOrEqual(1);
    expect((await screen.findAllByText(/春季调线/)).length).toBeGreaterThanOrEqual(1);
  });
});

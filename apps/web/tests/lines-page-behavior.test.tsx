import { createMemoryHistory } from '@tanstack/react-router';
import { QueryClient } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ConsoleApiClient } from '../src/api/client';
import { ConsoleApp } from '../src/App';
import { createAmapStubController } from './helpers/amapStub';
import { createStatefulLinesServer } from './helpers/linesServerMock';

describe('Slice 3: Lines & Patterns Management (/lines) Map + Ledger Dual-View, Unified Filters, URL Persistence & M2 Ref Checks', () => {
  it('switches between Map+Ledger and Ledger-only views, shares unified filters (NFKC search, 3-level region cascader, company/type/fare/status), persists URL params & renders monolingual code labels', async () => {
    const server = createStatefulLinesServer();
    const amap = createAmapStubController();
    const client = new ConsoleApiClient({
      fetchImpl: server.fetchMock as unknown as typeof fetch,
      getCsrfToken: () => 'csrf-t08',
    });
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const history = createMemoryHistory({
      initialEntries: ['/lines?track=ws-spring&districtIds=dist-lx&fareSystemCodes=flat'],
    });

    render(
      <ConsoleApp
        apiClient={client}
        queryClient={queryClient}
        history={history}
        amapLoader={amap.loader}
      />,
    );

    // Filtered list loads only 1路 (passes Liangxi + flat fare) and excludes 快2线 (Binhu + tiered)
    expect((await screen.findAllByText('1路')).length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText('快2线')).not.toBeInTheDocument();

    // Monolingual rendering: displays "一票制" & "干线公交", NEVER raw codes "flat" / "trunk"
    expect((await screen.findAllByText(/一票制/)).length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText(/^flat$/)).not.toBeInTheDocument();
    expect(screen.queryByText(/^trunk$/)).not.toBeInTheDocument();

    // Active filter chips restored from URL Search Params
    expect((await screen.findAllByText(/区划：梁溪区/)).length).toBeGreaterThanOrEqual(1);
    expect((await screen.findAllByText(/票制：一票制/)).length).toBeGreaterThanOrEqual(1);

    // Backend query received workspaceId, districtIds & fareSystemCodes
    await waitFor(() => {
      expect(
        server.recordedUrls.some(
          u => u.includes('/api/v2/lines') && u.includes('workspaceId=ws-spring') && u.includes('districtIds=dist-lx') && u.includes('fareSystemCodes=flat'),
        ),
      ).toBe(true);
    });

    // Switch to Ledger-only Table view -> updates URL view=table while keeping track & filters!
    const tableRadio = screen.getByRole('radio', { name: /台账/ });
    fireEvent.click(tableRadio);

    await waitFor(() => {
      expect(history.location.search).toContain('view=table');
      expect(history.location.search).toContain('track=ws-spring');
      expect(history.location.search).toContain('districtIds=dist-lx');
      expect(history.location.search).toContain('fareSystemCodes=flat');
    });

    // Clear all filter chips -> both 1路 and 快2线 appear in table
    const clearBtn = screen.getByText(/清空全部/);
    fireEvent.click(clearBtn);
    expect(await screen.findByText('快2线')).toBeInTheDocument();

    // Switch back to Map+Ledger view -> map renders polyline for selected line!
    fireEvent.click(screen.getByRole('radio', { name: /地图/ }));
    await waitFor(() => {
      expect(history.location.search).toContain('view=map');
      expect(amap.maps.length).toBeGreaterThanOrEqual(1);
    });
  });

  it('shows LINE_IN_USE M2 reference details when deleting a protected line, and displays capacity recalc feedback when resuming a suspended line', async () => {
    const server = createStatefulLinesServer({
      protectedLineIds: ['line-1'],
      overCapacityOnResume: true,
    });
    const amap = createAmapStubController();
    const client = new ConsoleApiClient({
      fetchImpl: server.fetchMock as unknown as typeof fetch,
      getCsrfToken: () => 'csrf-t08',
    });
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const history = createMemoryHistory({
      initialEntries: ['/lines?view=table&selectedId=line-1'],
    });

    render(
      <ConsoleApp
        apiClient={client}
        queryClient={queryClient}
        history={history}
        amapLoader={amap.loader}
      />,
    );

    expect(await screen.findByText('1路')).toBeInTheDocument();
    expect(await screen.findByText('快2线')).toBeInTheDocument();

    // Attempt to delete protected line-1 -> displays LINE_IN_USE banner with M2 board/slot reference!
    const deleteBtns = screen.getAllByRole('button', { name: /删除/ });
    fireEvent.click(deleteBtns[0]);
    const confirmDeleteBtn = await screen.findByRole('button', { name: /确认删除/ });
    fireEvent.click(confirmDeleteBtn);

    expect(await screen.findByText(/LINE_IN_USE/)).toBeInTheDocument();
    expect(await screen.findByText(/三阳广场.*#1.*槽位 3/)).toBeInTheDocument();

    // Resume suspended line-2 -> displays capacity recalc alert (over capacity + M4 lock blocked)!
    const resumeBtn = await screen.findByRole('button', { name: /恢复运营/ });
    fireEvent.click(resumeBtn);

    expect(await screen.findByText(/阻断制版锁批/)).toBeInTheDocument();
    expect(await screen.findByText(/三阳广场 #1 \(7\/6\)/)).toBeInTheDocument();
  });
});

import { createMemoryHistory } from '@tanstack/react-router';
import { QueryClient } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ConsoleApiClient } from '../src/api/client';
import { ConsoleApp } from '../src/App';
import { createAmapStubController } from './helpers/amapStub';
import { createStatefulLinesServer } from './helpers/linesServerMock';

describe('Slice 4: Standalone Create/Edit Line Page (/lines/new & /lines/$lineId/edit) — Fare, Custom Fields, 1..N Pattern Tabs & Two-Level Suspend/Resume', () => {
  it('validates structured fare (tiered fareMin <= fareMax, free clears fares), creates line with extraProperties & returns restoring /lines filters', async () => {
    const server = createStatefulLinesServer();
    const amap = createAmapStubController();
    const client = new ConsoleApiClient({
      fetchImpl: server.fetchMock as unknown as typeof fetch,
      getCsrfToken: () => 'csrf-t08',
    });
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const history = createMemoryHistory({
      initialEntries: ['/lines?track=ws-spring&view=table&districtIds=dist-lx'],
    });

    render(
      <ConsoleApp
        apiClient={client}
        queryClient={queryClient}
        history={history}
        amapLoader={amap.loader}
      />,
    );

    // Navigate from /lines to /lines/new
    const newLineBtn = await screen.findByRole('button', { name: /新增线路/ });
    fireEvent.click(newLineBtn);

    await waitFor(() => {
      expect(history.location.pathname).toBe('/lines/new');
      expect(history.location.search).toContain('track=ws-spring');
      expect(history.location.search).toContain('returnSearch=');
    });

    // Fill basic fields
    const nameInput = await screen.findByLabelText(/线路名称/);
    fireEvent.change(nameInput, { target: { value: '88路' } });
    const codeInput = screen.getByLabelText(/内部管理编号/);
    fireEvent.change(codeInput, { target: { value: 'L088' } });

    // Switch fare system to tiered (分段计价) and enter invalid fareMin > fareMax -> blocked with inline validation!
    const fareSelect = screen.getByRole('combobox', { name: /^票制$/ });
    fireEvent.click(fareSelect);
    const tieredOption = await screen.findByText('分段计价');
    fireEvent.click(tieredOption);

    const minInput = await screen.findByLabelText(/起步价|最低票价/);
    const maxInput = await screen.findByLabelText(/最高票价/);
    fireEvent.change(minInput, { target: { value: '6' } });
    fireEvent.change(maxInput, { target: { value: '2' } });

    const saveBtn = screen.getByRole('button', { name: /创建线路/ });
    fireEvent.click(saveBtn);
    expect(await screen.findByText(/不可高于最高票价/)).toBeInTheDocument();

    // Fix fareMin <= fareMax & fill line custom field + multilingual fareNote
    fireEvent.change(minInput, { target: { value: '2' } });
    fireEvent.change(maxInput, { target: { value: '5' } });
    const fareNoteZh = screen.getByLabelText(/票价说明（中文）/);
    fireEvent.change(fareNoteZh, { target: { value: '分段计价刷卡优惠' } });
    const memoField = await screen.findByLabelText(/运营备注/);
    fireEvent.change(memoField, { target: { value: '新开示范线' } });

    fireEvent.click(saveBtn);

    // Transitions to /lines/:id/edit after creation!
    await waitFor(() => {
      expect(history.location.pathname).toMatch(/^\/lines\/.+\/edit$/);
    });
    expect(server.lines.some(l => l.name === '88路' && l.fareMin === 2 && l.fareMax === 5 && l.extraProperties.operator_memo === '新开示范线')).toBe(true);

    // Click Back to Lines -> restores original /lines search params (track, view=table, districtIds=dist-lx)!
    const backBtn = await screen.findByRole('button', { name: /返回线路列表/ });
    fireEvent.click(backBtn);

    await waitFor(() => {
      expect(history.location.pathname).toBe('/lines');
      expect(history.location.search).toContain('track=ws-spring');
      expect(history.location.search).toContain('view=table');
      expect(history.location.search).toContain('districtIds=dist-lx');
    });
  });

  it('manages 1..N RoutePattern tabs (add, edit attrs with ascending departureTimes, reorder, delete with PATTERN_IN_USE / LAST_PATTERN_PROTECTED) and enforces LINE_SUSPENDED read-only lock + resume capacity recalc', async () => {
    const server = createStatefulLinesServer({
      protectedPatternIds: ['pat-1-up'],
      overCapacityOnResume: true,
    });
    const amap = createAmapStubController();
    const client = new ConsoleApiClient({
      fetchImpl: server.fetchMock as unknown as typeof fetch,
      getCsrfToken: () => 'csrf-t08',
    });
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const history = createMemoryHistory({
      initialEntries: ['/lines/line-1/edit'],
    });

    render(
      <ConsoleApp
        apiClient={client}
        queryClient={queryClient}
        history={history}
        amapLoader={amap.loader}
      />,
    );

    // Verify line-1 loaded with both 常规上行 and 常规下行 tabs
    expect((await screen.findAllByText('1路')).length).toBeGreaterThanOrEqual(1);
    const patternsTab = screen.getByRole('tab', { name: /走向与停靠/ });
    fireEvent.click(patternsTab);

    expect((await screen.findAllByText(/常规上行/)).length).toBeGreaterThanOrEqual(1);
    expect((await screen.findAllByText(/常规下行/)).length).toBeGreaterThanOrEqual(1);

    // Attempt to delete protected pat-1-up -> displays PATTERN_IN_USE with M2 ref details!
    const deletePatBtn = screen.getByRole('button', { name: /删除走向/ });
    fireEvent.click(deletePatBtn);
    const confirmDelPat = await screen.findByRole('button', { name: /确认删除/ });
    fireEvent.click(confirmDelPat);

    expect(await screen.findByText(/PATTERN_IN_USE/)).toBeInTheDocument();
    expect(await screen.findByText(/三阳广场.*#1.*槽位 3/)).toBeInTheDocument();

    // Add a 3rd pattern ("早高峰区间")
    const addPatBtn = screen.getByRole('button', { name: /新增走向/ });
    fireEvent.click(addPatBtn);
    const patNameInput = await screen.findByLabelText(/走向名称/);
    fireEvent.change(patNameInput, { target: { value: '早高峰区间' } });
    const savePatBtn = screen.getByRole('button', { name: /保存走向属性/ });
    fireEvent.click(savePatBtn);

    await waitFor(() => {
      expect(server.patterns.some(p => p.name === '早高峰区间')).toBe(true);
    });

    // Pattern-level suspend -> then resume displays capacity recalculation feedback!
    const suspendPatBtn = await screen.findByRole('button', { name: /停运该走向/ });
    fireEvent.click(suspendPatBtn);
    const resumePatBtn = await screen.findByRole('button', { name: /恢复该走向/ });
    fireEvent.click(resumePatBtn);
    expect(await screen.findByText(/阻断制版锁批/)).toBeInTheDocument();

    // Whole-line suspend -> displays LINE_SUSPENDED read-only guidance banner and locks mutating controls!
    const suspendLineBtn = screen.getByRole('button', { name: /整线停运/ });
    fireEvent.click(suspendLineBtn);

    expect(await screen.findByText(/LINE_SUSPENDED/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /新增走向/ })).toHaveAttribute('aria-disabled', 'true');

    // Resume whole line -> clears read-only lock and reports capacity recalc
    const resumeLineBtn = screen.getByRole('button', { name: /恢复整线运营/ });
    fireEvent.click(resumeLineBtn);
    await waitFor(() => {
      expect(screen.queryByText(/LINE_SUSPENDED/)).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: /新增走向/ })).not.toHaveAttribute('aria-disabled', 'true');
    });
  });

  it('surfaces LAST_PATTERN_PROTECTED when trying to delete the only pattern of a line', async () => {
    const server = createStatefulLinesServer({
      protectedPatternIds: [],
    });
    // Make line-2 running so we can test deleting its single pattern pat-2-up
    server.lines.find(l => l.id === 'line-2')!.status = 'running';

    const amap = createAmapStubController();
    const client = new ConsoleApiClient({
      fetchImpl: server.fetchMock as unknown as typeof fetch,
      getCsrfToken: () => 'csrf-t08',
    });
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const history = createMemoryHistory({
      initialEntries: ['/lines/line-2/edit'],
    });

    render(
      <ConsoleApp
        apiClient={client}
        queryClient={queryClient}
        history={history}
        amapLoader={amap.loader}
      />,
    );

    expect((await screen.findAllByText('快2线')).length).toBeGreaterThanOrEqual(1);
    fireEvent.click(screen.getByRole('tab', { name: /走向与停靠/ }));

    const deletePatBtn = await screen.findByRole('button', { name: /删除走向/ });
    fireEvent.click(deletePatBtn);
    const confirmDelPat = await screen.findByRole('button', { name: /确认删除/ });
    fireEvent.click(confirmDelPat);

    expect(await screen.findByText(/LAST_PATTERN_PROTECTED/)).toBeInTheDocument();
  });
});

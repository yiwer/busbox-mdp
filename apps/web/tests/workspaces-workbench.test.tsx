import { createMemoryHistory } from '@tanstack/react-router';
import { QueryClient } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { ConsoleApiClient } from '../src/api/client';
import { ConsoleApp } from '../src/App';
import { createStatefulWorkspacesServer } from './helpers/workspacesServerMock';

describe('Slice 3: Change Workspace Workbench (/workspaces) — Timeline, 7-Atom Diff, 3 Resolvers, Step-Up Publish, Discard, Reschedule & Read-Only Terminals', () => {
  it('renders Live + active workspaces sorted by (effectiveDate, sortOrder, id) with same-day badges, 7-atom diff, auto-merged, invariants, candidate regions without production reads', async () => {
    const srv = createStatefulWorkspacesServer({
      initialAcr: 'aal1',
      includeBoardConflict: true,
      includeInvariants: true,
    });
    const client = new ConsoleApiClient({
      fetchImpl: srv.fetchMock as unknown as typeof fetch,
      getCsrfToken: () => 'csrf-t09',
    });
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const history = createMemoryHistory({ initialEntries: ['/workspaces'] });

    render(<ConsoleApp apiClient={client} queryClient={queryClient} history={history} />);

    // Timeline renders Live, active sorted queue (#1 ws-1 before #2 ws-2 on same day 2026-09-01), and read-only terminal archives
    expect(
      await screen.findByRole('heading', { level: 2, name: /9月1日第一批：主干线秋季调线/ }),
    ).toBeInTheDocument();
    expect(screen.getAllByText(/9月1日第二批：园区支线微调/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/同日第 1\/2 目标/)).toBeInTheDocument();
    expect(screen.getByText(/同日第 2\/2 目标/)).toBeInTheDocument();
    expect(screen.getByText(/8月暑期既有已发布方案/)).toBeInTheDocument();
    expect(screen.getByText(/已取消临时演练方案/)).toBeInTheDocument();

    // Auto-merged items indicator, cross-entity invariants, and candidate new street visible in detail panel
    expect(await screen.findByText(/已自动三方无损合入 1 项/)).toBeInTheDocument();
    expect(screen.getByText(/新湖街道/)).toBeInTheDocument();
    expect(screen.getByText(/合并导致意外跨牌重复/)).toBeInTheDocument();

    expect(screen.queryByRole('tab', {name:/视觉影响牌面/})).not.toBeInTheDocument();
    expect(JSON.stringify(srv.fetchMock.mock.calls)).not.toMatch(/impact-boards|shelves|templates|production\/queue/);
  });

  it.each([false, true])('publishes the resolved queue head at AAL1 unless the server challenges (challenge=%s)', async requireStepUp => {
    const user = userEvent.setup();
    const srv = createStatefulWorkspacesServer({ initialAcr: 'aal1', requireStepUp });
    const client = new ConsoleApiClient({
      fetchImpl: srv.fetchMock as unknown as typeof fetch,
      getCsrfToken: () => 'csrf-t09',
    });
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const history = createMemoryHistory({ initialEntries: ['/workspaces'] });

    render(<ConsoleApp apiClient={client} queryClient={queryClient} history={history} />);

    // First verify non-head workspace (#2 ws-2) shows WORKSPACE_ORDER_BLOCKED guidance
    await screen.findByRole('heading', { level: 2, name: /9月1日第一批：主干线秋季调线/ });
    const ws2Item = screen.getByRole('button', { name: /9月1日第二批：园区支线微调/ });
    await user.click(ws2Item);
    expect(await screen.findByText(/WORKSPACE_ORDER_BLOCKED/)).toBeInTheDocument();

    // Jump back to queue-head workspace (#1 ws-1) via the guidance button
    await user.click(screen.getByRole('button', { name: /定位队首工作空间/ }));
    await waitFor(() => expect(screen.getByText(/digest-ws-1-r3-c2/)).toBeInTheDocument());

    // Open Conflicts tab and resolve both conflicts
    await user.click(screen.getByRole('tab', { name: /冲突裁决/ }));
    expect(await screen.findByText('秋季新候车亭改造')).toBeInTheDocument();

    // 1. Resolve scalar conflict via Keep Ours
    await user.click(screen.getByRole('button', { name: /保留本空间/ }));
    await waitFor(() => expect(srv.getResolveCalls().length).toBe(1));

    // 2. Open pattern_stops 3-way visual merge dialog and commit overlay
    await user.click(await screen.findByRole('button', { name: /打开站序三方合并器/ }));
    await user.click(await screen.findByRole('button', { name: /确认提交合并站序/ }));
    await waitFor(() => expect(srv.getResolveCalls().length).toBe(2));

    // Digest refreshed and 0 conflicts remaining
    await waitFor(() => expect(screen.getByText(/digest-ws-1-r5-c0/)).toBeInTheDocument());

    // AAL1 alone must never open a step-up flow.
    await user.click(screen.getByRole('button', { name: /队首发布生效/ }));
    const confirmPubBtn = await screen.findByRole('button', { name: /确认原子发布至 Live/ });
    expect(screen.queryByRole('button', { name: /前往完成 aal2 阶梯认证/ })).not.toBeInTheDocument();
    expect(srv.getStepUpCalls()).toHaveLength(0);
    await waitFor(() => expect(confirmPubBtn).toBeEnabled());
    await user.click(confirmPubBtn);
    if (requireStepUp) {
      await user.click(await screen.findByRole('button', { name: /前往完成 aal2 阶梯认证/ }));
      expect(await screen.findByRole('link', { name: /打开认证中心完成 MFA/ })).toBeInTheDocument();
      srv.setAcr('aal2');
      await user.click(screen.getByRole('button', { name: /已完成验证，重新检测会话/ }));
      await waitFor(() => expect(screen.queryByText(/服务端要求额外验证后再发布/)).not.toBeInTheDocument());
      expect(srv.getPublishCalls()).toHaveLength(1);
      await user.click(confirmPubBtn);
    }
    expect(await screen.findByText(/已原子合并发布至 Live 正式库/)).toBeInTheDocument();
    expect(srv.getPublishCalls()).toHaveLength(requireStepUp ? 2 : 1);
    expect(srv.getStepUpCalls()).toHaveLength(requireStepUp ? 1 : 0);
    expect(screen.getAllByText(/新湖街道/).length).toBeGreaterThanOrEqual(1);

    // Close publish receipt dialog -> ws-1 is now strictly read-only published terminal
    await user.click(screen.getByRole('button', { name: /完成并关闭/ }));
    expect(await screen.findByText(/已发布只读终态/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /队首发布生效/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /废弃空间/ })).not.toBeInTheDocument();
  });

  it('returns to sign-in on a plain session expiry without requesting step-up or replaying the discard', async () => {
    const user = userEvent.setup();
    const srv = createStatefulWorkspacesServer({ initialAcr: 'aal1' });
    let discarded = 0;
    const client = new ConsoleApiClient({
      fetchImpl: async (input, init) => {
        const path = new URL(String(input), 'http://localhost').pathname;
        if (path.endsWith('/discard') && init?.method === 'POST') discarded++;
        if (discarded && (path.endsWith('/discard') || path === '/auth/me')) {
          return Response.json({ code: 'SESSION_EXPIRED', message: 'Please log in' }, { status: 401 });
        }
        return srv.fetchMock(input, init);
      },
    });
    const history = createMemoryHistory({ initialEntries: ['/workspaces?selectedId=ws-2'] });
    render(<ConsoleApp apiClient={client} queryClient={new QueryClient()} history={history} />);
    await user.click(await screen.findByRole('button', { name: /废弃空间/ }));
    await screen.findByText(/受影响 M4 待制版意图/);
    await user.click(screen.getByRole('button', { name: /确认废弃该工作空间/ }));
    expect(await screen.findByRole('link', { name: /前往组织单点登录/ })).toBeInTheDocument();
    expect(discarded).toBe(1);
    expect(srv.getStepUpCalls()).toHaveLength(0);
  });

  it('runs same-day reorder/reschedule preview & chainRev CAS commit, discard preview & confirm, and verifies terminal published/discarded workspaces are strictly read-only', async () => {
    const user = userEvent.setup();
    const srv = createStatefulWorkspacesServer({ initialAcr: 'aal1' });
    const client = new ConsoleApiClient({
      fetchImpl: srv.fetchMock as unknown as typeof fetch,
      getCsrfToken: () => 'csrf-t09',
    });
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const history = createMemoryHistory({ initialEntries: ['/workspaces'] });

    render(<ConsoleApp apiClient={client} queryClient={queryClient} history={history} />);

    // Select ws-2 (active, same-day #2) -> open Reorder / Reschedule modal
    await screen.findByRole('heading', { level: 2, name: /9月1日第一批：主干线秋季调线/ });
    await user.click(screen.getByRole('button', { name: /9月1日第二批：园区支线微调/ }));
    expect(
      await screen.findByRole('heading', { level: 2, name: /9月1日第二批：园区支线微调/ }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /调序 \/ 移期/ }));
    const dateInput = await screen.findByLabelText(/目标生效日期/);
    await user.clear(dateInput);
    await user.type(dateInput, '2026-09-20');
    await user.click(screen.getByRole('button', { name: /预演重排影响/ }));

    // Preview displays before/after queue order & prebuilt board drift
    expect(await screen.findByText(/board-101/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /确认提交调序移期/ }));
    await waitFor(() => expect(srv.getRescheduleCalls().length).toBe(1));
    expect(srv.getRescheduleCalls()[0].body).toMatchObject({
      effectiveDate: '2026-09-20',
      expectedChainRev: 4,
    });

    // Now test Discard Preview & Confirm on ws-2
    await user.click(screen.getByRole('button', { name: /废弃空间/ }));
    expect(await screen.findByText(/受影响 M4 待制版意图/)).toBeInTheDocument();
    const reasonInput = screen.getByLabelText(/废弃原因/);
    await user.type(reasonInput, '线路优化合并至下期');
    await user.click(screen.getByRole('button', { name: /确认废弃该工作空间/ }));
    await waitFor(() => expect(srv.getDiscardCalls().length).toBe(1));
    expect(srv.getStepUpCalls()).toHaveLength(0);
    expect(await screen.findByText(/已废弃只读终态/)).toBeInTheDocument();

    // Terminal published workspace is strictly read-only (zero mutation buttons)
    await user.click(screen.getByRole('button', { name: /8月暑期既有已发布方案/ }));
    expect(await screen.findByText(/已发布只读终态/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /队首发布生效/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /调序 \/ 移期/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /废弃空间/ })).not.toBeInTheDocument();
  });
});

it('opens the requested second workspace on refresh, not the queue head', async () => {
  const srv = createStatefulWorkspacesServer();
  const history = createMemoryHistory({ initialEntries: ['/workspaces?track=ws-2'] });
  const client = new ConsoleApiClient({ fetchImpl: srv.fetchMock as typeof fetch });
  render(<ConsoleApp apiClient={client} history={history} />);
  expect(await screen.findByRole('heading', {level:2, name:/9月1日第二批/})).toBeInTheDocument();
  const urls = srv.fetchMock.mock.calls.map(([url])=>String(url));
  expect(urls.some(u=>u.includes('/workspaces/ws-1'))).toBe(false);
  expect(urls.some(u=>u.includes('impact-boards'))).toBe(false);
});

import { expect, it } from 'vitest';
import { ConsoleApiClient, masterFetch } from '../src/api/client';

it('pins Live and draft reads and writes to one network revision, retaining CAS and CSRF', async () => {
  const messages: string[] = [];
  const request = masterFetch(async (input, init) => {
    messages.push(String(input));
    if (input === '/api/v2/master/binding') return Response.json({ data: { bindingRevision: 7 } });
    const headers = new Headers(init?.headers);
    expect(headers.get('X-BB-Binding-Revision')).toBe('7');
    if (init?.method === 'PATCH') {
      expect(headers.get('X-BB-CSRF')).toBe('csrf');
      expect(init.body).toBe('{"baseRev":4}');
      return new Response(null, { status: 403 });
    }
    return Response.json({});
  });
  await Promise.all([request('/api/v2/stops'), request('/api/v2/workspaces/W1/merge-preview')]);
  const reply = await request('/api/v2/stops/S?workspaceId=W1', {
    method: 'PATCH', headers: { 'X-BB-CSRF': 'csrf' }, body: '{"baseRev":4}',
  });
  expect(reply.status).toBe(403);
  expect(messages.length).toBe(4);
});

it('sends handover only for the selected import, keeping the workspace and file digest', async () => {
  const requests: Record<string, unknown>[] = [];
  const api = new ConsoleApiClient({
    getCsrfToken: () => 'csrf',
    fetchImpl: masterFetch(async (url, init) => {
      if (url === '/api/v2/master/binding') return Response.json({ data: { bindingRevision: 5 } });
      expect(new Headers(init?.headers).get('X-BB-Binding-Revision')).toBe('5');
      const body = JSON.parse(String(init?.body));
      requests.push(body);
      return Response.json({ data: body, meta: {} });
    }),
  });
  const handover = { effectiveDate: '2027-01-01', maintainer: '运营组' };
  const plan = {
    dataset: 'stops', previewId: 'preview', importDigest: 'a'.repeat(64),
    fileSha256: 'b'.repeat(64), baseRev: 2, track: { kind: 'workspace', workspaceId: 'w2' },
  } as const;
  const first = await api.commitDataImport({ ...plan, handover }, 'first');
  expect(first.data.handover).toEqual(handover);
  await api.commitDataImport({ ...plan, previewId: 'second' }, 'second');
  expect(requests[0]).toMatchObject({ ...plan, handover });
  expect(requests[1]).not.toHaveProperty('handover');
});

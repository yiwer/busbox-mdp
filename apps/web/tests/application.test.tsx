import { buildAllToolsetProfiles } from '../src/api/m8Types';
import { createStatefulStopsServer } from './helpers/stopsServerMock';
import { createStatefulLinesServer } from './helpers/linesServerMock';
import { createAmapStubController } from './helpers/amapStub';
import { AUTH_ME_QUERY_KEY } from '../src/state/queryKeys';
import { createMemoryHistory } from '@tanstack/react-router';
import { QueryClient } from '@tanstack/react-query';
import { render, screen, waitFor, fireEvent, act } from '@testing-library/react';
import { it, expect } from 'vitest';
import { ConsoleApp } from '../src/App';
import { ConsoleApiClient } from '../src/api/client';
import { parseRootSearch } from '../src/router/searchParams';

it('defaults only a missing track to live', () => {
  expect(parseRootSearch({}).track).toBe('live');
  expect(parseRootSearch({track:'W2'}).track).toBe('W2');
  expect(parseRootSearch({workspace_id:'W2'}).track).toBe('W2');
  expect(parseRootSearch({workspaceId:'W2',track:'W2'}).track).toBe('W2');
  expect(()=>parseRootSearch({track:'live',workspaceId:'W2'})).toThrow();
  expect(()=>parseRootSearch({workspaceId:'W2',workspace_id:'W1'})).toThrow();
  for (const track of ['', '  ', ['W2', 'live'], null, false]) expect(() => parseRootSearch({track})).toThrow();
});

function open(url:string, fetchImpl: typeof fetch) {
  const history = createMemoryHistory({initialEntries:[url]});
  const qc = new QueryClient({defaultOptions:{queries:{retry:false}}});
  const client = new ConsoleApiClient({fetchImpl});
  const view = render(<ConsoleApp history={history} queryClient={qc} apiClient={client} amapLoader={createAmapStubController().loader} />);
  return {history,qc,unmount:view.unmount};
}
it.each(['live','W2','W3'])('opens and reloads the original stop track %s without signage reads', async track=>{
  const server = createStatefulStopsServer();
  const requests:string[]=[];
  const fetchImpl:typeof fetch = (input,init)=>{
    requests.push(String(input));
    return server.fetchMock(input,init);
  };
  const first = open('/stops/stop-001/edit?'+(track==='W3'?'workspace_id=':'track=')+track, fetchImpl);
  await screen.findByLabelText('经度');
  first.unmount();
  const next = open(first.history.location.href, fetchImpl);
  await screen.findByLabelText('经度');
  const calls = requests.map(url=>new URL(url,'https://local')).filter(url=>url.pathname==='/api/v2/stops/stop-001');
  expect(calls.length).toBeGreaterThanOrEqual(2);
  for (const call of calls) expect(call.searchParams.get('workspaceId')).toBe(track==='live'?null:track);
  expect(requests.join(' ')).not.toMatch(/layout|shelves|templates|production|batches|impact-boards/);
  const key = ['tenant','tenant-stops-1','track',track,'marker'];
  next.qc.setQueryData(key, 1);
  await act(async()=>{next.qc.setQueryData(AUTH_ME_QUERY_KEY, (old:object|undefined)=>({...old,tenantId:'second'}));});
  await waitFor(()=>expect(next.qc.getQueryData(key)).toBeUndefined());
});
it('moves from lines to the workspace without losing the selected track',async()=>{
  const server=createStatefulLinesServer();
  const {history}=open('/lines?track=W2&lang=en-US',server.fetchMock as typeof fetch);
  fireEvent.click((await screen.findAllByText('Workspaces'))[0]!);
  await waitFor(()=>expect(history.location.pathname).toBe('/workspaces'));
  expect(history.location.search).toContain('track=W2');
  expect(history.location.search).toContain('lang=en-US');
});

it('resolves a single locator after login without submitting a mutation',async()=>{
  const srv=createStatefulStopsServer();
  const key='00000000-0000-7000-8000-000000000007';
  const requests:string[]=[];
  const {history}=open('/overview?transitLocation='+key,async(input,init)=>{
    const path=new URL(String(input),'https://local').pathname;
    if(path==='/api/v2/transit/location'){
      const v=JSON.parse(String(init?.body));
      requests.push(v.op);
      return Response.json({data:{locationId:key,location:{origin:'signage',stopId:key,track:key}}});
    }
    return srv.fetchMock(input,init);
  });
  await waitFor(()=>expect(history.location.pathname).toBe('/stops/'+key+'/edit'));
  expect(new URLSearchParams(history.location.search).get('track')).toBe(key);
  expect(new URLSearchParams(history.location.search).get('returnSearch')).toBe('handoff:'+key);
  expect(requests).toEqual(['resolve']);
});
it('rejects query success flags and return URLs without resolving',async()=>{
  const srv=createStatefulStopsServer();
  const {history}=open('/overview?transitLocation=00000000-0000-7000-8000-000000000007&success=1&returnUrl=https://example.invalid',srv.fetchMock);
  await screen.findByText(/原定位已过期/);
  expect(history.location.pathname).toBe('/overview');
});

it('narrows the assistant catalog to this application',()=>{
  const ops=buildAllToolsetProfiles(['busbox.stop.read','busbox.line.read','busbox.sign.read','busbox.production.read'],'zh-CN').flatMap(p=>p.activeTools);
  expect(ops).toContain('m1_stop');
  expect(ops).not.toContain('m2_board_placement');
});

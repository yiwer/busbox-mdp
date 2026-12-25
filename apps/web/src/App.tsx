import { useMemo } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider, type RouterHistory } from '@tanstack/react-router';
import './components/console.css';
import { ApiClientContext } from './api/ApiContext';
import { defaultApiClient, type ConsoleApiClient } from './api/client';
import type { AmapSdkLoader } from './map/amapAdapter';
import { MapAdapterContext } from './map/MapContext';
import { createConsoleRouter } from './router/router';

export function createDefaultQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        refetchOnWindowFocus: false,
      },
    },
  });
}

export function ConsoleApp({
  apiClient,
  queryClient,
  history,
  amapLoader,
}: {
  apiClient?: ConsoleApiClient;
  queryClient?: QueryClient;
  history?: RouterHistory;
  amapLoader?: AmapSdkLoader;
} = {}) {
  const client = apiClient ?? defaultApiClient;
  const qc = useMemo(() => queryClient ?? createDefaultQueryClient(), [queryClient]);
  const router = useMemo(() => createConsoleRouter(history), [history]);

  return (
    <ApiClientContext.Provider value={client}>
        <MapAdapterContext.Provider value={amapLoader ?? null}>
          <QueryClientProvider client={qc}>
            <RouterProvider router={router} />
          </QueryClientProvider>
        </MapAdapterContext.Provider>
    </ApiClientContext.Provider>
  );
}

export default ConsoleApp;

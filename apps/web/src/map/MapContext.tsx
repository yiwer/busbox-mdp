import { createContext, useContext, useMemo } from 'react';
import { useApiClient } from '../api/ApiContext';
import { createBrowserAmapLoader, type AmapSdkLoader } from './amapAdapter';

export const MapAdapterContext = createContext<AmapSdkLoader | null>(null);

export function useAmapSdkLoader(): AmapSdkLoader {
  const injected = useContext(MapAdapterContext);
  const api = useApiClient();
  return useMemo(() => injected ?? createBrowserAmapLoader(api), [injected, api]);
}

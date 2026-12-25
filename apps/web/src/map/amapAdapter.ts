import type { ConsoleApiClient } from '../api/client';
import type { MapPoint } from '../domain/stopMapGeometry';

export interface AmapLngLat {
  getLng(): number;
  getLat(): number;
}

export interface AmapPixel {
  getX(): number;
  getY(): number;
}

export interface AmapBounds {
  getSouthWest(): AmapLngLat;
  getNorthEast(): AmapLngLat;
}

export interface AmapMapInstance {
  on(event: string, handler: (evt?: unknown) => void): void;
  off?(event: string, handler: (evt?: unknown) => void): void;
  getZoom(): number;
  getCenter(): AmapLngLat | null;
  getBounds(): AmapBounds | null;
  setZoomAndCenter(zoom: number, center: [number, number]): void;
  setCenter(center: [number, number]): void;
  setBounds?(bounds: AmapBounds, immediately?: boolean): void;
  setMapStyle(style: string): void;
  setDefaultCursor(cursor: string): void;
  lngLatToContainer(coord: [number, number]): AmapPixel;
  containerToLngLat?(pixel: AmapPixel): AmapLngLat;
  add(overlays: unknown | unknown[]): void;
  remove?(overlays: unknown | unknown[]): void;
  setFitView?(overlays?: unknown[], immediately?: boolean, avoid?: number[], maxZoom?: number): void;
  resize?(): void;
  destroy(): void;
}

export interface AmapMassMarksInstance {
  on(event: string, handler: (evt: { data?: MapPoint; originEvent?: unknown; originalEvent?: unknown }) => void): void;
  setData(data: MapPoint[]): void;
  setStyle?(styles: unknown[]): void;
  setMap(map: AmapMapInstance | null): void;
}

export interface AmapTextInstance {
  on(event: string, handler: (evt?: unknown) => void): void;
  setText(text: string): void;
  setPosition(pos: [number, number]): void;
  setStyle?(style: Record<string, string | number | undefined>): void;
  setAnchor?(anchor: string): void;
  setOffset?(offset: AmapPixel): void;
  setzIndex?(zIndex: number): void;
  show(): void;
  hide(): void;
  setMap(map: AmapMapInstance | null): void;
}

export interface AmapMarkerInstance {
  on(event: string, handler: (evt?: unknown) => void): void;
  getPosition(): AmapLngLat | null;
  setPosition?(pos: [number, number]): void;
  setContent?(content: string): void;
  setzIndex?(zIndex: number): void;
  setAnchor?(anchor: string): void;
  setOffset?(offset: AmapPixel): void;
  show?(): void;
  hide?(): void;
  setMap(map: AmapMapInstance | null): void;
}

export interface AmapPolylineInstance {
  on?(event: string, handler: (evt?: unknown) => void): void;
  setPath(path: Array<[number, number]>): void;
  setOptions?(options: Record<string, unknown>): void;
  setMap(map: AmapMapInstance | null): void;
}

export interface AmapSdk {
  Map: new (host: HTMLElement, options: Record<string, unknown>) => AmapMapInstance;
  MassMarks: new (data: MapPoint[], options: Record<string, unknown>) => AmapMassMarksInstance;
  Text: new (options: Record<string, unknown>) => AmapTextInstance;
  Marker: new (options: Record<string, unknown>) => AmapMarkerInstance;
  Polyline?: new (options: Record<string, unknown>) => AmapPolylineInstance;
  Pixel: new (x: number, y: number) => AmapPixel;
  Size: new (width: number, height: number) => unknown;
  Bounds?: new (sw: [number, number], ne: [number, number]) => AmapBounds;
}

export type AmapSdkLoader = () => Promise<AmapSdk | null>;

declare global {
  interface Window {
    _AMapSecurityConfig?: { securityJsCode: string };
    AMap?: AmapSdk;
  }
}

export function streetBasemapOptions(theme: 'light' | 'dark') {
  return {
    viewMode: '2D' as const,
    resizeEnable: true,
    mapStyle: theme === 'dark' ? 'amap://styles/dark' : 'amap://styles/normal',
  };
}

let cachedSdkPromise: Promise<AmapSdk | null> | null = null;

export function resetCachedAmapSdk(): void {
  cachedSdkPromise = null;
}

/**
 * Default browser loader fetching `/api/amap/config` (JS API public key & security code)
 * without ever embedding server-side geo keys or secrets in client code.
 */
export function createBrowserAmapLoader(apiClient: ConsoleApiClient): AmapSdkLoader {
  return async () => {
    if (typeof window === 'undefined') return null;
    if (window.AMap) return window.AMap;
    if (cachedSdkPromise) return cachedSdkPromise;

    cachedSdkPromise = apiClient
      .getAmapConfig()
      .then(cfg => {
        if (!cfg.jsApiKey) return null;
        if (cfg.securityJsCode) {
          window._AMapSecurityConfig = { securityJsCode: cfg.securityJsCode };
        }
        return new Promise<AmapSdk | null>(resolve => {
          const script = document.createElement('script');
          script.src = `https://webapi.amap.com/maps?v=1.4.15&key=${encodeURIComponent(cfg.jsApiKey)}`;
          script.async = true;
          const finish = (sdk: AmapSdk | null) => {
            clearTimeout(timer);
            script.onload = null;
            script.onerror = null;
            if (!sdk) script.remove();
            resolve(sdk);
          };
          const timer = setTimeout(() => finish(null), 12_000);
          script.onload = () => finish(window.AMap ?? null);
          script.onerror = () => finish(null);
          document.head.appendChild(script);
        });
      })
      .catch(() => null)
      .then(sdk => {
        if (!sdk) {
          cachedSdkPromise = null;
        }
        return sdk;
      });

    return cachedSdkPromise;
  };
}

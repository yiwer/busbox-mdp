import type {
  AmapBounds,
  AmapLngLat,
  AmapMapInstance,
  AmapMarkerInstance,
  AmapMassMarksInstance,
  AmapPixel,
  AmapPolylineInstance,
  AmapSdk,
  AmapSdkLoader,
  AmapTextInstance,
} from '../../src/map/amapAdapter';
import type { MapPoint } from '../../src/domain/stopMapGeometry';

export interface StubPolylineRecord {
  options: Record<string, unknown>;
  path: Array<[number, number]>;
  removed: boolean;
  setPathCalls: number;
  setOptionsCalls: number;
  handlers: Map<string, Array<(evt?: unknown) => void>>;
  trigger(event: string, evt?: unknown): void;
}

export interface StubMarkerRecord {
  options: Record<string, unknown>;
  position: [number, number];
  draggable: boolean;
  content: string;
  visible: boolean;
  zIndex: number;
  removed: boolean;
  setContentCalls: number;
  handlers: Map<string, Array<(evt?: unknown) => void>>;
  trigger(event: string, evt?: unknown): void;
  moveAndDragEnd(lng: number, lat: number): void;
}

export interface StubTextRecord {
  text: string;
  position: [number, number];
  style: Record<string, unknown>;
  visible: boolean;
  removed: boolean;
  handlers: Map<string, Array<(evt?: unknown) => void>>;
  trigger(event: string, evt?: unknown): void;
}

export interface StubMassMarksRecord {
  data: MapPoint[];
  styles: unknown[];
  removed: boolean;
  setDataCalls: number;
  handlers: Map<string, Array<(evt: { data?: MapPoint }) => void>>;
  triggerClick(point: MapPoint): void;
}

export interface StubMapRecord {
  zoom: number;
  center: [number, number];
  mapStyle: string;
  defaultCursor: string;
  destroyed: boolean;
  boundsSpan: { lngHalf: number; latHalf: number };
  handlers: Map<string, Array<(evt?: unknown) => void>>;
  massMarks: StubMassMarksRecord[];
  texts: StubTextRecord[];
  markers: StubMarkerRecord[];
  polylines: StubPolylineRecord[];
  polylineConstructCount: number;
  polylineSetPathCount: number;
  markerConstructCount: number;
  markerSetContentCount: number;
  fitViewCount: number;
  emit(event: string, evt?: unknown): void;
  simulateClick(lng: number, lat: number): void;
  simulateCameraMove(center: [number, number], zoom: number): void;
  activeMassMarks(): StubMassMarksRecord[];
  activeTexts(): StubTextRecord[];
  activeMarkers(): StubMarkerRecord[];
  activePolylines(): StubPolylineRecord[];
}

export interface AmapStubController {
  loader: AmapSdkLoader;
  sdk: AmapSdk;
  maps: StubMapRecord[];
  latestMap(): StubMapRecord;
  setNextLoadFails(shouldFail: boolean): void;
  loadCallCount(): number;
}

function makeLngLat(lng: number, lat: number): AmapLngLat {
  return { getLng: () => lng, getLat: () => lat };
}

function makePixel(x: number, y: number): AmapPixel {
  return { getX: () => x, getY: () => y };
}

function spanForZoom(zoom: number): { lngHalf: number; latHalf: number } {
  const scale = Math.pow(2, 14 - zoom);
  return {
    lngHalf: 0.02 * scale,
    latHalf: 0.015 * scale,
  };
}

/**
 * Minimal external Amap JS SDK 1.4.15 2D container stub for headless Vitest behavior tests.
 */
export function createAmapStubController(options?: {
  initialFailCount?: number;
  autoComplete?: boolean;
}): AmapStubController {
  let failRemaining = options?.initialFailCount ?? 0;
  let loadCalls = 0;
  const autoComplete = options?.autoComplete ?? true;
  const maps: StubMapRecord[] = [];
  let currentMap: StubMapRecord | null = null;

  class StubPixel implements AmapPixel {
    private readonly x: number;
    private readonly y: number;
    constructor(x: number, y: number) {
      this.x = x;
      this.y = y;
    }
    getX() {
      return this.x;
    }
    getY() {
      return this.y;
    }
  }

  class StubSize {
    readonly width: number;
    readonly height: number;
    constructor(width: number, height: number) {
      this.width = width;
      this.height = height;
    }
  }

  class StubBounds implements AmapBounds {
    private readonly sw: [number, number];
    private readonly ne: [number, number];
    constructor(sw: [number, number], ne: [number, number]) {
      this.sw = sw;
      this.ne = ne;
    }
    getSouthWest() {
      return makeLngLat(this.sw[0], this.sw[1]);
    }
    getNorthEast() {
      return makeLngLat(this.ne[0], this.ne[1]);
    }
  }

  class StubMassMarks implements AmapMassMarksInstance {
    readonly record: StubMassMarksRecord;
    constructor(data: MapPoint[], opts: Record<string, unknown>) {
      this.record = {
        data: [...data],
        styles: Array.isArray(opts.style) ? [...opts.style] : [],
        removed: false,
        setDataCalls: 0,
        handlers: new Map(),
        triggerClick: (point: MapPoint) => {
          for (const fn of this.record.handlers.get('click') ?? []) {
            fn({ data: point });
          }
        },
      };
    }
    on(event: string, handler: (evt: { data?: MapPoint }) => void) {
      const list = this.record.handlers.get(event) ?? [];
      list.push(handler);
      this.record.handlers.set(event, list);
    }
    setData(data: MapPoint[]) {
      this.record.data = [...data];
      this.record.setDataCalls += 1;
    }
    setStyle(styles: unknown[]) {
      this.record.styles = [...styles];
    }
    setMap(map: AmapMapInstance | null) {
      if (map === null) {
        this.record.removed = true;
      } else if (currentMap) {
        this.record.removed = false;
        if (!currentMap.massMarks.includes(this.record)) {
          currentMap.massMarks.push(this.record);
        }
      }
    }
  }

  class StubText implements AmapTextInstance {
    readonly record: StubTextRecord;
    constructor(opts: Record<string, unknown>) {
      const pos = Array.isArray(opts.position) ? (opts.position as [number, number]) : [0, 0];
      this.record = {
        text: typeof opts.text === 'string' ? opts.text : '',
        position: [pos[0], pos[1]],
        style: (opts.style as Record<string, unknown>) ?? {},
        visible: true,
        removed: false,
        handlers: new Map(),
        trigger: (event: string, evt?: unknown) => {
          for (const fn of this.record.handlers.get(event) ?? []) fn(evt);
        },
      };
    }
    on(event: string, handler: (evt?: unknown) => void) {
      const list = this.record.handlers.get(event) ?? [];
      list.push(handler);
      this.record.handlers.set(event, list);
    }
    setText(text: string) {
      this.record.text = text;
    }
    setPosition(pos: [number, number]) {
      this.record.position = [pos[0], pos[1]];
    }
    setStyle(style: Record<string, string | number | undefined>) {
      this.record.style = { ...style };
    }
    setAnchor() {}
    setOffset() {}
    setzIndex() {}
    show() {
      this.record.visible = true;
    }
    hide() {
      this.record.visible = false;
    }
    setMap(map: AmapMapInstance | null) {
      if (map === null) this.record.removed = true;
    }
  }

  class StubMarker implements AmapMarkerInstance {
    readonly record: StubMarkerRecord;
    constructor(opts: Record<string, unknown>) {
      const pos = Array.isArray(opts.position) ? (opts.position as [number, number]) : [0, 0];
      if (currentMap) {
        currentMap.markerConstructCount += 1;
      }
      this.record = {
        options: opts,
        position: [pos[0], pos[1]],
        draggable: Boolean(opts.draggable),
        content: typeof opts.content === 'string' ? opts.content : '',
        visible: true,
        zIndex: typeof opts.zIndex === 'number' ? opts.zIndex : 100,
        removed: false,
        setContentCalls: 0,
        handlers: new Map(),
        trigger: (event: string, evt?: unknown) => {
          for (const fn of this.record.handlers.get(event) ?? []) fn(evt);
        },
        moveAndDragEnd: (lng: number, lat: number) => {
          this.record.position = [lng, lat];
          for (const fn of this.record.handlers.get('dragend') ?? []) fn({});
        },
      };
    }
    on(event: string, handler: (evt?: unknown) => void) {
      const list = this.record.handlers.get(event) ?? [];
      list.push(handler);
      this.record.handlers.set(event, list);
    }
    getPosition() {
      return makeLngLat(this.record.position[0], this.record.position[1]);
    }
    setPosition(pos: [number, number]) {
      this.record.position = [pos[0], pos[1]];
    }
    setContent(content: string) {
      this.record.content = content;
      this.record.setContentCalls += 1;
      if (currentMap) {
        currentMap.markerSetContentCount += 1;
      }
    }
    setzIndex(z: number) {
      this.record.zIndex = z;
    }
    setAnchor() {}
    setOffset() {}
    show() {
      this.record.visible = true;
    }
    hide() {
      this.record.visible = false;
    }
    setMap(map: AmapMapInstance | null) {
      if (map === null) this.record.removed = true;
    }
  }

  class StubPolyline implements AmapPolylineInstance {
    readonly record: StubPolylineRecord;
    constructor(opts: Record<string, unknown>) {
      const rawPath = Array.isArray(opts.path) ? (opts.path as Array<[number, number]>) : [];
      if (currentMap) {
        currentMap.polylineConstructCount += 1;
      }
      this.record = {
        options: { ...opts },
        path: rawPath.map(p => [p[0], p[1]]),
        removed: false,
        setPathCalls: 0,
        setOptionsCalls: 0,
        handlers: new Map(),
        trigger: (event: string, evt?: unknown) => {
          for (const fn of this.record.handlers.get(event) ?? []) fn(evt);
        },
      };
    }
    on(event: string, handler: (evt?: unknown) => void) {
      const list = this.record.handlers.get(event) ?? [];
      list.push(handler);
      this.record.handlers.set(event, list);
    }
    setPath(path: Array<[number, number]>) {
      this.record.path = path.map(p => [p[0], p[1]]);
      this.record.setPathCalls += 1;
      if (currentMap) {
        currentMap.polylineSetPathCount += 1;
      }
    }
    setOptions(opts: Record<string, unknown>) {
      this.record.options = { ...this.record.options, ...opts };
      this.record.setOptionsCalls += 1;
    }
    setMap(map: AmapMapInstance | null) {
      if (map === null) this.record.removed = true;
    }
  }

  class StubMap implements AmapMapInstance {
    readonly record: StubMapRecord;
    constructor(_host: HTMLElement, opts: Record<string, unknown>) {
      const initZoom = typeof opts.zoom === 'number' ? opts.zoom : 12;
      const initCenter = Array.isArray(opts.center)
        ? ([Number(opts.center[0]), Number(opts.center[1])] as [number, number])
        : ([120.3012, 31.5768] as [number, number]);
      const rec: StubMapRecord = {
        zoom: initZoom,
        center: initCenter,
        mapStyle: typeof opts.mapStyle === 'string' ? opts.mapStyle : 'amap://styles/normal',
        defaultCursor: 'default',
        destroyed: false,
        boundsSpan: spanForZoom(initZoom),
        handlers: new Map(),
        massMarks: [],
        texts: [],
        markers: [],
        polylines: [],
        polylineConstructCount: 0,
        polylineSetPathCount: 0,
        markerConstructCount: 0,
        markerSetContentCount: 0,
        fitViewCount: 0,
        emit: (event: string, evt?: unknown) => {
          for (const fn of rec.handlers.get(event) ?? []) fn(evt);
        },
        simulateClick: (lng: number, lat: number) => {
          rec.emit('click', { lnglat: makeLngLat(lng, lat) });
        },
        simulateCameraMove: (center: [number, number], zoom: number) => {
          rec.center = [center[0], center[1]];
          rec.zoom = zoom;
          rec.boundsSpan = spanForZoom(zoom);
          rec.emit('moveend');
          rec.emit('zoomend');
        },
        activeMassMarks: () => rec.massMarks.filter(m => !m.removed),
        activeTexts: () => rec.texts.filter(t => !t.removed),
        activeMarkers: () => rec.markers.filter(m => !m.removed),
        activePolylines: () => rec.polylines.filter(p => !p.removed),
      };
      this.record = rec;
      maps.push(rec);
      currentMap = rec;

      if (autoComplete) {
        queueMicrotask(() => {
          if (!rec.destroyed) {
            rec.emit('complete');
          }
        });
      }
    }

    on(event: string, handler: (evt?: unknown) => void) {
      const list = this.record.handlers.get(event) ?? [];
      list.push(handler);
      this.record.handlers.set(event, list);
    }

    getZoom() {
      return this.record.zoom;
    }

    getCenter() {
      return makeLngLat(this.record.center[0], this.record.center[1]);
    }

    getBounds() {
      const [cx, cy] = this.record.center;
      const { lngHalf, latHalf } = this.record.boundsSpan;
      return new StubBounds([cx - lngHalf, cy - latHalf], [cx + lngHalf, cy + latHalf]);
    }

    setZoomAndCenter(zoom: number, center: [number, number]) {
      this.record.zoom = zoom;
      this.record.center = [center[0], center[1]];
      this.record.boundsSpan = spanForZoom(zoom);
      this.record.emit('zoomend');
      this.record.emit('moveend');
    }

    setCenter(center: [number, number]) {
      this.record.center = [center[0], center[1]];
      this.record.emit('moveend');
    }

    setBounds(bounds: AmapBounds) {
      const sw = bounds.getSouthWest();
      const ne = bounds.getNorthEast();
      this.record.center = [(sw.getLng() + ne.getLng()) / 2, (sw.getLat() + ne.getLat()) / 2];
      this.record.emit('moveend');
    }

    setMapStyle(style: string) {
      this.record.mapStyle = style;
    }

    setDefaultCursor(cursor: string) {
      this.record.defaultCursor = cursor;
    }

    lngLatToContainer(coord: [number, number]): AmapPixel {
      const pxPerDeg = 1000 * Math.pow(2, this.record.zoom - 10);
      const x = 400 + (coord[0] - this.record.center[0]) * pxPerDeg;
      const y = 300 - (coord[1] - this.record.center[1]) * pxPerDeg;
      return makePixel(x, y);
    }

    containerToLngLat(pixel: AmapPixel): AmapLngLat {
      const pxPerDeg = 1000 * Math.pow(2, this.record.zoom - 10);
      const lng = this.record.center[0] + (pixel.getX() - 400) / pxPerDeg;
      const lat = this.record.center[1] - (pixel.getY() - 300) / pxPerDeg;
      return makeLngLat(lng, lat);
    }

    add(overlays: unknown | unknown[]) {
      const items = Array.isArray(overlays) ? overlays : [overlays];
      for (const item of items) {
        if (item instanceof StubText) {
          item.record.removed = false;
          if (!this.record.texts.includes(item.record)) this.record.texts.push(item.record);
        } else if (item instanceof StubMarker) {
          item.record.removed = false;
          if (!this.record.markers.includes(item.record)) this.record.markers.push(item.record);
        } else if (item instanceof StubMassMarks) {
          item.record.removed = false;
          if (!this.record.massMarks.includes(item.record)) this.record.massMarks.push(item.record);
        } else if (item instanceof StubPolyline) {
          item.record.removed = false;
          if (!this.record.polylines.includes(item.record)) this.record.polylines.push(item.record);
        }
      }
    }

    remove(overlays: unknown | unknown[]) {
      const items = Array.isArray(overlays) ? overlays : [overlays];
      for (const item of items) {
        if (item instanceof StubText) {
          item.record.removed = true;
        } else if (item instanceof StubMarker) {
          item.record.removed = true;
        } else if (item instanceof StubMassMarks) {
          item.record.removed = true;
        } else if (item instanceof StubPolyline) {
          item.record.removed = true;
        }
      }
    }

    setFitView() {
      this.record.fitViewCount += 1;
    }

    resize() {}

    destroy() {
      this.record.destroyed = true;
    }
  }

  const sdk: AmapSdk = {
    Map: StubMap,
    MassMarks: StubMassMarks,
    Text: StubText,
    Marker: StubMarker,
    Polyline: StubPolyline,
    Pixel: StubPixel,
    Size: StubSize,
    Bounds: StubBounds,
  };

  return {
    sdk,
    maps,
    latestMap: () => {
      const latest = maps[maps.length - 1];
      if (!latest) throw new Error('No stub map instance created yet');
      return latest;
    },
    setNextLoadFails: (shouldFail: boolean) => {
      failRemaining = shouldFail ? 1 : 0;
    },
    loadCallCount: () => loadCalls,
    loader: async () => {
      loadCalls += 1;
      if (failRemaining > 0) {
        failRemaining -= 1;
        return null;
      }
      return sdk;
    },
  };
}

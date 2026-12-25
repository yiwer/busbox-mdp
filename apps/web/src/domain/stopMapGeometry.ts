import type { ViewportBounds } from '../api/types';

export type MapLodTier = 'cluster' | 'mass' | 'label';

export function resolveLodTier(zoom: number): MapLodTier {
  if (zoom < 13) return 'cluster';
  if (zoom < 15) return 'mass';
  return 'label';
}

export function inViewport(lng: number, lat: number, bounds: ViewportBounds): boolean {
  return (
    lat >= bounds.minLat &&
    lat <= bounds.maxLat &&
    (bounds.minLng <= bounds.maxLng
      ? lng >= bounds.minLng && lng <= bounds.maxLng
      : lng >= bounds.minLng || lng <= bounds.maxLng)
  );
}

export function boundsContain(outer: ViewportBounds, inner: ViewportBounds): boolean {
  return (
    inner.minLng >= outer.minLng &&
    inner.maxLng <= outer.maxLng &&
    inner.minLat >= outer.minLat &&
    inner.maxLat <= outer.maxLat
  );
}

export function bufferViewportBounds(bounds: ViewportBounds, ratio = 0.2): ViewportBounds {
  const lngSpan = Math.max(0.002, bounds.maxLng - bounds.minLng);
  const latSpan = Math.max(0.002, bounds.maxLat - bounds.minLat);
  return {
    minLng: Math.max(-180, bounds.minLng - lngSpan * ratio),
    maxLng: Math.min(180, bounds.maxLng + lngSpan * ratio),
    minLat: Math.max(-90, bounds.minLat - latSpan * ratio),
    maxLat: Math.min(90, bounds.maxLat + latSpan * ratio),
  };
}

export interface MapProjection {
  lngLatToContainer(coord: [number, number]): { getX(): number; getY(): number };
}

export type LabelSide = 'right' | 'left';

export interface MapPoint {
  lnglat: [number, number];
  stopId: string;
  name: string;
  /** 0 = normal active, 1 = disabled, 2 = selected, 3 = peer/related (green double ring) */
  style: number;
  labelSide?: LabelSide;
}

export function mapTextMetrics(host: HTMLElement | null): { family: string; width: (text: string) => number } {
  const family =
    host && typeof getComputedStyle === 'function'
      ? getComputedStyle(host).fontFamily || 'sans-serif'
      : 'sans-serif';
  let context: CanvasRenderingContext2D | null = null;
  if (typeof document !== 'undefined') {
    try {
      const canvas = document.createElement('canvas');
      context = canvas.getContext('2d');
      if (context) context.font = '11px ' + family;
    } catch {
      context = null;
    }
  }
  const widths = new Map<string, number>();
  function width(text: string): number {
    const previous = widths.get(text);
    if (previous !== undefined) return previous;
    const measured = context?.measureText?.(text).width;
    const result =
      measured && Number.isFinite(measured) && measured > 0
        ? measured + 14
        : Math.max(68, text.length * 10.5 + 14);
    if (widths.size >= 4096) {
      const firstKey = widths.keys().next().value;
      if (firstKey !== undefined) widths.delete(firstKey);
    }
    widths.set(text, result);
    return result;
  }
  return { family, width };
}

export interface ProjectedPoint {
  point: MapPoint;
  x: number;
  y: number;
  w: number;
  side: LabelSide;
}

const LABEL_GAP_X = 12;
const LABEL_HEIGHT = 24;
const MAX_VISIBLE_LABELS = 180;
const cellKey = (x: number, y: number) => `${x},${y}`;

const boxLeft = (p: ProjectedPoint, side: LabelSide = p.side) =>
  side === 'left' ? p.x - LABEL_GAP_X - p.w : p.x + LABEL_GAP_X;

const collidesRect = (leftA: number, wA: number, yA: number, b: ProjectedPoint) => {
  const leftB = boxLeft(b);
  return leftA < leftB + b.w && leftA + wA > leftB && Math.abs(yA - b.y) < LABEL_HEIGHT;
};

const collides = (a: ProjectedPoint, b: ProjectedPoint) => collidesRect(boxLeft(a), a.w, a.y, b);

const pointPriority = (item: ProjectedPoint) =>
  item.point.style === 3 ? 0 : item.point.style === 1 ? 2 : 1;

class OccupiedLabels {
  private cells = new Map<string, ProjectedPoint[]>();
  private anchors = new Map<string, ProjectedPoint>();

  private findBlocker(leftPx: number, widthPx: number, yPx: number): ProjectedPoint | undefined {
    const left = Math.floor(leftPx / 64);
    const right = Math.floor((leftPx + widthPx) / 64);
    const top = Math.floor((yPx - LABEL_HEIGHT / 2) / 64);
    const bottom = Math.floor((yPx + LABEL_HEIGHT / 2) / 64);
    for (let y = top; y <= bottom; y++) {
      for (let x = left; x <= right; x++) {
        const blocker = this.cells
          .get(cellKey(x, y))
          ?.find(other => collidesRect(leftPx, widthPx, yPx, other));
        if (blocker) return blocker;
      }
    }
    return undefined;
  }

  private commit(item: ProjectedPoint) {
    const leftPx = boxLeft(item);
    const left = Math.floor(leftPx / 64);
    const right = Math.floor((leftPx + item.w) / 64);
    const top = Math.floor((item.y - LABEL_HEIGHT / 2) / 64);
    const bottom = Math.floor((item.y + LABEL_HEIGHT / 2) / 64);
    for (let y = top; y <= bottom; y++) {
      for (let x = left; x <= right; x++) {
        const key = cellKey(x, y);
        const entries = this.cells.get(key);
        if (entries) entries.push(item);
        else this.cells.set(key, [item]);
      }
    }
    this.anchors.set(`${item.point.lnglat[0]},${item.point.lnglat[1]}`, item);
  }

  place(item: ProjectedPoint, measure: (text: string) => number): ProjectedPoint | undefined {
    const coincident = this.anchors.get(`${item.point.lnglat[0]},${item.point.lnglat[1]}`);
    if (coincident) return coincident;

    const preferredSide: LabelSide = item.side;
    const altSide: LabelSide = preferredSide === 'right' ? 'left' : 'right';

    item.w ||= measure(item.point.name);
    const primaryBlocker = this.findBlocker(boxLeft(item, preferredSide), item.w, item.y);
    if (!primaryBlocker) {
      item.side = preferredSide;
      this.commit(item);
      return undefined;
    }
    const altBlocker = this.findBlocker(boxLeft(item, altSide), item.w, item.y);
    if (!altBlocker) {
      item.side = altSide;
      this.commit(item);
      return undefined;
    }
    return primaryBlocker;
  }
}

export class StopScreenGrid {
  private points = new Map<string, ProjectedPoint>();
  private hits = new Map<string, ProjectedPoint[]>();
  private ranked: ProjectedPoint[] = [];
  private readonly measure: (text: string) => number;

  constructor(rows: readonly MapPoint[], map: MapProjection, measure: (text: string) => number) {
    this.measure = measure;
    const groups: ProjectedPoint[][] = [[], [], []];
    let previous: ProjectedPoint | undefined;
    for (const point of rows) {
      const samePos =
        previous &&
        point.lnglat[0] === previous.point.lnglat[0] &&
        point.lnglat[1] === previous.point.lnglat[1];
      const pixel = samePos ? undefined : map.lngLatToContainer(point.lnglat);
      const item: ProjectedPoint = {
        point,
        x: pixel ? pixel.getX() : previous!.x,
        y: pixel ? pixel.getY() : previous!.y,
        w: 0,
        side: 'right',
      };
      previous = item;
      this.points.set(point.stopId, item);
      groups[pointPriority(item)].push(item);
      const key = cellKey(Math.floor(item.x / 32), Math.floor(item.y / 32));
      const cell = this.hits.get(key);
      if (cell) cell.push(item);
      else this.hits.set(key, [item]);
    }
    this.ranked = groups.flat();
  }

  nearby(id: string, bounds: ViewportBounds, radiusPx: number): string[] {
    const hit = this.points.get(id);
    if (!hit || !inViewport(hit.point.lnglat[0], hit.point.lnglat[1], bounds)) return [];
    const ids: string[] = [];
    for (let y = Math.floor((hit.y - radiusPx) / 32); y <= Math.floor((hit.y + radiusPx) / 32); y++) {
      for (let x = Math.floor((hit.x - radiusPx) / 32); x <= Math.floor((hit.x + radiusPx) / 32); x++) {
        for (const item of this.hits.get(cellKey(x, y)) ?? []) {
          if (
            Math.hypot(item.x - hit.x, item.y - hit.y) <= radiusPx &&
            inViewport(item.point.lnglat[0], item.point.lnglat[1], bounds)
          ) {
            ids.push(item.point.stopId);
          }
        }
      }
    }
    return ids;
  }

  baseLabels(bounds: ViewportBounds): ProjectedPoint[] {
    const occupied = new OccupiedLabels();
    const labels: ProjectedPoint[] = [];
    for (const item of this.ranked) {
      if (labels.length >= MAX_VISIBLE_LABELS) break;
      if (!inViewport(item.point.lnglat[0], item.point.lnglat[1], bounds)) continue;
      const blocker = occupied.place(item, this.measure);
      if (!blocker) labels.push(item);
    }
    return labels;
  }

  labelsFor(base: readonly ProjectedPoint[], selectedId: string | null): MapPoint[] {
    const withSide = (item: ProjectedPoint): MapPoint =>
      item.point.labelSide === item.side ? item.point : { ...item.point, labelSide: item.side };
    const selected = selectedId ? this.points.get(selectedId) : undefined;
    if (!selected) return base.map(withSide);
    selected.w ||= this.measure(selected.point.name);
    return [
      withSide(selected),
      ...base
        .filter(item => item !== selected && !collides(item, selected))
        .slice(0, MAX_VISIBLE_LABELS - 1)
        .map(withSide),
    ];
  }
}

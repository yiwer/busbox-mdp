import type { CodeTableEntry, RouteStopDetailView } from '../api/types';
import type { AppLocale } from '../i18n/locale';
import type { AmapMapInstance, AmapSdk } from '../map/amapAdapter';
import { formatStopDirectionLabel, isValidGcj02Coord } from './stopHelpers';

export type RouteCoord = [number, number];

export interface RouteVisitItem {
  id: string; // immutable routeStopId
  stopId: string;
  name: string;
  direction: string;
  seq: number;
  pass: number;
  index: number;
  coord: RouteCoord | null;
}

export interface RouteVisitLocation {
  coord: RouteCoord;
  ids: string[];
}

export interface RoutePreviewModel {
  patternId: string;
  locationVersion: symbol;
  visits: RouteVisitItem[];
  byId: Map<string, RouteVisitItem>;
  paths: RouteCoord[][];
  missingText: string;
  firstCoord?: RouteCoord;
  byLongitude: RouteVisitLocation[];
  byLatitude: RouteVisitLocation[];
  coLocated: Map<string, RouteVisitLocation>;
}

export function sameCoord(a: RouteCoord | null, b: RouteCoord | null): boolean {
  return a === b || (Boolean(a) && Boolean(b) && a![0] === b![0] && a![1] === b![1]);
}

export function locationOfVisit(
  model: RoutePreviewModel,
  routeStopId?: string | null,
): RouteVisitLocation | undefined {
  if (!routeStopId) return undefined;
  const coord = model.byId.get(routeStopId)?.coord;
  return coord ? model.coLocated.get(coord.join(',')) : undefined;
}

/**
 * Computes broken polyline legs for any list of route stops (breaks cleanly at missing coords).
 */
export function buildPatternPolylinePaths(stops: readonly RouteStopDetailView[]): RouteCoord[][] {
  const paths: RouteCoord[][] = [];
  let leg: RouteCoord[] = [];
  const finishLeg = () => {
    if (leg.length >= 2) paths.push(leg);
    leg = [];
  };
  for (const rs of stops) {
    if (!isValidGcj02Coord(rs.lng, rs.lat)) {
      finishLeg();
      continue;
    }
    const coord: RouteCoord = [rs.lng, rs.lat!];
    if (leg.length === 0 || !sameCoord(leg[leg.length - 1], coord)) {
      leg.push(coord);
    }
  }
  finishLeg();
  return paths;
}

/**
 * Pure incremental projection for route preview:
 * - Preserves exact `paths` & `coLocated` references when only stop names/directions change
 *   (so AMap Polyline overlays are NEVER rebuilt or `setPath()`'d on rename!).
 * - Breaks polyline cleanly on missing coordinates while retaining original `seq` and `pass`.
 */
export function projectRoutePreview(
  patternId: string,
  routeStops: readonly RouteStopDetailView[],
  options: {
    directionMode: string;
    codeTables: readonly CodeTableEntry[];
    locale: AppLocale;
    previous?: RoutePreviewModel;
  },
): RoutePreviewModel {
  const { directionMode, codeTables, locale, previous } = options;
  const samePattern = previous?.patternId === patternId;
  let unchanged = samePattern && previous.visits.length === routeStops.length;
  let sameLocations = unchanged;

  const visits: RouteVisitItem[] = routeStops.map((rs, index) => {
    const id = rs.routeStopId;
    const name = rs.stopName || rs.stopId;
    const direction = formatStopDirectionLabel(rs.direction, directionMode, codeTables, locale);
    const coord: RouteCoord | null = isValidGcj02Coord(rs.lng, rs.lat) ? [rs.lng, rs.lat!] : null;

    const old = samePattern ? previous.visits[index] : undefined;
    if (old && old.id === id && sameCoord(old.coord, coord)) {
      if (
        old.stopId === rs.stopId &&
        old.seq === rs.seq &&
        old.pass === rs.pass &&
        old.name === name &&
        old.direction === direction
      ) {
        return old;
      }
    } else {
      sameLocations = false;
    }
    unchanged = false;
    return {
      id,
      stopId: rs.stopId,
      name,
      direction,
      seq: rs.seq,
      pass: rs.pass,
      index,
      coord,
    };
  });

  if (unchanged && previous) {
    return previous;
  }

  const byId = new Map(visits.map(v => [v.id, v]));
  const missingText = visits
    .filter(v => !v.coord)
    .map(v => `#${v.seq} ${v.name}${v.direction ? `（${v.direction}）` : ''}`)
    .join(locale === 'en-US' ? ', ' : '、');

  // Coordinates & routeStopIds unchanged (e.g. stop renamed) -> preserve `paths` & `coLocated`!
  if (sameLocations && previous) {
    return {
      ...previous,
      visits,
      byId,
      missingText,
    };
  }

  const paths: RouteCoord[][] = [];
  const coLocated = new Map<string, RouteVisitLocation>();
  let leg: RouteCoord[] = [];
  const finishLeg = () => {
    if (leg.length >= 2) {
      const old = previous?.paths[paths.length];
      const reused =
        old && old.length === leg.length && old.every((c, i) => sameCoord(c, leg[i])) ? old : leg;
      paths.push(reused);
    }
    leg = [];
  };

  for (const visit of visits) {
    if (!visit.coord) {
      finishLeg();
      continue;
    }
    if (leg.length === 0 || !sameCoord(leg[leg.length - 1], visit.coord)) {
      leg.push(visit.coord);
    }
    const key = visit.coord.join(',');
    const bucket = coLocated.get(key);
    if (bucket) {
      bucket.ids.push(visit.id);
    } else {
      coLocated.set(key, { coord: visit.coord, ids: [visit.id] });
    }
  }
  finishLeg();

  const located = [...coLocated.values()];
  return {
    patternId,
    locationVersion: Symbol(),
    visits,
    byId,
    paths,
    missingText,
    firstCoord: located[0]?.coord,
    coLocated,
    byLongitude: [...located].sort((a, b) => a.coord[0] - b.coord[0]),
    byLatitude: [...located].sort((a, b) => a.coord[1] - b.coord[1]),
  };
}

function bound(points: RouteVisitLocation[], axis: 0 | 1, value: number, inclusive: boolean): number {
  let lo = 0;
  let hi = points.length;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    const c = points[mid].coord[axis];
    if (c < value || (inclusive && c === value)) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

export function findNearbyVisitIds(
  model: RoutePreviewModel,
  visit: RouteVisitItem,
  map: AmapMapInstance,
  AMap: AmapSdk,
): string[] {
  if (!visit.coord) return [];
  const origin = model.coLocated.get(visit.coord.join(','));
  if (!origin) return [];
  const pixel = map.lngLatToContainer?.(visit.coord);
  if (!pixel || !map.containerToLngLat) return origin.ids;

  const x = pixel.getX();
  const y = pixel.getY();
  const radius = 8;
  const corners = [
    [-1, -1],
    [-1, 1],
    [1, -1],
    [1, 1],
  ].map(([dx, dy]) => map.containerToLngLat!(new AMap.Pixel(x + dx * radius, y + dy * radius)));
  if (corners.some(p => !p)) return origin.ids;

  const lngs = corners.map(p => p.getLng());
  const lats = corners.map(p => p.getLat());
  const eps = 0.000001;
  const left = Math.min(...lngs) - eps;
  const right = Math.max(...lngs) + eps;
  const bottom = Math.min(...lats) - eps;
  const top = Math.max(...lats) + eps;

  const lngStart = bound(model.byLongitude, 0, left, false);
  const lngEnd = bound(model.byLongitude, 0, right, true);
  const latStart = bound(model.byLatitude, 1, bottom, false);
  const latEnd = bound(model.byLatitude, 1, top, true);

  const crossesDateline = right - left > 180;
  const useLng = !crossesDateline && lngEnd - lngStart <= latEnd - latStart;
  const points = useLng ? model.byLongitude : model.byLatitude;
  const start = useLng ? lngStart : latStart;
  const end = useLng ? lngEnd : latEnd;

  const hits: RouteVisitLocation[] = [origin];
  for (let i = start; i < end; i++) {
    const other = points[i];
    if (other === origin) continue;
    const [ox, oy] = other.coord;
    if (oy < bottom || oy > top || (!crossesDateline && (ox < left || ox > right))) continue;
    const p = map.lngLatToContainer(other.coord);
    if (p && Math.hypot(p.getX() - x, p.getY() - y) <= radius) {
      hits.push(other);
    }
  }
  if (hits.length === 1) return origin.ids;
  return hits
    .flatMap(h => h.ids)
    .sort((a, b) => (model.byId.get(a)?.index ?? 0) - (model.byId.get(b)?.index ?? 0));
}

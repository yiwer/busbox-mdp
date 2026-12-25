import type { RegionLevel, RegionRecord } from '../api/types';
import { getMonolingualLabel, type AppLocale } from '../i18n/locale';

export type RegionCheckState = 'checked' | 'indeterminate' | 'unchecked';

export interface RegionTreeStreetNode {
  region: RegionRecord;
  label: string;
}

export interface RegionTreeDistrictNode {
  region: RegionRecord;
  label: string;
  streets: RegionTreeStreetNode[];
}

export interface RegionTreeCityNode {
  region: RegionRecord;
  label: string;
  districts: RegionTreeDistrictNode[];
  streetCount: number;
}

export interface RegionIndex {
  byId: Map<string, RegionRecord>;
  childrenByParent: Map<string, RegionRecord[]>;
  cities: RegionRecord[];
  districts: RegionRecord[];
  streets: RegionRecord[];
}

export interface RegionSelectionChip {
  id: string;
  level: RegionLevel;
  label: string;
  shortLabel: string;
  fullPath: string;
}

export interface FlatRegionSearchHit {
  region: RegionRecord;
  level: RegionLevel;
  label: string;
  fullPath: string;
  ancestorPath: string;
}

export interface PartitionedRegionIds {
  cityIds: string[];
  districtIds: string[];
  streetIds: string[];
}

export function getRegionDisplayLabel(region: RegionRecord, locale: AppLocale): string {
  return getMonolingualLabel(region.labels, locale, region.name || region.adcode || region.id);
}

function compareRegions(a: RegionRecord, b: RegionRecord, locale: AppLocale): number {
  if (a.sortOrder !== b.sortOrder) {
    return a.sortOrder - b.sortOrder;
  }
  const codeA = a.adcode ?? '';
  const codeB = b.adcode ?? '';
  if (codeA && codeB && codeA !== codeB) {
    return codeA.localeCompare(codeB, undefined, { numeric: true });
  }
  return getRegionDisplayLabel(a, locale).localeCompare(getRegionDisplayLabel(b, locale), 'zh-CN');
}

export function indexRegions(regions: readonly RegionRecord[], locale: AppLocale = 'zh-CN'): RegionIndex {
  const byId = new Map<string, RegionRecord>();
  const childrenByParent = new Map<string, RegionRecord[]>();
  const cities: RegionRecord[] = [];
  const districts: RegionRecord[] = [];
  const streets: RegionRecord[] = [];

  for (const reg of regions) {
    byId.set(reg.id, reg);
    if (reg.level === 'city') cities.push(reg);
    else if (reg.level === 'district') districts.push(reg);
    else streets.push(reg);
    if (reg.parentId) {
      const bucket = childrenByParent.get(reg.parentId);
      if (bucket) bucket.push(reg);
      else childrenByParent.set(reg.parentId, [reg]);
    }
  }

  const sorter = (a: RegionRecord, b: RegionRecord) => compareRegions(a, b, locale);
  cities.sort(sorter);
  districts.sort(sorter);
  streets.sort(sorter);
  for (const list of childrenByParent.values()) list.sort(sorter);

  return { byId, childrenByParent, cities, districts, streets };
}

export function buildRegionTreeNodes(
  regions: readonly RegionRecord[],
  locale: AppLocale = 'zh-CN',
): RegionTreeCityNode[] {
  const idx = indexRegions(regions, locale);
  return idx.cities.map(city => {
    const cityDistricts = (idx.childrenByParent.get(city.id) ?? []).filter(r => r.level === 'district');
    let streetCount = 0;
    const districts: RegionTreeDistrictNode[] = cityDistricts.map(district => {
      const distStreets = (idx.childrenByParent.get(district.id) ?? []).filter(r => r.level === 'street');
      streetCount += distStreets.length;
      return {
        region: district,
        label: getRegionDisplayLabel(district, locale),
        streets: distStreets.map(street => ({
          region: street,
          label: getRegionDisplayLabel(street, locale),
        })),
      };
    });
    return {
      region: city,
      label: getRegionDisplayLabel(city, locale),
      districts,
      streetCount,
    };
  });
}

export function getRegionAncestors(index: RegionIndex, regionId: string): RegionRecord[] {
  const path: RegionRecord[] = [];
  let cursor = index.byId.get(regionId);
  let guard = 0;
  while (cursor && guard < 6) {
    path.unshift(cursor);
    cursor = cursor.parentId ? index.byId.get(cursor.parentId) : undefined;
    guard += 1;
  }
  return path;
}

export function formatRegionBreadcrumb(
  ids: { cityId?: string | null; districtId?: string | null; streetId?: string | null },
  index: RegionIndex,
  locale: AppLocale,
  emptyFallback?: string,
): string {
  const parts = [ids.cityId, ids.districtId, ids.streetId]
    .map(id => (id ? index.byId.get(id) : undefined))
    .filter((r): r is RegionRecord => Boolean(r))
    .map(r => getRegionDisplayLabel(r, locale));
  if (parts.length > 0) return parts.join(' / ');
  return emptyFallback ?? (locale === 'en-US' ? 'Unassigned region' : '未识别区划');
}

/**
 * Normalizes multi-level region selections:
 * 1. Drops unknown IDs and descendants already covered by a selected ancestor;
 * 2. Rolls up all-selected streets -> district, and all-selected districts -> city.
 */
export function normalizeRegionSelection(rawIds: readonly string[], index: RegionIndex): string[] {
  const selected = new Set<string>();
  for (const id of rawIds) {
    if (index.byId.has(id)) selected.add(id);
  }
  if (selected.size === 0) return [];

  for (const id of Array.from(selected)) {
    const ancestors = getRegionAncestors(index, id);
    if (ancestors.slice(0, -1).some(a => selected.has(a.id))) {
      selected.delete(id);
    }
  }

  for (const district of index.districts) {
    if (selected.has(district.id)) continue;
    const streets = (index.childrenByParent.get(district.id) ?? []).filter(r => r.level === 'street');
    if (streets.length > 0 && streets.every(st => selected.has(st.id))) {
      for (const st of streets) selected.delete(st.id);
      selected.add(district.id);
    }
  }

  for (const city of index.cities) {
    if (selected.has(city.id)) continue;
    const dists = (index.childrenByParent.get(city.id) ?? []).filter(r => r.level === 'district');
    if (dists.length > 0 && dists.every(d => selected.has(d.id))) {
      for (const d of dists) selected.delete(d.id);
      selected.add(city.id);
    }
  }

  const ordered: string[] = [];
  const pushOrdered = (id: string) => {
    if (selected.has(id)) ordered.push(id);
  };
  for (const city of index.cities) {
    pushOrdered(city.id);
    const dists = (index.childrenByParent.get(city.id) ?? []).filter(r => r.level === 'district');
    for (const dist of dists) {
      pushOrdered(dist.id);
      const sts = (index.childrenByParent.get(dist.id) ?? []).filter(r => r.level === 'street');
      for (const st of sts) pushOrdered(st.id);
    }
  }
  for (const id of selected) {
    if (!ordered.includes(id)) ordered.push(id);
  }
  return ordered;
}

export function getRegionCheckState(
  regionId: string,
  selectedIds: readonly string[],
  index: RegionIndex,
): RegionCheckState {
  if (selectedIds.length === 0) return 'unchecked';
  const selected = new Set(selectedIds);
  const ancestors = getRegionAncestors(index, regionId);
  if (ancestors.some(a => selected.has(a.id))) {
    return 'checked';
  }
  const children = index.childrenByParent.get(regionId) ?? [];
  if (children.length === 0) return 'unchecked';

  let checkedCount = 0;
  let hasIndeterminate = false;
  for (const child of children) {
    const childState = getRegionCheckState(child.id, selectedIds, index);
    if (childState === 'checked') checkedCount += 1;
    else if (childState === 'indeterminate') hasIndeterminate = true;
  }
  if (checkedCount === children.length) return 'checked';
  if (checkedCount > 0 || hasIndeterminate) return 'indeterminate';
  return 'unchecked';
}

export function toggleRegionSelection(
  currentIds: readonly string[],
  targetId: string,
  index: RegionIndex,
): string[] {
  const target = index.byId.get(targetId);
  if (!target) return [...currentIds];

  const state = getRegionCheckState(targetId, currentIds, index);
  const next = new Set(normalizeRegionSelection(currentIds, index));

  if (state === 'checked') {
    if (next.has(targetId)) {
      next.delete(targetId);
    } else {
      const ancestors = getRegionAncestors(index, targetId);
      const selectedAncestorIdx = ancestors.findIndex(a => next.has(a.id));
      if (selectedAncestorIdx >= 0) {
        next.delete(ancestors[selectedAncestorIdx].id);
        for (let i = selectedAncestorIdx; i < ancestors.length - 1; i += 1) {
          const parent = ancestors[i];
          const childOnPath = ancestors[i + 1];
          const siblings = index.childrenByParent.get(parent.id) ?? [];
          for (const sib of siblings) {
            if (sib.id !== childOnPath.id) next.add(sib.id);
          }
        }
      }
    }
    return normalizeRegionSelection(Array.from(next), index);
  }

  const subtree = new Set<string>();
  const stack = [targetId];
  while (stack.length > 0) {
    const cur = stack.pop()!;
    subtree.add(cur);
    for (const child of index.childrenByParent.get(cur) ?? []) stack.push(child.id);
  }
  for (const id of subtree) next.delete(id);
  next.add(targetId);
  return normalizeRegionSelection(Array.from(next), index);
}

export function partitionRegionIdsByLevel(
  selectedIds: readonly string[],
  index: RegionIndex,
): PartitionedRegionIds {
  const normalized = normalizeRegionSelection(selectedIds, index);
  const cityIds: string[] = [];
  const districtIds: string[] = [];
  const streetIds: string[] = [];
  for (const id of normalized) {
    const reg = index.byId.get(id);
    if (!reg) continue;
    if (reg.level === 'city') cityIds.push(id);
    else if (reg.level === 'district') districtIds.push(id);
    else streetIds.push(id);
  }
  return { cityIds, districtIds, streetIds };
}

export function describeRegionSelection(
  selectedIds: readonly string[],
  index: RegionIndex,
  locale: AppLocale = 'zh-CN',
): RegionSelectionChip[] {
  const normalized = normalizeRegionSelection(selectedIds, index);
  const multiCity = index.cities.length > 1;
  return normalized
    .map(id => {
      const reg = index.byId.get(id);
      if (!reg) return null;
      const own = getRegionDisplayLabel(reg, locale);
      const ancestors = getRegionAncestors(index, id);
      const fullPath = ancestors.map(r => getRegionDisplayLabel(r, locale)).join(' / ');
      let shortLabel = own;
      if (reg.level === 'street' && ancestors.length >= 2) {
        const distName = getRegionDisplayLabel(ancestors[ancestors.length - 2], locale);
        shortLabel = `${distName}·${own}`;
      } else if (reg.level === 'district' && multiCity && ancestors.length >= 2) {
        const cityName = getRegionDisplayLabel(ancestors[0], locale);
        shortLabel = `${cityName}·${own}`;
      }
      return {
        id: reg.id,
        level: reg.level,
        label: own,
        shortLabel,
        fullPath,
      };
    })
    .filter((chip): chip is RegionSelectionChip => chip !== null);
}

export function searchRegionNodes(
  index: RegionIndex,
  query: string,
  locale: AppLocale = 'zh-CN',
): FlatRegionSearchHit[] {
  const kw = query.normalize('NFKC').trim().toLowerCase();
  if (!kw) return [];
  const hits: FlatRegionSearchHit[] = [];

  const visit = (reg: RegionRecord) => {
    const label = getRegionDisplayLabel(reg, locale);
    const ancestors = getRegionAncestors(index, reg.id);
    const fullPath = ancestors.map(r => getRegionDisplayLabel(r, locale)).join(' / ');
    const ancestorPath = ancestors
      .slice(0, -1)
      .map(r => getRegionDisplayLabel(r, locale))
      .join(' / ');
    const hay = `${label} ${reg.name} ${reg.labels['zh-CN'] ?? ''} ${reg.labels['en-US'] ?? ''} ${reg.adcode ?? ''} ${fullPath}`
      .normalize('NFKC')
      .toLowerCase();
    if (hay.includes(kw)) {
      hits.push({
        region: reg,
        level: reg.level,
        label,
        fullPath,
        ancestorPath,
      });
    }
  };

  for (const city of index.cities) {
    visit(city);
    for (const dist of (index.childrenByParent.get(city.id) ?? []).filter(r => r.level === 'district')) {
      visit(dist);
      for (const st of (index.childrenByParent.get(dist.id) ?? []).filter(r => r.level === 'street')) {
        visit(st);
      }
    }
  }
  return hits;
}

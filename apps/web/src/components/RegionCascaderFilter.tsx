import { useMemo, useState } from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { Divider } from '@astryxdesign/core/Divider';
import { Icon } from '@astryxdesign/core/Icon';
import { HStack, StackItem, VStack } from '@astryxdesign/core/Layout';
import { Link } from '@astryxdesign/core/Link';
import { Popover } from '@astryxdesign/core/Popover';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Token } from '@astryxdesign/core/Token';
import {
  ChevronDownIcon,
  ChevronRightIcon,
  MagnifyingGlassIcon,
  MapPinIcon,
} from '@heroicons/react/24/outline';
import type { RegionLevel, RegionRecord } from '../api/types';
import type { AppLocale } from '../i18n/locale';
import {
  buildRegionTreeNodes,
  describeRegionSelection,
  getRegionAncestors,
  getRegionCheckState,
  indexRegions,
  normalizeRegionSelection,
  searchRegionNodes,
  toggleRegionSelection,
} from '../domain/regionHierarchy';

function levelBadgeMeta(level: RegionLevel, locale: AppLocale): {
  label: string;
  color: 'blue' | 'teal' | 'gray';
} {
  if (level === 'city') return { label: locale === 'en-US' ? 'City' : '市', color: 'blue' };
  if (level === 'district') return { label: locale === 'en-US' ? 'District' : '区', color: 'teal' };
  return { label: locale === 'en-US' ? 'Street' : '街道', color: 'gray' };
}

export interface RegionCascaderFilterProps {
  regions: readonly RegionRecord[];
  value: readonly string[];
  onChange: (nextIds: string[]) => void;
  locale: AppLocale;
  label?: string;
  placeholder?: string;
  size?: 'sm' | 'md';
  alignment?: 'start' | 'center' | 'end';
  fullWidth?: boolean;
}

/**
 * 3-level City / District / Street cascading multi-select filter built strictly with Astryx primitives.
 * Supports cross-level search, tri-state checkboxes (checked / indeterminate / unchecked),
 * automatic ancestor rollup & parent-split, and OR union semantics.
 */
export function RegionCascaderFilter({
  regions,
  value,
  onChange,
  locale,
  label,
  placeholder,
  size = 'sm',
  alignment = 'start',
  fullWidth = false,
}: RegionCascaderFilterProps) {
  const isEn = locale === 'en-US';
  const resolvedLabel = label ?? (isEn ? 'Regions' : '行政区划');
  const resolvedPlaceholder = placeholder ?? (isEn ? 'Regions (multi)' : '行政区划');

  const index = useMemo(() => indexRegions(regions, locale), [regions, locale]);
  const tree = useMemo(() => buildRegionTreeNodes(regions, locale), [regions, locale]);

  const normalizedValue = useMemo(
    () => normalizeRegionSelection(value, index),
    [value, index],
  );
  const chips = useMemo(
    () => describeRegionSelection(normalizedValue, index, locale),
    [normalizedValue, index, locale],
  );

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [focusedCityId, setFocusedCityId] = useState<string>('');
  const [focusedDistrictId, setFocusedDistrictId] = useState<string>('');

  const activeCity = useMemo(() => {
    if (focusedCityId) {
      const hit = tree.find(c => c.region.id === focusedCityId);
      if (hit) return hit;
    }
    if (normalizedValue.length > 0) {
      const anc = getRegionAncestors(index, normalizedValue[0]);
      if (anc[0]) {
        const hit = tree.find(c => c.region.id === anc[0].id);
        if (hit) return hit;
      }
    }
    return tree[0] ?? null;
  }, [tree, focusedCityId, normalizedValue, index]);

  const activeDistrict = useMemo(() => {
    if (!activeCity) return null;
    if (focusedDistrictId) {
      const hit = activeCity.districts.find(d => d.region.id === focusedDistrictId);
      if (hit) return hit;
    }
    if (normalizedValue.length > 0) {
      const anc = getRegionAncestors(index, normalizedValue[0]);
      if (anc[1]) {
        const hit = activeCity.districts.find(d => d.region.id === anc[1].id);
        if (hit) return hit;
      }
    }
    return activeCity.districts[0] ?? null;
  }, [activeCity, focusedDistrictId, normalizedValue, index]);

  const searchHits = useMemo(
    () => (query.trim() ? searchRegionNodes(index, query, locale) : []),
    [index, query, locale],
  );

  const hasSelection = chips.length > 0;
  const prefix = isEn ? 'Region: ' : '区划：';
  const triggerText = useMemo(() => {
    if (chips.length === 0) return resolvedPlaceholder;
    if (chips.length === 1) return `${prefix}${chips[0].label}`;
    return `${prefix}${chips[0].label} +${chips.length - 1}`;
  }, [chips, resolvedPlaceholder, prefix]);

  const toCheckboxVal = (id: string): boolean | 'indeterminate' => {
    const st = getRegionCheckState(id, normalizedValue, index);
    if (st === 'checked') return true;
    if (st === 'indeterminate') return 'indeterminate';
    return false;
  };

  const handleToggle = (regionId: string) => {
    onChange(toggleRegionSelection(normalizedValue, regionId, index));
  };

  const popoverContent = (
    <VStack gap={0} className="bb-cascader-surface">
      <VStack padding={2} gap={2} width="100%">
        <TextInput
          type="search"
          label={isEn ? 'Search city, district or street' : '检索市、区或街道'}
          isLabelHidden
          size="sm"
          width="100%"
          startIcon={MagnifyingGlassIcon}
          hasClear
          placeholder={
            isEn ? 'Search city, district, street or adcode…' : '搜索市、区、街道名称或行政编码…'
          }
          value={query}
          onChange={setQuery}
        />
      </VStack>
      <Divider />

      {query.trim() ? (
        <VStack gap={1} className="bb-cascader-search-list" width="100%">
          {searchHits.length === 0 ? (
            <VStack padding={6} hAlign="center" vAlign="center" gap={1} width="100%">
              <Text type="supporting" color="secondary">
                {isEn
                  ? `No regions matching "${query.trim()}"`
                  : `未找到匹配「${query.trim()}」的市、区或街道`}
              </Text>
            </VStack>
          ) : (
            searchHits.map(hit => {
              const checkVal = toCheckboxVal(hit.region.id);
              const badgeMeta = levelBadgeMeta(hit.level, locale);
              return (
                <HStack key={hit.region.id} className="bb-cascader-row" vAlign="center" gap={2} width="100%">
                  <CheckboxInput
                    label={isEn ? `Select ${hit.fullPath}` : `选择 ${hit.fullPath}`}
                    isLabelHidden
                    size="sm"
                    value={checkVal}
                    onChange={() => handleToggle(hit.region.id)}
                  />
                  <StackItem size="fill">
                    <Button
                      variant="ghost"
                      size="sm"
                      width="100%"
                      label={hit.label}
                      icon={<Token size="sm" color={badgeMeta.color} label={badgeMeta.label} />}
                      endContent={
                        <HStack gap={1.5} vAlign="center">
                          {hit.ancestorPath && (
                            <Text type="supporting" color="secondary" maxLines={1}>
                              {hit.ancestorPath}
                            </Text>
                          )}
                          {hit.region.adcode && <Text type="code">{hit.region.adcode}</Text>}
                        </HStack>
                      }
                      onClick={() => handleToggle(hit.region.id)}
                    />
                  </StackItem>
                </HStack>
              );
            })
          )}
        </VStack>
      ) : tree.length === 0 ? (
        <VStack padding={6} hAlign="center" vAlign="center" width="100%">
          <Text type="supporting" color="secondary">
            {isEn
              ? 'No regions configured yet. Add them under Master Data → Regions.'
              : '暂无行政区划词典数据，可在「基础资料 → 行政区划」维护。'}
          </Text>
        </VStack>
      ) : (
        <HStack gap={0} className="bb-cascader-columns" vAlign="stretch" width="100%">
          {/* Column 1: City */}
          <VStack gap={0} className="bb-cascader-col">
            <HStack hAlign="between" vAlign="center" className="bb-cascader-col-head" width="100%">
              <Text type="supporting" weight="semibold" color="secondary">
                {isEn ? 'City' : '城市'}
              </Text>
              <Text type="supporting" color="secondary" hasTabularNumbers>
                {tree.length}
              </Text>
            </HStack>
            <VStack gap={0.5} className="bb-cascader-col-list" width="100%">
              {tree.map(city => {
                const isFocused = activeCity?.region.id === city.region.id;
                const checkVal = toCheckboxVal(city.region.id);
                return (
                  <HStack
                    key={city.region.id}
                    className="bb-cascader-row"
                    data-focused={isFocused ? 'true' : undefined}
                    vAlign="center"
                    gap={1.5}
                    width="100%"
                  >
                    <CheckboxInput
                      label={isEn ? `Select ${city.label}` : `选择 ${city.label}`}
                      isLabelHidden
                      size="sm"
                      value={checkVal}
                      onChange={() => handleToggle(city.region.id)}
                    />
                    <StackItem size="fill">
                      <Button
                        variant="ghost"
                        size="sm"
                        width="100%"
                        label={city.label}
                        endContent={
                          city.districts.length > 0 ? (
                            <Icon icon={ChevronRightIcon} size="sm" color="secondary" />
                          ) : undefined
                        }
                        onClick={() => {
                          setFocusedCityId(city.region.id);
                          setFocusedDistrictId(city.districts[0]?.region.id ?? '');
                          if (city.districts.length === 0) handleToggle(city.region.id);
                        }}
                      />
                    </StackItem>
                  </HStack>
                );
              })}
            </VStack>
          </VStack>

          {/* Column 2: District */}
          <VStack gap={0} className="bb-cascader-col">
            <HStack hAlign="between" vAlign="center" className="bb-cascader-col-head" width="100%">
              <Text type="supporting" weight="semibold" color="secondary">
                {isEn ? 'District' : '行政区'}
              </Text>
              <Text type="supporting" color="secondary" hasTabularNumbers>
                {activeCity?.districts.length ?? 0}
              </Text>
            </HStack>
            <VStack gap={0.5} className="bb-cascader-col-list" width="100%">
              {!activeCity || activeCity.districts.length === 0 ? (
                <VStack padding={4} hAlign="center" width="100%">
                  <Text type="supporting" color="secondary">
                    {isEn ? 'No districts' : '暂无行政区'}
                  </Text>
                </VStack>
              ) : (
                activeCity.districts.map(dist => {
                  const isFocused = activeDistrict?.region.id === dist.region.id;
                  const checkVal = toCheckboxVal(dist.region.id);
                  return (
                    <HStack
                      key={dist.region.id}
                      className="bb-cascader-row"
                      data-focused={isFocused ? 'true' : undefined}
                      vAlign="center"
                      gap={1.5}
                      width="100%"
                    >
                      <CheckboxInput
                        label={isEn ? `Select ${dist.label}` : `选择 ${dist.label}`}
                        isLabelHidden
                        size="sm"
                        value={checkVal}
                        onChange={() => handleToggle(dist.region.id)}
                      />
                      <StackItem size="fill">
                        <Button
                          variant="ghost"
                          size="sm"
                          width="100%"
                          label={dist.label}
                          endContent={
                            dist.streets.length > 0 ? (
                              <Icon icon={ChevronRightIcon} size="sm" color="secondary" />
                            ) : undefined
                          }
                          onClick={() => {
                            setFocusedDistrictId(dist.region.id);
                            if (dist.streets.length === 0) handleToggle(dist.region.id);
                          }}
                        />
                      </StackItem>
                    </HStack>
                  );
                })
              )}
            </VStack>
          </VStack>

          {/* Column 3: Street */}
          <VStack gap={0} className="bb-cascader-col">
            <HStack hAlign="between" vAlign="center" className="bb-cascader-col-head" width="100%">
              <Text type="supporting" weight="semibold" color="secondary">
                {isEn ? 'Street' : '街道 / 镇'}
              </Text>
              <Text type="supporting" color="secondary" hasTabularNumbers>
                {activeDistrict?.streets.length ?? 0}
              </Text>
            </HStack>
            <VStack gap={0.5} className="bb-cascader-col-list" width="100%">
              {!activeDistrict || activeDistrict.streets.length === 0 ? (
                <VStack padding={4} hAlign="center" width="100%">
                  <Text type="supporting" color="secondary">
                    {isEn ? 'No streets' : '暂无下辖街道'}
                  </Text>
                </VStack>
              ) : (
                activeDistrict.streets.map(street => {
                  const checkVal = toCheckboxVal(street.region.id);
                  return (
                    <HStack key={street.region.id} className="bb-cascader-row" vAlign="center" gap={1.5} width="100%">
                      <CheckboxInput
                        label={isEn ? `Select ${street.label}` : `选择 ${street.label}`}
                        isLabelHidden
                        size="sm"
                        value={checkVal}
                        onChange={() => handleToggle(street.region.id)}
                      />
                      <StackItem size="fill">
                        <Button
                          variant="ghost"
                          size="sm"
                          width="100%"
                          label={street.label}
                          onClick={() => handleToggle(street.region.id)}
                        />
                      </StackItem>
                    </HStack>
                  );
                })
              )}
            </VStack>
          </VStack>
        </HStack>
      )}

      <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap" className="bb-cascader-footer" width="100%">
        <HStack gap={1.5} vAlign="center" wrap="wrap">
          {chips.length === 0 ? (
            <Text type="supporting" color="secondary">
              {isEn
                ? 'Select any cities, districts or streets (OR union)'
                : '支持同时勾选任意市、区或街道（OR 并集匹配）'}
            </Text>
          ) : (
            <>
              <Badge label={chips.length} variant="info" />
              {chips.slice(0, 3).map(chip => (
                <Token
                  key={chip.id}
                  size="sm"
                  color="blue"
                  label={chip.shortLabel}
                  description={chip.fullPath}
                  onRemove={() => handleToggle(chip.id)}
                />
              ))}
              {chips.length > 3 && (
                <Text type="supporting" color="secondary">
                  +{chips.length - 3}
                </Text>
              )}
            </>
          )}
        </HStack>
        <HStack gap={2} vAlign="center">
          {chips.length > 0 && (
            <Link type="supporting" onClick={() => onChange([])}>
              {isEn ? 'Clear' : '清空'}
            </Link>
          )}
          <Button
            label={isEn ? 'Done' : '完成'}
            size="sm"
            variant="secondary"
            onClick={() => setOpen(false)}
          />
        </HStack>
      </HStack>
    </VStack>
  );

  return (
    <Popover
      label={resolvedLabel}
      placement="below"
      alignment={alignment}
      padding={0}
      isOpen={open}
      onOpenChange={nextOpen => {
        setOpen(nextOpen);
        if (!nextOpen) setQuery('');
      }}
      content={popoverContent}
    >
      <Button
        label={triggerText}
        tooltip={
          chips.length > 0
            ? chips.map(c => c.fullPath).join(isEn ? ', ' : '、')
            : resolvedPlaceholder
        }
        size={size}
        variant={hasSelection ? 'secondary' : 'ghost'}
        width={fullWidth ? '100%' : undefined}
        icon={<Icon icon={MapPinIcon} size="sm" color={hasSelection ? 'primary' : 'secondary'} />}
        endContent={<Icon icon={ChevronDownIcon} size="sm" color="secondary" />}
        className="bb-cascader-trigger"
      />
    </Popover>
  );
}

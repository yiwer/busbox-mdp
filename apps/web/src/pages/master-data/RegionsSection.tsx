import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { Divider } from '@astryxdesign/core/Divider';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Icon } from '@astryxdesign/core/Icon';
import { IconButton } from '@astryxdesign/core/IconButton';
import { HStack, StackItem, VStack } from '@astryxdesign/core/Layout';
import { Selector } from '@astryxdesign/core/Selector';
import { Table, pixel, proportional } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Token } from '@astryxdesign/core/Token';
import {
  BuildingOffice2Icon,
  ChevronDownIcon,
  ChevronRightIcon,
  FolderPlusIcon,
  MapIcon,
  MapPinIcon,
  PencilSquareIcon,
  PlusIcon,
  TrashIcon,
} from '@heroicons/react/24/outline';
import { useApiClient, useSession } from '../../api/ApiContext';
import { formatApiProblemMessage } from '../../api/errors';
import type { RegionLevel, RegionRecord, RegionTreeResponse } from '../../api/types';
import { FilterSearchInput } from '../../components/FilterToolbar';
import { FormField } from '../../components/FormField';
import { getMonolingualLabel } from '../../i18n/locale';
import { getMessages } from '../../i18n/messages';
import { invalidateFromDataChanged } from '../../state/invalidation';
import { businessQueryKey } from '../../state/queryKeys';
import { useUiStore } from '../../state/uiStore';
import type { MasterSectionProps } from './sectionTypes';

interface StreetLedgerRow extends Record<string, unknown> {
  id: string;
  street: RegionRecord;
  district: RegionRecord | null;
  city: RegionRecord | null;
  streetLabel: string;
  districtLabel: string;
  cityLabel: string;
  stopCount: number;
}

interface RegionEditorState {
  mode: 'create' | 'edit';
  level: RegionLevel;
  id: string | null;
  rev: number;
  cityId: string;
  districtId: string;
  zhName: string;
  enName: string;
  adcode: string;
}

type DeleteTarget =
  | { kind: 'single'; region: RegionRecord }
  | { kind: 'batch'; regionIds: string[] };

export function RegionsSection({ locale, search, onUpdateSearch }: MasterSectionProps) {
  const api = useApiClient();
  const { session } = useSession();
  const queryClient = useQueryClient();
  const setNotice = useUiStore(s => s.setNotice);
  const msg = getMessages(locale);

  const canWrite = session.permissions.includes('busbox.master.write');

  const treeQuery = useQuery<RegionTreeResponse>({
    queryKey: businessQueryKey(session.tenantId, { kind: 'live' }, 'regions', {
      includeDisabled: true,
    }),
    queryFn: async ({ signal }) => {
      const res = await api.getRegionTree({ includeDisabled: true }, signal);
      return res.data;
    },
  });

  const [treeSearch, setTreeSearch] = useState('');
  const [collapsedCityIds, setCollapsedCityIds] = useState<Set<string>>(() => new Set());
  const [selectedStreetIds, setSelectedStreetIds] = useState<string[]>([]);
  const [editor, setEditor] = useState<RegionEditorState | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const treeData = treeQuery.data;
  const allItems = treeData?.items ?? [];
  const treeCities = treeData?.tree ?? [];

  const byId = useMemo(() => new Map(allItems.map(r => [r.id, r])), [allItems]);
  const cities = useMemo(() => allItems.filter(r => r.level === 'city'), [allItems]);
  const districts = useMemo(() => allItems.filter(r => r.level === 'district'), [allItems]);
  const streets = useMemo(() => allItems.filter(r => r.level === 'street'), [allItems]);

  const streetStopCountMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of treeCities) {
      for (const d of c.districts) {
        for (const s of d.streets) {
          map.set(s.region.id, s.stopCount);
        }
      }
    }
    return map;
  }, [treeCities]);

  const activeDistrictId = search.districtId && byId.has(search.districtId) ? search.districtId : '';
  const activeCityId = !activeDistrictId && search.cityId && byId.has(search.cityId) ? search.cityId : '';

  const filteredTree = useMemo(() => {
    const kw = treeSearch.trim().toLowerCase();
    if (!kw) return treeCities;
    return treeCities
      .map(cityNode => {
        const cityLabel = getMonolingualLabel(cityNode.region.labels, locale, cityNode.region.name);
        const cityMatch = `${cityLabel} ${cityNode.region.name} ${cityNode.region.adcode ?? ''}`
          .toLowerCase()
          .includes(kw);
        const matchedDistricts = cityMatch
          ? cityNode.districts
          : cityNode.districts.filter(d => {
              const dLabel = getMonolingualLabel(d.region.labels, locale, d.region.name);
              return `${dLabel} ${d.region.name} ${d.region.adcode ?? ''}`
                .toLowerCase()
                .includes(kw);
            });
        if (!cityMatch && matchedDistricts.length === 0) return null;
        return { ...cityNode, districts: matchedDistricts };
      })
      .filter((c): c is NonNullable<typeof c> => c !== null);
  }, [treeCities, treeSearch, locale]);

  const filteredStreets = useMemo<StreetLedgerRow[]>(() => {
    const kw = search.q.trim().toLowerCase();
    const out: StreetLedgerRow[] = [];
    for (const st of streets) {
      const district = st.parentId ? byId.get(st.parentId) ?? null : null;
      const city = district?.parentId ? byId.get(district.parentId) ?? null : null;
      if (activeDistrictId && district?.id !== activeDistrictId) continue;
      if (activeCityId && city?.id !== activeCityId) continue;

      const streetLabel = getMonolingualLabel(st.labels, locale, st.name);
      const districtLabel = district ? getMonolingualLabel(district.labels, locale, district.name) : '—';
      const cityLabel = city ? getMonolingualLabel(city.labels, locale, city.name) : '—';

      if (kw) {
        const hay = `${streetLabel} ${st.name} ${st.labels['en-US'] ?? ''} ${st.adcode ?? ''} ${districtLabel} ${cityLabel}`.toLowerCase();
        if (!hay.includes(kw)) continue;
      }

      out.push({
        id: st.id,
        street: st,
        district,
        city,
        streetLabel,
        districtLabel,
        cityLabel,
        stopCount: streetStopCountMap.get(st.id) ?? 0,
      });
    }
    return out;
  }, [streets, byId, activeDistrictId, activeCityId, search.q, locale, streetStopCountMap]);

  const visibleStreetIds = useMemo(() => filteredStreets.map(r => r.id), [filteredStreets]);
  const activeSelectedIds = useMemo(
    () => selectedStreetIds.filter(id => byId.has(id)),
    [selectedStreetIds, byId],
  );
  const selectedVisibleCount = visibleStreetIds.filter(id => activeSelectedIds.includes(id)).length;
  const allSelected = visibleStreetIds.length > 0 && selectedVisibleCount === visibleStreetIds.length;
  const someSelected = selectedVisibleCount > 0 && !allSelected;

  const saveMutation = useMutation({
    mutationFn: async (state: RegionEditorState) => {
      const labels: Record<string, string> = { 'zh-CN': state.zhName.trim() };
      if (state.enName.trim()) {
        labels['en-US'] = state.enName.trim();
      }
      const parentId =
        state.level === 'city'
          ? null
          : state.level === 'district'
            ? state.cityId || null
            : state.districtId || null;

      if (state.mode === 'create') {
        return api.createRegion({
          level: state.level,
          parentId,
          labels,
          adcode: state.adcode.trim() || null,
          source: 'manual',
        });
      }
      return api.upsertRegion(state.id!, {
        level: state.level,
        parentId,
        labels,
        adcode: state.adcode.trim() || null,
        baseRev: state.rev,
      });
    },
    onSuccess: async env => {
      await invalidateFromDataChanged(queryClient, session.tenantId, env.meta.dataChanged);
      setEditor(null);
      setFormError(null);
      setNotice({
        status: 'success',
        title: locale === 'en-US' ? 'Region saved' : '行政区划已保存',
      });
    },
    onError: err => {
      const p = formatApiProblemMessage(err, locale);
      setFormError(`${p.title}: ${p.description}`);
      setNotice({ status: 'error', title: p.title, description: p.description });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (target: DeleteTarget) => {
      if (target.kind === 'single') {
        return api.deleteRegion(target.region.id, target.region.rev);
      }
      return api.batchDeleteRegions(target.regionIds);
    },
    onSuccess: async (env, target) => {
      await invalidateFromDataChanged(queryClient, session.tenantId, env.meta.dataChanged);
      if (target.kind === 'batch') {
        setSelectedStreetIds([]);
      } else {
        setSelectedStreetIds(prev => prev.filter(id => id !== target.region.id));
      }
      setDeleteTarget(null);
      setDeleteError(null);
      setNotice({
        status: 'success',
        title: locale === 'en-US' ? 'Region deleted' : '行政区划已删除',
      });
    },
    onError: err => {
      const p = formatApiProblemMessage(err, locale);
      setDeleteError(`${p.title}: ${p.description}`);
      setNotice({ status: 'error', title: p.title, description: p.description });
    },
  });

  const openCreateRegion = (level: RegionLevel, defaultCityId?: string, defaultDistrictId?: string) => {
    setFormError(null);
    const cityId =
      defaultCityId ||
      activeCityId ||
      (activeDistrictId ? byId.get(activeDistrictId)?.parentId ?? '' : '') ||
      cities[0]?.id ||
      '';
    const districtId =
      defaultDistrictId ||
      activeDistrictId ||
      districts.find(d => d.parentId === cityId)?.id ||
      districts[0]?.id ||
      '';
    setEditor({
      mode: 'create',
      level,
      id: null,
      rev: 0,
      cityId,
      districtId,
      zhName: '',
      enName: '',
      adcode: '',
    });
  };

  const openEditRegion = (region: RegionRecord) => {
    setFormError(null);
    let cityId = '';
    let districtId = '';
    if (region.level === 'district') {
      cityId = region.parentId ?? '';
    } else if (region.level === 'street') {
      districtId = region.parentId ?? '';
      cityId = districtId ? byId.get(districtId)?.parentId ?? '' : '';
    }
    setEditor({
      mode: 'edit',
      level: region.level,
      id: region.id,
      rev: region.rev,
      cityId,
      districtId,
      zhName: region.labels['zh-CN'] ?? region.name,
      enName: region.labels['en-US'] ?? '',
      adcode: region.adcode ?? '',
    });
  };

  const handleSave = () => {
    if (!editor) return;
    if (!editor.zhName.trim()) {
      setFormError(locale === 'en-US' ? 'Region name is required.' : '请填写区划名称。');
      return;
    }
    if (editor.level === 'district' && !editor.cityId) {
      setFormError(locale === 'en-US' ? 'Parent city is required.' : '请选择所属城市。');
      return;
    }
    if (editor.level === 'street' && !editor.districtId) {
      setFormError(locale === 'en-US' ? 'Parent district is required.' : '请选择所属行政区。');
      return;
    }
    setFormError(null);
    saveMutation.mutate(editor);
  };

  const editorDistrictOptions = useMemo(() => {
    if (!editor || editor.level !== 'street') return [];
    const list = editor.cityId
      ? districts.filter(d => d.parentId === editor.cityId)
      : districts;
    return list.map(d => ({
      value: d.id,
      label: getMonolingualLabel(d.labels, locale, d.name),
    }));
  }, [editor, districts, locale]);

  const toggleCityCollapse = (cityId: string) => {
    setCollapsedCityIds(prev => {
      const next = new Set(prev);
      if (next.has(cityId)) next.delete(cityId);
      else next.add(cityId);
      return next;
    });
  };

  if (treeQuery.isPending) {
    return (
      <Text type="body" color="secondary">
        {msg.common.loading}
      </Text>
    );
  }

  if (treeQuery.isError) {
    const p = formatApiProblemMessage(treeQuery.error, locale);
    return <Banner status="error" title={p.title} description={p.description} />;
  }

  const allRegionsLabel = locale === 'en-US' ? 'All Regions' : '全部行政区划';
  const activeScopeTitle = activeDistrictId
    ? getMonolingualLabel(byId.get(activeDistrictId)?.labels, locale, byId.get(activeDistrictId)?.name ?? '')
    : activeCityId
      ? getMonolingualLabel(byId.get(activeCityId)?.labels, locale, byId.get(activeCityId)?.name ?? '')
      : allRegionsLabel;

  return (
    <VStack gap={4} width="100%">
      <HStack hAlign="between" vAlign="center" wrap="wrap" gap={3} width="100%">
        <HStack gap={2} vAlign="center" wrap="wrap">
          <Token
            size="sm"
            color="blue"
            label={locale === 'en-US' ? `${cities.length} Cities` : `${cities.length} 城市`}
          />
          <Token
            size="sm"
            color="teal"
            label={locale === 'en-US' ? `${districts.length} Districts` : `${districts.length} 行政区`}
          />
          <Token
            size="sm"
            color="gray"
            label={locale === 'en-US' ? `${streets.length} Streets` : `${streets.length} 街道`}
          />
        </HStack>
        <HStack gap={2} vAlign="center" wrap="wrap">
          <Button
            label={locale === 'en-US' ? 'Add City' : '新增城市'}
            variant="secondary"
            size="sm"
            icon={<Icon icon={PlusIcon} size="sm" />}
            isDisabled={!canWrite}
            onClick={() => openCreateRegion('city')}
          />
          <Button
            label={locale === 'en-US' ? 'Add District' : '新增行政区'}
            variant="secondary"
            size="sm"
            icon={<Icon icon={FolderPlusIcon} size="sm" />}
            isDisabled={!canWrite || cities.length === 0}
            onClick={() => openCreateRegion('district')}
          />
        </HStack>
      </HStack>

      <HStack className="bb-region-dict-grid" width="100%" vAlign="start">
        {/* Left: City / District 2-level hierarchy tree */}
        <VStack gap={0} className="bb-surface-panel" width="100%">
          <VStack gap={2} padding={3} width="100%">
            <HStack hAlign="between" vAlign="center" gap={2} width="100%">
              <HStack gap={1.5} vAlign="center">
                <Icon icon={BuildingOffice2Icon} size="sm" color="secondary" />
                <Text type="label" weight="semibold">
                  {locale === 'en-US' ? 'City / District Tree' : '市 / 行政区目录'}
                </Text>
              </HStack>
              <IconButton
                label={locale === 'en-US' ? 'Add City' : '新增城市'}
                variant="ghost"
                size="sm"
                icon={<Icon icon={PlusIcon} size="sm" />}
                isDisabled={!canWrite}
                onClick={() => openCreateRegion('city')}
              />
            </HStack>
            <FilterSearchInput
              label={locale === 'en-US' ? 'Filter cities or districts' : '搜索市或区'}
              placeholder={locale === 'en-US' ? 'Filter city / district…' : '搜索市、区或编码…'}
              value={treeSearch}
              onChange={setTreeSearch}
            />
          </VStack>
          <Divider />
          <VStack gap={1} padding={2} width="100%">
            <HStack
              className="bb-region-tree-node"
              data-selected={!activeCityId && !activeDistrictId ? 'true' : undefined}
              hAlign="between"
              vAlign="center"
              width="100%"
            >
              <Button
                label={allRegionsLabel}
                variant="ghost"
                size="sm"
                icon={<Icon icon={MapIcon} size="sm" />}
                onClick={() => onUpdateSearch({ cityId: '', districtId: '' })}
              />
              <Badge
                label={streets.length}
                variant={!activeCityId && !activeDistrictId ? 'info' : 'neutral'}
              />
            </HStack>

            {filteredTree.map(cityNode => {
              const cityLabel = getMonolingualLabel(cityNode.region.labels, locale, cityNode.region.name);
              const isCollapsed = !treeSearch.trim() && collapsedCityIds.has(cityNode.region.id);
              const isCitySelected = activeCityId === cityNode.region.id;

              return (
                <VStack key={cityNode.region.id} gap={0.5} width="100%">
                  <HStack
                    className="bb-region-tree-node"
                    data-selected={isCitySelected ? 'true' : undefined}
                    hAlign="between"
                    vAlign="center"
                    gap={1}
                    width="100%"
                  >
                    <HStack gap={0.5} vAlign="center">
                      <IconButton
                        label={isCollapsed ? `展开 ${cityLabel}` : `折叠 ${cityLabel}`}
                        variant="ghost"
                        size="sm"
                        icon={
                          <Icon
                            icon={isCollapsed ? ChevronRightIcon : ChevronDownIcon}
                            size="sm"
                            color="secondary"
                          />
                        }
                        onClick={() => toggleCityCollapse(cityNode.region.id)}
                      />
                      <Button
                        label={cityLabel}
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          onUpdateSearch({ cityId: cityNode.region.id, districtId: '' })
                        }
                      />
                    </HStack>
                    <HStack gap={0.5} vAlign="center">
                      <Text type="supporting" color="secondary" hasTabularNumbers>
                        {cityNode.streetCount}
                      </Text>
                      <IconButton
                        label={`编辑 ${cityLabel}`}
                        variant="ghost"
                        size="sm"
                        icon={<Icon icon={PencilSquareIcon} size="sm" />}
                        isDisabled={!canWrite}
                        onClick={() => openEditRegion(cityNode.region)}
                      />
                      <IconButton
                        label={`删除 ${cityLabel}`}
                        variant="ghost"
                        size="sm"
                        icon={<Icon icon={TrashIcon} size="sm" />}
                        isDisabled={!canWrite}
                        onClick={() => {
                          setDeleteError(null);
                          setDeleteTarget({ kind: 'single', region: cityNode.region });
                        }}
                      />
                    </HStack>
                  </HStack>

                  {!isCollapsed && cityNode.districts.length > 0 && (
                    <VStack gap={0.5} className="bb-region-tree-children">
                      {cityNode.districts.map(distNode => {
                        const distLabel = getMonolingualLabel(
                          distNode.region.labels,
                          locale,
                          distNode.region.name,
                        );
                        const isDistSelected = activeDistrictId === distNode.region.id;
                        return (
                          <HStack
                            key={distNode.region.id}
                            className="bb-region-tree-node"
                            data-selected={isDistSelected ? 'true' : undefined}
                            hAlign="between"
                            vAlign="center"
                            gap={1}
                            width="100%"
                          >
                            <Button
                              label={distLabel}
                              variant="ghost"
                              size="sm"
                              onClick={() =>
                                onUpdateSearch({
                                  cityId: cityNode.region.id,
                                  districtId: distNode.region.id,
                                })
                              }
                            />
                            <HStack gap={0.5} vAlign="center">
                              <Text type="supporting" color="secondary" hasTabularNumbers>
                                {distNode.streets.length}
                              </Text>
                              <IconButton
                                label={`编辑 ${distLabel}`}
                                variant="ghost"
                                size="sm"
                                icon={<Icon icon={PencilSquareIcon} size="sm" />}
                                isDisabled={!canWrite}
                                onClick={() => openEditRegion(distNode.region)}
                              />
                              <IconButton
                                label={`删除 ${distLabel}`}
                                variant="ghost"
                                size="sm"
                                icon={<Icon icon={TrashIcon} size="sm" />}
                                isDisabled={!canWrite}
                                onClick={() => {
                                  setDeleteError(null);
                                  setDeleteTarget({ kind: 'single', region: distNode.region });
                                }}
                              />
                            </HStack>
                          </HStack>
                        );
                      })}
                    </VStack>
                  )}
                </VStack>
              );
            })}
          </VStack>
        </VStack>

        {/* Right: Street ledger */}
        <VStack gap={0} className="bb-surface-panel" width="100%">
          <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2} padding={4} width="100%">
            <HStack gap={2} vAlign="center">
              <Icon icon={MapPinIcon} size="sm" color="secondary" />
              <Text type="label" weight="semibold">
                {activeScopeTitle}
              </Text>
              <Badge label={filteredStreets.length} variant="neutral" />
            </HStack>
            <HStack gap={2} vAlign="center" wrap="wrap">
              {activeSelectedIds.length > 0 && (
                <Button
                  label={
                    locale === 'en-US'
                      ? `Batch Delete (${activeSelectedIds.length})`
                      : `批量删除 (${activeSelectedIds.length})`
                  }
                  variant="destructive"
                  size="sm"
                  icon={<Icon icon={TrashIcon} size="sm" />}
                  isDisabled={!canWrite}
                  onClick={() => {
                    setDeleteError(null);
                    setDeleteTarget({ kind: 'batch', regionIds: activeSelectedIds });
                  }}
                />
              )}
              <Button
                label={locale === 'en-US' ? 'Add Street' : '新增街道'}
                variant="primary"
                size="sm"
                icon={<Icon icon={PlusIcon} size="sm" />}
                isDisabled={!canWrite || districts.length === 0}
                onClick={() => openCreateRegion('street')}
              />
            </HStack>
          </HStack>

          <Divider />

          {filteredStreets.length === 0 ? (
            <VStack padding={6} width="100%">
              <EmptyState
                isCompact
                icon={<Icon icon={MapPinIcon} size="md" />}
                title={msg.common.emptyTitle}
                description={msg.common.emptyDescription}
              />
            </VStack>
          ) : (
            <Table<StreetLedgerRow>
              data={filteredStreets}
              idKey="id"
              density="balanced"
              hasHover
              columns={[
                {
                  key: 'select',
                  header: (
                    <CheckboxInput
                      label={locale === 'en-US' ? 'Select all streets' : '全选街道'}
                      isLabelHidden
                      size="sm"
                      value={allSelected ? true : someSelected ? 'indeterminate' : false}
                      onChange={checked => {
                        if (checked) {
                          setSelectedStreetIds(prev =>
                            Array.from(new Set([...prev, ...visibleStreetIds])),
                          );
                        } else {
                          setSelectedStreetIds(prev =>
                            prev.filter(id => !visibleStreetIds.includes(id)),
                          );
                        }
                      }}
                    />
                  ),
                  width: pixel(44),
                  renderCell: row => (
                    <CheckboxInput
                      label={locale === 'en-US' ? `Select ${row.streetLabel}` : `选择 ${row.streetLabel}`}
                      isLabelHidden
                      size="sm"
                      value={activeSelectedIds.includes(row.id)}
                      onChange={checked => {
                        setSelectedStreetIds(prev =>
                          checked
                            ? Array.from(new Set([...prev, row.id]))
                            : prev.filter(id => id !== row.id),
                        );
                      }}
                    />
                  ),
                },
                {
                  key: 'streetLabel',
                  header: locale === 'en-US' ? 'Street' : '街道名称',
                  width: proportional(1.4, { minWidth: 140 }),
                  renderCell: row => (
                    <HStack gap={1.5} vAlign="center" wrap="wrap">
                      <Text type="body" weight="medium">
                        {row.streetLabel}
                      </Text>
                      <Token
                        size="sm"
                        color={row.street.source === 'amap_regeo' ? 'gray' : 'blue'}
                        label={
                          row.street.source === 'amap_regeo'
                            ? locale === 'en-US'
                              ? 'Amap'
                              : '高德建档'
                            : locale === 'en-US'
                              ? 'Manual'
                              : '人工维护'
                        }
                      />
                    </HStack>
                  ),
                },
                {
                  key: 'districtLabel',
                  header: locale === 'en-US' ? 'City / District' : '所属市 / 区',
                  width: proportional(1.2, { minWidth: 130 }),
                  renderCell: row => (
                    <Text type="body" color="secondary">
                      {row.cityLabel} / {row.districtLabel}
                    </Text>
                  ),
                },
                {
                  key: 'stopCount',
                  header: locale === 'en-US' ? 'Stops' : '关联站点',
                  width: pixel(88),
                  renderCell: row => (
                    <Text type="body" hasTabularNumbers>
                      {row.stopCount}
                    </Text>
                  ),
                },
                {
                  key: 'actions',
                  header: msg.common.actions,
                  width: pixel(136),
                  align: 'end',
                  renderCell: row => (
                    <HStack gap={1} hAlign="end">
                      <IconButton
                        label={`编辑 ${row.streetLabel}`}
                        variant="ghost"
                        size="sm"
                        icon={<Icon icon={PencilSquareIcon} size="sm" />}
                        isDisabled={!canWrite}
                        onClick={() => openEditRegion(row.street)}
                      />
                      <IconButton
                        label={`删除 ${row.streetLabel}`}
                        variant="ghost"
                        size="sm"
                        icon={<Icon icon={TrashIcon} size="sm" />}
                        isDisabled={!canWrite}
                        onClick={() => {
                          setDeleteError(null);
                          setDeleteTarget({ kind: 'single', region: row.street });
                        }}
                      />
                    </HStack>
                  ),
                },
              ]}
            />
          )}
        </VStack>
      </HStack>

      <Dialog
        isOpen={Boolean(editor)}
        onOpenChange={open => {
          if (!open) setEditor(null);
        }}
        width={480}
      >
        {editor && (
          <VStack gap={4} padding={5} width="100%">
            <DialogHeader
              title={
                editor.mode === 'create'
                  ? locale === 'en-US'
                    ? `Add ${editor.level}`
                    : editor.level === 'city'
                      ? '新增城市'
                      : editor.level === 'district'
                        ? '新增行政区'
                        : '新增街道'
                  : locale === 'en-US'
                    ? `Edit ${editor.level}`
                    : editor.level === 'city'
                      ? '编辑城市'
                      : editor.level === 'district'
                        ? '编辑行政区'
                        : '编辑街道（支持跨区迁移）'
              }
            />
            {formError && <Banner status="error" title={formError} />}
            <VStack gap={4} width="100%">
              {editor.level !== 'city' && (
                <FormField label={locale === 'en-US' ? 'City' : '所属城市'} required>
                  <Selector
                    label={locale === 'en-US' ? 'City' : '所属城市'}
                    isLabelHidden
                    width="100%"
                    value={editor.cityId}
                    onChange={nextCityId => {
                      const nextDist = districts.find(d => d.parentId === nextCityId)?.id ?? '';
                      setEditor({ ...editor, cityId: nextCityId, districtId: nextDist });
                    }}
                    options={cities.map(c => ({
                      value: c.id,
                      label: getMonolingualLabel(c.labels, locale, c.name),
                    }))}
                  />
                </FormField>
              )}
              {editor.level === 'street' && (
                <FormField
                  label={locale === 'en-US' ? 'District' : '所属行政区'}
                  required
                  description={
                    editor.mode === 'edit'
                      ? locale === 'en-US'
                        ? 'Changing district migrates this street across districts.'
                        : '修改所属行政区可将街道跨区迁移。'
                      : undefined
                  }
                >
                  <Selector
                    label={locale === 'en-US' ? 'District' : '所属行政区'}
                    isLabelHidden
                    width="100%"
                    value={editor.districtId}
                    onChange={nextDistId => setEditor({ ...editor, districtId: nextDistId })}
                    options={editorDistrictOptions}
                  />
                </FormField>
              )}
              <FormField label={locale === 'en-US' ? 'Name (zh-CN)' : '中文名称'} required>
                <TextInput
                  label={locale === 'en-US' ? 'Name (zh-CN)' : '中文名称'}
                  isLabelHidden
                  value={editor.zhName}
                  onChange={val => setEditor({ ...editor, zhName: val })}
                />
              </FormField>
              <FormField label={locale === 'en-US' ? 'Name (en-US)' : '英文名称'}>
                <TextInput
                  label={locale === 'en-US' ? 'Name (en-US)' : '英文名称'}
                  isLabelHidden
                  value={editor.enName}
                  onChange={val => setEditor({ ...editor, enName: val })}
                />
              </FormField>
              <FormField label={locale === 'en-US' ? 'Admin Code (adcode)' : '行政区划编码'}>
                <TextInput
                  label={locale === 'en-US' ? 'Admin Code (adcode)' : '行政区划编码'}
                  isLabelHidden
                  value={editor.adcode}
                  placeholder="320213001"
                  onChange={val => setEditor({ ...editor, adcode: val })}
                />
              </FormField>
            </VStack>
            <HStack gap={2} hAlign="end" width="100%">
              <StackItem size="static">
                <Button label={msg.common.cancel} variant="ghost" onClick={() => setEditor(null)} />
              </StackItem>
              <StackItem size="static">
                <Button
                  label={msg.common.save}
                  variant="primary"
                  isLoading={saveMutation.isPending}
                  onClick={handleSave}
                />
              </StackItem>
            </HStack>
          </VStack>
        )}
      </Dialog>

      <Dialog
        isOpen={Boolean(deleteTarget)}
        onOpenChange={open => {
          if (!open) {
            setDeleteTarget(null);
            setDeleteError(null);
          }
        }}
        width={460}
      >
        {deleteTarget && (
          <VStack gap={4} padding={5}>
            <DialogHeader
              title={msg.common.confirmDelete}
              subtitle={
                deleteTarget.kind === 'single'
                  ? getMonolingualLabel(deleteTarget.region.labels, locale, deleteTarget.region.name)
                  : locale === 'en-US'
                    ? `Delete ${deleteTarget.regionIds.length} selected streets`
                    : `批量删除已选 ${deleteTarget.regionIds.length} 条街道`
              }
            />
            {deleteError && <Banner status="error" title={deleteError} />}
            <HStack gap={2} hAlign="end" width="100%">
              <Button
                label={msg.common.cancel}
                variant="ghost"
                onClick={() => {
                  setDeleteTarget(null);
                  setDeleteError(null);
                }}
              />
              <Button
                label={msg.common.confirmDelete}
                variant="destructive"
                isLoading={deleteMutation.isPending}
                onClick={() => deleteMutation.mutate(deleteTarget)}
              />
            </HStack>
          </VStack>
        )}
      </Dialog>
    </VStack>
  );
}

import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { Divider } from '@astryxdesign/core/Divider';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Grid } from '@astryxdesign/core/Grid';
import { Icon } from '@astryxdesign/core/Icon';
import { IconButton } from '@astryxdesign/core/IconButton';
import { HStack, VStack } from '@astryxdesign/core/Layout';
import { NumberInput } from '@astryxdesign/core/NumberInput';
import { Selector } from '@astryxdesign/core/Selector';
import { Table, pixel, proportional } from '@astryxdesign/core/Table';
import { Heading, Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Token } from '@astryxdesign/core/Token';
import {
  ArrowDownIcon,
  ArrowUpIcon,
  MapPinIcon,
  PencilSquareIcon,
  PlusIcon,
  TrashIcon,
} from '@heroicons/react/24/outline';
import { useApiClient, useSession } from '../../api/ApiContext';
import { formatApiProblemMessage } from '../../api/errors';
import type { LandmarkCategoryRecord, LandmarkRecord } from '../../api/types';
import { FormField } from '../../components/FormField';
import { getMonolingualLabel } from '../../i18n/locale';
import { getMessages } from '../../i18n/messages';
import { invalidateFromDataChanged } from '../../state/invalidation';
import { businessQueryKey } from '../../state/queryKeys';
import { useUiStore } from '../../state/uiStore';
import type { MasterSectionProps } from './sectionTypes';

const MAX_CATEGORIES = 20;

type CategoryRow = LandmarkCategoryRecord & Record<string, unknown>;
type LandmarkRow = LandmarkRecord & Record<string, unknown>;

interface CategoryEditorState {
  mode: 'create' | 'edit';
  id: string;
  rev?: number;
  code: string;
  zhName: string;
  enName: string;
  defaultRadiationRange: number;
}

interface EntryDraft {
  id?: string;
  label: string;
  lng: string;
  lat: string;
}

interface LandmarkEditorState {
  mode: 'create' | 'edit';
  id: string;
  rev?: number;
  categoryId: string;
  zhName: string;
  enName: string;
  radiationRange: number;
  locations: EntryDraft[];
}

type DeleteTarget =
  | { kind: 'category'; item: LandmarkCategoryRecord }
  | { kind: 'landmark'; item: LandmarkRecord };

export function LandmarksSection({ locale, search, onUpdateSearch }: MasterSectionProps) {
  const api = useApiClient();
  const { session } = useSession();
  const queryClient = useQueryClient();
  const setNotice = useUiStore(s => s.setNotice);
  const msg = getMessages(locale);

  const canWrite = session.permissions.includes('busbox.master.write');

  const categoriesQuery = useQuery<LandmarkCategoryRecord[]>({
    queryKey: businessQueryKey(session.tenantId, { kind: 'live' }, 'landmarks', {
      view: 'categories',
    }),
    queryFn: async ({ signal }) => {
      const res = await api.listLandmarkCategories({ includeDisabled: true }, signal);
      return res.data.items;
    },
  });

  const landmarksQuery = useQuery<LandmarkRecord[]>({
    queryKey: businessQueryKey(session.tenantId, { kind: 'live' }, 'landmarks', {
      view: 'entries',
    }),
    queryFn: async ({ signal }) => {
      const res = await api.listLandmarks({}, signal);
      return res.data.items;
    },
  });

  const sortedCategories = useMemo(
    () => [...(categoriesQuery.data ?? [])].sort((a, b) => a.priority - b.priority),
    [categoriesQuery.data],
  );

  const filteredLandmarks = useMemo(() => {
    const kw = search.q.trim().toLowerCase();
    return (landmarksQuery.data ?? []).filter(item => {
      if (search.category && item.categoryId !== search.category) return false;
      if (search.status === 'enabled' && !item.enabled) return false;
      if (search.status === 'disabled' && item.enabled) return false;
      if (kw) {
        const hay = `${getMonolingualLabel(item.labels, locale, item.name)} ${item.name} ${item.enName ?? ''} ${item.locations.map(l => l.label ?? '').join(' ')}`.toLowerCase();
        if (!hay.includes(kw)) return false;
      }
      return true;
    });
  }, [landmarksQuery.data, search.category, search.status, search.q, locale]);

  const [catEditor, setCatEditor] = useState<CategoryEditorState | null>(null);
  const [lmEditor, setLmEditor] = useState<LandmarkEditorState | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const reorderMutation = useMutation({
    mutationFn: (orderedIds: string[]) => api.reorderLandmarkCategories(orderedIds),
    onSuccess: async env => {
      await invalidateFromDataChanged(queryClient, session.tenantId, env.meta.dataChanged);
      setNotice({
        status: 'success',
        title: locale === 'en-US' ? 'Category priority updated' : '地标大类优先级已更新',
      });
    },
    onError: err => {
      const p = formatApiProblemMessage(err, locale);
      setNotice({ status: 'error', title: p.title, description: p.description });
    },
  });

  const saveCategoryMutation = useMutation({
    mutationFn: (state: CategoryEditorState) => {
      const labels: Record<string, string> = { 'zh-CN': state.zhName.trim() };
      if (state.enName.trim()) labels['en-US'] = state.enName.trim();
      return api.upsertLandmarkCategory(state.id, {
        ...(state.mode === 'create' ? { code: state.code.trim() } : {}),
        labels,
        defaultRadiationRange: state.defaultRadiationRange,
        baseRev: state.rev,
      });
    },
    onSuccess: async env => {
      await invalidateFromDataChanged(queryClient, session.tenantId, env.meta.dataChanged);
      setCatEditor(null);
      setFormError(null);
      setNotice({
        status: 'success',
        title: locale === 'en-US' ? 'Landmark category saved' : '地标类别已保存',
      });
    },
    onError: err => {
      const p = formatApiProblemMessage(err, locale);
      setFormError(`${p.title}: ${p.description}`);
      setNotice({ status: 'error', title: p.title, description: p.description });
    },
  });

  const saveLandmarkMutation = useMutation({
    mutationFn: (state: LandmarkEditorState) => {
      const labels: Record<string, string> = { 'zh-CN': state.zhName.trim() };
      if (state.enName.trim()) labels['en-US'] = state.enName.trim();
      return api.upsertLandmark(state.id, {
        categoryId: state.categoryId,
        labels,
        radiationRange: state.radiationRange,
        locations: state.locations.map(loc => ({
          ...(loc.id ? { id: loc.id } : {}),
          label: loc.label.trim() || null,
          lng: Number(loc.lng),
          lat: Number(loc.lat),
        })),
        baseRev: state.rev,
      });
    },
    onSuccess: async env => {
      await invalidateFromDataChanged(queryClient, session.tenantId, env.meta.dataChanged);
      setLmEditor(null);
      setFormError(null);
      setNotice({
        status: 'success',
        title: locale === 'en-US' ? 'Landmark saved' : '空间地标已保存',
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
      if (target.kind === 'category') {
        const res = await api.deleteLandmarkCategory(target.item.id, target.item.rev);
        return res.meta;
      }
      const res = await api.deleteLandmark(target.item.id, target.item.rev);
      return res.meta;
    },
    onSuccess: async meta => {
      await invalidateFromDataChanged(queryClient, session.tenantId, meta.dataChanged);
      setDeleteTarget(null);
      setDeleteError(null);
      setNotice({
        status: 'success',
        title: locale === 'en-US' ? 'Deleted successfully' : '已删除',
      });
    },
    onError: err => {
      const p = formatApiProblemMessage(err, locale);
      setDeleteError(`${p.title}: ${p.description}`);
      setNotice({ status: 'error', title: p.title, description: p.description });
    },
  });

  const moveCategory = (index: number, delta: -1 | 1) => {
    const targetIdx = index + delta;
    if (targetIdx < 0 || targetIdx >= sortedCategories.length) return;
    const ids = sortedCategories.map(c => c.id);
    const [moved] = ids.splice(index, 1);
    ids.splice(targetIdx, 0, moved);
    reorderMutation.mutate(ids);
  };

  const handleSaveCategory = () => {
    if (!catEditor) return;
    if (!catEditor.zhName.trim()) {
      setFormError(locale === 'en-US' ? 'Category name is required.' : '请填写类别名称。');
      return;
    }
    if (catEditor.mode === 'create' && !/^[a-z0-9_-]+$/.test(catEditor.code.trim())) {
      setFormError(
        locale === 'en-US'
          ? 'Category identifier must match lowercase letters, digits, _ or -.'
          : '类别编码仅支持小写字母、数字、下划线或短横线。',
      );
      return;
    }
    if (catEditor.defaultRadiationRange < 1 || catEditor.defaultRadiationRange > 9999) {
      setFormError(
        locale === 'en-US' ? 'Default range must be 1–9999 m.' : '默认辐射半径须在 1–9999 米之间。',
      );
      return;
    }
    setFormError(null);
    saveCategoryMutation.mutate(catEditor);
  };

  const handleSaveLandmark = () => {
    if (!lmEditor) return;
    if (!lmEditor.zhName.trim()) {
      setFormError(locale === 'en-US' ? 'Landmark name is required.' : '请填写地标名称。');
      return;
    }
    if (lmEditor.radiationRange < 1 || lmEditor.radiationRange > 9999) {
      setFormError(
        locale === 'en-US' ? 'Radiation range must be 1–9999 m.' : '独立辐射半径须在 1–9999 米之间。',
      );
      return;
    }
    if (lmEditor.locations.length === 0) {
      setFormError(locale === 'en-US' ? 'At least one entrance coordinate is required.' : '至少需要 1 个入口坐标。');
      return;
    }
    for (const loc of lmEditor.locations) {
      const lng = Number(loc.lng);
      const lat = Number(loc.lat);
      if (!Number.isFinite(lng) || !Number.isFinite(lat) || lng < -180 || lng > 180 || lat < -90 || lat > 90) {
        setFormError(
          locale === 'en-US'
            ? 'Every entry must have valid GCJ-02 longitude (-180..180) and latitude (-90..90).'
            : '每个入口须填写有效的 GCJ-02 经纬度。',
        );
        return;
      }
    }
    setFormError(null);
    saveLandmarkMutation.mutate(lmEditor);
  };

  if (categoriesQuery.isPending || landmarksQuery.isPending) {
    return (
      <Text type="body" color="secondary">
        {msg.common.loading}
      </Text>
    );
  }

  if (categoriesQuery.isError || landmarksQuery.isError) {
    const err = categoriesQuery.error ?? landmarksQuery.error;
    const p = formatApiProblemMessage(err, locale);
    return <Banner status="error" title={p.title} description={p.description} />;
  }

  return (
    <VStack gap={8} width="100%">
      {/* Subsection A: Landmark Categories with ascending priority reorder */}
      <VStack gap={3} width="100%">
        <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2} width="100%">
          <HStack gap={2} vAlign="center">
            <Heading level={3}>
              {locale === 'en-US'
                ? 'Landmark Categories (Priority 1 = Highest)'
                : '地标大类优先级（升序：1 最高）'}
            </Heading>
            <Badge label={`${sortedCategories.length}/${MAX_CATEGORIES}`} variant="neutral" />
          </HStack>
          <Button
            label={locale === 'en-US' ? 'Add Category' : '新增地标类别'}
            variant="secondary"
            size="sm"
            icon={<Icon icon={PlusIcon} size="sm" />}
            isDisabled={!canWrite || sortedCategories.length >= MAX_CATEGORIES}
            onClick={() => {
              setFormError(null);
              setCatEditor({
                mode: 'create',
                id: api.newEntityId(),
                code: '',
                zhName: '',
                enName: '',
                defaultRadiationRange: 300,
              });
            }}
          />
        </HStack>

        <Table<CategoryRow>
          data={sortedCategories as CategoryRow[]}
          idKey="id"
          density="balanced"
          columns={[
            {
              key: 'priority',
              header: locale === 'en-US' ? 'Priority' : '优先级',
              width: pixel(88),
              renderCell: row => <Text type="code">#{row.priority}</Text>,
            },
            {
              key: 'labels',
              header: locale === 'en-US' ? 'Category' : '类别名称',
              width: proportional(1.4, { minWidth: 160 }),
              renderCell: row => (
                <HStack gap={2} vAlign="center">
                  <Text type="body" weight="medium">
                    {getMonolingualLabel(row.labels, locale)}
                  </Text>
                  {row.isSystem && <Token size="sm" color="gray" label={msg.common.systemPreset} />}
                </HStack>
              ),
            },
            {
              key: 'defaultRadiationRange',
              header: locale === 'en-US' ? 'Default Range' : '新建默认半径',
              width: pixel(128),
              renderCell: row => (
                <Text type="body" hasTabularNumbers>
                  {row.defaultRadiationRange} m
                </Text>
              ),
            },
            {
              key: 'actions',
              header: msg.common.actions,
              width: pixel(190),
              align: 'end',
              renderCell: row => {
                const idx = sortedCategories.findIndex(c => c.id === row.id);
                const catLabel = getMonolingualLabel(row.labels, locale);
                return (
                  <HStack gap={1} hAlign="end">
                    <IconButton
                      label={locale === 'en-US' ? `Move ${catLabel} up` : `提高 ${catLabel} 优先级`}
                      variant="ghost"
                      size="sm"
                      icon={<Icon icon={ArrowUpIcon} size="sm" />}
                      isDisabled={!canWrite || idx <= 0 || reorderMutation.isPending}
                      onClick={() => moveCategory(idx, -1)}
                    />
                    <IconButton
                      label={locale === 'en-US' ? `Move ${catLabel} down` : `降低 ${catLabel} 优先级`}
                      variant="ghost"
                      size="sm"
                      icon={<Icon icon={ArrowDownIcon} size="sm" />}
                      isDisabled={
                        !canWrite || idx >= sortedCategories.length - 1 || reorderMutation.isPending
                      }
                      onClick={() => moveCategory(idx, 1)}
                    />
                    <IconButton
                      label={locale === 'en-US' ? `Edit ${catLabel}` : `编辑类别 ${catLabel}`}
                      variant="ghost"
                      size="sm"
                      icon={<Icon icon={PencilSquareIcon} size="sm" />}
                      isDisabled={!canWrite}
                      onClick={() => {
                        setFormError(null);
                        setCatEditor({
                          mode: 'edit',
                          id: row.id,
                          rev: row.rev,
                          code: row.code,
                          zhName: row.labels['zh-CN'] ?? '',
                          enName: row.labels['en-US'] ?? '',
                          defaultRadiationRange: row.defaultRadiationRange,
                        });
                      }}
                    />
                    {!row.isSystem && (
                      <IconButton
                        label={locale === 'en-US' ? `Delete ${catLabel}` : `删除类别 ${catLabel}`}
                        variant="ghost"
                        size="sm"
                        icon={<Icon icon={TrashIcon} size="sm" />}
                        isDisabled={!canWrite}
                        onClick={() => {
                          setDeleteError(null);
                          setDeleteTarget({ kind: 'category', item: row });
                        }}
                      />
                    )}
                  </HStack>
                );
              },
            },
          ]}
        />
      </VStack>

      <Divider />

      {/* Subsection B: Multi-entry Landmarks */}
      <VStack gap={3} width="100%">
        <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2} width="100%">
          <HStack gap={2} vAlign="center" wrap="wrap">
            <Heading level={3}>
              {locale === 'en-US'
                ? 'Multi-Entry Landmarks (Independent Radius 1–9999 m)'
                : '多入口空间地标（独立辐射半径生效）'}
            </Heading>
            <Selector
              label={locale === 'en-US' ? 'Filter Category' : '按类别筛选'}
              isLabelHidden
              size="sm"
              width={180}
              value={search.category || '__all__'}
              onChange={val => onUpdateSearch({ category: val === '__all__' ? '' : val })}
              options={[
                { value: '__all__', label: locale === 'en-US' ? 'All Categories' : '全部类别' },
                ...sortedCategories.map(c => ({
                  value: c.id,
                  label: getMonolingualLabel(c.labels, locale),
                })),
              ]}
            />
          </HStack>
          <Button
            label={locale === 'en-US' ? 'Add Landmark' : '新增地标'}
            variant="primary"
            size="sm"
            icon={<Icon icon={PlusIcon} size="sm" />}
            isDisabled={!canWrite || sortedCategories.length === 0}
            onClick={() => {
              const defaultCat = sortedCategories[0];
              setFormError(null);
              setLmEditor({
                mode: 'create',
                id: api.newEntityId(),
                categoryId: defaultCat.id,
                zhName: '',
                enName: '',
                radiationRange: defaultCat.defaultRadiationRange,
                locations: [{ label: locale === 'en-US' ? 'Main Entrance' : '主入口', lng: '120.3012', lat: '31.5768' }],
              });
            }}
          />
        </HStack>

        {filteredLandmarks.length === 0 ? (
          <EmptyState
            isCompact
            icon={<Icon icon={MapPinIcon} size="md" />}
            title={msg.common.emptyTitle}
            description={msg.common.emptyDescription}
          />
        ) : (
          <Table<LandmarkRow>
            data={filteredLandmarks as LandmarkRow[]}
            idKey="id"
            density="balanced"
            hasHover
            columns={[
              {
                key: 'name',
                header: locale === 'en-US' ? 'Landmark & Entries' : '地标与多入口坐标',
                width: proportional(1.8, { minWidth: 220 }),
                renderCell: row => (
                  <VStack gap={0.5}>
                    <HStack gap={2} vAlign="center" wrap="wrap">
                      <Text type="body" weight="medium">
                        {getMonolingualLabel(row.labels, locale, row.name)}
                      </Text>
                      <Token
                        size="sm"
                        color={row.isSubway ? 'red' : 'blue'}
                        label={getMonolingualLabel(row.categoryLabels, locale)}
                      />
                    </HStack>
                    <Text type="supporting" color="secondary" hasTabularNumbers>
                      {row.locations
                        .map(l => `${l.label ?? (locale === 'en-US' ? 'Entry' : '入口')} (${l.lng.toFixed(4)}, ${l.lat.toFixed(4)})`)
                        .join(' · ')}
                    </Text>
                  </VStack>
                ),
              },
              {
                key: 'radiationRange',
                header: locale === 'en-US' ? 'Radius' : '独立辐射半径',
                width: pixel(120),
                renderCell: row => (
                  <Text type="body" hasTabularNumbers>
                    {row.radiationRange} m
                  </Text>
                ),
              },
              {
                key: 'actions',
                header: msg.common.actions,
                width: pixel(136),
                align: 'end',
                renderCell: row => {
                  const lmLabel = getMonolingualLabel(row.labels, locale, row.name);
                  return (
                    <HStack gap={1} hAlign="end">
                      <IconButton
                        label={locale === 'en-US' ? `Edit ${lmLabel}` : `编辑地标 ${lmLabel}`}
                        variant="ghost"
                        size="sm"
                        icon={<Icon icon={PencilSquareIcon} size="sm" />}
                        isDisabled={!canWrite}
                        onClick={() => {
                          setFormError(null);
                          setLmEditor({
                            mode: 'edit',
                            id: row.id,
                            rev: row.rev,
                            categoryId: row.categoryId,
                            zhName: row.labels['zh-CN'] ?? row.name,
                            enName: row.labels['en-US'] ?? row.enName ?? '',
                            radiationRange: row.radiationRange,
                            locations: row.locations.map(l => ({
                              id: l.id,
                              label: l.label ?? '',
                              lng: String(l.lng),
                              lat: String(l.lat),
                            })),
                          });
                        }}
                      />
                      <IconButton
                        label={locale === 'en-US' ? `Delete ${lmLabel}` : `删除地标 ${lmLabel}`}
                        variant="ghost"
                        size="sm"
                        icon={<Icon icon={TrashIcon} size="sm" />}
                        isDisabled={!canWrite}
                        onClick={() => {
                          setDeleteError(null);
                          setDeleteTarget({ kind: 'landmark', item: row });
                        }}
                      />
                    </HStack>
                  );
                },
              },
            ]}
          />
        )}
      </VStack>

      {/* Category Create/Edit Dialog */}
      <Dialog
        isOpen={Boolean(catEditor)}
        onOpenChange={open => {
          if (!open) setCatEditor(null);
        }}
        width={460}
      >
        {catEditor && (
          <VStack gap={4} padding={5} width="100%">
            <DialogHeader
              title={
                catEditor.mode === 'create'
                  ? locale === 'en-US'
                    ? 'Add Landmark Category'
                    : '新增地标类别'
                  : locale === 'en-US'
                    ? 'Edit Landmark Category'
                    : '编辑地标类别'
              }
            />
            {formError && <Banner status="error" title={formError} />}
            <VStack gap={4} width="100%">
              {catEditor.mode === 'create' && (
                <FormField label={locale === 'en-US' ? 'Category Code' : '类别编码'} required>
                  <TextInput
                    label={locale === 'en-US' ? 'Category Code' : '类别编码'}
                    isLabelHidden
                    value={catEditor.code}
                    placeholder="hospital"
                    onChange={val => setCatEditor({ ...catEditor, code: val })}
                  />
                </FormField>
              )}
              <FormField label={locale === 'en-US' ? 'Name (zh-CN)' : '中文名称'} required>
                <TextInput
                  label={locale === 'en-US' ? 'Name (zh-CN)' : '中文名称'}
                  isLabelHidden
                  value={catEditor.zhName}
                  onChange={val => setCatEditor({ ...catEditor, zhName: val })}
                />
              </FormField>
              <FormField label={locale === 'en-US' ? 'Name (en-US)' : '英文名称'}>
                <TextInput
                  label={locale === 'en-US' ? 'Name (en-US)' : '英文名称'}
                  isLabelHidden
                  value={catEditor.enName}
                  onChange={val => setCatEditor({ ...catEditor, enName: val })}
                />
              </FormField>
              <FormField label={locale === 'en-US' ? 'Default Radiation Range (m)' : '默认辐射半径（米）'} required>
                <NumberInput
                  label={locale === 'en-US' ? 'Default Radiation Range (m)' : '默认辐射半径（米）'}
                  isLabelHidden
                  value={catEditor.defaultRadiationRange}
                  min={1}
                  max={9999}
                  units="m"
                  isWheelEnabled={false}
                  onChange={val => setCatEditor({ ...catEditor, defaultRadiationRange: val ?? 300 })}
                />
              </FormField>
            </VStack>
            <HStack gap={2} hAlign="end" width="100%">
              <Button label={msg.common.cancel} variant="ghost" onClick={() => setCatEditor(null)} />
              <Button
                label={msg.common.save}
                variant="primary"
                isLoading={saveCategoryMutation.isPending}
                onClick={handleSaveCategory}
              />
            </HStack>
          </VStack>
        )}
      </Dialog>

      {/* Multi-Entry Landmark Create/Edit Dialog */}
      <Dialog
        isOpen={Boolean(lmEditor)}
        onOpenChange={open => {
          if (!open) setLmEditor(null);
        }}
        width={600}
      >
        {lmEditor && (
          <VStack gap={4} padding={5} width="100%">
            <DialogHeader
              title={
                lmEditor.mode === 'create'
                  ? locale === 'en-US'
                    ? 'Add Multi-Entry Landmark'
                    : '新增多入口空间地标'
                  : locale === 'en-US'
                    ? 'Edit Landmark'
                    : '编辑空间地标'
              }
            />
            {formError && <Banner status="error" title={formError} />}
            <VStack gap={4} width="100%">
              <Grid columns={2} columnGap={3} rowGap={3}>
                <FormField label={locale === 'en-US' ? 'Category' : '所属类别'} required>
                  <Selector
                    label={locale === 'en-US' ? 'Category' : '所属类别'}
                    isLabelHidden
                    width="100%"
                    value={lmEditor.categoryId}
                    onChange={val => setLmEditor({ ...lmEditor, categoryId: val })}
                    options={sortedCategories.map(c => ({
                      value: c.id,
                      label: getMonolingualLabel(c.labels, locale),
                    }))}
                  />
                </FormField>
                <FormField label={locale === 'en-US' ? 'Radiation Range (1–9999 m)' : '独立辐射半径（1–9999 米）'} required>
                  <NumberInput
                    label={locale === 'en-US' ? 'Radiation Range (1–9999 m)' : '独立辐射半径（1–9999 米）'}
                    isLabelHidden
                    value={lmEditor.radiationRange}
                    min={1}
                    max={9999}
                    units="m"
                    isWheelEnabled={false}
                    onChange={val => setLmEditor({ ...lmEditor, radiationRange: val ?? 300 })}
                  />
                </FormField>
                <FormField label={locale === 'en-US' ? 'Name (zh-CN)' : '中文名称'} required>
                  <TextInput
                    label={locale === 'en-US' ? 'Name (zh-CN)' : '中文名称'}
                    isLabelHidden
                    value={lmEditor.zhName}
                    onChange={val => setLmEditor({ ...lmEditor, zhName: val })}
                  />
                </FormField>
                <FormField label={locale === 'en-US' ? 'Name (en-US)' : '英文名称'}>
                  <TextInput
                    label={locale === 'en-US' ? 'Name (en-US)' : '英文名称'}
                    isLabelHidden
                    value={lmEditor.enName}
                    onChange={val => setLmEditor({ ...lmEditor, enName: val })}
                  />
                </FormField>
              </Grid>

              <Divider />
              <HStack hAlign="between" vAlign="center" width="100%">
                <Text type="label" weight="semibold">
                  {locale === 'en-US' ? 'Entrance Coordinates (1..N)' : '多入口坐标列表（至少 1 个）'}
                </Text>
                <Button
                  label={locale === 'en-US' ? 'Add Entry' : '添加入口'}
                  size="sm"
                  variant="secondary"
                  icon={<Icon icon={PlusIcon} size="sm" />}
                  onClick={() =>
                    setLmEditor({
                      ...lmEditor,
                      locations: [...lmEditor.locations, { label: '', lng: '', lat: '' }],
                    })
                  }
                />
              </HStack>

              <VStack gap={3} width="100%">
                {lmEditor.locations.map((loc, idx) => (
                  <HStack key={idx} gap={2} vAlign="end" width="100%">
                    <TextInput
                      label={locale === 'en-US' ? `Entry ${idx + 1} Label` : `入口 ${idx + 1} 名称`}
                      size="sm"
                      value={loc.label}
                      placeholder={locale === 'en-US' ? 'Gate A' : '北门 / A口'}
                      onChange={val => {
                        const next = lmEditor.locations.map((it, i) =>
                          i === idx ? { ...it, label: val } : it,
                        );
                        setLmEditor({ ...lmEditor, locations: next });
                      }}
                    />
                    <TextInput
                      label={locale === 'en-US' ? `Entry ${idx + 1} Lng` : `入口 ${idx + 1} 经度`}
                      size="sm"
                      value={loc.lng}
                      placeholder="120.3012"
                      onChange={val => {
                        const next = lmEditor.locations.map((it, i) =>
                          i === idx ? { ...it, lng: val } : it,
                        );
                        setLmEditor({ ...lmEditor, locations: next });
                      }}
                    />
                    <TextInput
                      label={locale === 'en-US' ? `Entry ${idx + 1} Lat` : `入口 ${idx + 1} 纬度`}
                      size="sm"
                      value={loc.lat}
                      placeholder="31.5768"
                      onChange={val => {
                        const next = lmEditor.locations.map((it, i) =>
                          i === idx ? { ...it, lat: val } : it,
                        );
                        setLmEditor({ ...lmEditor, locations: next });
                      }}
                    />
                    <IconButton
                      label={locale === 'en-US' ? `Remove entry ${idx + 1}` : `移除入口 ${idx + 1}`}
                      variant="ghost"
                      size="sm"
                      icon={<Icon icon={TrashIcon} size="sm" />}
                      isDisabled={lmEditor.locations.length <= 1}
                      onClick={() => {
                        const next = lmEditor.locations.filter((_, i) => i !== idx);
                        setLmEditor({ ...lmEditor, locations: next });
                      }}
                    />
                  </HStack>
                ))}
              </VStack>
            </VStack>
            <HStack gap={2} hAlign="end" width="100%">
              <Button label={msg.common.cancel} variant="ghost" onClick={() => setLmEditor(null)} />
              <Button
                label={msg.common.save}
                variant="primary"
                isLoading={saveLandmarkMutation.isPending}
                onClick={handleSaveLandmark}
              />
            </HStack>
          </VStack>
        )}
      </Dialog>

      {/* Delete Protection Dialog (LANDMARK_CATEGORY_IN_USE / LANDMARK_LINKED_TO_METRO) */}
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
              subtitle={getMonolingualLabel(deleteTarget.item.labels, locale)}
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

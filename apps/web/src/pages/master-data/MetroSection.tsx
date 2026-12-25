import { useMemo, useState, type CSSProperties } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { Divider } from '@astryxdesign/core/Divider';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Icon } from '@astryxdesign/core/Icon';
import { IconButton } from '@astryxdesign/core/IconButton';
import { HStack, VStack } from '@astryxdesign/core/Layout';
import { List, ListItem } from '@astryxdesign/core/List';
import { Selector } from '@astryxdesign/core/Selector';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Token } from '@astryxdesign/core/Token';
import {
  ArrowDownIcon,
  ArrowUpIcon,
  Bars3Icon,
  PencilSquareIcon,
  PlusIcon,
  RectangleGroupIcon,
  TrashIcon,
} from '@heroicons/react/24/outline';
import { useApiClient, useSession } from '../../api/ApiContext';
import { formatApiProblemMessage } from '../../api/errors';
import type { LandmarkRecord, MetroLineRecord } from '../../api/types';
import { FormField } from '../../components/FormField';
import { getMonolingualLabel } from '../../i18n/locale';
import { getMessages } from '../../i18n/messages';
import { invalidateFromDataChanged } from '../../state/invalidation';
import { businessQueryKey } from '../../state/queryKeys';
import { useUiStore } from '../../state/uiStore';
import type { MasterSectionProps } from './sectionTypes';

const HEX_COLOR_RE = /^#[0-9A-Fa-f]{6}$/;

function safeSwatchStyle(hex: string): CSSProperties | undefined {
  if (!HEX_COLOR_RE.test(hex.trim())) {
    return undefined;
  }
  return { '--bb-metro-color': hex.trim().toUpperCase() } as CSSProperties;
}

interface MetroLineEditorState {
  mode: 'create' | 'edit';
  id: string;
  rev?: number;
  lineCode: string;
  zhName: string;
  enName: string;
  colorHex: string;
}

interface StationOrderEditorState {
  metroLine: MetroLineRecord;
  orderedLandmarkIds: string[];
  addLandmarkId: string;
}

export function MetroSection({ locale, search }: MasterSectionProps) {
  const api = useApiClient();
  const { session } = useSession();
  const queryClient = useQueryClient();
  const setNotice = useUiStore(s => s.setNotice);
  const msg = getMessages(locale);

  const canWrite = session.permissions.includes('busbox.master.write');

  const metroQuery = useQuery<MetroLineRecord[]>({
    queryKey: businessQueryKey(session.tenantId, { kind: 'live' }, 'metro_lines', {}),
    queryFn: async ({ signal }) => {
      const res = await api.listMetroLines({}, signal);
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

  const subwayLandmarks = useMemo(
    () => (landmarksQuery.data ?? []).filter(lm => lm.isSubway || lm.categoryCode === 'subway'),
    [landmarksQuery.data],
  );
  const subwayById = useMemo(
    () => new Map(subwayLandmarks.map(lm => [lm.id, lm])),
    [subwayLandmarks],
  );

  const filteredLines = useMemo(() => {
    const kw = search.q.trim().toLowerCase();
    return (metroQuery.data ?? []).filter(ml => {
      if (search.status === 'enabled' && !ml.enabled) return false;
      if (search.status === 'disabled' && ml.enabled) return false;
      if (kw) {
        const hay = `${ml.lineCode} ${getMonolingualLabel(ml.labels, locale, ml.name)} ${ml.colorHex} ${ml.stations.map(s => s.landmarkName).join(' ')}`.toLowerCase();
        if (!hay.includes(kw)) return false;
      }
      return true;
    });
  }, [metroQuery.data, search.status, search.q, locale]);

  const [lineEditor, setLineEditor] = useState<MetroLineEditorState | null>(null);
  const [stationsEditor, setStationsEditor] = useState<StationOrderEditorState | null>(null);
  const [draggingStationId, setDraggingStationId] = useState<string | null>(null);
  const [dragOverStationId, setDragOverStationId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MetroLineRecord | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const saveLineMutation = useMutation({
    mutationFn: (state: MetroLineEditorState) => {
      const labels: Record<string, string> = { 'zh-CN': state.zhName.trim() };
      if (state.enName.trim()) labels['en-US'] = state.enName.trim();
      return api.upsertMetroLine(state.id, {
        lineCode: state.lineCode.trim(),
        labels,
        colorHex: state.colorHex.trim().toUpperCase(),
        baseRev: state.rev,
      });
    },
    onSuccess: async env => {
      await invalidateFromDataChanged(queryClient, session.tenantId, env.meta.dataChanged);
      setLineEditor(null);
      setFormError(null);
      setNotice({
        status: 'success',
        title: locale === 'en-US' ? 'Metro line saved' : '地铁线路已保存',
      });
    },
    onError: err => {
      const p = formatApiProblemMessage(err, locale);
      setFormError(`${p.title}: ${p.description}`);
      setNotice({ status: 'error', title: p.title, description: p.description });
    },
  });

  const saveStationsMutation = useMutation({
    mutationFn: (state: StationOrderEditorState) =>
      api.setMetroStations(state.metroLine.id, state.orderedLandmarkIds, state.metroLine.rev),
    onSuccess: async env => {
      await invalidateFromDataChanged(queryClient, session.tenantId, env.meta.dataChanged);
      setStationsEditor(null);
      setNotice({
        status: 'success',
        title: locale === 'en-US' ? 'Metro station order updated' : '地铁站序已更新',
      });
    },
    onError: err => {
      const p = formatApiProblemMessage(err, locale);
      setNotice({ status: 'error', title: p.title, description: p.description });
    },
  });

  const deleteLineMutation = useMutation({
    mutationFn: (ml: MetroLineRecord) => api.deleteMetroLine(ml.id, ml.rev),
    onSuccess: async env => {
      await invalidateFromDataChanged(queryClient, session.tenantId, env.meta.dataChanged);
      setDeleteTarget(null);
      setNotice({
        status: 'success',
        title: locale === 'en-US' ? 'Metro line deleted' : '地铁线路已删除',
      });
    },
    onError: err => {
      const p = formatApiProblemMessage(err, locale);
      setNotice({ status: 'error', title: p.title, description: p.description });
    },
  });

  const handleSaveLine = () => {
    if (!lineEditor) return;
    if (!lineEditor.lineCode.trim()) {
      setFormError(locale === 'en-US' ? 'Metro line code is required.' : '请填写地铁线号。');
      return;
    }
    if (!lineEditor.zhName.trim()) {
      setFormError(locale === 'en-US' ? 'Metro line name is required.' : '请填写地铁线名称。');
      return;
    }
    if (!HEX_COLOR_RE.test(lineEditor.colorHex.trim())) {
      setFormError(
        locale === 'en-US' ? 'Color must match #RRGGBB format.' : '标识色须符合标准 #RRGGBB 十六进制格式。',
      );
      return;
    }
    setFormError(null);
    saveLineMutation.mutate(lineEditor);
  };

  const moveStation = (index: number, delta: -1 | 1) => {
    if (!stationsEditor) return;
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= stationsEditor.orderedLandmarkIds.length) return;
    const next = [...stationsEditor.orderedLandmarkIds];
    const [moved] = next.splice(index, 1);
    next.splice(nextIdx, 0, moved);
    setStationsEditor({ ...stationsEditor, orderedLandmarkIds: next });
  };

  const reorderStationByIds = (sourceId: string, targetId: string) => {
    if (!stationsEditor || !sourceId || sourceId === targetId) return;
    const fromIdx = stationsEditor.orderedLandmarkIds.indexOf(sourceId);
    const toIdx = stationsEditor.orderedLandmarkIds.indexOf(targetId);
    if (fromIdx < 0 || toIdx < 0 || fromIdx === toIdx) return;
    const next = [...stationsEditor.orderedLandmarkIds];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    setStationsEditor({ ...stationsEditor, orderedLandmarkIds: next });
  };

  if (metroQuery.isPending) {
    return (
      <Text type="body" color="secondary">
        {msg.common.loading}
      </Text>
    );
  }

  if (metroQuery.isError) {
    const p = formatApiProblemMessage(metroQuery.error, locale);
    return <Banner status="error" title={p.title} description={p.description} />;
  }

  return (
    <VStack gap={4} width="100%">
      <HStack hAlign="between" vAlign="center" wrap="wrap" gap={3} width="100%">
        <Text type="supporting" color="secondary" hasTabularNumbers>
          {msg.common.totalItems(filteredLines.length)}
        </Text>
        <Button
          label={locale === 'en-US' ? 'Add Metro Line' : '新增地铁线'}
          variant="primary"
          size="sm"
          icon={<Icon icon={PlusIcon} size="sm" />}
          isDisabled={!canWrite}
          onClick={() => {
            setFormError(null);
            setLineEditor({
              mode: 'create',
              id: api.newEntityId(),
              lineCode: '',
              zhName: '',
              enName: '',
              colorHex: '#1A73E8',
            });
          }}
        />
      </HStack>

      {filteredLines.length === 0 ? (
        <EmptyState
          isCompact
          icon={<Icon icon={RectangleGroupIcon} size="md" />}
          title={msg.common.emptyTitle}
          description={msg.common.emptyDescription}
        />
      ) : (
        <List edge="flush" hasDividers>
          {filteredLines.map(ml => {
            const lineLabel = getMonolingualLabel(ml.labels, locale, ml.name);
            const sortedStations = [...ml.stations].sort((a, b) => a.seq - b.seq);
            const stationSummary =
              sortedStations.length > 0
                ? sortedStations
                    .map(
                      st =>
                        `${st.seq}. ${getMonolingualLabel(st.landmarkLabels, locale, st.landmarkName)}`,
                    )
                    .join(' → ')
                : locale === 'en-US'
                  ? 'No subway landmarks linked yet'
                  : '尚未关联地铁类别地标';

            return (
              <ListItem
                key={ml.id}
                startContent={
                  <Card
                    className="bb-metro-swatch"
                    elevation="none"
                    padding={0}
                    width={16}
                    height={16}
                    style={safeSwatchStyle(ml.colorHex)}
                  />
                }
                label={
                  <HStack gap={2} vAlign="center" wrap="wrap">
                    <Text type="body" weight="semibold">
                      {lineLabel}
                    </Text>
                    <Token
                      size="sm"
                      color="blue"
                      label={locale === 'en-US' ? `Line ${ml.lineCode}` : `线号 ${ml.lineCode}`}
                    />
                    <Text type="code" color="secondary">
                      {ml.colorHex}
                    </Text>
                  </HStack>
                }
                description={stationSummary}
                endContent={
                  <HStack gap={1.5} vAlign="center">
                    <Button
                      label={locale === 'en-US' ? 'Order Stations' : '编排地铁站'}
                      size="sm"
                      variant="secondary"
                      isDisabled={!canWrite}
                      onClick={() => {
                        const currentIds = sortedStations.map(s => s.subwayLandmarkId);
                        const firstAvailable =
                          subwayLandmarks.find(lm => !currentIds.includes(lm.id))?.id ?? '';
                        setStationsEditor({
                          metroLine: ml,
                          orderedLandmarkIds: currentIds,
                          addLandmarkId: firstAvailable,
                        });
                      }}
                    />
                    <IconButton
                      label={locale === 'en-US' ? `Edit ${lineLabel}` : `编辑 ${lineLabel}`}
                      variant="ghost"
                      size="sm"
                      icon={<Icon icon={PencilSquareIcon} size="sm" />}
                      isDisabled={!canWrite}
                      onClick={() => {
                        setFormError(null);
                        setLineEditor({
                          mode: 'edit',
                          id: ml.id,
                          rev: ml.rev,
                          lineCode: ml.lineCode,
                          zhName: ml.labels['zh-CN'] ?? ml.name,
                          enName: ml.labels['en-US'] ?? '',
                          colorHex: ml.colorHex,
                        });
                      }}
                    />
                    <IconButton
                      label={locale === 'en-US' ? `Delete ${lineLabel}` : `删除 ${lineLabel}`}
                      variant="ghost"
                      size="sm"
                      icon={<Icon icon={TrashIcon} size="sm" />}
                      isDisabled={!canWrite}
                      onClick={() => setDeleteTarget(ml)}
                    />
                  </HStack>
                }
              />
            );
          })}
        </List>
      )}

      {/* Metro Line Create/Edit Dialog */}
      <Dialog
        isOpen={Boolean(lineEditor)}
        onOpenChange={open => {
          if (!open) setLineEditor(null);
        }}
        width={480}
      >
        {lineEditor && (
          <VStack gap={4} padding={5} width="100%">
            <DialogHeader
              title={
                lineEditor.mode === 'create'
                  ? locale === 'en-US'
                    ? 'Add Metro Line'
                    : '新增地铁线'
                  : locale === 'en-US'
                    ? 'Edit Metro Line'
                    : '编辑地铁线'
              }
            />
            {formError && <Banner status="error" title={formError} />}
            <VStack gap={4} width="100%">
              <FormField label={locale === 'en-US' ? 'Line Number' : '地铁线号'} required>
                <TextInput
                  label={locale === 'en-US' ? 'Line Number' : '地铁线号'}
                  isLabelHidden
                  value={lineEditor.lineCode}
                  placeholder="1 / S1"
                  onChange={val => setLineEditor({ ...lineEditor, lineCode: val })}
                />
              </FormField>
              <FormField label={locale === 'en-US' ? 'Name (zh-CN)' : '中文名称'} required>
                <TextInput
                  label={locale === 'en-US' ? 'Name (zh-CN)' : '中文名称'}
                  isLabelHidden
                  value={lineEditor.zhName}
                  placeholder={locale === 'en-US' ? '1号线' : '如 1号线'}
                  onChange={val => setLineEditor({ ...lineEditor, zhName: val })}
                />
              </FormField>
              <FormField label={locale === 'en-US' ? 'Name (en-US)' : '英文名称'}>
                <TextInput
                  label={locale === 'en-US' ? 'Name (en-US)' : '英文名称'}
                  isLabelHidden
                  value={lineEditor.enName}
                  placeholder="Line 1"
                  onChange={val => setLineEditor({ ...lineEditor, enName: val })}
                />
              </FormField>
              <FormField
                label={locale === 'en-US' ? 'Line Color (#RRGGBB)' : '标识色（#RRGGBB）'}
                required
              >
                <HStack gap={2} vAlign="center" width="100%">
                  <Card
                    className="bb-metro-swatch"
                    elevation="none"
                    padding={0}
                    width={24}
                    height={24}
                    style={safeSwatchStyle(lineEditor.colorHex)}
                  />
                  <TextInput
                    label={locale === 'en-US' ? 'Line Color (#RRGGBB)' : '标识色（#RRGGBB）'}
                    isLabelHidden
                    width="100%"
                    value={lineEditor.colorHex}
                    placeholder="#D93025"
                    onChange={val => setLineEditor({ ...lineEditor, colorHex: val })}
                  />
                </HStack>
              </FormField>
            </VStack>
            <HStack gap={2} hAlign="end" width="100%">
              <Button label={msg.common.cancel} variant="ghost" onClick={() => setLineEditor(null)} />
              <Button
                label={msg.common.save}
                variant="primary"
                isLoading={saveLineMutation.isPending}
                onClick={handleSaveLine}
              />
            </HStack>
          </VStack>
        )}
      </Dialog>

      {/* Ordered Subway Landmarks Reorder Dialog */}
      <Dialog
        isOpen={Boolean(stationsEditor)}
        onOpenChange={open => {
          if (!open) setStationsEditor(null);
        }}
        width={540}
      >
        {stationsEditor && (
          <VStack gap={4} padding={5} width="100%">
            <DialogHeader
              title={locale === 'en-US' ? 'Order Linked Subway Landmarks' : '编排有序地铁站'}
              subtitle={getMonolingualLabel(
                stationsEditor.metroLine.labels,
                locale,
                stationsEditor.metroLine.name,
              )}
            />
            {stationsEditor.orderedLandmarkIds.length === 0 ? (
              <Text type="supporting" color="secondary">
                {locale === 'en-US' ? 'No stations added yet.' : '当前尚未添加任何地铁站。'}
              </Text>
            ) : (
              <List edge="flush" hasDividers>
                {stationsEditor.orderedLandmarkIds.map((lmId, idx) => {
                  const lm = subwayById.get(lmId);
                  const fallbackStation = stationsEditor.metroLine.stations.find(
                    s => s.subwayLandmarkId === lmId,
                  );
                  const stLabel = lm
                    ? getMonolingualLabel(lm.labels, locale, lm.name)
                    : fallbackStation
                      ? getMonolingualLabel(
                          fallbackStation.landmarkLabels,
                          locale,
                          fallbackStation.landmarkName,
                        )
                      : lmId;

                  return (
                    <ListItem
                      key={lmId}
                      label={
                        <HStack
                          gap={2}
                          vAlign="center"
                          width="100%"
                          className="bb-draggable-station-row"
                          data-dragging={draggingStationId === lmId ? 'true' : undefined}
                          data-drag-over={
                            dragOverStationId === lmId && draggingStationId !== lmId
                              ? 'true'
                              : undefined
                          }
                          draggable
                          aria-label={
                            locale === 'en-US'
                              ? `Drag to reorder ${stLabel}`
                              : `拖拽调整 ${stLabel} 顺序`
                          }
                          onDragStart={e => {
                            setDraggingStationId(lmId);
                            e.dataTransfer?.setData('text/plain', lmId);
                            if (e.dataTransfer) {
                              e.dataTransfer.effectAllowed = 'move';
                            }
                          }}
                          onDragOver={e => {
                            e.preventDefault();
                            if (e.dataTransfer) {
                              e.dataTransfer.dropEffect = 'move';
                            }
                            if (dragOverStationId !== lmId) {
                              setDragOverStationId(lmId);
                            }
                          }}
                          onDragLeave={() => {
                            if (dragOverStationId === lmId) {
                              setDragOverStationId(null);
                            }
                          }}
                          onDrop={e => {
                            e.preventDefault();
                            const sourceId =
                              draggingStationId ?? e.dataTransfer?.getData('text/plain') ?? '';
                            reorderStationByIds(sourceId, lmId);
                            setDraggingStationId(null);
                            setDragOverStationId(null);
                          }}
                          onDragEnd={() => {
                            setDraggingStationId(null);
                            setDragOverStationId(null);
                          }}
                        >
                          <Icon icon={Bars3Icon} size="sm" color="secondary" />
                          <Text type="code">#{idx + 1}</Text>
                          <Text type="body" weight="medium">
                            {stLabel}
                          </Text>
                        </HStack>
                      }
                      endContent={
                        <HStack gap={1}>
                          <IconButton
                            label={locale === 'en-US' ? `Move ${stLabel} up` : `上移 ${stLabel}`}
                            variant="ghost"
                            size="sm"
                            icon={<Icon icon={ArrowUpIcon} size="sm" />}
                            isDisabled={idx <= 0}
                            onClick={() => moveStation(idx, -1)}
                          />
                          <IconButton
                            label={locale === 'en-US' ? `Move ${stLabel} down` : `下移 ${stLabel}`}
                            variant="ghost"
                            size="sm"
                            icon={<Icon icon={ArrowDownIcon} size="sm" />}
                            isDisabled={idx >= stationsEditor.orderedLandmarkIds.length - 1}
                            onClick={() => moveStation(idx, 1)}
                          />
                          <IconButton
                            label={locale === 'en-US' ? `Remove ${stLabel}` : `移除 ${stLabel}`}
                            variant="ghost"
                            size="sm"
                            icon={<Icon icon={TrashIcon} size="sm" />}
                            onClick={() =>
                              setStationsEditor({
                                ...stationsEditor,
                                orderedLandmarkIds: stationsEditor.orderedLandmarkIds.filter(
                                  id => id !== lmId,
                                ),
                              })
                            }
                          />
                        </HStack>
                      }
                    />
                  );
                })}
              </List>
            )}

            <Divider />
            <HStack gap={2} vAlign="center" width="100%">
              <Selector
                label={locale === 'en-US' ? 'Subway Landmark' : '选择地铁类别地标'}
                isLabelHidden
                size="sm"
                width="100%"
                value={stationsEditor.addLandmarkId}
                onChange={val => setStationsEditor({ ...stationsEditor, addLandmarkId: val })}
                options={subwayLandmarks
                  .filter(lm => !stationsEditor.orderedLandmarkIds.includes(lm.id))
                  .map(lm => ({
                    value: lm.id,
                    label: getMonolingualLabel(lm.labels, locale, lm.name),
                  }))}
              />
              <Button
                label={locale === 'en-US' ? 'Add' : '添加站点'}
                size="sm"
                variant="secondary"
                isDisabled={!stationsEditor.addLandmarkId}
                onClick={() => {
                  const nextIds = [
                    ...stationsEditor.orderedLandmarkIds,
                    stationsEditor.addLandmarkId,
                  ];
                  const nextAvailable =
                    subwayLandmarks.find(lm => !nextIds.includes(lm.id))?.id ?? '';
                  setStationsEditor({
                    ...stationsEditor,
                    orderedLandmarkIds: nextIds,
                    addLandmarkId: nextAvailable,
                  });
                }}
              />
            </HStack>

            <HStack gap={2} hAlign="end" width="100%">
              <Button
                label={msg.common.cancel}
                variant="ghost"
                onClick={() => setStationsEditor(null)}
              />
              <Button
                label={locale === 'en-US' ? 'Save Station Order' : '保存站点顺序'}
                variant="primary"
                isLoading={saveStationsMutation.isPending}
                onClick={() => saveStationsMutation.mutate(stationsEditor)}
              />
            </HStack>
          </VStack>
        )}
      </Dialog>

      <Dialog
        isOpen={Boolean(deleteTarget)}
        onOpenChange={open => {
          if (!open) setDeleteTarget(null);
        }}
        width={420}
      >
        {deleteTarget && (
          <VStack gap={4} padding={5}>
            <DialogHeader
              title={msg.common.confirmDelete}
              subtitle={getMonolingualLabel(deleteTarget.labels, locale, deleteTarget.name)}
            />
            <HStack gap={2} hAlign="end" width="100%">
              <Button label={msg.common.cancel} variant="ghost" onClick={() => setDeleteTarget(null)} />
              <Button
                label={msg.common.confirmDelete}
                variant="destructive"
                isLoading={deleteLineMutation.isPending}
                onClick={() => deleteLineMutation.mutate(deleteTarget)}
              />
            </HStack>
          </VStack>
        )}
      </Dialog>
    </VStack>
  );
}

import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Icon } from '@astryxdesign/core/Icon';
import { HStack, StackItem, VStack } from '@astryxdesign/core/Layout';
import { NumberInput } from '@astryxdesign/core/NumberInput';
import { Selector } from '@astryxdesign/core/Selector';
import { StatusDot } from '@astryxdesign/core/StatusDot';
import { Table, pixel, proportional } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Token } from '@astryxdesign/core/Token';
import {
  GlobeAltIcon,
  PencilSquareIcon,
  PlusIcon,
  TrashIcon,
} from '@heroicons/react/24/outline';
import { useApiClient, useSession } from '../../api/ApiContext';
import { formatApiProblemMessage } from '../../api/errors';
import type { CodeTableEntry } from '../../api/types';
import { FormField } from '../../components/FormField';
import {
  getCodeTableCategoryLabel,
  getCodeTableDisplayLabel,
} from '../../i18n/locale';
import { getMessages } from '../../i18n/messages';
import { invalidateFromDataChanged } from '../../state/invalidation';
import { businessQueryKey } from '../../state/queryKeys';
import { useUiStore } from '../../state/uiStore';
import type { MasterSectionProps } from './sectionTypes';

type CodeTableRow = CodeTableEntry & Record<string, unknown>;

const DEFAULT_CATEGORIES = [
  'direction_orientation',
  'ticket_type',
  'fare_system',
  'direction_kind',
  'pattern_type',
  'service_type',
  'platform_type',
  'road_segment',
  'line_type',
];

interface CodeEditorState {
  mode: 'create' | 'edit';
  id: string | null;
  rev: number;
  category: string;
  code: string;
  zhLabel: string;
  enLabel: string;
  sortOrder: number;
}

export function CodeTablesSection({ locale, search, onUpdateSearch }: MasterSectionProps) {
  const api = useApiClient();
  const { session } = useSession();
  const queryClient = useQueryClient();
  const setNotice = useUiStore(s => s.setNotice);
  const msg = getMessages(locale);

  const canWrite = session.permissions.includes('busbox.master.write');

  const query = useQuery<CodeTableEntry[]>({
    queryKey: businessQueryKey(session.tenantId, { kind: 'live' }, 'code_tables', {
      scope: 'all',
    }),
    queryFn: async ({ signal }) => {
      const res = await api.listCodeTables({}, signal);
      return res.data.items;
    },
  });

  const allEntries = query.data ?? [];

  const categories = useMemo(() => {
    const set = new Set<string>(DEFAULT_CATEGORIES);
    for (const item of allEntries) {
      set.add(item.category);
    }
    return Array.from(set);
  }, [allEntries]);

  const activeCategory = search.category && categories.includes(search.category)
    ? search.category
    : categories[0] ?? 'fare_system';

  const filteredRows = useMemo(() => {
    const kw = search.q.trim().toLowerCase();
    return allEntries.filter(item => {
      if (item.category !== activeCategory) return false;
      if (search.status === 'enabled' && !item.enabled) return false;
      if (search.status === 'disabled' && item.enabled) return false;
      if (kw) {
        const display = getCodeTableDisplayLabel(item, locale).toLowerCase();
        const zh = (item.labels['zh-CN'] ?? '').toLowerCase();
        const en = (item.labels['en-US'] ?? '').toLowerCase();
        if (!display.includes(kw) && !zh.includes(kw) && !en.includes(kw)) {
          return false;
        }
      }
      return true;
    });
  }, [allEntries, activeCategory, search.status, search.q, locale]);

  const [editor, setEditor] = useState<CodeEditorState | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CodeTableEntry | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const createMutation = useMutation({
    mutationFn: (state: CodeEditorState) => {
      const labels: Record<string, string> = { 'zh-CN': state.zhLabel.trim() };
      if (state.enLabel.trim()) {
        labels['en-US'] = state.enLabel.trim();
      }
      return api.createCodeTable({
        category: state.category,
        code: state.code.trim(),
        labels,
        sortOrder: state.sortOrder,
      });
    },
    onSuccess: async env => {
      await invalidateFromDataChanged(queryClient, session.tenantId, env.meta.dataChanged);
      setEditor(null);
      setFormError(null);
      setNotice({
        status: 'success',
        title: locale === 'en-US' ? 'Code table entry created' : '码表项已新增',
      });
    },
    onError: err => {
      const p = formatApiProblemMessage(err, locale);
      setFormError(`${p.title}: ${p.description}`);
      setNotice({ status: 'error', title: p.title, description: p.description });
    },
  });

  const updateMutation = useMutation({
    mutationFn: (state: CodeEditorState) => {
      const labels: Record<string, string> = { 'zh-CN': state.zhLabel.trim() };
      if (state.enLabel.trim()) {
        labels['en-US'] = state.enLabel.trim();
      }
      return api.updateCodeTableLabels(state.id!, {
        labels,
        sortOrder: state.sortOrder,
        baseRev: state.rev,
      });
    },
    onSuccess: async env => {
      await invalidateFromDataChanged(queryClient, session.tenantId, env.meta.dataChanged);
      setEditor(null);
      setFormError(null);
      setNotice({
        status: 'success',
        title: locale === 'en-US' ? 'Code table labels updated' : '码表多语言标签已更新',
      });
    },
    onError: err => {
      const p = formatApiProblemMessage(err, locale);
      setFormError(`${p.title}: ${p.description}`);
      setNotice({ status: 'error', title: p.title, description: p.description });
    },
  });

  const toggleMutation = useMutation({
    mutationFn: (entry: CodeTableEntry) =>
      api.toggleCodeTableEnabled(entry.id, !entry.enabled, entry.rev),
    onSuccess: async env => {
      await invalidateFromDataChanged(queryClient, session.tenantId, env.meta.dataChanged);
      setNotice({
        status: 'success',
        title: locale === 'en-US' ? 'Code table status updated' : '码表状态已更新',
      });
    },
    onError: err => {
      const p = formatApiProblemMessage(err, locale);
      setNotice({ status: 'error', title: p.title, description: p.description });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (entry: CodeTableEntry) => api.deleteCodeTable(entry.id, entry.rev),
    onSuccess: async env => {
      await invalidateFromDataChanged(queryClient, session.tenantId, env.meta.dataChanged);
      setDeleteTarget(null);
      setNotice({
        status: 'success',
        title: locale === 'en-US' ? 'Code table entry deleted' : '码表项已删除',
      });
    },
    onError: err => {
      const p = formatApiProblemMessage(err, locale);
      setNotice({ status: 'error', title: p.title, description: p.description });
    },
  });

  const handleSave = () => {
    if (!editor) return;
    if (!editor.zhLabel.trim()) {
      setFormError(locale === 'en-US' ? 'Chinese label is required.' : '请填写中文显示名称。');
      return;
    }
    if (editor.mode === 'create' && !/^[a-z0-9_-]+$/.test(editor.code.trim())) {
      setFormError(
        locale === 'en-US'
          ? 'Code must use lowercase letters, digits, _ or -.'
          : '编码仅支持小写字母、数字、下划线或短横线。',
      );
      return;
    }
    setFormError(null);
    if (editor.mode === 'create') {
      createMutation.mutate(editor);
    } else {
      updateMutation.mutate(editor);
    }
  };

  if (query.isPending) {
    return (
      <Text type="body" color="secondary">
        {msg.common.loading}
      </Text>
    );
  }

  if (query.isError) {
    const p = formatApiProblemMessage(query.error, locale);
    return <Banner status="error" title={p.title} description={p.description} />;
  }

  return (
    <VStack gap={4} width="100%">
      <HStack hAlign="between" vAlign="center" wrap="wrap" gap={3} width="100%">
        <HStack gap={3} vAlign="center" wrap="wrap">
          <Selector
            label={locale === 'en-US' ? 'Code Table Category' : '码表分类'}
            size="sm"
            width={240}
            value={activeCategory}
            onChange={next => onUpdateSearch({ category: next })}
            options={categories.map(cat => ({
              value: cat,
              label: getCodeTableCategoryLabel(cat, locale),
            }))}
          />
          <Text type="supporting" color="secondary" hasTabularNumbers>
            {msg.common.totalItems(filteredRows.length)}
          </Text>
        </HStack>
        <Button
          label={locale === 'en-US' ? 'Add Entry' : '新增码表项'}
          variant="primary"
          size="sm"
          icon={<Icon icon={PlusIcon} size="sm" />}
          isDisabled={!canWrite}
          onClick={() => {
            setFormError(null);
            setEditor({
              mode: 'create',
              id: null,
              rev: 0,
              category: activeCategory,
              code: '',
              zhLabel: '',
              enLabel: '',
              sortOrder: filteredRows.length + 1,
            });
          }}
        />
      </HStack>

      {filteredRows.length === 0 ? (
        <EmptyState
          isCompact
          icon={<Icon icon={GlobeAltIcon} size="md" />}
          title={msg.common.emptyTitle}
          description={msg.common.emptyDescription}
        />
      ) : (
        <Table<CodeTableRow>
          data={filteredRows as CodeTableRow[]}
          idKey="id"
          density="balanced"
          hasHover
          columns={[
            {
              key: 'displayLabel',
              header: locale === 'en-US' ? 'Display Name' : '显示名称',
              width: proportional(1.5, { minWidth: 180 }),
              renderCell: row => (
                <HStack gap={2} vAlign="center" wrap="wrap">
                  <Text type="body" weight="medium">
                    {getCodeTableDisplayLabel(row, locale)}
                  </Text>
                  {row.isSystem && <Token size="sm" color="gray" label={msg.common.systemPreset} />}
                </HStack>
              ),
            },
            {
              key: 'sortOrder',
              header: locale === 'en-US' ? 'Order' : '排序',
              width: pixel(88),
              renderCell: row => (
                <Text type="body" color="secondary" hasTabularNumbers>
                  {row.sortOrder}
                </Text>
              ),
            },
            {
              key: 'enabled',
              header: msg.common.status,
              width: pixel(110),
              renderCell: row => (
                <HStack gap={1.5} vAlign="center">
                  <StatusDot
                    variant={row.enabled ? 'success' : 'neutral'}
                    label={row.enabled ? msg.common.enabled : msg.common.disabled}
                  />
                  <Text type="body">{row.enabled ? msg.common.enabled : msg.common.disabled}</Text>
                </HStack>
              ),
            },
            {
              key: 'actions',
              header: msg.common.actions,
              width: pixel(210),
              align: 'end',
              renderCell: row => (
                <HStack gap={1} hAlign="end" vAlign="center">
                  <Button
                    label={msg.common.edit}
                    size="sm"
                    variant="ghost"
                    icon={<Icon icon={PencilSquareIcon} size="sm" />}
                    isDisabled={!canWrite}
                    onClick={() => {
                      setFormError(null);
                      setEditor({
                        mode: 'edit',
                        id: row.id,
                        rev: row.rev,
                        category: row.category,
                        code: row.code,
                        zhLabel: row.labels['zh-CN'] ?? '',
                        enLabel: row.labels['en-US'] ?? '',
                        sortOrder: row.sortOrder,
                      });
                    }}
                  />
                  <Button
                    label={row.enabled ? msg.common.disable : msg.common.enable}
                    size="sm"
                    variant="secondary"
                    isDisabled={!canWrite || toggleMutation.isPending}
                    onClick={() => toggleMutation.mutate(row)}
                  />
                  {!row.isSystem && (
                    <Button
                      label={msg.common.delete}
                      size="sm"
                      variant="ghost"
                      icon={<Icon icon={TrashIcon} size="sm" />}
                      isDisabled={!canWrite}
                      onClick={() => setDeleteTarget(row)}
                    />
                  )}
                </HStack>
              ),
            },
          ]}
        />
      )}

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
                    ? 'Add Code Table Entry'
                    : '新增码表项'
                  : locale === 'en-US'
                    ? 'Edit Code Table Labels'
                    : '编辑码表标签'
              }
              subtitle={getCodeTableCategoryLabel(editor.category, locale)}
            />
            {formError && <Banner status="error" title={formError} />}
            <VStack gap={4} width="100%">
              <FormField
                label={locale === 'en-US' ? 'Immutable Identifier' : '稳定业务编码'}
                required
                description={
                  editor.mode === 'edit'
                    ? locale === 'en-US'
                      ? 'Code is immutable after creation.'
                      : '既有编码一经创建不可修改。'
                    : locale === 'en-US'
                      ? 'Lowercase ASCII letters, digits, _ or -.'
                      : '仅支持小写字母、数字、下划线或短横线。'
                }
              >
                <TextInput
                  label={locale === 'en-US' ? 'Immutable Identifier' : '稳定业务编码'}
                  isLabelHidden
                  value={editor.code}
                  isDisabled={editor.mode === 'edit'}
                  isReadOnly={editor.mode === 'edit'}
                  placeholder="school_bus"
                  onChange={val => setEditor({ ...editor, code: val })}
                />
              </FormField>
              <FormField label={locale === 'en-US' ? 'Chinese Label (zh-CN)' : '中文名称'} required>
                <TextInput
                  label={locale === 'en-US' ? 'Chinese Label (zh-CN)' : '中文名称'}
                  isLabelHidden
                  value={editor.zhLabel}
                  placeholder={locale === 'en-US' ? 'e.g. 通学专线' : '如 通学专线'}
                  onChange={val => setEditor({ ...editor, zhLabel: val })}
                />
              </FormField>
              <FormField label={locale === 'en-US' ? 'English Label (en-US)' : '英文名称'}>
                <TextInput
                  label={locale === 'en-US' ? 'English Label (en-US)' : '英文名称'}
                  isLabelHidden
                  value={editor.enLabel}
                  placeholder="School Express"
                  onChange={val => setEditor({ ...editor, enLabel: val })}
                />
              </FormField>
              <FormField label={locale === 'en-US' ? 'Sort Order' : '排序权重'}>
                <NumberInput
                  label={locale === 'en-US' ? 'Sort Order' : '排序权重'}
                  isLabelHidden
                  value={editor.sortOrder}
                  min={0}
                  max={9999}
                  isWheelEnabled={false}
                  onChange={val => setEditor({ ...editor, sortOrder: val ?? 0 })}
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
                  isLoading={createMutation.isPending || updateMutation.isPending}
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
          if (!open) setDeleteTarget(null);
        }}
        width={420}
      >
        {deleteTarget && (
          <VStack gap={4} padding={5}>
            <DialogHeader
              title={msg.common.confirmDelete}
              subtitle={getCodeTableDisplayLabel(deleteTarget, locale)}
            />
            <HStack gap={2} hAlign="end" width="100%">
              <Button label={msg.common.cancel} variant="ghost" onClick={() => setDeleteTarget(null)} />
              <Button
                label={msg.common.delete}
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

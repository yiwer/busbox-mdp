import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Icon } from '@astryxdesign/core/Icon';
import { HStack, VStack } from '@astryxdesign/core/Layout';
import { NumberInput } from '@astryxdesign/core/NumberInput';
import { Selector } from '@astryxdesign/core/Selector';
import { StatusDot } from '@astryxdesign/core/StatusDot';
import { Table, pixel, proportional } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Token } from '@astryxdesign/core/Token';
import {
  AdjustmentsHorizontalIcon,
  PencilSquareIcon,
  PlusIcon,
} from '@heroicons/react/24/outline';
import { useApiClient, useSession } from '../../api/ApiContext';
import { formatApiProblemMessage } from '../../api/errors';
import type {
  CodeTableEntry,
  CustomFieldDataType,
  CustomFieldDefRecord,
  CustomFieldScope,
  StopFieldSection,
} from '../../api/types';
import { FormField } from '../../components/FormField';
import {
  getCodeTableCategoryLabel,
  getMonolingualLabel,
  type AppLocale,
} from '../../i18n/locale';
import { getMessages } from '../../i18n/messages';
import { invalidateFromDataChanged } from '../../state/invalidation';
import { businessQueryKey } from '../../state/queryKeys';
import { useUiStore } from '../../state/uiStore';
import type { MasterSectionProps } from './sectionTypes';

type CustomFieldRow = CustomFieldDefRecord & Record<string, unknown>;

interface CustomFieldEditorState {
  mode: 'create' | 'edit';
  id: string | null;
  rev: number;
  scope: CustomFieldScope;
  section: StopFieldSection;
  fieldKey: string;
  zhName: string;
  enName: string;
  dataType: CustomFieldDataType;
  codeTableCategory: string;
  sortOrder: number;
}

function getScopeLabel(scope: CustomFieldScope, locale: AppLocale): string {
  if (scope === 'stop') return locale === 'en-US' ? 'Stop' : '站点级';
  if (scope === 'line') return locale === 'en-US' ? 'Line' : '线路级';
  return locale === 'en-US' ? 'Route Stop' : '路径站级';
}

function getSectionLabel(section: StopFieldSection | null, locale: AppLocale): string {
  if (section === 'basic') return locale === 'en-US' ? 'Basic Info' : '基本信息';
  if (section === 'other') return locale === 'en-US' ? 'Other Info' : '其他信息';
  return '—';
}

function getDataTypeLabel(dataType: CustomFieldDataType, locale: AppLocale): string {
  switch (dataType) {
    case 'text':
      return locale === 'en-US' ? 'Text' : '文本';
    case 'number':
      return locale === 'en-US' ? 'Number' : '数字';
    case 'select':
      return locale === 'en-US' ? 'Code Table Select' : '码表下拉';
    case 'string_list':
      return locale === 'en-US' ? 'Tag List' : '标签数组';
  }
}

export function CustomFieldsSection({ locale, search }: MasterSectionProps) {
  const api = useApiClient();
  const { session } = useSession();
  const queryClient = useQueryClient();
  const setNotice = useUiStore(s => s.setNotice);
  const msg = getMessages(locale);

  const canWrite = session.permissions.includes('busbox.master.write');

  const fieldsQuery = useQuery<CustomFieldDefRecord[]>({
    queryKey: businessQueryKey(session.tenantId, { kind: 'live' }, 'custom_fields', {
      includeDisabled: true,
    }),
    queryFn: async ({ signal }) => {
      const res = await api.listCustomFields({ includeDisabled: true }, signal);
      return res.data.items;
    },
  });

  const codeTablesQuery = useQuery<CodeTableEntry[]>({
    queryKey: businessQueryKey(session.tenantId, { kind: 'live' }, 'code_tables', {
      scope: 'all',
    }),
    queryFn: async ({ signal }) => {
      const res = await api.listCodeTables({}, signal);
      return res.data.items;
    },
  });

  const codeTableCategories = useMemo(() => {
    const set = new Set<string>([
      'direction_orientation',
      'ticket_type',
      'fare_system',
      'direction_kind',
      'pattern_type',
      'service_type',
      'platform_type',
      'road_segment',
      'line_type',
    ]);
    for (const ct of codeTablesQuery.data ?? []) {
      set.add(ct.category);
    }
    return Array.from(set);
  }, [codeTablesQuery.data]);

  const filteredFields = useMemo(() => {
    const kw = search.q.trim().toLowerCase();
    return (fieldsQuery.data ?? []).filter(item => {
      if (search.scope !== 'all' && item.scope !== search.scope) return false;
      if (search.status === 'enabled' && !item.enabled) return false;
      if (search.status === 'disabled' && item.enabled) return false;
      if (kw) {
        const hay = `${getMonolingualLabel(item.labels, locale)} ${item.labels['zh-CN'] ?? ''} ${item.labels['en-US'] ?? ''} ${item.fieldKey}`.toLowerCase();
        if (!hay.includes(kw)) return false;
      }
      return true;
    });
  }, [fieldsQuery.data, search.scope, search.status, search.q, locale]);

  const [editor, setEditor] = useState<CustomFieldEditorState | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const createMutation = useMutation({
    mutationFn: (state: CustomFieldEditorState) => {
      const labels: Record<string, string> = { 'zh-CN': state.zhName.trim() };
      if (state.enName.trim()) labels['en-US'] = state.enName.trim();
      return api.createCustomField({
        scope: state.scope,
        section: state.scope === 'stop' ? state.section : null,
        fieldKey: state.fieldKey.trim(),
        labels,
        dataType: state.dataType,
        codeTableCategory: state.dataType === 'select' ? state.codeTableCategory : null,
        sortOrder: state.sortOrder,
      });
    },
    onSuccess: async env => {
      await invalidateFromDataChanged(queryClient, session.tenantId, env.meta.dataChanged);
      setEditor(null);
      setFormError(null);
      setNotice({
        status: 'success',
        title: locale === 'en-US' ? 'Custom field created' : '动态扩展字段已新增',
      });
    },
    onError: err => {
      const p = formatApiProblemMessage(err, locale);
      setFormError(`${p.title}: ${p.description}`);
      setNotice({ status: 'error', title: p.title, description: p.description });
    },
  });

  const updateMutation = useMutation({
    mutationFn: (state: CustomFieldEditorState) => {
      const labels: Record<string, string> = { 'zh-CN': state.zhName.trim() };
      if (state.enName.trim()) labels['en-US'] = state.enName.trim();
      return api.updateCustomField(state.id!, {
        section: state.scope === 'stop' ? state.section : undefined,
        labels,
        dataType: state.dataType,
        codeTableCategory: state.dataType === 'select' ? state.codeTableCategory : null,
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
        title: locale === 'en-US' ? 'Custom field updated' : '动态扩展字段已更新',
      });
    },
    onError: err => {
      const p = formatApiProblemMessage(err, locale);
      setFormError(`${p.title}: ${p.description}`);
      setNotice({ status: 'error', title: p.title, description: p.description });
    },
  });

  const toggleMutation = useMutation({
    mutationFn: (field: CustomFieldDefRecord) =>
      api.toggleCustomFieldEnabled(field.id, !field.enabled, field.rev),
    onSuccess: async env => {
      await invalidateFromDataChanged(queryClient, session.tenantId, env.meta.dataChanged);
      setNotice({
        status: 'success',
        title:
          locale === 'en-US'
            ? 'Field status updated (historical values preserved)'
            : '字段状态已更新（历史扩展值已完整保留）',
      });
    },
    onError: err => {
      const p = formatApiProblemMessage(err, locale);
      setNotice({ status: 'error', title: p.title, description: p.description });
    },
  });

  const handleSave = () => {
    if (!editor) return;
    if (!editor.zhName.trim()) {
      setFormError(locale === 'en-US' ? 'Field name is required.' : '请填写字段名称。');
      return;
    }
    if (editor.mode === 'create' && !/^[a-z][a-z0-9_]*$/.test(editor.fieldKey.trim())) {
      setFormError(
        locale === 'en-US'
          ? 'Field key must start with a lowercase letter and use only a-z, 0-9, _.'
          : '字段键须以小写字母开头，仅含小写字母、数字和下划线。',
      );
      return;
    }
    if (editor.dataType === 'select' && !editor.codeTableCategory) {
      setFormError(
        locale === 'en-US' ? 'Select fields must bind a code table category.' : '码表下拉类型必须绑定码表分类。',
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

  if (fieldsQuery.isPending) {
    return (
      <Text type="body" color="secondary">
        {msg.common.loading}
      </Text>
    );
  }

  if (fieldsQuery.isError) {
    const p = formatApiProblemMessage(fieldsQuery.error, locale);
    return <Banner status="error" title={p.title} description={p.description} />;
  }

  return (
    <VStack gap={4} width="100%">
      <HStack hAlign="between" vAlign="center" wrap="wrap" gap={3} width="100%">
        <Text type="supporting" color="secondary" hasTabularNumbers>
          {msg.common.totalItems(filteredFields.length)}
        </Text>
        <Button
          label={locale === 'en-US' ? 'Add Custom Field' : '新增扩展字段'}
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
              scope: search.scope !== 'all' ? search.scope : 'stop',
              section: 'basic',
              fieldKey: '',
              zhName: '',
              enName: '',
              dataType: 'text',
              codeTableCategory: codeTableCategories[0] ?? 'fare_system',
              sortOrder: (fieldsQuery.data?.length ?? 0) + 1,
            });
          }}
        />
      </HStack>

      {filteredFields.length === 0 ? (
        <EmptyState
          isCompact
          icon={<Icon icon={AdjustmentsHorizontalIcon} size="md" />}
          title={msg.common.emptyTitle}
          description={msg.common.emptyDescription}
        />
      ) : (
        <Table<CustomFieldRow>
          data={filteredFields as CustomFieldRow[]}
          idKey="id"
          density="balanced"
          hasHover
          columns={[
            {
              key: 'scope',
              header: locale === 'en-US' ? 'Scope & Group' : '作用域与分组',
              width: pixel(172),
              renderCell: row => (
                <HStack gap={1.5} vAlign="center" wrap="wrap">
                  <Token
                    size="sm"
                    color={row.scope === 'stop' ? 'blue' : row.scope === 'line' ? 'green' : 'purple'}
                    label={getScopeLabel(row.scope, locale)}
                  />
                  {row.scope === 'stop' && row.section && (
                    <Text type="supporting" color="secondary">
                      {getSectionLabel(row.section, locale)}
                    </Text>
                  )}
                </HStack>
              ),
            },
            {
              key: 'labels',
              header: locale === 'en-US' ? 'Field Name' : '字段名称',
              width: proportional(1.4, { minWidth: 160 }),
              renderCell: row => (
                <Text type="body" weight="medium">
                  {getMonolingualLabel(row.labels, locale)}
                </Text>
              ),
            },
            {
              key: 'dataType',
              header: locale === 'en-US' ? 'Type' : '字段类型',
              width: pixel(190),
              renderCell: row => (
                <VStack gap={0.5}>
                  <Text type="body">{getDataTypeLabel(row.dataType, locale)}</Text>
                  {row.dataType === 'select' && row.codeTableCategory && (
                    <Text type="supporting" color="secondary">
                      {getCodeTableCategoryLabel(row.codeTableCategory, locale)}
                    </Text>
                  )}
                </VStack>
              ),
            },
            {
              key: 'enabled',
              header: msg.common.status,
              width: pixel(104),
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
              width: pixel(170),
              align: 'end',
              renderCell: row => (
                <HStack gap={1} hAlign="end">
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
                        scope: row.scope,
                        section: row.section ?? 'basic',
                        fieldKey: row.fieldKey,
                        zhName: row.labels['zh-CN'] ?? '',
                        enName: row.labels['en-US'] ?? '',
                        dataType: row.dataType,
                        codeTableCategory: row.codeTableCategory ?? codeTableCategories[0] ?? 'fare_system',
                        sortOrder: row.sortOrder,
                      });
                    }}
                  />
                  <Button
                    label={row.enabled ? msg.common.disable : msg.common.restore}
                    size="sm"
                    variant="secondary"
                    isDisabled={!canWrite || toggleMutation.isPending}
                    onClick={() => toggleMutation.mutate(row)}
                  />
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
        width={520}
      >
        {editor && (
          <VStack gap={4} padding={5} width="100%">
            <DialogHeader
              title={
                editor.mode === 'create'
                  ? locale === 'en-US'
                    ? 'Add Dynamic Custom Field'
                    : '新增动态扩展字段'
                  : locale === 'en-US'
                    ? 'Edit Dynamic Custom Field'
                    : '编辑动态扩展字段'
              }
            />
            {formError && <Banner status="error" title={formError} />}
            <VStack gap={4} width="100%">
              <FormField label={locale === 'en-US' ? 'Entity Scope' : '作用域层级'} required>
                <Selector
                  label={locale === 'en-US' ? 'Entity Scope' : '作用域层级'}
                  isLabelHidden
                  width="100%"
                  isDisabled={editor.mode === 'edit'}
                  value={editor.scope}
                  onChange={val => setEditor({ ...editor, scope: val as CustomFieldScope })}
                  options={[
                    { value: 'stop', label: getScopeLabel('stop', locale) },
                    { value: 'line', label: getScopeLabel('line', locale) },
                    { value: 'route_stop', label: getScopeLabel('route_stop', locale) },
                  ]}
                />
              </FormField>

              {editor.scope === 'stop' && (
                <FormField label={locale === 'en-US' ? 'Stop Section Group' : '站点表单分组'} required>
                  <Selector
                    label={locale === 'en-US' ? 'Stop Section Group' : '站点表单分组'}
                    isLabelHidden
                    width="100%"
                    value={editor.section}
                    onChange={val => setEditor({ ...editor, section: val as StopFieldSection })}
                    options={[
                      { value: 'basic', label: getSectionLabel('basic', locale) },
                      { value: 'other', label: getSectionLabel('other', locale) },
                    ]}
                  />
                </FormField>
              )}

              <FormField
                label={locale === 'en-US' ? 'Field Key' : '稳定字段键'}
                required
                description={
                  editor.mode === 'edit'
                    ? locale === 'en-US'
                      ? 'Field key is immutable after creation.'
                      : '字段键创建后不可更改。'
                    : undefined
                }
              >
                <TextInput
                  label={locale === 'en-US' ? 'Field Key' : '稳定字段键'}
                  isLabelHidden
                  value={editor.fieldKey}
                  isDisabled={editor.mode === 'edit'}
                  isReadOnly={editor.mode === 'edit'}
                  placeholder="shelter_count"
                  onChange={val => setEditor({ ...editor, fieldKey: val })}
                />
              </FormField>

              <FormField label={locale === 'en-US' ? 'Field Name (zh-CN)' : '字段中文名'} required>
                <TextInput
                  label={locale === 'en-US' ? 'Field Name (zh-CN)' : '字段中文名'}
                  isLabelHidden
                  value={editor.zhName}
                  onChange={val => setEditor({ ...editor, zhName: val })}
                />
              </FormField>

              <FormField label={locale === 'en-US' ? 'Field Name (en-US)' : '字段英文名'}>
                <TextInput
                  label={locale === 'en-US' ? 'Field Name (en-US)' : '字段英文名'}
                  isLabelHidden
                  value={editor.enName}
                  onChange={val => setEditor({ ...editor, enName: val })}
                />
              </FormField>

              <FormField label={locale === 'en-US' ? 'Data Type' : '数据类型'} required>
                <Selector
                  label={locale === 'en-US' ? 'Data Type' : '数据类型'}
                  isLabelHidden
                  width="100%"
                  value={editor.dataType}
                  onChange={val => setEditor({ ...editor, dataType: val as CustomFieldDataType })}
                  options={[
                    { value: 'text', label: getDataTypeLabel('text', locale) },
                    { value: 'number', label: getDataTypeLabel('number', locale) },
                    { value: 'select', label: getDataTypeLabel('select', locale) },
                    { value: 'string_list', label: getDataTypeLabel('string_list', locale) },
                  ]}
                />
              </FormField>

              {editor.dataType === 'select' && (
                <FormField label={locale === 'en-US' ? 'Bound Code Table' : '绑定多语言码表'} required>
                  <Selector
                    label={locale === 'en-US' ? 'Bound Code Table' : '绑定多语言码表'}
                    isLabelHidden
                    width="100%"
                    value={editor.codeTableCategory}
                    onChange={val => setEditor({ ...editor, codeTableCategory: val })}
                    options={codeTableCategories.map(cat => ({
                      value: cat,
                      label: getCodeTableCategoryLabel(cat, locale),
                    }))}
                  />
                </FormField>
              )}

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
              <Button label={msg.common.cancel} variant="ghost" onClick={() => setEditor(null)} />
              <Button
                label={msg.common.save}
                variant="primary"
                isLoading={createMutation.isPending || updateMutation.isPending}
                onClick={handleSave}
              />
            </HStack>
          </VStack>
        )}
      </Dialog>
    </VStack>
  );
}

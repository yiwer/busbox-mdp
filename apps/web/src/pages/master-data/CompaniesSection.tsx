import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Icon } from '@astryxdesign/core/Icon';
import { HStack, VStack } from '@astryxdesign/core/Layout';
import { StatusDot } from '@astryxdesign/core/StatusDot';
import { Table, pixel, proportional } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Token } from '@astryxdesign/core/Token';
import {
  BuildingOffice2Icon,
  PencilSquareIcon,
  PlusIcon,
  TrashIcon,
} from '@heroicons/react/24/outline';
import { useApiClient, useSession } from '../../api/ApiContext';
import { formatApiProblemMessage } from '../../api/errors';
import type { BusCompanyRecord } from '../../api/types';
import { FormField } from '../../components/FormField';
import { getMonolingualLabel } from '../../i18n/locale';
import { getMessages } from '../../i18n/messages';
import { invalidateFromDataChanged } from '../../state/invalidation';
import { businessQueryKey } from '../../state/queryKeys';
import { useUiStore } from '../../state/uiStore';
import type { MasterSectionProps } from './sectionTypes';

type CompanyRow = BusCompanyRecord & Record<string, unknown>;

interface CompanyEditorState {
  mode: 'create' | 'edit';
  id: string | null;
  rev: number;
  zhName: string;
  enName: string;
  shortName: string;
  code: string;
  serviceHotline: string;
}

export function CompaniesSection({ locale, search }: MasterSectionProps) {
  const api = useApiClient();
  const { session } = useSession();
  const queryClient = useQueryClient();
  const setNotice = useUiStore(s => s.setNotice);
  const msg = getMessages(locale);

  const canWrite = session.permissions.includes('busbox.master.write');

  const companiesQuery = useQuery({
    queryKey: businessQueryKey(session.tenantId, { kind: 'live' }, 'bus_companies', {
      scope: 'with-rules',
    }),
    queryFn: async ({ signal }) => (await api.listCompanies({}, signal)).data,
  });

  const allCompanies = companiesQuery.data?.items ?? [];

  const filteredCompanies = useMemo(() => {
    const kw = search.q.trim().toLowerCase();
    return allCompanies.filter(item => {
      if (search.status === 'enabled' && !item.enabled) return false;
      if (search.status === 'disabled' && item.enabled) return false;
      if (kw) {
        const hay = `${getMonolingualLabel(item.labels, locale, item.name)} ${item.name} ${item.labels['en-US'] ?? ''} ${item.shortName ?? ''} ${item.code ?? ''} ${item.serviceHotline ?? ''}`.toLowerCase();
        if (!hay.includes(kw)) return false;
      }
      return true;
    });
  }, [allCompanies, search.status, search.q, locale]);

  const [editor, setEditor] = useState<CompanyEditorState | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<BusCompanyRecord | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const createMutation = useMutation({
    mutationFn: (state: CompanyEditorState) => {
      const labels: Record<string, string> = { 'zh-CN': state.zhName.trim() };
      if (state.enName.trim()) {
        labels['en-US'] = state.enName.trim();
      }
      return api.createCompany({
        labels,
        shortName: state.shortName.trim() || null,
        code: state.code.trim() || null,
        serviceHotline: state.serviceHotline.trim() || null,
      });
    },
    onSuccess: async env => {
      await invalidateFromDataChanged(queryClient, session.tenantId, env.meta.dataChanged);
      setEditor(null);
      setFormError(null);
      setNotice({
        status: 'success',
        title: locale === 'en-US' ? 'Bus company created' : '公交公司已新增',
      });
    },
    onError: err => {
      const p = formatApiProblemMessage(err, locale);
      setFormError(`${p.title}: ${p.description}`);
      setNotice({ status: 'error', title: p.title, description: p.description });
    },
  });

  const updateMutation = useMutation({
    mutationFn: (state: CompanyEditorState) => {
      const labels: Record<string, string> = { 'zh-CN': state.zhName.trim() };
      if (state.enName.trim()) {
        labels['en-US'] = state.enName.trim();
      }
      return api.updateCompany(state.id!, {
        labels,
        shortName: state.shortName.trim() || null,
        code: state.code.trim() || null,
        serviceHotline: state.serviceHotline.trim() || null,
        baseRev: state.rev,
      });
    },
    onSuccess: async env => {
      await invalidateFromDataChanged(queryClient, session.tenantId, env.meta.dataChanged);
      setEditor(null);
      setFormError(null);
      setNotice({
        status: 'success',
        title: locale === 'en-US' ? 'Bus company updated' : '公交公司已更新',
      });
    },
    onError: err => {
      const p = formatApiProblemMessage(err, locale);
      setFormError(`${p.title}: ${p.description}`);
      setNotice({ status: 'error', title: p.title, description: p.description });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (item: BusCompanyRecord) => api.deleteCompany(item.id, item.rev),
    onSuccess: async env => {
      await invalidateFromDataChanged(queryClient, session.tenantId, env.meta.dataChanged);
      setDeleteTarget(null);
      setDeleteError(null);
      setNotice({
        status: 'success',
        title: locale === 'en-US' ? 'Bus company deleted' : '公交公司已删除',
      });
    },
    onError: err => {
      const p = formatApiProblemMessage(err, locale);
      setDeleteError(`${p.title}：${p.description}`);
      setNotice({ status: 'error', title: p.title, description: p.description });
    },
  });

  const handleSave = () => {
    if (!editor) return;
    const trimmedZh = editor.zhName.trim();
    if (!trimmedZh) {
      setFormError(locale === 'en-US' ? 'Company name is required.' : '请填写公司名称。');
      return;
    }
    const duplicate = allCompanies.find(
      c => c.id !== editor.id && (c.labels['zh-CN'] ?? c.name).trim() === trimmedZh,
    );
    if (duplicate) {
      setFormError(
        locale === 'en-US'
          ? 'A bus company with this name already exists.'
          : '租户内已存在同名公交公司，请勿重复录入。',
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

  if (companiesQuery.isPending) {
    return (
      <Text type="body" color="secondary">
        {msg.common.loading}
      </Text>
    );
  }

  if (companiesQuery.isError) {
    const p = formatApiProblemMessage(companiesQuery.error, locale);
    return <Banner status="error" title={p.title} description={p.description} />;
  }

  const settings = companiesQuery.data?.displayRules;

  return (
    <VStack gap={4} width="100%">
      {settings && (
        <HStack gap={2} vAlign="center" wrap="wrap">
          <Text type="supporting" color="secondary">
            {locale === 'en-US' ? 'Tenant Rules:' : '当前租户规则摘要：'}
          </Text>
          <Token
            size="sm"
            color="blue"
            label={
              locale === 'en-US'
                ? `Direction Mode: ${settings.directionMode === 'orientation' ? 'Standard Orientation' : 'Custom Code'}`
                : `方位模式：${settings.directionMode === 'orientation' ? '标准方位' : '自由编码'}`
            }
          />
          <Token
            size="sm"
            color={settings.sameRouteSingleBind ? 'green' : 'gray'}
            label={
              locale === 'en-US'
                ? `Same-Route Single Bind: ${settings.sameRouteSingleBind ? 'On' : 'Off'}`
                : `同线唯一绑定地标：${settings.sameRouteSingleBind ? '开启' : '关闭'}`
            }
          />
        </HStack>
      )}

      <HStack hAlign="between" vAlign="center" wrap="wrap" gap={3} width="100%">
        <Text type="supporting" color="secondary" hasTabularNumbers>
          {msg.common.totalItems(filteredCompanies.length)}
        </Text>
        <Button
          label={locale === 'en-US' ? 'Add Bus Company' : '新增公交公司'}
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
              zhName: '',
              enName: '',
              shortName: '',
              code: '',
              serviceHotline: '',
            });
          }}
        />
      </HStack>

      {filteredCompanies.length === 0 ? (
        <EmptyState
          isCompact
          icon={<Icon icon={BuildingOffice2Icon} size="md" />}
          title={msg.common.emptyTitle}
          description={msg.common.emptyDescription}
        />
      ) : (
        <Table<CompanyRow>
          data={filteredCompanies as CompanyRow[]}
          idKey="id"
          density="balanced"
          hasHover
          columns={[
            {
              key: 'name',
              header: locale === 'en-US' ? 'Company Name' : '公司名称',
              width: proportional(1.5, { minWidth: 180 }),
              renderCell: row => (
                <Text type="body" weight="medium">
                  {getMonolingualLabel(row.labels, locale, row.name)}
                </Text>
              ),
            },
            {
              key: 'shortName',
              header: locale === 'en-US' ? 'Short Name' : '简称',
              width: pixel(130),
              renderCell: row => <Text type="body">{row.shortName ?? '—'}</Text>,
            },
            {
              key: 'serviceHotline',
              header: locale === 'en-US' ? 'Service Hotline' : '服务热线',
              width: pixel(170),
              renderCell: row => (
                <Text type="code">{row.serviceHotline ?? '—'}</Text>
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
              width: pixel(160),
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
                        zhName: row.labels['zh-CN'] ?? row.name,
                        enName: row.labels['en-US'] ?? '',
                        shortName: row.shortName ?? '',
                        code: row.code ?? '',
                        serviceHotline: row.serviceHotline ?? '',
                      });
                    }}
                  />
                  <Button
                    label={msg.common.delete}
                    size="sm"
                    variant="ghost"
                    icon={<Icon icon={TrashIcon} size="sm" />}
                    isDisabled={!canWrite}
                    onClick={() => {
                      setDeleteError(null);
                      setDeleteTarget(row);
                    }}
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
        width={480}
      >
        {editor && (
          <VStack gap={4} padding={5} width="100%">
            <DialogHeader
              title={
                editor.mode === 'create'
                  ? locale === 'en-US'
                    ? 'Add Bus Company'
                    : '新增公交公司'
                  : locale === 'en-US'
                    ? 'Edit Bus Company'
                    : '编辑公交公司'
              }
            />
            {formError && <Banner status="error" title={formError} />}
            <VStack gap={4} width="100%">
              <FormField label={locale === 'en-US' ? 'Company Name (zh-CN)' : '公司中文名'} required>
                <TextInput
                  label={locale === 'en-US' ? 'Company Name (zh-CN)' : '公司中文名'}
                  isLabelHidden
                  value={editor.zhName}
                  placeholder={locale === 'en-US' ? 'e.g. 杭州公交集团' : '如 杭州公交集团'}
                  onChange={val => setEditor({ ...editor, zhName: val })}
                />
              </FormField>
              <FormField label={locale === 'en-US' ? 'Company Name (en-US)' : '公司英文名'}>
                <TextInput
                  label={locale === 'en-US' ? 'Company Name (en-US)' : '公司英文名'}
                  isLabelHidden
                  value={editor.enName}
                  placeholder="Hangzhou Public Transport"
                  onChange={val => setEditor({ ...editor, enName: val })}
                />
              </FormField>
              <FormField label={locale === 'en-US' ? 'Short Name' : '公司简称'}>
                <TextInput
                  label={locale === 'en-US' ? 'Short Name' : '公司简称'}
                  isLabelHidden
                  value={editor.shortName}
                  placeholder={locale === 'en-US' ? 'Short name' : '如 杭公交'}
                  onChange={val => setEditor({ ...editor, shortName: val })}
                />
              </FormField>
              <FormField
                label={locale === 'en-US' ? 'Service Hotline' : '服务热线'}
                description={
                  locale === 'en-US'
                    ? 'Stored verbatim as text, preserving leading zeros and hyphens.'
                    : '按文本原样保存，完整保留前导零与短横线（如 0571-85191122）。'
                }
              >
                <TextInput
                  label={locale === 'en-US' ? 'Service Hotline' : '服务热线'}
                  isLabelHidden
                  value={editor.serviceHotline}
                  placeholder="0571-85191122"
                  onChange={val => setEditor({ ...editor, serviceHotline: val })}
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

      <Dialog
        isOpen={Boolean(deleteTarget)}
        onOpenChange={open => {
          if (!open) {
            setDeleteTarget(null);
            setDeleteError(null);
          }
        }}
        width={440}
      >
        {deleteTarget && (
          <VStack gap={4} padding={5}>
            <DialogHeader
              title={msg.common.confirmDelete}
              subtitle={getMonolingualLabel(deleteTarget.labels, locale, deleteTarget.name)}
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

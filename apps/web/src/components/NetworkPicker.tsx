import { useState } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { Button } from '@astryxdesign/core/Button';
import { HStack, StackItem, VStack } from '@astryxdesign/core/Layout';
import { Selector } from '@astryxdesign/core/Selector';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import type { TrackRef } from '@hbads-busbox/api-client';
import { useApiClient, useSession } from '../api/ApiContext';
import type { CodeTableEntry, LineRecord, StopRecord } from '../api/types';
import { formatStopDirectionLabel, normalizeNfkcQuery } from '../domain/stopHelpers';
import type { AppLocale } from '../i18n/locale';
import { businessQueryKey } from '../state/queryKeys';

interface NetworkPage<T> {
  items: T[];
  totalCount: number;
  nextCursor: string | null;
  hasMore: boolean;
}

interface PickerProps<T> {
  track: TrackRef;
  locale: AppLocale;
  selected: T | null;
  onSelect: (item: T) => void;
  isDisabled?: boolean;
  onConfirm?: (item: T) => void;
  isSaving?: boolean;
}

interface NetworkPickerProps<T> extends PickerProps<T> {
  domain: 'stops' | 'lines';
  label: string;
  searchLabel?: string;
  suggested?: readonly T[];
  format: (item: T) => string;
  load: (
    args: { track: TrackRef; q: string; limit: number; cursor: string | null },
    signal: AbortSignal,
    status: string,
  ) => Promise<NetworkPage<T>>;
}

export type OppositeChoice = Pick<StopRecord, 'id' | 'name' | 'direction'> & { distanceMeters?: number };

export function OppositePicker({
  directionMode, codeTables, ...props
}: PickerProps<OppositeChoice> & {
  directionMode: string;
  codeTables: readonly CodeTableEntry[];
  label: string;
  suggested?: readonly OppositeChoice[];
}) {
  const api = useApiClient();
  return (
    <NetworkPicker<OppositeChoice>
      {...props}
      domain="stops"
      searchLabel={props.locale === 'en-US' ? 'Search opposite stops' : '搜索目标对向站点'}
      load={async (args, signal, status) => (await api.listStops({
        ...args, status: status === 'active' || status === 'disabled' ? status : undefined,
      }, signal)).data}
      format={stop => {
        const dir = formatStopDirectionLabel(stop.direction, directionMode, codeTables, props.locale);
        const label = dir ? `${stop.name}（${dir}）` : stop.name;
        return stop.distanceMeters === undefined ? label : `${label} · ${Math.round(stop.distanceMeters)}m`;
      }}
    />
  );
}

export function StopPicker({
  directionMode, codeTables, ...props
}: PickerProps<StopRecord> & { directionMode: string; codeTables: readonly CodeTableEntry[] }) {
  const api = useApiClient();
  return (
    <NetworkPicker<StopRecord>
      {...props}
      domain="stops"
      label={props.locale === 'en-US' ? 'Select stop to add' : '选择要添加的物理站点'}
      load={async (args, signal, status) => (await api.listStops({
        ...args, status: status === 'active' || status === 'disabled' ? status : undefined,
      }, signal)).data}
      format={stop => {
        const dir = formatStopDirectionLabel(stop.direction, directionMode, codeTables, props.locale);
        return dir ? `${stop.name}（${dir}）` : stop.name;
      }}
    />
  );
}

export function SourceLinePicker(props: PickerProps<LineRecord>) {
  const api = useApiClient();
  return (
    <NetworkPicker<LineRecord>
      {...props}
      domain="lines"
      label={props.locale === 'en-US' ? 'Source Line' : '来源线路'}
      load={async (args, signal, status) => (await api.listLines({
        ...args, status: status === 'running' || status === 'suspended' ? status : undefined,
      }, signal)).data}
      format={line => `${line.name} (${line.lineNumber})`}
    />
  );
}

function NetworkPicker<T extends { id: string }>({
  domain, label, format, load, track, locale, selected, onSelect, isDisabled, onConfirm, isSaving, searchLabel, suggested,
}: NetworkPickerProps<T>) {
  const en = locale === 'en-US';
  const isStop = domain === 'stops';
  const { session } = useSession();
  const [text, setText] = useState('');
  const [status, setStatus] = useState('all');
  const filters = { q: normalizeNfkcQuery(text), limit: 50 };
  const query = useInfiniteQuery({
    queryKey: businessQueryKey(session.tenantId, track, domain, {
      kind: 'network-picker', sub: session.sub, permissions: session.permissions, status, ...filters,
    }),
    initialPageParam: null as string | null,
    queryFn: ({ signal, pageParam }) => load({ track, ...filters, cursor: pageParam }, signal, status),
    getNextPageParam: last => last.hasMore ? last.nextCursor : null,
    retry: false,
  });
  const items = query.data?.pages.flatMap(page => page.items) ?? [];
  const count = query.data?.pages[0]?.totalCount ?? 0;
  const unique = filters.q && count === 1 && query.isSuccess && !query.isFetching ? items[0] : undefined;
  const records = new Map<string, T>();
  if (!filters.q) for (const item of suggested ?? []) records.set(item.id, item);
  for (const item of items) if (!records.has(item.id)) records.set(item.id, item);
  if (selected && !records.has(selected.id)) records.set(selected.id, selected);
  const search = searchLabel ?? (isStop ? en ? 'Search stops' : '搜索站点' : en ? 'Search source lines' : '搜索来源线路');
  const retry = isStop ? en ? 'Retry loading stops' : '重试加载站点' : en ? 'Retry loading lines' : '重试加载线路';
  const more = isStop ? en ? 'Load more stops' : '加载更多站点' : en ? 'Load more lines' : '加载更多线路';
  const empty = isStop ? en ? 'No matching stops' : '无匹配站点' : en ? 'No matching lines' : '无匹配线路';
  return (
    <VStack width="100%" gap={1}>
      <HStack width="100%" gap={1}>
        <StackItem size="fill">
          <TextInput
            type="search" label={search} isLabelHidden hasClear placeholder={search}
            size="sm" width="100%" isDisabled={isDisabled} value={text} onChange={setText}
            onKeyDown={e => {
              if (e.key !== 'Enter' || e.repeat || e.nativeEvent.isComposing || e.keyCode === 229) return;
              e.preventDefault();
              if (!unique || isSaving) return;
              onSelect(unique);
              onConfirm?.(unique);
              setText('');
            }}
          />
        </StackItem>
        <Selector
          label={isStop ? en ? 'Stop status' : '站点状态' : en ? 'Source line status' : '来源线路状态'}
          isLabelHidden size="sm" width={96} value={status} onChange={setStatus}
          isDisabled={isDisabled}
          options={[
            { value: 'all', label: en ? 'All' : '全部状态' },
            ...(isStop ? [
              { value: 'active', label: en ? 'Active' : '启用' },
              { value: 'disabled', label: en ? 'Disabled' : '停用' },
            ] : [
              { value: 'running', label: en ? 'Running' : '运营' },
              { value: 'suspended', label: en ? 'Suspended' : '停运' },
            ]),
          ]}
        />
      </HStack>
      <Selector
        label={label} placeholder={label} isLabelHidden size="sm" width="100%"
        isDisabled={isDisabled} value={selected?.id ?? ''}
        onChange={id => {
          const item = records.get(id);
          if (item) onSelect(item);
        }}
        options={Array.from(records.values(), stop => ({ value: stop.id, label: format(stop) }))}
      />
      {onConfirm && unique && !isSaving && (
        <Text type="supporting">{en ? `Enter to add ${format(unique)}` : `回车添加 ${format(unique)}`}</Text>
      )}
      {isStop && filters.q && count > 1 && (
        <Text type="supporting">
          {en ? `${count} matches. Select a direction or code.` : `匹配 ${count} 站，请选择方位或编码`}
        </Text>
      )}
      {(query.hasNextPage || query.isError) && (
        <Button
          size="sm" variant="ghost"
          label={query.isError ? retry : more}
          isDisabled={isDisabled || query.isFetching}
          onClick={() => {
            if (query.isError && !query.isFetchNextPageError) void query.refetch();
            else void query.fetchNextPage({ cancelRefetch: false });
          }}
        />
      )}
      {query.isSuccess && !items.length && (
        <Text type="supporting">{empty}</Text>
      )}
    </VStack>
  );
}

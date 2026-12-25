import { useState, type ReactNode } from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Divider } from '@astryxdesign/core/Divider';
import { Icon } from '@astryxdesign/core/Icon';
import { HStack, VStack } from '@astryxdesign/core/Layout';
import { Link } from '@astryxdesign/core/Link';
import { Popover } from '@astryxdesign/core/Popover';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Token } from '@astryxdesign/core/Token';
import {
  AdjustmentsHorizontalIcon,
  FunnelIcon,
  MagnifyingGlassIcon,
} from '@heroicons/react/24/outline';
import type { AppLocale } from '../i18n/locale';
import { getMessages } from '../i18n/messages';

export interface ActiveFilterChip {
  key: string;
  group: string;
  label: string;
  description?: string;
  color?: 'default' | 'blue' | 'gray' | 'purple' | 'teal' | 'yellow' | 'orange' | 'green' | 'red';
  onRemove: () => void;
}

export function FilterSearchInput({
  label,
  placeholder,
  value,
  onChange,
  width = '100%',
}: {
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  width?: number | string;
}) {
  return (
    <TextInput
      type="search"
      label={label}
      isLabelHidden
      size="sm"
      width={width}
      startIcon={MagnifyingGlassIcon}
      hasClear
      enterKeyHint="search"
      placeholder={placeholder}
      value={value}
      onChange={onChange}
    />
  );
}

export function FilterPopoverButton({
  locale,
  label,
  title,
  activeCount,
  onClear,
  alignment = 'end',
  width = 320,
  children,
}: {
  locale: AppLocale;
  label?: string;
  title?: string;
  activeCount: number;
  onClear?: () => void;
  alignment?: 'start' | 'center' | 'end';
  width?: number | string;
  children: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const msg = getMessages(locale);
  const btnLabel = label ?? msg.common.moreFilters;
  const panelTitle = title ?? msg.common.filterTitle;

  return (
    <Popover
      label={panelTitle}
      placement="below"
      alignment={alignment}
      width={width}
      padding={0}
      isOpen={open}
      onOpenChange={setOpen}
      content={
        <VStack gap={0} width="100%">
          <HStack hAlign="between" vAlign="center" padding={3} gap={2}>
            <HStack gap={1.5} vAlign="center">
              <Icon icon={FunnelIcon} size="sm" color="secondary" />
              <Text type="label" weight="semibold">
                {panelTitle}
              </Text>
              {activeCount > 0 && <Badge label={activeCount} variant="info" />}
            </HStack>
            {activeCount > 0 && onClear && (
              <Link type="supporting" onClick={onClear}>
                {msg.common.reset}
              </Link>
            )}
          </HStack>
          <Divider />
          <VStack gap={3} padding={3}>
            {children(() => setOpen(false))}
          </VStack>
          <Divider />
          <HStack hAlign="end" vAlign="center" padding={2} gap={2}>
            <Button label={msg.common.done} size="sm" variant="secondary" onClick={() => setOpen(false)} />
          </HStack>
        </VStack>
      }
    >
      <Button
        label={btnLabel}
        size="sm"
        variant={open || activeCount > 0 ? 'secondary' : 'ghost'}
        icon={<Icon icon={AdjustmentsHorizontalIcon} size="sm" />}
        endContent={activeCount > 0 ? <Badge label={activeCount} variant="info" /> : undefined}
      />
    </Popover>
  );
}

export function ActiveFilterChips({
  locale,
  chips,
  onClearAll,
  summaryText,
}: {
  locale: AppLocale;
  chips: ActiveFilterChip[];
  onClearAll: () => void;
  summaryText?: string;
}) {
  if (chips.length === 0) return null;
  const msg = getMessages(locale);
  const sep = locale === 'en-US' ? ': ' : '：';

  return (
    <HStack className="bb-active-filter-strip" width="100%" hAlign="between" vAlign="center" wrap="wrap" gap={2}>
      <HStack gap={1.5} vAlign="center" wrap="wrap">
        {chips.map(chip => (
          <Token
            key={chip.key}
            size="sm"
            color={chip.color ?? 'default'}
            label={`${chip.group}${sep}${chip.label}`}
            description={chip.description ?? `${chip.group}${sep}${chip.label}`}
            onRemove={chip.onRemove}
          />
        ))}
        <Link type="supporting" onClick={onClearAll}>
          {msg.common.clearAll}
        </Link>
      </HStack>
      {summaryText && (
        <Text type="supporting" color="secondary" hasTabularNumbers>
          {summaryText}
        </Text>
      )}
    </HStack>
  );
}

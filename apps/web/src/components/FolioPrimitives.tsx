import type { ComponentType, ReactNode, SVGProps } from 'react';
import { Card } from '@astryxdesign/core/Card';
import { Center } from '@astryxdesign/core/Center';
import { useMediaQuery } from '@astryxdesign/core/hooks';
import { Icon } from '@astryxdesign/core/Icon';
import { HStack, LayoutHeader, StackItem, VStack } from '@astryxdesign/core/Layout';
import { Heading, Text } from '@astryxdesign/core/Text';

export type FolioTone =
  | 'blue'
  | 'teal'
  | 'purple'
  | 'orange'
  | 'green'
  | 'red'
  | 'yellow'
  | 'gray'
  | 'muted';

type SvgIcon = ComponentType<SVGProps<SVGSVGElement>>;

function iconColorForTone(
  tone: FolioTone,
): 'blue' | 'teal' | 'purple' | 'orange' | 'green' | 'red' | 'yellow' | 'secondary' {
  if (tone === 'muted' || tone === 'gray') return 'secondary';
  return tone;
}

export function FolioIconTile({
  icon,
  tone = 'blue',
  size = 'md',
}: {
  icon: SvgIcon;
  tone?: FolioTone;
  size?: 'sm' | 'md' | 'lg';
}) {
  const dim = size === 'sm' ? 28 : size === 'lg' ? 40 : 34;
  const iconSize = size === 'lg' ? 'md' : 'sm';
  return (
    <StackItem size="static">
      <Card variant={tone} elevation="none" padding={0} width={dim} height={dim}>
        <Center height="100%">
          <Icon icon={icon} size={iconSize} color={iconColorForTone(tone)} />
        </Center>
      </Card>
    </StackItem>
  );
}

export function FolioPanelHeader({
  icon,
  tone = 'blue',
  title,
  subtitle,
  level = 3,
  endContent,
}: {
  icon: SvgIcon;
  tone?: FolioTone;
  title: string;
  subtitle?: string;
  level?: 2 | 3 | 4;
  endContent?: ReactNode;
}) {
  return (
    <HStack hAlign="between" vAlign="center" gap={3} width="100%" wrap="wrap">
      <StackItem size="fill" style={{ minWidth: 'min(100%, calc(var(--spacing-10) * 4.5))' }}>
        <HStack gap={3} vAlign="center" wrap="nowrap" width="100%">
          <FolioIconTile icon={icon} tone={tone} size={level === 2 ? 'md' : 'sm'} />
          <VStack gap={0} style={{ minWidth: 0, flex: '1 1 auto' }}>
            <Heading level={level}>{title}</Heading>
            {subtitle && (
              <Text type="supporting" color="secondary">
                {subtitle}
              </Text>
            )}
          </VStack>
        </HStack>
      </StackItem>
      {endContent && <StackItem size="static">{endContent}</StackItem>}
    </HStack>
  );
}

export function FolioPageHeader({
  icon,
  tone = 'blue',
  title,
  subtitle,
  badges,
  actions,
  bottom,
}: {
  icon: SvgIcon;
  tone?: FolioTone;
  title: string;
  subtitle?: string;
  badges?: ReactNode;
  actions?: ReactNode;
  bottom?: ReactNode;
}) {
  const isCompact = useMediaQuery('(max-width: 767px)');

  return (
    <LayoutHeader padding={isCompact ? 3 : 6} paddingBlockEnd={2}>
      <VStack gap={isCompact ? 2 : 4} width="100%">
        <HStack
          hAlign="between"
          vAlign={isCompact ? 'start' : 'center'}
          gap={isCompact ? 2 : 5}
          wrap="wrap"
          width="100%"
        >
          <StackItem
            size="fill"
            style={{ minWidth: isCompact ? '100%' : 'min(100%, calc(var(--spacing-10) * 7))' }}
          >
            <HStack gap={isCompact ? 2 : 4} vAlign="center" wrap="nowrap" width="100%">
              <FolioIconTile icon={icon} tone={tone} size={isCompact ? 'sm' : 'lg'} />
              <VStack gap={0.5} style={{ minWidth: 0, flex: '1 1 auto' }}>
                <HStack gap={2} vAlign="center" wrap="wrap">
                  <Heading level={isCompact ? 2 : 1}>{title}</Heading>
                  {badges}
                </HStack>
                {subtitle && (
                  <Text
                    type={isCompact ? 'supporting' : 'body'}
                    color="secondary"
                    maxLines={isCompact ? 2 : undefined}
                  >
                    {subtitle}
                  </Text>
                )}
              </VStack>
            </HStack>
          </StackItem>
          {actions && (
            <StackItem size="static">
              <HStack gap={2} vAlign="center" wrap="wrap">
                {actions}
              </HStack>
            </StackItem>
          )}
        </HStack>
        {bottom}
      </VStack>
    </LayoutHeader>
  );
}

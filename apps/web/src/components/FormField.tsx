import type { CSSProperties, ReactNode } from 'react';
import { Divider } from '@astryxdesign/core/Divider';
import { Grid } from '@astryxdesign/core/Grid';
import { HStack, StackItem, VStack } from '@astryxdesign/core/Layout';
import { Heading, Text } from '@astryxdesign/core/Text';

const asteriskStyle: CSSProperties = {
  color: 'var(--color-text-error)',
};

/**
 * Visual-only required vs optional form field wrapper.
 * Required fields use high-contrast primary semibold labels + visual red asterisk.
 * Optional fields use secondary regular labels with zero text suffixes.
 */
export function FormField({
  label,
  required = false,
  description,
  children,
}: {
  label: string;
  required?: boolean;
  description?: string;
  children: ReactNode;
}) {
  return (
    <VStack gap={2} width="100%">
      <HStack gap={1} vAlign="center">
        <Text
          type="label"
          color={required ? 'primary' : 'secondary'}
          weight={required ? 'semibold' : undefined}
        >
          {label}
        </Text>
        {required && (
          <Text type="label" weight="semibold" style={asteriskStyle} aria-hidden="true">
            *
          </Text>
        )}
      </HStack>
      {children}
      {description && (
        <Text type="supporting" color="secondary">
          {description}
        </Text>
      )}
    </VStack>
  );
}

export function FormSection({
  title,
  description,
  endContent,
  columns = 1,
  hasDivider = false,
  full,
  children,
}: {
  title: string;
  description?: string;
  endContent?: ReactNode;
  columns?: 1 | 2;
  hasDivider?: boolean;
  full?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <VStack gap={5} width="100%">
      {hasDivider && <Divider />}
      <HStack hAlign="between" vAlign="start" gap={3} width="100%" wrap="nowrap">
        <StackItem size="fill">
          <VStack gap={1}>
            <Heading level={4}>{title}</Heading>
            {description && (
              <Text type="supporting" color="secondary">
                {description}
              </Text>
            )}
          </VStack>
        </StackItem>
        {endContent && <StackItem size="static">{endContent}</StackItem>}
      </HStack>
      {children && (
        <Grid columns={columns === 2 ? { minWidth: 200, max: 2, repeat: 'fit' } : 1} columnGap={4} rowGap={5}>
          {children}
        </Grid>
      )}
      {full}
    </VStack>
  );
}

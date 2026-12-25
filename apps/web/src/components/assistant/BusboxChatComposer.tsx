import { useRef, useState, type ReactNode } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { ChatComposer, ChatComposerInput } from '@astryxdesign/core/Chat';
import { Icon } from '@astryxdesign/core/Icon';
import { HStack, StackItem } from '@astryxdesign/core/Layout';
import { Text } from '@astryxdesign/core/Text';
import {
  ArrowUpIcon,
  PaperClipIcon,
  StopIcon,
  TableCellsIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import type { AppLocale } from '../../i18n/locale';
import { getMessages } from '../../i18n/messages';

export interface ComposerAttachment {
  file?: File;
  filename: string;
  size: number;
  kind: 'table' | 'document';
}

const TABLE_FILE_PATTERN = /\.(xlsx|xls|csv|tsv)$/i;
const DOCUMENT_FILE_PATTERN = /\.(pdf|docx|md|txt)$/i;

export const TABLE_ACCEPT_ATTR = '.xlsx,.xls,.csv,.tsv';
export const DOCUMENT_ACCEPT_ATTR = '.pdf,.docx,.md,.txt';

function formatByteSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export interface BusboxChatComposerProps {
  locale: AppLocale;
  value: string;
  onChange: (next: string) => void;
  onSubmit: (text: string, attachment?: ComposerAttachment) => void;
  attachmentState?: [ComposerAttachment | null, (next: ComposerAttachment | null) => void];
  placeholder?: string;
  contextSlot?: ReactNode;
  running?: boolean;
  isDisabled?: boolean;
  onStop?: () => void;
  onSteer?: (instruction: string) => void | Promise<void>;
}

/**
 * Native Astryx single-border chat composer backed by `ChatComposer` + borderless `ChatComposerInput`.
 *
 * - Eliminates nested double borders and prompt-pill clutter above the input.
 * - Supports Enter send / Shift+Enter newline / IME composition guard / ArrowUp-Down history recall.
 * - Accepts `.xlsx,.xls,.csv,.tsv` spreadsheets and `.pdf,.docx,.md,.txt` documents via button, drag/drop, or paste.
 */
export function BusboxChatComposer({
  locale,
  value,
  onChange,
  onSubmit,
  attachmentState,
  placeholder,
  contextSlot,
  running = false,
  isDisabled = false,
  onStop,
  onSteer,
}: BusboxChatComposerProps) {
  const msg = getMessages(locale).assistant;
  const tableInputRef = useRef<HTMLInputElement>(null);
  const docInputRef = useRef<HTMLInputElement>(null);
  const localAttachment = useState<ComposerAttachment | null>(null);
  const [attachment, setAttachment] = attachmentState ?? localAttachment;
  const [error, setError] = useState('');

  const canSend = !isDisabled && !running && Boolean(value.trim() || attachment);
  const canSteer = !isDisabled && running && Boolean(onSteer) && Boolean(value.trim()) && !attachment;

  const pickFile = (file: File | undefined, kind: 'table' | 'document') => {
    if (!file) return;
    if (kind === 'table' && !TABLE_FILE_PATTERN.test(file.name)) {
      setError(msg.composerInvalidTableFile);
      return;
    }
    if (kind === 'document' && !DOCUMENT_FILE_PATTERN.test(file.name)) {
      setError(msg.composerInvalidDocFile);
      return;
    }
    setError('');
    setAttachment({ filename: file.name, size: file.size, kind, file });
  };

  const handleFilesIntake = (files: File[]) => {
    const first = files[0];
    if (!first) return;
    const isTable = TABLE_FILE_PATTERN.test(first.name);
    pickFile(first, isTable ? 'table' : 'document');
  };

  const handleSubmit = (submittedText?: string) => {
    const raw = (submittedText ?? value).trim();
    if (isDisabled) return;
    if (running) {
      if (!raw || attachment || !onSteer) return;
      setError('');
      void Promise.resolve(onSteer(raw))
        .then(() => {
          onChange('');
        })
        .catch(err => {
          setError(err instanceof Error && err.message ? err.message : msg.composerSteerTooltip);
        });
      return;
    }
    if (!raw && !attachment) return;
    const text =
      raw ||
      (attachment
        ? msg.attachmentPrefix(attachment.filename)
        : '');
    const attached = attachment ?? undefined;
    setError('');
    setAttachment(null);
    onChange('');
    onSubmit(text, attached);
  };

  const resolvedPlaceholder = attachment
    ? msg.composerAttachmentPlaceholder
    : placeholder ?? msg.composerPlaceholder;

  return (
    <section
      aria-label={msg.composerAriaLabel}
      className="bb-assistant-composer-wrap"
      onDragOver={e => {
        if (e.dataTransfer.types.includes('Files')) {
          e.preventDefault();
        }
      }}
      onDrop={e => {
        const list = Array.from(e.dataTransfer.files ?? []);
        if (list.length === 0) return;
        e.preventDefault();
        handleFilesIntake(list);
      }}
    >
      <ChatComposer
        value={value}
        onChange={onChange}
        onSubmit={handleSubmit}
        density="compact"
        elevation="none"
        isDisabled={isDisabled}
        input={
          <ChatComposerInput
            label={msg.composerInputLabel}
            value={value}
            onChange={onChange}
            onSubmit={handleSubmit}
            onFiles={handleFilesIntake}
            maxRows={5}
            hasHistory
            isDisabled={isDisabled}
            pasteAsToken={false}
            placeholder={resolvedPlaceholder}
          />
        }
        drawer={
          attachment ? (
            <HStack hAlign="between" vAlign="center" gap={2} width="100%">
              <HStack gap={1.5} vAlign="center">
                <Icon
                  icon={attachment.kind === 'table' ? TableCellsIcon : PaperClipIcon}
                  size="sm"
                />
                <Text type="supporting" weight="medium">
                  {attachment.filename}
                </Text>
                <Text type="supporting" color="secondary" hasTabularNumbers>
                  {formatByteSize(attachment.size)}
                </Text>
              </HStack>
              <Button
                label={msg.composerRemoveAttachment}
                size="sm"
                variant="ghost"
                isIconOnly
                icon={<Icon icon={XMarkIcon} size="sm" />}
                onClick={() => setAttachment(null)}
              />
            </HStack>
          ) : undefined
        }
        footerActions={
          <HStack
            gap={1}
            vAlign="center"
            wrap="nowrap"
            className="bb-assistant-composer-footer"
          >
            <input
              ref={tableInputRef}
              aria-label={msg.composerSelectTableFile}
              className="bb-assistant-hidden-file-input"
              type="file"
              accept={TABLE_ACCEPT_ATTR}
              onChange={e => {
                const file = e.target.files?.[0];
                e.target.value = '';
                pickFile(file, 'table');
              }}
            />
            <input
              ref={docInputRef}
              aria-label={msg.composerSelectDocFile}
              className="bb-assistant-hidden-file-input"
              type="file"
              accept={DOCUMENT_ACCEPT_ATTR}
              onChange={e => {
                const file = e.target.files?.[0];
                e.target.value = '';
                pickFile(file, 'document');
              }}
            />
            <Button
              label={msg.composerAttachTable}
              tooltip={msg.composerAttachTableTooltip}
              icon={<Icon icon={TableCellsIcon} size="sm" />}
              isIconOnly
              variant="ghost"
              size="sm"
              isDisabled={isDisabled || running}
              onClick={() => tableInputRef.current?.click()}
            />
            <Button
              label={msg.composerAttachDoc}
              tooltip={msg.composerAttachDocTooltip}
              icon={<Icon icon={PaperClipIcon} size="sm" />}
              isIconOnly
              variant="ghost"
              size="sm"
              isDisabled={isDisabled || running}
              onClick={() => docInputRef.current?.click()}
            />
            {contextSlot && (
              <StackItem size="fill" className="bb-assistant-context-slot">
                {contextSlot}
              </StackItem>
            )}
          </HStack>
        }
        sendButton={
          running ? (
            <HStack gap={1} vAlign="center" wrap="nowrap">
              {onSteer && (
                <Button
                  label={msg.composerSteer}
                  tooltip={msg.composerSteerTooltip}
                  size="sm"
                  variant="secondary"
                  isDisabled={!canSteer}
                  onClick={() => handleSubmit()}
                />
              )}
              <Button
                label={msg.composerStop}
                tooltip={msg.composerStopTooltip}
                size="sm"
                isIconOnly
                icon={<Icon icon={StopIcon} size="sm" />}
                onClick={onStop}
              />
            </HStack>
          ) : (
            <Button
              label={msg.composerSend}
              tooltip={msg.composerSendTooltip}
              size="sm"
              variant="primary"
              isIconOnly
              isDisabled={!canSend}
              icon={<Icon icon={ArrowUpIcon} size="sm" />}
              onClick={() => handleSubmit()}
            />
          )
        }
        status={error ? { type: 'error', message: error } : undefined}
      />
    </section>
  );
}

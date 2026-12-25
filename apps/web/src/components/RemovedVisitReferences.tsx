import { useState } from 'react';
import type { WorkspaceReference, WorkspaceReferencePreview } from '@hbads-busbox/api-client';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { Button } from '@astryxdesign/core/Button';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { HStack, VStack } from '@astryxdesign/core/Layout';
import { List, ListItem } from '@astryxdesign/core/List';
import { Heading, Text } from '@astryxdesign/core/Text';
import { Token } from '@astryxdesign/core/Token';
import type { AppLocale } from '../i18n/locale';

function location(item: WorkspaceReference, en: boolean) {
  if (item.kind === 'hidden') return en ? 'Hidden pool' : '隐藏池';
  const shelf = item.shelfNumber ?? item.stopShelfId;
  const board = en ? `Shelf ${shelf} · Board #${item.boardNum}` : `站架 ${shelf} · 站牌 #${item.boardNum}`;
  const position = item.boardKind === 'SLOTTED'
    ? (en ? `Slotted · Slot ${item.slotNum ?? '?'}` : `分片 · 槽位 ${item.slotNum ?? '?'}`)
    : (en ? `Full · Placement ${item.displayOrder}` : `整版 · 排位 ${item.displayOrder}`);
  return `${board} · ${position}`;
}

// The ordinary M2 pools contain only current visits. Locate the exact relation
// in the same folded preview, including hidden visits missing from those pools.
export type ReferenceAction = 'unlink_references' | 'restore_visits';

export function RemovedVisitReferences({
  workspaceName, preview, locale, canUnlink, canRestore, busy, onConfirm,
}: {
  canUnlink?: boolean;
  canRestore?: boolean;
  busy?: boolean;
  onConfirm?: (action: ReferenceAction, keys: string[]) => void;
  workspaceName: string;
  preview: WorkspaceReferencePreview;
  locale: AppLocale;
}) {
  const en = locale === 'en-US';
  const [selected, select] = useState<WorkspaceReference | null>(null);
  const [keys, setKeys] = useState<string[]>([]);
  const [action, setAction] = useState<ReferenceAction | null>(null);
  const restore = action === 'restore_visits';
  const checked = preview.items.filter(item => keys.includes(item.relationKey));
  const affected = restore
    ? preview.items.filter(item => checked.some(row => row.routeStopId === item.routeStopId))
    : checked;
  const closeConfirmation = () => setAction(null);
  const canEdit = (canUnlink || canRestore) && onConfirm;
  const title = en ? 'References to removed visits' : '已删除停靠的引用';
  const onOpenChange = (open: boolean) => { if (!open) select(null); };
  const unknown = en ? 'Needs verification' : '待核实';

  return (
    <section aria-label={title}>
      <VStack gap={2} width="100%">
        <Heading level={5}>{title} ({preview.items.length})</Heading>
        {canEdit && (
          <HStack gap={2} wrap="wrap" vAlign="center">
            <CheckboxInput
              label={en ? 'Select all' : '全选'}
              value={keys.length === preview.items.length}
              onChange={value => setKeys(value ? preview.items.map(row => row.relationKey) : [])}
            />
            {canUnlink && <Button
              size="sm" variant="secondary" isDisabled={!keys.length || busy}
              label={en ? `Unlink selected (${keys.length})` : `解除所选引用（${keys.length}）`}
              onClick={() => setAction('unlink_references')}
            />}
            {canRestore && <Button
              size="sm" variant="secondary" isDisabled={!keys.length || busy || checked.some(row => !row.routePatternId)}
              label={en ? 'Restore visits' : '撤回停靠删除'}
              onClick={() => setAction('restore_visits')}
            />}
          </HStack>
        )}
        <List edge="flush" hasDividers>
          {preview.items.map(item => (
            <ListItem
              key={item.relationKey}
              label={
                <HStack gap={2} wrap="wrap" vAlign="center">
                  {canEdit && <CheckboxInput
                    size="sm"
                    label={`${en ? 'Select' : '核对'} ${item.relationKey}`}
                    value={keys.includes(item.relationKey)}
                    onChange={checked => setKeys(current => checked
                      ? [...current, item.relationKey]
                      : current.filter(key => key !== item.relationKey))}
                  />}
                  <Text type="body" weight="medium">
                    {item.stopName ?? item.stopId} · {item.pass == null ? unknown : en ? `Visit ${item.pass}` : `第 ${item.pass} 次停靠`}
                  </Text>
                  <Text type="supporting">{item.lineName ?? unknown} · {item.patternName ?? unknown}</Text>
                  {item.intentionalClone && <Token label={en ? 'Clone' : '克隆'} size="sm" color="blue" />}
                </HStack>
              }
              description={
                <VStack gap={1}>
                  <Text type="body">{location(item, en)}</Text>
                  <Text type="supporting">{item.routeStopId} · {item.placementId ?? item.relationKey}</Text>
                </VStack>
              }
              endContent={
                <Button
                  size="sm"
                  variant="secondary"
                  label={item.kind === 'hidden' ? (en ? 'Locate hidden visit' : '定位隐藏项') : (en ? 'Locate placement' : '定位排位')}
                  onClick={() => select(item)}
                />
              }
            />
          ))}
        </List>
      </VStack>
      {action && onConfirm && (restore ? canRestore : canUnlink) && (
        <Dialog isOpen onOpenChange={closeConfirmation} width={680}>
          <VStack gap={3} width="100%">
            <DialogHeader title={workspaceName} onOpenChange={closeConfirmation} />
            <Heading level={4}>{restore
              ? (en ? 'Restore these visits and keep all their current references?' : '撤回所选停靠的删除并保留其全部现有引用？')
              : (en ? 'Unlink these references only?' : '仅解除以下引用？')}</Heading>
            <List edge="flush" hasDividers>
              {affected.map(item => (
                <ListItem key={item.relationKey}
                  label={`${item.stopName ?? item.stopId} · ${item.lineName ?? unknown} · ${item.patternName ?? unknown} · ${item.pass == null ? unknown : en ? `Visit ${item.pass}` : `第 ${item.pass} 次停靠`}`}
                  description={<VStack gap={1}>
                    <Text type="body">{location(item, en)}{item.intentionalClone && (en ? ' · Clone' : ' · 克隆')}</Text>
                    <Text type="supporting">{item.routeStopId} · {item.relationKey}</Text>
                  </VStack>}
                />
              ))}
            </List>
            <HStack gap={2} hAlign="end">
              <Button variant="secondary" label={en ? 'Cancel' : '取消'} onClick={closeConfirmation} />
              <Button isDisabled={busy}
                label={restore ? (en ? 'Confirm restoration' : '确认撤回') : (en ? 'Confirm unlink' : '确认解除')}
                onClick={() => {
                  onConfirm(action, affected.map(item => item.relationKey));
                  closeConfirmation();
                  setKeys([]);
                }}
              />
            </HStack>
          </VStack>
        </Dialog>
      )}
      {selected && (
        <Dialog isOpen onOpenChange={onOpenChange} width={620}>
          <VStack gap={3} width="100%">
            <DialogHeader title={workspaceName} onOpenChange={onOpenChange} />
            <Heading level={4}>{selected.stopName ?? selected.stopId} · {location(selected, en)}</Heading>
            <Text type="body">{selected.lineName ?? unknown} · {selected.patternName ?? unknown}</Text>
            {[
              [en ? 'Stop' : '站点', selected.stopId],
              [en ? 'Line' : '线路', selected.lineId],
              [en ? 'Pattern' : '走向', selected.routePatternId],
              [en ? 'Route stop' : '路径站', selected.routeStopId],
              [en ? 'Shelf' : '站架', selected.stopShelfId],
              [en ? 'Physical board' : '物理牌', selected.physicalBoardId],
              [en ? 'Slot' : '槽位', selected.boardSlotId],
              [en ? 'Placement' : '排位', selected.placementId],
              [en ? 'Relation' : '关系键', selected.relationKey],
            ].map(([label, id]) => id && (
              <HStack key={label} wrap="wrap" gap={2}>
                <Text type="supporting">{label}</Text>
                <Text type="body">{id}</Text>
              </HStack>
            ))}
            <Button label={en ? 'Back to list' : '返回引用清单'} onClick={() => select(null)} />
          </VStack>
        </Dialog>
      )}
    </section>
  );
}

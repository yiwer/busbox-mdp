import { useMemo, useState } from 'react';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Icon } from '@astryxdesign/core/Icon';
import {
  HStack,
  Layout,
  LayoutContent,
  LayoutPanel,
  StackItem,
  VStack,
} from '@astryxdesign/core/Layout';
import { List, ListItem } from '@astryxdesign/core/List';
import { Selector } from '@astryxdesign/core/Selector';
import { Heading, Text } from '@astryxdesign/core/Text';
import { useMediaQuery } from '@astryxdesign/core/hooks';
import {
  AdjustmentsHorizontalIcon,
  ArrowLeftIcon,
  BuildingOffice2Icon,
  ChevronRightIcon,
  CircleStackIcon,
  GlobeAltIcon,
  MapIcon,
  MapPinIcon,
  RectangleGroupIcon,
} from '@heroicons/react/24/outline';
import {
  ActiveFilterChips,
  FilterSearchInput,
  type ActiveFilterChip,
} from '../components/FilterToolbar';
import { FolioPageHeader } from '../components/FolioPrimitives';
import { getCodeTableCategoryLabel, type AppLocale } from '../i18n/locale';
import { getMessages } from '../i18n/messages';
import type {
  MasterDataSearchParams,
  MasterDataSectionKey,
  ScopeFilter,
  StatusFilter,
} from '../router/searchParams';
import { useUiStore } from '../state/uiStore';
import { CodeTablesSection } from './master-data/CodeTablesSection';
import { CompaniesSection } from './master-data/CompaniesSection';
import { CustomFieldsSection } from './master-data/CustomFieldsSection';
import { LandmarksSection } from './master-data/LandmarksSection';
import { MetroSection } from './master-data/MetroSection';
import { RegionsSection } from './master-data/RegionsSection';

const SECTION_ICONS: Readonly<Record<MasterDataSectionKey, typeof MapIcon>> = {
  regions: MapIcon,
  landmarks: MapPinIcon,
  metro: RectangleGroupIcon,
  'code-tables': GlobeAltIcon,
  'custom-fields': AdjustmentsHorizontalIcon,
  companies: BuildingOffice2Icon,
};

const SECTION_ORDER: readonly MasterDataSectionKey[] = [
  'regions',
  'landmarks',
  'metro',
  'code-tables',
  'custom-fields',
  'companies',
];

export function MasterDataPage({
  locale,
  search,
  onUpdateSearch,
}: {
  locale: AppLocale;
  search: MasterDataSearchParams;
  onUpdateSearch: (patch: Partial<MasterDataSearchParams>) => void;
}) {
  const isNarrow = useMediaQuery('(max-width: 768px)');
  const [narrowDetail, setNarrowDetail] = useState(false);
  const notice = useUiStore(s => s.notice);
  const clearNotice = useUiStore(s => s.clearNotice);
  const msg = getMessages(locale);

  const activeSection = search.section;
  const sectionCopy = msg.masterData.sections[activeSection];

  const chips = useMemo<ActiveFilterChip[]>(() => {
    const out: ActiveFilterChip[] = [];
    if (search.q.trim()) {
      out.push({
        key: 'q',
        group: locale === 'en-US' ? 'Keyword' : '关键词',
        label: search.q.trim(),
        color: 'blue',
        onRemove: () => onUpdateSearch({ q: '' }),
      });
    }
    if (search.status !== 'all') {
      out.push({
        key: 'status',
        group: msg.common.status,
        label: search.status === 'enabled' ? msg.common.enabled : msg.common.disabled,
        color: search.status === 'enabled' ? 'green' : 'gray',
        onRemove: () => onUpdateSearch({ status: 'all' }),
      });
    }
    if (activeSection === 'code-tables' && search.category) {
      out.push({
        key: 'category',
        group: locale === 'en-US' ? 'Category' : '分类',
        label: getCodeTableCategoryLabel(search.category, locale),
        color: 'purple',
        onRemove: () => onUpdateSearch({ category: '' }),
      });
    }
    if (activeSection === 'custom-fields' && search.scope !== 'all') {
      const scopeLabel =
        search.scope === 'stop'
          ? locale === 'en-US'
            ? 'Stop'
            : '站点级'
          : search.scope === 'line'
            ? locale === 'en-US'
              ? 'Line'
              : '线路级'
            : locale === 'en-US'
              ? 'Route Stop'
              : '路径站级';
      out.push({
        key: 'scope',
        group: locale === 'en-US' ? 'Scope' : '作用域',
        label: scopeLabel,
        color: 'teal',
        onRemove: () => onUpdateSearch({ scope: 'all' }),
      });
    }
    return out;
  }, [
    search.q,
    search.status,
    search.category,
    search.scope,
    activeSection,
    locale,
    msg.common.status,
    msg.common.enabled,
    msg.common.disabled,
    onUpdateSearch,
  ]);

  const handleClearAllFilters = () => {
    onUpdateSearch({
      q: '',
      status: 'all',
      category: '',
      scope: 'all',
      cityId: '',
      districtId: '',
    });
  };

  const renderSection = () => {
    const props = { locale, search, onUpdateSearch };
    switch (activeSection) {
      case 'regions':
        return <RegionsSection {...props} />;
      case 'landmarks':
        return <LandmarksSection {...props} />;
      case 'metro':
        return <MetroSection {...props} />;
      case 'code-tables':
        return <CodeTablesSection {...props} />;
      case 'custom-fields':
        return <CustomFieldsSection {...props} />;
      case 'companies':
        return <CompaniesSection {...props} />;
    }
  };

  const navList = (
    <List edge="flush" density="balanced">
      {SECTION_ORDER.map(key => {
        const SectionIcon = SECTION_ICONS[key];
        return (
          <ListItem
            key={key}
            isSelected={!isNarrow && activeSection === key}
            startContent={<Icon icon={SectionIcon} size="sm" />}
            label={msg.masterData.sections[key].label}
            endContent={isNarrow ? <Icon icon={ChevronRightIcon} size="sm" /> : undefined}
            onClick={() => {
              onUpdateSearch({ section: key, q: '', status: 'all' });
              if (isNarrow) setNarrowDetail(true);
            }}
          />
        );
      })}
    </List>
  );

  return (
    <Layout
      height="fill"
      header={
        <FolioPageHeader
          icon={CircleStackIcon}
          tone="purple"
          title={isNarrow && narrowDetail ? sectionCopy.label : msg.masterData.title}
          subtitle={msg.masterData.subtitle}
          actions={
            isNarrow && narrowDetail ? (
              <Button
                label={msg.masterData.backToMenu}
                variant="ghost"
                size="sm"
                icon={<Icon icon={ArrowLeftIcon} size="sm" />}
                onClick={() => setNarrowDetail(false)}
              />
            ) : undefined
          }
        />
      }
      start={
        !isNarrow ? (
          <LayoutPanel width={220} hasDivider padding={3} role="navigation" label={msg.masterData.navLabel}>
            {navList}
          </LayoutPanel>
        ) : undefined
      }
      content={
        <LayoutContent padding={isNarrow ? 4 : activeSection === 'regions' ? 6 : 8}>
          {isNarrow && !narrowDetail ? (
            navList
          ) : (
            <VStack
              gap={5}
              width="100%"
              maxWidth={activeSection === 'regions' ? undefined : 1120}
            >
              {notice && (
                <Banner
                  status={notice.status}
                  title={notice.title}
                  description={notice.description}
                  onDismiss={clearNotice}
                />
              )}

              <VStack gap={1}>
                <Heading level={2}>{sectionCopy.label}</Heading>
                <Text type="body" color="secondary">
                  {sectionCopy.description}
                </Text>
              </VStack>

              {/* Unified global search box + status/scope filter + active filter chip strip */}
              <VStack gap={3} width="100%">
                <HStack gap={3} vAlign="center" wrap="wrap" width="100%">
                  <StackItem
                    style={{
                      flex: '1 1 calc(var(--spacing-12) * 5)',
                      maxWidth: 'calc(var(--spacing-12) * 8)',
                    }}
                  >
                    <FilterSearchInput
                      label={msg.common.searchPlaceholder}
                      placeholder={msg.common.searchPlaceholder}
                      value={search.q}
                      onChange={val => onUpdateSearch({ q: val })}
                    />
                  </StackItem>
                  {activeSection !== 'regions' && (
                    <Selector
                      label={msg.common.status}
                      isLabelHidden
                      size="sm"
                      width={140}
                      value={search.status}
                      onChange={next => onUpdateSearch({ status: next as StatusFilter })}
                      options={[
                        { value: 'all', label: `${msg.common.status}: ${msg.common.all}` },
                        { value: 'enabled', label: msg.common.enabled },
                        { value: 'disabled', label: msg.common.disabled },
                      ]}
                    />
                  )}
                  {activeSection === 'custom-fields' && (
                    <Selector
                      label={locale === 'en-US' ? 'Scope' : '作用域'}
                      isLabelHidden
                      size="sm"
                      width={160}
                      value={search.scope}
                      onChange={next => onUpdateSearch({ scope: next as ScopeFilter })}
                      options={
                        locale === 'en-US'
                          ? [
                              { value: 'all', label: 'All Scopes' },
                              { value: 'stop', label: 'Stop' },
                              { value: 'line', label: 'Line' },
                              { value: 'route_stop', label: 'Route Stop' },
                            ]
                          : [
                              { value: 'all', label: '全部作用域' },
                              { value: 'stop', label: '站点级' },
                              { value: 'line', label: '线路级' },
                              { value: 'route_stop', label: '路径站级' },
                            ]
                      }
                    />
                  )}
                </HStack>

                <ActiveFilterChips
                  locale={locale}
                  chips={chips}
                  onClearAll={handleClearAllFilters}
                />
              </VStack>

              {renderSection()}
            </VStack>
          )}
        </LayoutContent>
      }
    />
  );
}

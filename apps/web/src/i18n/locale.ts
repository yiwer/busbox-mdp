export type AppLocale = 'zh-CN' | 'en-US';

export type LocalizedLabels = Readonly<Record<string, string | null | undefined>>;

export interface CodeTableLike {
  readonly code: string;
  readonly labels: LocalizedLabels;
  readonly enabled: boolean;
  readonly sortOrder: number;
}

export interface SelectOption {
  readonly value: string;
  readonly label: string;
}

const KNOWN_CATEGORY_LABELS: Readonly<Record<string, Readonly<Record<AppLocale, string>>>> = {
  direction_orientation: { 'zh-CN': '标准方位', 'en-US': 'Direction Orientation' },
  ticket_type: { 'zh-CN': '售票制', 'en-US': 'Ticketing Mode' },
  fare_system: { 'zh-CN': '票制', 'en-US': 'Fare System' },
  direction_kind: { 'zh-CN': '走向形态', 'en-US': 'Route Direction' },
  pattern_type: { 'zh-CN': '走向类型', 'en-US': 'Pattern Type' },
  service_type: { 'zh-CN': '班次类型', 'en-US': 'Service Type' },
  platform_type: { 'zh-CN': '站台类型', 'en-US': 'Platform Type' },
  road_segment: { 'zh-CN': '所属路段', 'en-US': 'Road Segment' },
  line_type: { 'zh-CN': '线路类型', 'en-US': 'Line Type' },
  stop_grade: { 'zh-CN': '站点等级', 'en-US': 'Stop Grade' },
};

export function normalizeLocale(raw: unknown): AppLocale {
  return raw === 'en-US' ? 'en-US' : 'zh-CN';
}

/**
 * Strictly returns a single-language label for the active UI locale.
 * Never concatenates two languages and never appends a raw code.
 */
export function getMonolingualLabel(
  labels: LocalizedLabels | null | undefined,
  locale: AppLocale,
  fallback = '',
): string {
  if (labels) {
    const primary = labels[locale]?.trim();
    if (primary) {
      return primary;
    }
    const alternateLocale: AppLocale = locale === 'zh-CN' ? 'en-US' : 'zh-CN';
    const alternate = labels[alternateLocale]?.trim();
    if (alternate) {
      return alternate;
    }
    for (const val of Object.values(labels)) {
      const candidate = typeof val === 'string' ? val.trim() : '';
      if (candidate) {
        return candidate;
      }
    }
  }
  return fallback;
}

/**
 * Returns the monolingual display label for a CodeTable entry in the active UI locale.
 * Never exposes the raw `code` in user-facing text.
 */
export function getCodeTableDisplayLabel(entry: Pick<CodeTableLike, 'labels'>, locale: AppLocale): string {
  return getMonolingualLabel(entry.labels, locale, '');
}

/**
 * Builds monolingual dropdown options from code table items without leaking raw codes into labels.
 */
export function buildCodeTableOptions(
  entries: readonly CodeTableLike[],
  locale: AppLocale,
  options?: { includeDisabled?: boolean; preserveCode?: string | null },
): SelectOption[] {
  const includeDisabled = options?.includeDisabled ?? false;
  const preserveCode = options?.preserveCode ?? null;

  return [...entries]
    .filter(item => includeDisabled || item.enabled || (preserveCode !== null && item.code === preserveCode))
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map(item => ({
      value: item.code,
      label: getCodeTableDisplayLabel(item, locale),
    }))
    .filter(opt => opt.label.length > 0);
}

/**
 * Returns a localized, human-readable category title for code table selectors and headers.
 */
export function getCodeTableCategoryLabel(category: string, locale: AppLocale): string {
  const known = KNOWN_CATEGORY_LABELS[category];
  if (known) {
    return known[locale];
  }
  return category
    .split(/[_-]+/)
    .filter(Boolean)
    .map(part => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

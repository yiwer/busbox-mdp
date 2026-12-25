import type { AppLocale } from '../../i18n/locale';
import type { MasterDataSearchParams } from '../../router/searchParams';

export interface MasterSectionProps {
  locale: AppLocale;
  search: MasterDataSearchParams;
  onUpdateSearch: (patch: Partial<MasterDataSearchParams>) => void;
}

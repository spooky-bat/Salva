import { useState } from 'react';
import {
  Grid3X3,
  Map as MapIcon,
  Palette,
  Plug,
  QrCode,
  Send,
  Settings2,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import { useI18n, type MessageKey } from '@/lib/i18n';
import { cn } from '@/lib/cn';
import { GridSettingsCategory } from './GridSettingsCategory';
import { GeneralSettingsCategory } from './GeneralSettingsCategory';
import { UplinkSettingsCategory } from './UplinkSettingsCategory';
import { AppearanceSettingsCategory } from './AppearanceSettingsCategory';
import { DevSettingsCategory } from './DevSettingsCategory';
import { ModulesSettingsCategory } from './ModulesSettingsCategory';
import { QrSettingsCategory } from './QrSettingsCategory';
import { OfflineMapSettingsCategory } from '@/modules/offline-map';

type CategoryId =
  | 'grids'
  | 'general'
  | 'uplink'
  | 'qr'
  | 'offline'
  | 'appearance'
  | 'modules'
  | 'dev';

const CATEGORIES: Array<{
  id: CategoryId;
  labelKey: MessageKey;
  Icon: LucideIcon;
}> = [
  { id: 'grids', labelKey: 'settings.category.grids', Icon: Grid3X3 },
  { id: 'general', labelKey: 'settings.category.general', Icon: Settings2 },
  { id: 'uplink', labelKey: 'settings.category.uplink', Icon: Send },
  { id: 'qr', labelKey: 'settings.category.qr', Icon: QrCode },
  { id: 'offline', labelKey: 'settings.category.offline', Icon: MapIcon },
  { id: 'appearance', labelKey: 'settings.category.appearance', Icon: Palette },
  { id: 'modules', labelKey: 'settings.category.modules', Icon: Plug },
  { id: 'dev', labelKey: 'settings.category.dev', Icon: Wrench },
];

export function SettingsPanel() {
  const { t } = useI18n();
  const [category, setCategory] = useState<CategoryId>('grids');

  return (
    <>
      <nav
        aria-label={t('settings.categoriesLabel')}
        data-settings-nav
        data-drawer-first-column
        className="flex w-[112px] shrink-0 flex-col gap-1 overflow-y-auto border-r border-[var(--border-subtle)] bg-[var(--canvas-bg)] p-1 sm:w-[124px]"
        style={{
          paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 6px)',
        }}
      >
        {CATEGORIES.map(({ id, labelKey, Icon }) => {
          const active = category === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setCategory(id)}
              aria-current={active ? 'page' : undefined}
              data-category-id={id}
              className={cn(
                'flex min-h-[44px] w-full cursor-pointer items-center gap-1 rounded-[6px] px-1.5 py-2 text-left text-[10px] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)]',
                active
                  ? 'bg-[var(--accent-primary)] font-semibold text-[var(--accent-primary-fg)]'
                  : 'font-medium text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]'
              )}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{t(labelKey)}</span>
            </button>
          );
        })}
      </nav>

      <div
        data-settings-content
        data-drawer-second-column
        className="min-w-0 flex-1 overflow-y-auto bg-[var(--surface-primary)] p-2.5 sm:p-3"
        style={{
          paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 12px)',
        }}
      >
        {category === 'grids' ? (
          <GridSettingsCategory />
        ) : category === 'general' ? (
          <GeneralSettingsCategory />
        ) : category === 'uplink' ? (
          <UplinkSettingsCategory />
        ) : category === 'qr' ? (
          <QrSettingsCategory />
        ) : category === 'offline' ? (
          <OfflineMapSettingsCategory />
        ) : category === 'appearance' ? (
          <AppearanceSettingsCategory />
        ) : category === 'modules' ? (
          <ModulesSettingsCategory />
        ) : (
          <DevSettingsCategory />
        )}
      </div>
    </>
  );
}

import { useI18n } from '@/lib/i18n';
import { useHiddenModulesStore } from '@/lib/contracts/hiddenModules';

/**
 * Kategoria Ustawień „Moduły” — lista modułów wyłączonych z menu (paska bocznego).
 * Płaska lista wierszy oddzielonych pojedynczą linią.
 */
export function ModulesSettingsCategory() {
  const { t } = useI18n();
  const hiddenModules = useHiddenModulesStore((s) => s.items);

  return (
    <div className="space-y-3" data-settings-category="modules">
      <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
        {t('settings.modules.description')}
      </p>

      {hiddenModules.length === 0 ? (
        <p className="text-[11px] text-[var(--text-muted)]">
          {t('settings.modules.empty')}
        </p>
      ) : (
        <ul className="divide-y divide-[var(--border-subtle)]">
          {hiddenModules.map((mod) => {
            const Icon = mod.icon;
            return (
              <li
                key={mod.id}
                data-hidden-module-id={mod.id}
                className="flex items-start gap-2.5 py-2.5"
              >
                <Icon className="mt-0.5 h-4 w-4 shrink-0 text-[var(--text-muted)]" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] font-medium text-[var(--text-primary)]">
                      {t(mod.titleKey)}
                    </span>
                    <span className="shrink-0 rounded-[4px] border border-[var(--border-subtle)] px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.05em] text-[var(--text-muted)]">
                      {t('settings.modules.disabled')}
                    </span>
                  </div>
                  {mod.descriptionKey && (
                    <p className="mt-0.5 text-[11px] leading-relaxed text-[var(--text-muted)]">
                      {t(mod.descriptionKey)}
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

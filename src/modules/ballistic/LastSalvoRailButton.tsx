import { ScrollText } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { useAppearanceStore } from '@/lib/contracts/appearance';
import { useFireModeStore } from '@/lib/contracts/fireMode';
import { useBallisticStore } from './store';
import { useLastSalvoOverlayStore } from './lastSalvoOverlayState';

/**
 * Ikona „Ostatni ostrzał” na pasku bocznym — widoczna tylko wtedy, gdy nakładka
 * z ostatnim ostrzałem jest zamknięta X-em (i istnieje ostatnia salwa).
 * Kliknięcie przywraca nakładkę na mapie.
 */
export function LastSalvoRailButton() {
  const { t } = useI18n();
  const fireModeActive = useFireModeStore((s) => s.active);
  const floating = useAppearanceStore((s) => s.lastSalvoFloating);
  const showSalvo = useBallisticStore((s) => s.showSalvo);
  const latest = useBallisticStore((s) => s.salvos[0] ?? null);
  const dismissedId = useLastSalvoOverlayStore((s) => s.dismissedId);
  const restore = useLastSalvoOverlayStore((s) => s.restore);

  // Spójnie z nakładką: tylko w trybie Ostrzał i bezpośrednio po strzale.
  if (
    !fireModeActive ||
    !showSalvo ||
    !floating ||
    !latest ||
    dismissedId !== latest.id
  ) {
    return null;
  }

  const label = t('ballistic.showLastSalvo');

  return (
    <button
      type="button"
      onClick={restore}
      title={label}
      aria-label={label}
      data-last-salvo-rail
      className="relative flex h-11 min-h-[44px] w-11 min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-[6px] border border-transparent bg-transparent text-[var(--accent-cyan)] transition-colors hover:border-[var(--border-subtle)] hover:bg-[var(--surface-hover)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)]"
    >
      <ScrollText className="h-4 w-4 shrink-0" />
    </button>
  );
}

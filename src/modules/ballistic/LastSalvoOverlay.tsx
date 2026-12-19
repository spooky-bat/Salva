import { useI18n } from '@/lib/i18n';
import { useAppearanceStore } from '@/lib/contracts/appearance';
import {
  selectUplinkCounters,
  useUplinkStore,
} from '@/lib/contracts/uplink';
import { useBallisticStore } from './store';
import { LastSalvoReadout } from './LastSalvoReadout';

/**
 * Pływające okno „Ostatni ostrzał” po lewej stronie mapy (nakładka mapy).
 * Włączane w Ustawienia → Ogólne („Ostatni ostrzał — pływające okno na mapie”);
 * gdy włączone, karta w panelu Ostrzał jest ukryta.
 */
export function LastSalvoOverlay() {
  const { t } = useI18n();
  const floating = useAppearanceStore((s) => s.lastSalvoFloating);
  const latest = useBallisticStore((s) => s.salvos[0] ?? null);
  const uplinkLog = useUplinkStore((s) => s.log);

  if (!floating || !latest) return null;

  const counters = selectUplinkCounters(uplinkLog);

  return (
    <div
      data-last-salvo-overlay
      className="pointer-events-auto absolute left-3 z-30 w-[190px] max-w-[calc(100%_-_24px)] rounded-[8px] border border-[var(--border-subtle)] bg-[var(--surface-elevated)]/95 p-2.5 shadow-[var(--shadow-popover)] backdrop-blur"
      style={{
        top: 'calc(env(safe-area-inset-top, 0px) + 112px)',
      }}
    >
      <div className="mb-1.5 font-mono text-[9px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
        {t('ballistic.resultTitle')}
      </div>
      <LastSalvoReadout salvo={latest} counters={counters} />
    </div>
  );
}

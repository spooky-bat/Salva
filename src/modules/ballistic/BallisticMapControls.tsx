import { AlertTriangle, Crosshair, X } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { MapHint } from '@/components/MapHint';
import { useFireModeStore } from '@/lib/contracts/fireMode';
import { useShellStore } from '@/lib/contracts/shell';
import { useLocationStore } from '@/lib/contracts/location';
import { distanceM } from '@/lib/geo/geometry';
import { confirmActivePick, useMapRuntime } from '@/lib/map/runtime';
import { useAppearanceStore } from '@/lib/contracts/appearance';
import {
  RAPID_FIRE_MAX_CONCURRENT,
  useBallisticStore,
} from './store';
import {
  useFireCooldownActive,
  useFlightRemainingMs,
} from './useFlightRemaining';
import {
  classifyRange,
  getFireSupportProfile,
} from './fireSupport';

/**
 * Przyciski trybu Ostrzał na mapie (prawy górny róg obszaru mapy):
 * X „Wyjdź z trybu ostrzału” oraz prostokątne „Oznacz” i „Ognia”.
 * Widoczne przez cały czas trwania trybu (niezależnie od szuflady).
 */
export function BallisticMapControls() {
  const { t } = useI18n();
  const active = useFireModeStore((s) => s.active);
  const mapReady = useMapRuntime((s) => s.ready);
  const canMarkPick = useMapRuntime(
    (s) => s.activePickId === 'ballistic' && s.activePickMode === 'center'
  );
  const pickValid = useMapRuntime((s) => s.activePickValid);
  /** Cel można wyznaczyć tylko gdy trwa wskazywanie i obszar jest w zasięgu (celownik ważny). */
  const canMark = canMarkPick && pickValid;
  const activePickId = useMapRuntime((s) => s.activePickId);
  const target = useBallisticStore((s) => s.target);
  const fireSupport = useBallisticStore((s) => s.fireSupport);
  const flights = useBallisticStore((s) => s.flights);
  const fireCooldownUntil = useBallisticStore((s) => s.fireCooldownUntil);
  const rapidFireEnabled = useAppearanceStore((s) => s.rapidFireEnabled);
  const mapStyle = useAppearanceStore((s) => s.mapStyle);
  const appVersion =
    typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '0.0.0';
  const cooldownActive = useFireCooldownActive(fireCooldownUntil);
  const position = useLocationStore((s) => s.position);
  const remainingMs = useFlightRemainingMs();

  if (!active) return null;

  const profile = getFireSupportProfile(fireSupport);
  const targetDistanceM =
    target && position ? distanceM(position, target) : null;
  const rangeStatus =
    targetDistanceM !== null
      ? classifyRange(profile, targetDistanceM)
      : null;
  // Limity: przerwa między strzałami (zawsze) + równoległe loty tylko w trybie
  // szybkich strzałów (maks. RAPID_FIRE_MAX_CONCURRENT); bez niego czekamy na uderzenie.
  const flightsBlocked = rapidFireEnabled
    ? flights.length >= RAPID_FIRE_MAX_CONCURRENT
    : flights.length > 0;
  const canFire = Boolean(
    target &&
      position &&
      rangeStatus === 'in-range' &&
      !cooldownActive &&
      !flightsBlocked
  );
  /** Animacja rakiety — gdy trwa lot (co najmniej jednego pocisku). */
  const animateIcon = flights.length > 0;

  // Podpowiedź na mapie, gdy brak ustalonej pozycji GPS (w trybie Ostrzał; podczas
  // osobnego wskazywania np. ręcznej pozycji pierwszeństwo ma podpowiedź picka).
  const showNoPositionHint =
    !position && (activePickId === null || activePickId === 'ballistic');

  const handleExit = () => {
    useFireModeStore.getState().exit();
    if (useShellStore.getState().drawerModuleId === 'ballistic') {
      useShellStore.getState().closeDrawer();
    }
  };

  const handleMark = () => {
    confirmActivePick();
  };

  const handleFire = () => {
    useBallisticStore.getState().fire();
  };

  return (
    <>
      <div
        data-ballistic-map-controls
        className="pointer-events-auto absolute right-3 z-30 flex flex-col items-end gap-2"
        style={{ top: 'calc(env(safe-area-inset-top, 0px) + 10px)' }}
      >
        <div className="flex items-center gap-2">
          <span
            data-app-version
            className={
              mapStyle === 'light'
                ? 'pointer-events-none select-none font-mono text-[10px] leading-none tabular-nums text-[#111111]'
                : 'pointer-events-none select-none font-mono text-[10px] leading-none tabular-nums text-[var(--text-primary)] drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]'
            }
          >
            v{appVersion}
          </span>
          <button
            type="button"
            onClick={handleExit}
            title={t('ballistic.modeExit')}
            aria-label={t('ballistic.modeExit')}
            data-ballistic-exit
            className="flex min-h-[44px] cursor-pointer items-center gap-1.5 border-0 bg-[var(--surface-primary)]/85 px-2.5 text-xs font-medium text-[var(--text-primary)] backdrop-blur-sm transition-colors hover:bg-[var(--surface-hover)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)]"
          >
            <X className="h-4 w-4 shrink-0 text-[var(--status-blocked)]" />
            {t('ballistic.modeExit')}
          </button>
        </div>

        <div className="flex flex-col items-end gap-2">
          <button
            type="button"
            onClick={handleMark}
            disabled={!mapReady || !canMark}
            title={t('ballistic.targetPick')}
            aria-label={t('ballistic.targetPick')}
            data-ballistic-mark
            data-mark-ready={mapReady && canMark ? 'true' : 'false'}
            className={`flex min-h-[44px] min-w-[44px] h-11 w-11 cursor-pointer items-center justify-center rounded-[6px] border transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)] disabled:cursor-not-allowed disabled:border-[var(--border-subtle)] disabled:bg-[var(--surface-elevated)]/95 disabled:text-[var(--text-muted)] disabled:opacity-40 disabled:shadow-none ${
              mapReady && canMark
                ? 'border-[#22c55e] bg-[var(--surface-elevated)]/95 text-[#22c55e] hover:border-[#4ade80] hover:text-[#4ade80]'
                : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)]/95 text-[var(--text-muted)] shadow-[var(--shadow-popover)]'
            }`}
          >
            <Crosshair className="h-[18px] w-[18px] shrink-0" />
          </button>
        </div>
      </div>

      {/* Podpowiedź na mapie: brak pozycji GPS — prostokąt pod lewą linią celownika */}
      {showNoPositionHint && (
        <MapHint shell="ballistic-no-position">
          <AlertTriangle className="pointer-events-none h-3.5 w-3.5 shrink-0 select-none text-[var(--status-warning)]" />
          <span className="min-w-0 select-text">{t('ballistic.shooterNone')}</span>
        </MapHint>
      )}

      {/* Przycisk „Ostrzał” — na wysokości połowy ekranu, na prawej krawędzi (odstęp jak dotychczas: right-3) */}
      <button
        type="button"
        onClick={handleFire}
        disabled={!canFire}
        title={t('ballistic.fire')}
        aria-label={t('ballistic.fire')}
        data-ballistic-fire
        data-fire-ready={canFire ? 'true' : 'false'}
        className={`pointer-events-auto absolute right-3 top-1/2 z-30 flex min-h-[44px] min-w-[44px] h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-[6px] border transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)] disabled:cursor-not-allowed disabled:border-[var(--border-subtle)] disabled:bg-[var(--surface-elevated)]/95 disabled:text-[var(--text-muted)] disabled:shadow-none ${
          canFire
            ? 'border-[#f87171] bg-[var(--surface-elevated)]/95 text-[#f87171] hover:border-[#fca5a5] hover:text-[#fca5a5]'
            : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)]/95 text-[var(--text-muted)] shadow-[var(--shadow-popover)]'
        }`}
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="100"
          height="100"
          viewBox="0 0 100 100"
          aria-hidden="true"
          className="h-[42px] w-[42px] shrink-0"
        >
          {/* Kierunek lotu: 45° w lewo i w górę */}
          <g transform="rotate(135 50 50)">
            {/* Animacja pulsowania — tylko po strzale (podczas lotu, przycisk zablokowany) */}
            <g>
              {animateIcon && (
                <animateTransform
                  attributeName="transform"
                  type="translate"
                  values="0 0;0 4;0 0;0 -4;0 0"
                  dur="0.8s"
                  repeatCount="indefinite"
                  calcMode="spline"
                  keyTimes="0;.25;.5;.75;1"
                  keySplines=".42 0 .58 1;
                              .42 0 .58 1;
                              .42 0 .58 1;
                              .42 0 .58 1"
                />
              )}
              <g transform="translate(50 34) scale(.8 .95)" fill="currentColor">
                {/* Sylwetka rakiety */}
                <path
                  d="
                    M-6 15H6V42
                    Q6 53 0 62
                    Q-6 53 -6 42Z
                    M-6 17L-12 8V28L-6 34Z
                    M6 17L12 8V28L6 34Z"
                />
                {/* Strugi powietrza */}
                <path
                  d="M0 11V-15 M-7 5V-7 M7 5V-7"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  opacity=".55"
                />
              </g>
            </g>
          </g>
        </svg>
      </button>

      {/* Odliczanie do uderzenia — na lewo od przycisku „Ostrzał”, na linii wiodącej celownika;
          białe cyfry w stylu etykiet skali azymutu (kompasu) */}
      {flights.length > 0 && remainingMs !== null && (
        <div
          data-flight-countdown
          className="pointer-events-none absolute top-1/2 right-[64px] z-30 -translate-y-1/2 whitespace-nowrap rounded-[3px] px-[5px] font-mono text-[15px] leading-[21px] tabular-nums"
          style={{
            color: '#ffffff',
            backgroundColor: 'rgba(10, 10, 10, 0.9)',
          }}
        >
          {t('ballistic.flightCountdown', {
            seconds: (remainingMs / 1000).toFixed(2).replace('.', ','),
          })}
        </div>
      )}
    </>
  );
}

import { useEffect, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { azimuthDeg, distanceM } from '@/lib/geo/geometry';
import {
  degToNatoMils,
  normalizeDeg,
  normalizeNatoMils,
} from '@/lib/geo/azimuth';
import { useAppearanceStore } from '@/lib/contracts/appearance';
import { useMapRuntime } from '@/lib/map/runtime';
import { useObserversStore } from './store';

function formatAzimuthInput(deg: number, azimuthMils: boolean): string {
  if (azimuthMils) {
    return String(normalizeNatoMils(degToNatoMils(deg)));
  }
  return String(Math.round(normalizeDeg(deg) * 10) / 10);
}

/**
 * Pasek wyznaczania azymutu obserwacji: bieżący azymut (z możliwością wpisu
 * ręcznego w aktualnej jednostce) oraz odległość od obserwatora do centrum
 * siatki naprowadzania (domyślnie z celownika, z możliwością wpisu w metrach).
 * Wpisy ustawiają tylko podgląd — zapis następuje po „Zatwierdź”.
 */
export function ObserversMapControls() {
  const { t } = useI18n();
  const azimuthMode = useObserversStore((s) => s.azimuthMode);
  const observers = useObserversStore((s) => s.observers);
  const setManualAzimuth = useObserversStore((s) => s.setManualAzimuth);
  const setManualDistance = useObserversStore((s) => s.setManualDistance);
  const center = useMapRuntime((s) => s.center);
  const azimuthMils = useAppearanceStore((s) => s.azimuthMils);
  const [draftAzimuth, setDraftAzimuth] = useState('');
  const [draftDistance, setDraftDistance] = useState('');
  const azimuthRef = useRef<HTMLInputElement | null>(null);
  const distanceRef = useRef<HTMLInputElement | null>(null);

  const observer = azimuthMode
    ? observers.find((o) => o.id === azimuthMode.observerId)
    : undefined;
  const manualDeg = azimuthMode?.manualDeg ?? null;
  const manualDistanceM = azimuthMode?.manualDistanceM ?? null;
  const liveDeg =
    observer && center ? azimuthDeg(observer, center) : null;
  const currentDeg = manualDeg ?? liveDeg;
  const liveDistance =
    observer && center ? Math.round(distanceM(observer, center)) : null;
  const currentDistance = manualDistanceM ?? liveDistance;

  const isEditing = () =>
    document.activeElement === azimuthRef.current ||
    document.activeElement === distanceRef.current;

  useEffect(() => {
    if (isEditing()) return;
    if (currentDeg === null) return;
    setDraftAzimuth(formatAzimuthInput(currentDeg, azimuthMils));
  }, [currentDeg, azimuthMils]);

  useEffect(() => {
    if (isEditing()) return;
    if (currentDistance === null) return;
    setDraftDistance(String(currentDistance));
  }, [currentDistance]);

  if (!azimuthMode || !observer || !center) return null;

  const submit = () => {
    const rawAz = draftAzimuth.trim().replace(',', '.');
    if (rawAz === '') {
      setManualAzimuth(null);
    } else {
      const parsed = Number(rawAz);
      if (Number.isFinite(parsed)) {
        const deg = azimuthMils
          ? (normalizeNatoMils(parsed) * 360) / 6400
          : normalizeDeg(parsed);
        setManualAzimuth(deg);
        setDraftAzimuth(formatAzimuthInput(deg, azimuthMils));
      }
    }

    const rawDist = draftDistance.trim().replace(',', '.');
    if (rawDist === '') {
      setManualDistance(null);
    } else {
      const parsed = Number(rawDist);
      if (Number.isFinite(parsed) && parsed >= 0) {
        const rounded = Math.min(1000000, Math.round(parsed));
        setManualDistance(rounded);
        setDraftDistance(String(rounded));
      }
    }
    azimuthRef.current?.blur();
    distanceRef.current?.blur();
  };

  return (
    <form
      data-observers-azimuth-readout
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className="pointer-events-auto absolute left-1/2 z-40 flex max-w-[calc(100%-16px)] -translate-x-1/2 flex-wrap items-center justify-center gap-x-2 gap-y-1 border border-[var(--border-hover)] bg-[var(--surface-primary)] px-2 py-1 font-mono text-[11px] text-[var(--text-primary)]"
      style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 74px)' }}
    >
      <span className="flex items-center gap-1">
        <span className="whitespace-nowrap text-[var(--text-muted)]">
          {t('observers.azimuthShort')}
        </span>
        <input
          ref={azimuthRef}
          type="text"
          inputMode="decimal"
          aria-label={t('observers.azimuthInputLabel')}
          data-observers-azimuth-input
          value={draftAzimuth}
          onChange={(e) => setDraftAzimuth(e.target.value)}
          onFocus={(e) => e.currentTarget.select()}
          className="h-9 w-[64px] rounded-[4px] border border-[var(--border-subtle)] bg-[var(--surface-inset)] px-2 text-right font-mono text-[11px] tabular-nums text-[var(--text-primary)] outline-none focus:border-[var(--border-hover)] focus-visible:ring-1 focus-visible:ring-[var(--border-ring)]"
        />
        <span className="w-[26px] shrink-0 text-[var(--text-muted)]">
          {azimuthMils ? 'mrad' : '°'}
        </span>
      </span>

      <span className="flex items-center gap-1">
        <span className="whitespace-nowrap text-[var(--text-muted)]">
          {t('observers.distanceLabel')}
        </span>
        <input
          ref={distanceRef}
          type="text"
          inputMode="numeric"
          aria-label={t('observers.distanceInputLabel')}
          data-observers-distance-input
          value={draftDistance}
          onChange={(e) => setDraftDistance(e.target.value)}
          onFocus={(e) => e.currentTarget.select()}
          className="h-9 w-[64px] rounded-[4px] border border-[var(--border-subtle)] bg-[var(--surface-inset)] px-2 text-right font-mono text-[11px] tabular-nums text-[var(--text-primary)] outline-none focus:border-[var(--border-hover)] focus-visible:ring-1 focus-visible:ring-[var(--border-ring)]"
        />
        <span className="w-[12px] shrink-0 text-[var(--text-muted)]">m</span>
      </span>

      <button
        type="submit"
        title={t('observers.azimuthSet')}
        aria-label={t('observers.azimuthSet')}
        data-observers-azimuth-set
        className="flex h-9 min-h-[36px] min-w-[36px] cursor-pointer items-center justify-center rounded-[4px] border border-[var(--border-subtle)] text-[var(--text-secondary)] transition-colors hover:border-[var(--border-hover)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)]"
      >
        <Check className="h-4 w-4" />
      </button>
    </form>
  );
}

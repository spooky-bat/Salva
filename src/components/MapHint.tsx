import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { MAP_TEXT_PANEL_CLASS } from './mapTextPanel';

/**
 * Podstawowa karta podpowiedzi na mapie: prostokąt pod lewą linią wiodącą
 * celownika (jak karta podpowiedzi trybu wskazywania). Tekst można zaznaczyć.
 */
export function MapHint({
  children,
  shell = 'map-hint',
  attrs,
  className,
}: {
  children: ReactNode;
  shell?: string;
  attrs?: Record<string, string>;
  className?: string;
}) {
  return (
    <span
      role="status"
      aria-live="polite"
      data-shell={shell}
      {...attrs}
      className={cn(
        'salva-fade-in pointer-events-auto absolute z-40 flex max-w-[calc(50%_-_16px)] select-text items-center gap-1.5',
        MAP_TEXT_PANEL_CLASS,
        className
      )}
      style={{
        top: 'calc(50% + 10px)',
        left: '8px',
      }}
    >
      {children}
    </span>
  );
}

import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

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
        'salva-fade-in pointer-events-auto absolute z-40 flex max-w-[calc(50%_-_16px)] select-text items-center gap-1.5 border-0 bg-[var(--surface-primary)]/85 px-2.5 py-2 font-mono text-[10px] leading-[1.55] text-[var(--text-primary)] backdrop-blur-sm',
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

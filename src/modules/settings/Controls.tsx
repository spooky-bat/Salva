import { cn } from '@/lib/cn';

/**
 * Wiersz opcji w płaskiej liście ustawień — bez karty i bez własnego obramowania.
 * Separatory między wierszami zapewnia `divide-y` na kontenerze listy.
 */
export function ToggleRow({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <div className="flex min-h-[48px] items-center justify-between gap-3 py-2.5">
      <div className="min-w-0 flex-1">
        <div className="truncate text-xs font-medium text-[var(--text-primary)]">
          {label}
        </div>
        {hint && (
          <div className="truncate text-[10px] text-[var(--text-muted)]">
            {hint}
          </div>
        )}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className="flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-end rounded-[6px] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)]"
      >
        <span
          aria-hidden="true"
          className={cn(
            'flex h-5 w-9 items-center rounded-full p-0.5 transition-colors',
            checked ? 'bg-[var(--accent-primary)]' : 'bg-[var(--border-strong)]'
          )}
        >
          <span
            className={cn(
              'h-4 w-4 rounded-full transition-transform',
              checked
                ? 'translate-x-4 bg-[var(--accent-primary-fg)]'
                : 'translate-x-0 bg-[var(--surface-primary)]'
            )}
          />
        </span>
      </button>
    </div>
  );
}

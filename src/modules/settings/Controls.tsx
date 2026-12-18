import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export function CategoryLabel({ children }: { children: ReactNode }) {
  return (
    <div className="font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--text-muted)]">
      {children}
    </div>
  );
}

export function CategoryCard({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-inset)]',
        className
      )}
    >
      {children}
    </div>
  );
}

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
    <div className="flex min-h-[48px] items-center justify-between gap-2.5 px-2.5 py-1.5">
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

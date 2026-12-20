import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/cn';

export function SectionCard({
  title,
  action,
  children,
  className,
}: {
  title?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        'rounded-[8px] border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3',
        className
      )}
    >
      {(title || action) && (
        <div className="mb-2.5 flex items-center justify-between gap-2">
          {title && (
            <h3 className="font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-[var(--text-muted)]">
              {title}
            </h3>
          )}
          {action}
        </div>
      )}
      <div className="space-y-2.5">{children}</div>
    </section>
  );
}

type ButtonVariant = 'primary' | 'secondary' | 'ghost';

export function ActionButton({
  variant = 'secondary',
  className,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
}) {
  return (
    <button
      type="button"
      {...rest}
      className={cn(
        'min-h-[44px] w-full rounded-[6px] border px-3 py-2 text-sm font-medium transition-colors cursor-pointer inline-flex items-center justify-center gap-2 text-center disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)]',
        variant === 'primary' &&
          'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)]',
        variant === 'secondary' &&
          'border-[var(--border-subtle)] bg-[var(--surface-primary)] text-[var(--text-primary)] hover:border-[var(--border-hover)] hover:bg-[var(--surface-hover)]',
        variant === 'ghost' &&
          'border-transparent bg-transparent text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]',
        className
      )}
    >
      {children}
    </button>
  );
}

export function ReadoutRow({
  label,
  value,
  valueClassName,
}: {
  label: string;
  value: string;
  valueClassName?: string;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3 text-[12px]">
      <span className="shrink-0 text-[var(--text-muted)]">{label}</span>
      <span
        className={cn(
          'text-right font-mono text-[12px] tabular-nums text-[var(--text-primary)]',
          valueClassName
        )}
      >
        {value}
      </span>
    </div>
  );
}

export function Notice({
  children,
  tone = 'muted',
}: {
  children: ReactNode;
  tone?: 'muted' | 'ok' | 'warn' | 'error';
}) {
  return (
    <p
      className={cn(
        'text-[12px] leading-relaxed',
        tone === 'muted' && 'text-[var(--text-muted)]',
        tone === 'ok' && 'text-[var(--status-clear)]',
        tone === 'warn' && 'text-[var(--status-warning)]',
        tone === 'error' && 'text-[var(--status-blocked)]'
      )}
    >
      {children}
    </p>
  );
}

export const inputClass =
  'w-full min-h-[44px] rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-inset)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] outline-none focus:border-[var(--border-hover)] focus-visible:ring-1 focus-visible:ring-[var(--border-ring)]';

export function FieldLabel({
  htmlFor,
  children,
}: {
  htmlFor: string;
  children: ReactNode;
}) {
  return (
    <label
      htmlFor={htmlFor}
      className="block text-[11px] font-medium text-[var(--text-secondary)]"
    >
      {children}
    </label>
  );
}

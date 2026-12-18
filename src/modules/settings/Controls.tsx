import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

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

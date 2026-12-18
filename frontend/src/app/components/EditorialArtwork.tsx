import type { ReactNode } from 'react';
import { cn } from '@/app/components/ui/utils';

type EditorialGlyphKind = 'manuscript' | 'cursor' | 'quote' | 'pen' | 'card';

export function EditorialGlyph({ kind, className }: { kind: EditorialGlyphKind; className?: string }) {
  const common = cn('h-10 w-10', className);

  if (kind === 'cursor') {
    return (
      <svg viewBox="0 0 48 48" className={common} aria-hidden="true">
        <path d="M10 6 37 27l-12 2 7 11-6 3-7-12-9 8V6Z" fill="#f2cc59" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" />
        <path d="m31 9 2-5m6 10 5-2m-7 10 5 3" fill="none" stroke="#d64b32" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
    );
  }

  if (kind === 'quote') {
    return (
      <svg viewBox="0 0 48 48" className={common} aria-hidden="true">
        <path d="M8 13h14v13c0 9-5 14-13 16l-2-5c5-2 7-5 7-9H8V13Zm22 0h14v13c0 9-5 14-13 16l-2-5c5-2 7-5 7-9h-7V13Z" fill="#d64b32" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      </svg>
    );
  }

  if (kind === 'pen') {
    return (
      <svg viewBox="0 0 48 48" className={common} aria-hidden="true">
        <path d="m10 37 4-11L34 6l8 8-20 20-12 3Z" fill="#fffdf7" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
        <path d="m29 11 8 8M14 26l8 8M10 37l8-7 4 4-12 3Z" fill="#f2cc59" stroke="currentColor" strokeWidth="2.2" />
        <path d="M8 42h28" stroke="#d64b32" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    );
  }

  if (kind === 'card') {
    return (
      <svg viewBox="0 0 48 48" className={common} aria-hidden="true">
        <path d="M5 12h30v25H5z" fill="#fffdf7" stroke="currentColor" strokeWidth="2.2" />
        <path d="M13 6h30v25H13z" fill="#f2cc59" stroke="currentColor" strokeWidth="2.2" />
        <path d="M19 14h18M19 20h13M19 26h16" stroke="#172033" strokeWidth="2.2" strokeLinecap="round" />
        <circle cx="37" cy="10" r="5" fill="#d64b32" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 48 48" className={common} aria-hidden="true">
      <path d="M9 5h25l6 6v32H9z" fill="#fffdf7" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M34 5v7h6" fill="#f2cc59" stroke="currentColor" strokeWidth="2.2" />
      <path d="M15 19h18M15 25h18M15 31h12" stroke="#172033" strokeWidth="2.2" strokeLinecap="round" />
      <path d="m28 36 10-10" stroke="#d64b32" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function EditorialEmptyState({
  title,
  description,
  action,
  compact = false,
  className,
}: {
  title: string;
  description: string;
  action?: ReactNode;
  compact?: boolean;
  className?: string;
}) {
  return (
    <div className={cn('flex flex-col items-center rounded-lg border border-dashed border-border bg-card text-center', compact ? 'p-6' : 'p-10 md:p-14', className)}>
      <div className={cn('relative mb-5', compact ? 'h-20 w-24' : 'h-28 w-36')} aria-hidden="true">
        <div className="absolute inset-0 rounded-md border border-border bg-card p-4 shadow-paper">
          <div className="mb-2 h-1.5 w-3/4 rounded-full bg-foreground/80" />
          <div className="mb-2 h-1 w-full rounded-full bg-foreground/20" />
          <div className="mb-2 h-1 w-5/6 rounded-full bg-foreground/20" />
          <div className="h-1 w-2/3 rounded-full bg-primary" />
        </div>
      </div>
      <h3 className="font-display text-xl font-bold text-foreground md:text-2xl">{title}</h3>
      <p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

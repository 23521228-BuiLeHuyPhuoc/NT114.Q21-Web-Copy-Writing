import type { ReactNode } from 'react';
import { Card } from '@/app/components/ui/card';
import { Table } from '@/app/components/ui/table';

export interface AdminTableProps {
  children: ReactNode;
  /** Optional empty-state element shown after the table */
  empty?: ReactNode;
  className?: string;
}

/**
 * Thin wrapper around `<Card><Table>...` with horizontal-overflow handling.
 * Pass standard shadcn TableHeader / TableBody / TableRow children inside.
 */
export function AdminTable({ children, empty, className = '' }: AdminTableProps) {
  return (
    <Card className={`gap-0 overflow-hidden border border-foreground/55 shadow-paper ${className}`}>
      <Table>{children}</Table>
      {empty}
    </Card>
  );
}

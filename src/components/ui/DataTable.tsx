import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { LoadingState, EmptyState } from '@/components/ui/States'

export type Column<T> = {
  key: string
  header: ReactNode
  cell: (row: T) => ReactNode
  className?: string
  headerClassName?: string
}

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  loading,
  emptyTitle = 'Sin registros',
  emptyDescription,
  onRowClick,
  className,
  tableClassName,
}: {
  columns: Array<Column<T>>
  rows: T[]
  rowKey: (row: T) => string
  loading?: boolean
  emptyTitle?: string
  emptyDescription?: string
  onRowClick?: (row: T) => void
  className?: string
  tableClassName?: string
}) {
  if (loading) return <LoadingState label="Cargando registros." />
  if (rows.length === 0) return <EmptyState title={emptyTitle} description={emptyDescription} />

  return (
    <div className={cn('w-full overflow-x-auto', className)}>
      <table className={cn('w-full min-w-[680px] border-collapse text-left text-[13px] tabular-nums', tableClassName)}>
        <thead className="bg-[#f8faf9]">
          <tr className="border-y border-[var(--border)] text-[10.5px] uppercase tracking-[0.075em] text-[var(--muted-foreground)]">
            {columns.map((column) => (
              <th
                key={column.key}
                className={cn(
                  'whitespace-nowrap px-3.5 py-2.5 font-semibold first:pl-5 last:pr-5',
                  column.headerClassName,
                )}
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={rowKey(row)}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              className={cn(
                'border-b border-[var(--border)] transition-colors last:border-0',
                'hover:bg-[#f7faf8]',
                onRowClick && 'cursor-pointer',
              )}
            >
              {columns.map((column) => (
                <td
                  key={column.key}
                  className={cn('px-3.5 py-3 align-middle text-[13px] first:pl-5 last:pr-5', column.className)}
                >
                  {column.cell(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

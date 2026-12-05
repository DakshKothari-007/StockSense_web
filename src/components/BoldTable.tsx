import type { ReactNode } from 'react'
import { SkeletonTable } from './Skeleton'

export interface TableColumn<T> {
  key: string
  header: string
  align?: 'left' | 'right' | 'center'
  render: (row: T) => ReactNode
  mobileLabel?: string
}

interface BoldTableProps<T> {
  columns: TableColumn<T>[]
  data: T[]
  keyExtractor: (row: T) => string | number
  loading?: boolean
  emptyMessage?: string
  onRowClick?: (row: T) => void
}

export function BoldTable<T>({
  columns,
  data,
  keyExtractor,
  loading = false,
  emptyMessage = 'No records found.',
  onRowClick,
}: BoldTableProps<T>) {
  if (loading) {
    return <SkeletonTable rows={5} />
  }

  if (data.length === 0) {
    return (
      <div className="rounded-2xl border-2 border-[var(--ss-border)] bg-[var(--ss-card)] p-8 text-center text-sm font-medium text-[var(--ss-muted)] shadow-[4px_4px_0px_var(--ss-shadow)]">
        {emptyMessage}
      </div>
    )
  }

  return (
    <>
      {/* Desktop & Tablet Table */}
      <div className="hidden min-w-0 w-full overflow-hidden rounded-2xl border-2 border-[var(--ss-border)] bg-[var(--ss-card)] shadow-[4px_4px_0px_var(--ss-shadow)] md:block">
        <div className="w-full overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b-2 border-[var(--ss-border)] bg-[var(--ss-pale-blue)]/60">
                {columns.map((col) => (
                  <th
                    key={col.key}
                    className={`px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-[var(--ss-ink)] ${
                      col.align === 'right'
                        ? 'text-right'
                        : col.align === 'center'
                          ? 'text-center'
                          : 'text-left'
                    }`}
                  >
                    {col.header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--ss-border)]/15">
              {data.map((row) => (
                <tr
                  key={keyExtractor(row)}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  className={
                    onRowClick
                      ? 'cursor-pointer transition-colors hover:bg-[var(--ss-pale-blue)]/30'
                      : undefined
                  }
                >
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={`px-4 py-3 font-medium text-[var(--ss-ink)] ${
                        col.align === 'right'
                          ? 'text-right'
                          : col.align === 'center'
                            ? 'text-center'
                            : 'text-left'
                      }`}
                    >
                      {col.render(row)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mobile Card List */}
      <div className="space-y-3 md:hidden">
        {data.map((row) => (
          <div
            key={keyExtractor(row)}
            onClick={onRowClick ? () => onRowClick(row) : undefined}
            className={`rounded-2xl border-2 border-[var(--ss-border)] bg-[var(--ss-card)] p-4 shadow-[3px_3px_0px_var(--ss-shadow)] ${
              onRowClick ? 'cursor-pointer active:translate-x-[1px] active:translate-y-[1px]' : ''
            }`}
          >
            <div className="space-y-2">
              {columns.map((col) => (
                <div key={col.key} className="flex items-start justify-between gap-3 text-sm">
                  <span className="shrink-0 text-xs font-bold uppercase tracking-wide text-[var(--ss-muted)]">
                    {col.mobileLabel || col.header}
                  </span>
                  <div className="min-w-0 break-words text-right font-medium text-[var(--ss-ink)]">
                    {col.render(row)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </>
  )
}

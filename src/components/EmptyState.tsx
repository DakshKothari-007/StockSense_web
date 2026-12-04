import type { ReactNode } from 'react'
import { BoldCard } from './BoldCard'

interface EmptyStateProps {
  icon: ReactNode
  title: string
  description?: string
  action?: ReactNode
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <BoldCard className="flex flex-col items-center justify-center gap-3 py-12 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-[var(--ss-border)] bg-[#DCE6FF] text-[#0B1230]">
        {icon}
      </div>
      <div className="max-w-sm space-y-1">
        <h3 className="text-base font-bold text-[var(--ss-ink)]">{title}</h3>
        {description && (
          <p className="text-xs leading-relaxed text-[var(--ss-muted)] sm:text-sm">
            {description}
          </p>
        )}
      </div>
      {action && <div className="pt-1">{action}</div>}
    </BoldCard>
  )
}

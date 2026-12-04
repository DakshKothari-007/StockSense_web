import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { BoldButton } from './BoldButton'

interface PageHeaderProps {
  title: string
  subtitle?: string
  backTo?: string
  backLabel?: string
  actions?: ReactNode
}

export function PageHeader({
  title,
  subtitle,
  backTo,
  backLabel = 'Back',
  actions,
}: PageHeaderProps) {
  const navigate = useNavigate()

  return (
    <div className="flex flex-col justify-between gap-4 border-b-2 border-[var(--ss-border)]/15 pb-4 sm:flex-row sm:items-center">
      <div className="flex min-w-0 items-center gap-3">
        {backTo && (
          <BoldButton
            size="sm"
            variant="secondary"
            leftIcon={<ArrowLeft className="h-4 w-4" />}
            onClick={() => navigate(backTo)}
          >
            {backLabel}
          </BoldButton>
        )}
        <div className="min-w-0">
          <h2 className="truncate text-xl font-bold tracking-tight text-[var(--ss-ink)] sm:text-2xl">
            {title}
          </h2>
          {subtitle && (
            <p className="mt-0.5 truncate text-xs font-medium text-[var(--ss-muted)] sm:text-sm">
              {subtitle}
            </p>
          )}
        </div>
      </div>

      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

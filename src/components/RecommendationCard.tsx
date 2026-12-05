import type { ReactNode } from 'react'
import { Check, HelpCircle, X } from 'lucide-react'
import { BoldButton, BoldCard } from './index'

interface RecommendationCardProps {
  icons: ReactNode
  badge: ReactNode
  metric?: ReactNode
  title: ReactNode
  details: ReactNode
  acceptLabel?: string
  busy?: boolean
  onAccept: () => void
  onWhy: () => void
  onDismiss: () => void
}

/**
 * Unified recommendation card layout used across Insights Hub, Product Pairs, and Slow-Moving pages.
 * Phone: stacked vertically (icons row -> tag chip -> full-width title -> details -> Accept on top, Why? + Dismiss side-by-side below).
 * Desktop (md+): icons (left) | tag, title, details (middle) | stacked actions (right, vertically centered).
 */
export function RecommendationCard({
  icons,
  badge,
  metric,
  title,
  details,
  acceptLabel = 'Accept',
  busy = false,
  onAccept,
  onWhy,
  onDismiss,
}: RecommendationCardProps) {
  return (
    <BoldCard className="flex flex-col gap-3.5 md:flex-row md:items-center md:justify-between md:gap-4">
      <div className="flex min-w-0 flex-1 flex-col gap-2.5 sm:flex-row sm:items-start sm:gap-3.5">
        <div className="shrink-0">{icons}</div>

        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            {badge}
            {metric && <span className="text-xs font-semibold text-[var(--ss-muted)]">{metric}</span>}
          </div>

          <div className="break-words text-base font-bold leading-snug text-[var(--ss-ink)]">{title}</div>

          <div className="break-words text-xs leading-relaxed text-[var(--ss-muted)]">{details}</div>
        </div>
      </div>

      {/* Actions: Accept on top, Why? + Dismiss side-by-side below on all widths (full width on mobile, 11rem column on md+) */}
      <div className="flex w-full shrink-0 flex-col gap-2 md:w-44">
        <BoldButton
          size="sm"
          variant="primary"
          loading={busy}
          leftIcon={<Check className="h-3.5 w-3.5 shrink-0" />}
          onClick={onAccept}
          className="min-h-11 w-full md:min-h-9"
        >
          {acceptLabel}
        </BoldButton>
        <div className="grid grid-cols-2 gap-2">
          <BoldButton
            size="sm"
            variant="secondary"
            leftIcon={<HelpCircle className="h-3.5 w-3.5 shrink-0" />}
            onClick={onWhy}
            className="min-h-11 w-full md:min-h-9"
          >
            Why?
          </BoldButton>
          <BoldButton
            size="sm"
            variant="secondary"
            disabled={busy}
            leftIcon={<X className="h-3.5 w-3.5 shrink-0" />}
            onClick={onDismiss}
            className="min-h-11 w-full md:min-h-9"
          >
            Dismiss
          </BoldButton>
        </div>
      </div>
    </BoldCard>
  )
}

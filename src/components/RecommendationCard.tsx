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
 * Desktop: icons (left) | tag, title, details (middle) | stacked actions (right, vertically centered).
 * Phone/tablet: actions move below the text in a single full-width row with zero wrapping/orphans.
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
    <BoldCard className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
      <div className="flex min-w-0 flex-1 items-start gap-3.5">
        <div className="shrink-0 pt-0.5">{icons}</div>

        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            {badge}
            {metric && <span className="text-xs font-semibold text-[var(--ss-muted)]">{metric}</span>}
          </div>

          <div className="text-base font-bold leading-snug text-[var(--ss-ink)]">{title}</div>

          <div className="text-xs leading-relaxed text-[var(--ss-muted)]">{details}</div>
        </div>
      </div>

      {/* Actions: single row full-width on phone/tablet, single centered column on desktop */}
      <div className="grid w-full shrink-0 grid-cols-[1.35fr_1fr_1fr] gap-2 md:flex md:w-44 md:flex-col">
        <BoldButton
          size="sm"
          variant="primary"
          loading={busy}
          leftIcon={<Check className="h-3.5 w-3.5 shrink-0" />}
          onClick={onAccept}
          className="w-full whitespace-nowrap"
        >
          {acceptLabel}
        </BoldButton>
        <div className="contents md:grid md:grid-cols-2 md:gap-2">
          <BoldButton
            size="sm"
            variant="secondary"
            leftIcon={<HelpCircle className="h-3.5 w-3.5 shrink-0" />}
            onClick={onWhy}
            className="w-full whitespace-nowrap"
          >
            Why?
          </BoldButton>
          <BoldButton
            size="sm"
            variant="secondary"
            disabled={busy}
            leftIcon={<X className="h-3.5 w-3.5 shrink-0" />}
            onClick={onDismiss}
            className="w-full whitespace-nowrap"
          >
            Dismiss
          </BoldButton>
        </div>
      </div>
    </BoldCard>
  )
}

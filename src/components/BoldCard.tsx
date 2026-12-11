import type { ReactNode } from 'react'

export type BoldCardTone = 'default' | 'yellow' | 'blue' | 'peach' | 'pink' | 'lavender'

interface BoldCardProps {
  children: ReactNode
  tone?: BoldCardTone
  className?: string
  onClick?: () => void
}

const TONE_CLASSES: Record<BoldCardTone, string> = {
  default: 'bg-[var(--ss-card)] text-[var(--ss-ink)]',
  yellow: 'bg-[#FFC93C] text-[#0B1230]',
  blue: 'bg-[var(--ss-pale-blue)] text-[var(--ss-ink)]',
  peach: 'bg-[var(--ss-soft-peach)] text-[var(--ss-ink)]',
  pink: 'bg-[var(--ss-soft-pink)] text-[var(--ss-ink)]',
  lavender: 'bg-[var(--ss-soft-lavender)] text-[var(--ss-ink)]',
}

export function BoldCard({
  children,
  tone = 'default',
  className = '',
  onClick,
}: BoldCardProps) {
  const interactiveClasses = onClick
    ? 'cursor-pointer transition-all duration-150 hover:-translate-y-0.5 hover:shadow-[5px_5px_0px_var(--ss-shadow)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ss-blue)]'
    : 'transition-colors duration-150'

  return (
    <div
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                onClick()
              }
            }
          : undefined
      }
      className={`min-w-0 rounded-2xl border-2 border-[var(--ss-border)] p-[clamp(0.875rem,2.2vw,1.25rem)] shadow-[4px_4px_0px_var(--ss-shadow)] ${TONE_CLASSES[tone]} ${interactiveClasses} ${className}`}
    >
      {children}
    </div>
  )
}

interface StatCardProps {
  label: string
  value: string | number
  subtitle?: ReactNode
  icon?: ReactNode
  tone?: BoldCardTone
  onClick?: () => void
}

export function StatCard({
  label,
  value,
  subtitle,
  icon,
  tone = 'default',
  onClick,
}: StatCardProps) {
  const mutedTextClass = tone === 'yellow' ? 'text-[#0B1230]/75' : 'text-[var(--ss-muted)]'

  return (
    <BoldCard
      tone={tone}
      onClick={onClick}
      className="flex h-full min-w-0 flex-col justify-between gap-2 p-3 sm:gap-2.5 sm:p-4 xl:p-5"
    >
      <div className="flex items-start justify-between gap-1.5 sm:gap-2">
        <span className={`min-w-0 text-[11px] font-bold uppercase leading-snug tracking-wider sm:text-xs ${mutedTextClass}`}>
          {label}
        </span>
        {icon && (
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border-2 border-[var(--ss-border)] bg-[var(--ss-card)] text-[var(--ss-ink)] sm:h-8 sm:w-8">
            {icon}
          </div>
        )}
      </div>
      <div className="min-w-0">
        <div className="whitespace-nowrap text-[clamp(1.05rem,1.75vw,1.65rem)] font-bold leading-tight tracking-tight tabular-nums">
          {value}
        </div>
        {subtitle && (
          <div className={`mt-0.5 text-[11px] font-medium leading-snug sm:text-xs ${mutedTextClass}`}>
            {subtitle}
          </div>
        )}
      </div>
    </BoldCard>
  )
}

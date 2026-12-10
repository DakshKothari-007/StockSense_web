import type { MouseEvent } from 'react'

interface ExpiryBadgeProps {
  expiryStatus?: string | null
  daysToExpiry?: number | null
  onClick?: (e: MouseEvent<HTMLButtonElement>) => void
  className?: string
}

export function ExpiryBadge({ expiryStatus, daysToExpiry, onClick, className = '' }: ExpiryBadgeProps) {
  if (!expiryStatus || expiryStatus === 'none' || expiryStatus === 'ok') {
    return null
  }

  let label = ''
  let toneClasses = ''

  if (expiryStatus === 'expired') {
    label = 'Expired'
    toneClasses = 'bg-[#E5484D] text-white'
  } else if (expiryStatus === 'urgent' || expiryStatus === 'watch') {
    const d = typeof daysToExpiry === 'number' ? daysToExpiry : null
    label = d === 0 ? 'Expires today' : d !== null ? `Expires in ${d} day${d === 1 ? '' : 's'}` : 'Expiring soon'
    toneClasses = 'bg-[#FFC93C] text-[#0B1230]'
  } else {
    return null
  }

  const baseClasses = `inline-flex items-center rounded-lg border border-[var(--ss-border)] px-2 py-0.5 text-[11px] font-bold tracking-wide whitespace-nowrap ${toneClasses} ${className}`

  if (onClick) {
    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          onClick(e)
        }}
        title="View expiry offer plan"
        className={`${baseClasses} cursor-pointer transition-transform hover:-translate-y-0.5`}
      >
        {label}
      </button>
    )
  }

  return <span className={baseClasses}>{label}</span>
}

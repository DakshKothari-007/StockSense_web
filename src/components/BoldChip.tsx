import type { ReactNode } from 'react'

interface BoldChipProps {
  label: string
  selected?: boolean
  onClick?: () => void
  icon?: ReactNode
}

export function BoldChip({ label, selected = false, onClick, icon }: BoldChipProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl border-2 border-[var(--ss-border)] px-3 py-1.5 text-xs font-bold tracking-wide transition-all ${
        selected
          ? 'bg-[#FFC93C] text-[#0B1230] shadow-[2px_2px_0px_var(--ss-shadow)]'
          : 'bg-[var(--ss-card)] text-[var(--ss-ink)] hover:bg-[var(--ss-pale-blue)]/50'
      }`}
    >
      {icon}
      <span>{label}</span>
    </button>
  )
}

export type StatusTone =
  | 'in_stock'
  | 'low_stock'
  | 'out_of_stock'
  | 'placed'
  | 'received'
  | 'cancelled'
  | 'active'
  | 'ended'
  | 'info'

const STATUS_STYLES: Record<StatusTone, string> = {
  in_stock: 'bg-[#C9B8FF] text-[#0B1230]',
  active: 'bg-[#C9B8FF] text-[#0B1230]',
  received: 'bg-[#C9B8FF] text-[#0B1230]',
  low_stock: 'bg-[#FF9F5A] text-[#0B1230]',
  placed: 'bg-[#FFC93C] text-[#0B1230]',
  out_of_stock: 'bg-[#E5484D] text-white',
  cancelled: 'bg-[#E5484D] text-white',
  ended: 'bg-[var(--ss-raised)] text-[var(--ss-muted)]',
  info: 'bg-[#DCE6FF] text-[#0B1230]',
}

interface StatusBadgeProps {
  label: string
  tone?: StatusTone
}

export function StatusBadge({ label, tone = 'info' }: StatusBadgeProps) {
  return (
    <span
      className={`inline-flex items-center rounded-lg border-[1.5px] border-[var(--ss-border)] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide ${STATUS_STYLES[tone]}`}
    >
      {label}
    </span>
  )
}

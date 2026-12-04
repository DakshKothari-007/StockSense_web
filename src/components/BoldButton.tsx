import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { Loader2 } from 'lucide-react'

export type BoldButtonVariant = 'primary' | 'secondary' | 'brand' | 'danger' | 'ghost'
export type BoldButtonSize = 'sm' | 'md' | 'lg'

interface BoldButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: BoldButtonVariant
  size?: BoldButtonSize
  loading?: boolean
  fullWidth?: boolean
  leftIcon?: ReactNode
  rightIcon?: ReactNode
}

const VARIANT_CLASSES: Record<BoldButtonVariant, string> = {
  primary:
    'bg-[#FFC93C] text-[#0B1230] border-2 border-[var(--ss-border)] shadow-[3px_3px_0px_var(--ss-shadow)] hover:brightness-95',
  secondary:
    'bg-[var(--ss-card)] text-[var(--ss-ink)] border-2 border-[var(--ss-border)] shadow-[3px_3px_0px_var(--ss-shadow)] hover:bg-[var(--ss-pale-blue)]/40',
  brand:
    'bg-[var(--ss-blue)] text-white border-2 border-[var(--ss-border)] shadow-[3px_3px_0px_var(--ss-shadow)] hover:brightness-110',
  danger:
    'bg-[#E5484D] text-white border-2 border-[var(--ss-border)] shadow-[3px_3px_0px_var(--ss-shadow)] hover:brightness-95',
  ghost:
    'bg-transparent text-[var(--ss-ink)] border-2 border-transparent hover:border-[var(--ss-border)]/30 hover:bg-[var(--ss-card)]/60',
}

const SIZE_CLASSES: Record<BoldButtonSize, string> = {
  sm: 'min-h-9 px-3 py-1.5 text-xs rounded-xl gap-1.5',
  md: 'min-h-11 px-4 py-2.5 text-sm rounded-xl gap-2',
  lg: 'min-h-12 px-5 py-3 text-base rounded-2xl gap-2',
}

export function BoldButton({
  variant = 'primary',
  size = 'md',
  loading = false,
  fullWidth = false,
  leftIcon,
  rightIcon,
  disabled,
  className = '',
  children,
  type = 'button',
  ...props
}: BoldButtonProps) {
  const isDisabled = disabled || loading

  return (
    <button
      type={type}
      disabled={isDisabled}
      className={`inline-flex items-center justify-center font-bold transition-all duration-150 select-none ${
        VARIANT_CLASSES[variant]
      } ${SIZE_CLASSES[size]} ${fullWidth ? 'w-full' : ''} ${
        isDisabled
          ? 'cursor-not-allowed opacity-55 shadow-none'
          : 'cursor-pointer active:translate-x-[2px] active:translate-y-[2px] active:shadow-none'
      } ${className}`}
      {...props}
    >
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : (
        leftIcon && <span className="inline-flex shrink-0 items-center">{leftIcon}</span>
      )}
      <span className="truncate">{children}</span>
      {!loading && rightIcon && (
        <span className="inline-flex shrink-0 items-center">{rightIcon}</span>
      )}
    </button>
  )
}

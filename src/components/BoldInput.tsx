import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react'

interface BaseFieldProps {
  label?: string
  error?: string
  hint?: string
}

interface BoldInputProps extends InputHTMLAttributes<HTMLInputElement>, BaseFieldProps {
  leftIcon?: ReactNode
  rightElement?: ReactNode
  ref?: React.Ref<HTMLInputElement>
}

export function BoldInput({
  label,
  error,
  hint,
  leftIcon,
  rightElement,
  className = '',
  id,
  ref,
  ...props
}: BoldInputProps) {
  const inputId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined)

  return (
    <div className="space-y-1.5">
      {label && (
        <label
          htmlFor={inputId}
          className="block text-[11px] font-bold uppercase tracking-wider text-[var(--ss-ink)]"
        >
          {label}
        </label>
      )}
      <div
        className={`flex items-center gap-2 rounded-xl border-2 bg-[var(--ss-raised)] px-3 transition-shadow focus-within:ring-2 focus-within:ring-[#FFC93C] ${
          error ? 'border-[#E5484D]' : 'border-[var(--ss-border)]'
        }`}
      >
        {leftIcon && <span className="shrink-0 text-[var(--ss-muted)]">{leftIcon}</span>}
        <input
          ref={ref}
          id={inputId}
          className={`min-h-11 w-full bg-transparent py-2 text-sm font-medium text-[var(--ss-ink)] placeholder:text-[var(--ss-muted)]/75 focus:outline-none ${className}`}
          {...props}
        />
        {rightElement && <span className="shrink-0">{rightElement}</span>}
      </div>
      {error ? (
        <p className="text-xs font-medium text-[#E5484D]">{error}</p>
      ) : (
        hint && <p className="text-xs text-[var(--ss-muted)]">{hint}</p>
      )}
    </div>
  )
}

interface BoldSelectProps extends SelectHTMLAttributes<HTMLSelectElement>, BaseFieldProps {}

export function BoldSelect({
  label,
  error,
  hint,
  className = '',
  id,
  children,
  ...props
}: BoldSelectProps) {
  const selectId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined)

  return (
    <div className="space-y-1.5">
      {label && (
        <label
          htmlFor={selectId}
          className="block text-[11px] font-bold uppercase tracking-wider text-[var(--ss-ink)]"
        >
          {label}
        </label>
      )}
      <select
        id={selectId}
        className={`min-h-11 w-full rounded-xl border-2 bg-[var(--ss-raised)] px-3 py-2 text-sm font-medium text-[var(--ss-ink)] focus:outline-none focus:ring-2 focus:ring-[#FFC93C] ${
          error ? 'border-[#E5484D]' : 'border-[var(--ss-border)]'
        } ${className}`}
        {...props}
      >
        {children}
      </select>
      {error ? (
        <p className="text-xs font-medium text-[#E5484D]">{error}</p>
      ) : (
        hint && <p className="text-xs text-[var(--ss-muted)]">{hint}</p>
      )}
    </div>
  )
}

interface BoldTextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement>, BaseFieldProps {}

export function BoldTextarea({
  label,
  error,
  hint,
  className = '',
  id,
  rows = 3,
  ...props
}: BoldTextareaProps) {
  const textareaId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined)

  return (
    <div className="space-y-1.5">
      {label && (
        <label
          htmlFor={textareaId}
          className="block text-[11px] font-bold uppercase tracking-wider text-[var(--ss-ink)]"
        >
          {label}
        </label>
      )}
      <textarea
        id={textareaId}
        rows={rows}
        className={`w-full rounded-xl border-2 bg-[var(--ss-raised)] px-3 py-2.5 text-sm font-medium text-[var(--ss-ink)] placeholder:text-[var(--ss-muted)]/75 focus:outline-none focus:ring-2 focus:ring-[#FFC93C] ${
          error ? 'border-[#E5484D]' : 'border-[var(--ss-border)]'
        } ${className}`}
        {...props}
      />
      {error ? (
        <p className="text-xs font-medium text-[#E5484D]">{error}</p>
      ) : (
        hint && <p className="text-xs text-[var(--ss-muted)]">{hint}</p>
      )}
    </div>
  )
}

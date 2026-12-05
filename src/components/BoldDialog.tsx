import { useEffect, type ReactNode } from 'react'
import { X } from 'lucide-react'

interface BoldDialogProps {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  children?: ReactNode
  footer?: ReactNode
  maxWidthClass?: string
}

export function BoldDialog({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  maxWidthClass = 'max-w-md',
}: BoldDialogProps) {
  useEffect(() => {
    if (!open) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1230]/55 p-3 backdrop-blur-[2px] sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="bold-dialog-title"
    >
      <div
        className={`animate-ss-modal max-h-[90dvh] w-full overflow-y-auto ${maxWidthClass} rounded-2xl border-2 border-[var(--ss-border)] bg-[var(--ss-card)] p-4 text-[var(--ss-ink)] shadow-[6px_6px_0px_var(--ss-shadow)] sm:p-5`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="bold-dialog-title" className="text-lg font-bold tracking-tight">
              {title}
            </h2>
            {description && (
              <p className="mt-1 text-sm text-[var(--ss-muted)]">{description}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border-2 border-[var(--ss-border)] bg-[var(--ss-raised)] text-[var(--ss-ink)] hover:bg-[var(--ss-pale-blue)]/50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {children && <div className="mt-4">{children}</div>}

        {footer && (
          <div className="mt-5 flex flex-wrap items-center justify-end gap-2.5">
            {footer}
          </div>
        )}
      </div>
    </div>
  )
}

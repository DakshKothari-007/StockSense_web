import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react'

export type ToastType = 'info' | 'success' | 'warning' | 'error'

interface ToastItem {
  id: number
  title: string
  message?: string
  type: ToastType
}

interface ToastContextValue {
  showToast: (toast: Omit<ToastItem, 'id'>) => void
}

const ToastContext = createContext<ToastContextValue | undefined>(undefined)

const TOAST_STYLES: Record<ToastType, { bg: string; icon: ReactNode }> = {
  info: {
    bg: 'bg-[#DCE6FF] text-[#0B1230]',
    icon: <Info className="h-4 w-4 shrink-0" />,
  },
  success: {
    bg: 'bg-[#C9B8FF] text-[#0B1230]',
    icon: <CheckCircle2 className="h-4 w-4 shrink-0" />,
  },
  warning: {
    bg: 'bg-[#FFC93C] text-[#0B1230]',
    icon: <AlertTriangle className="h-4 w-4 shrink-0" />,
  },
  error: {
    bg: 'bg-[#E5484D] text-white',
    icon: <AlertCircle className="h-4 w-4 shrink-0" />,
  },
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const timersRef = useRef<Map<number, number>>(new Map())

  const dismiss = useCallback((id: number) => {
    const timer = timersRef.current.get(id)
    if (timer != null) {
      window.clearTimeout(timer)
      timersRef.current.delete(id)
    }
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const showToast = useCallback(
    (toast: Omit<ToastItem, 'id'>) => {
      const id = Date.now() + Math.floor(Math.random() * 1000)
      setToasts((prev) => [...prev, { ...toast, id }])
      const timer = window.setTimeout(() => dismiss(id), 4000)
      timersRef.current.set(id, timer)
    },
    [dismiss]
  )

  useEffect(() => {
    const activeTimers = timersRef.current
    return () => {
      activeTimers.forEach((timer) => window.clearTimeout(timer))
      activeTimers.clear()
    }
  }, [])

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div
        className="pointer-events-none fixed right-4 bottom-20 z-50 flex w-full max-w-sm flex-col gap-2.5 sm:bottom-5"
        aria-live="polite"
      >
        {toasts.map((toast) => {
          const style = TOAST_STYLES[toast.type]
          return (
            <div
              key={toast.id}
              className={`animate-ss-toast pointer-events-auto flex items-start gap-2.5 rounded-xl border-2 border-[var(--ss-border)] px-3.5 py-3 shadow-[4px_4px_0px_var(--ss-shadow)] ${style.bg}`}
            >
              <span className="mt-0.5">{style.icon}</span>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-bold leading-tight">{toast.title}</div>
                {toast.message && (
                  <div className="mt-0.5 text-xs opacity-90">{toast.message}</div>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismiss(toast.id)}
                aria-label="Dismiss notification"
                className="shrink-0 cursor-pointer rounded p-0.5 opacity-80 hover:opacity-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) {
    throw new Error('useToast must be used inside ToastProvider')
  }
  return ctx
}

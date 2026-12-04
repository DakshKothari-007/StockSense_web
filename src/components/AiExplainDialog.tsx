import { useEffect, useState } from 'react'
import { Bot } from 'lucide-react'
import { BoldButton, BoldDialog, Skeleton } from './index'
import { aiService } from '../services'
import { normalizeApiError } from '../utils/apiError'

interface AiExplainDialogProps {
  open: boolean
  type: 'slow_moving' | 'reorder' | 'pair'
  productId: number | null
  title?: string
  onClose: () => void
}

export function AiExplainDialog({
  open,
  type,
  productId,
  title = 'Why this recommendation?',
  onClose,
}: AiExplainDialogProps) {
  const [loading, setLoading] = useState(false)
  const [explanation, setExplanation] = useState<string>('')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open || !productId) return
    let cancelled = false
    setLoading(true)
    setError(null)
    aiService
      .explain({ type, product_id: productId })
      .then((res) => {
        if (!cancelled) setExplanation(res.data?.explanation || 'No explanation available.')
      })
      .catch((err) => {
        if (!cancelled) setError(normalizeApiError(err, 'Could not load AI explanation.').message)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [open, type, productId])

  return (
    <BoldDialog
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <BoldButton size="sm" onClick={onClose}>
          Got it
        </BoldButton>
      }
    >
      <div className="space-y-3">
        <div className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--ss-border)] bg-[#DCE6FF] px-2.5 py-1 text-xs font-bold text-[#0B1230]">
          <Bot className="h-3.5 w-3.5" />
          <span>Dukaan Mitra AI</span>
        </div>
        {loading ? (
          <div className="space-y-2">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-5/6" />
            <Skeleton className="h-4 w-2/3" />
          </div>
        ) : error ? (
          <p className="text-sm font-medium text-[#E5484D]">{error}</p>
        ) : (
          <p className="whitespace-pre-line text-sm leading-relaxed text-[var(--ss-ink)]">
            {explanation}
          </p>
        )}
      </div>
    </BoldDialog>
  )
}

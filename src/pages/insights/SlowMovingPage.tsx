import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Check, HelpCircle, RefreshCw, Sparkles, X } from 'lucide-react'
import { BoldButton, BoldCard, SkeletonTable, StatusBadge, useToast } from '../../components'
import { AiExplainDialog } from '../../components/AiExplainDialog'
import { insightsService } from '../../services'
import { normalizeApiError } from '../../utils/apiError'
import { formatINR } from '../../utils/formatters'

interface SlowMovingItem {
  id: number
  name: string
  sku: string
  current_stock: number
  sold_last_30_days: number
  selling_price: number
  cash_tied_up_at_cost?: number
  clearance_suggestion?: {
    suggested_price?: number
    discount_percent?: number
  }
}

export function SlowMovingPage() {
  const navigate = useNavigate()
  const { showToast } = useToast()

  const [items, setItems] = useState<SlowMovingItem[]>([])
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState<number | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [acceptedItem, setAcceptedItem] = useState<SlowMovingItem | null>(null)
  const [explainId, setExplainId] = useState<number | null>(null)

  const loadItems = useCallback(async () => {
    setLoading(true)
    setErrorMessage(null)
    try {
      const res = await insightsService.getSlowMoving()
      const d = res.data as { items?: SlowMovingItem[] } | undefined
      setItems(d?.items ?? [])
    } catch (err) {
      setErrorMessage(normalizeApiError(err, 'Failed to load slow-moving stock.').message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadItems()
  }, [loadItems])

  const handleRespond = async (item: SlowMovingItem, action: 'accepted' | 'dismissed') => {
    setBusyId(item.id)
    try {
      await insightsService.respond({
        recommendation_type: 'slow_moving',
        action,
        product_id_1: item.id,
      })
      setItems((prev) => prev.filter((i) => i.id !== item.id))
      if (action === 'accepted') {
        setAcceptedItem(item)
      } else {
        showToast({ type: 'info', title: 'Dismissed', message: item.name })
      }
      await loadItems()
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Action failed',
        message: normalizeApiError(err, 'Could not record response.').message,
      })
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="space-y-5">
      <BoldCard className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight">Slow-Moving Clearance</h2>
          <p className="text-xs text-[var(--ss-muted)]">
            Free up cash tied in slow-selling products with suggested clearance discounts.
          </p>
        </div>
        <BoldButton size="sm" variant="secondary" leftIcon={<RefreshCw className="h-4 w-4" />} onClick={loadItems}>
          Refresh
        </BoldButton>
      </BoldCard>

      {acceptedItem && (
        <BoldCard tone="yellow" className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-1.5 text-sm font-bold text-[#0B1230]">
              <Sparkles className="h-4 w-4" />
              <span>Recommendation Accepted: {acceptedItem.name}</span>
            </div>
            <p className="text-xs text-[#0B1230]/80">
              {acceptedItem.clearance_suggestion?.suggested_price
                ? `Suggested clearance price: ${formatINR(acceptedItem.clearance_suggestion.suggested_price)}`
                : 'Review product pricing in Edit Product.'}
            </p>
          </div>
          <div className="flex gap-2">
            {acceptedItem.clearance_suggestion?.suggested_price && (
              <BoldButton
                size="sm"
                variant="brand"
                onClick={() =>
                  navigate(
                    `/inventory/${acceptedItem.id}/edit?suggestedPrice=${acceptedItem.clearance_suggestion?.suggested_price}`
                  )
                }
              >
                Apply suggested price
              </BoldButton>
            )}
            <BoldButton size="sm" variant="secondary" onClick={() => setAcceptedItem(null)}>
              Done
            </BoldButton>
          </div>
        </BoldCard>
      )}

      {loading ? (
        <SkeletonTable rows={4} />
      ) : errorMessage ? (
        <BoldCard className="space-y-3 text-center">
          <p className="text-sm font-semibold text-[#E5484D]">{errorMessage}</p>
          <BoldButton size="sm" onClick={loadItems}>
            Retry
          </BoldButton>
        </BoldCard>
      ) : items.length === 0 ? (
        <BoldCard className="py-10 text-center text-sm text-[var(--ss-muted)]">
          No slow-moving stock recommendations right now.
        </BoldCard>
      ) : (
        <div className="space-y-3">
          {items.map((item) => {
            const suggested = item.clearance_suggestion?.suggested_price
            return (
              <BoldCard key={item.id} className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold">{item.name}</span>
                    <StatusBadge label={`${item.current_stock} in stock`} tone="low_stock" />
                  </div>
                  <div className="text-xs text-[var(--ss-muted)]">
                    Sold {item.sold_last_30_days} in 30d · Current: {formatINR(item.selling_price)}
                    {suggested ? ` · Suggested: ${formatINR(suggested)}` : ''}
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <BoldButton
                    size="sm"
                    variant="secondary"
                    leftIcon={<HelpCircle className="h-3.5 w-3.5" />}
                    onClick={() => setExplainId(item.id)}
                  >
                    Why?
                  </BoldButton>
                  <BoldButton
                    size="sm"
                    variant="secondary"
                    disabled={busyId === item.id}
                    leftIcon={<X className="h-3.5 w-3.5" />}
                    onClick={() => handleRespond(item, 'dismissed')}
                  >
                    Dismiss
                  </BoldButton>
                  <BoldButton
                    size="sm"
                    loading={busyId === item.id}
                    leftIcon={<Check className="h-3.5 w-3.5" />}
                    onClick={() => handleRespond(item, 'accepted')}
                  >
                    Accept
                  </BoldButton>
                </div>
              </BoldCard>
            )
          })}
        </div>
      )}

      <AiExplainDialog
        open={explainId != null}
        type="slow_moving"
        productId={explainId}
        onClose={() => setExplainId(null)}
      />
    </div>
  )
}

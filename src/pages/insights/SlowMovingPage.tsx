import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { RefreshCw, Sparkles } from 'lucide-react'
import { BoldButton, BoldCard, SkeletonTable, StatusBadge, useToast } from '../../components'
import { AiExplainDialog } from '../../components/AiExplainDialog'
import { ProductAvatar } from '../../components/ProductAvatar'
import { RecommendationCard } from '../../components/RecommendationCard'
import { insightsService } from '../../services'
import { normalizeApiError } from '../../utils/apiError'
import { formatINR } from '../../utils/formatters'
import { fetchProductIconMap, type ProductIconMeta } from '../../utils/productIconLookup'

interface SlowMovingItem {
  product_id: number
  name: string
  sku: string
  category?: string
  icon_key?: string | null
  current_stock: number
  units_sold_30_days: number
  selling_price: number
  tied_up_capital?: number
  clearance_suggestion?: {
    suggested_price?: number
    discount_pct?: number
  }
}

export function SlowMovingPage() {
  const navigate = useNavigate()
  const { showToast } = useToast()

  const [items, setItems] = useState<SlowMovingItem[]>([])
  const [iconMap, setIconMap] = useState<Record<number, ProductIconMeta>>({})
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState<number | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [acceptedItem, setAcceptedItem] = useState<SlowMovingItem | null>(null)
  const [explainId, setExplainId] = useState<number | null>(null)

  const loadItems = useCallback(async () => {
    setLoading(true)
    setErrorMessage(null)
    try {
      const [res, icons] = await Promise.all([
        insightsService.getSlowMoving(),
        fetchProductIconMap(),
      ])
      const d = res.data as { items?: SlowMovingItem[] } | undefined
      setItems(d?.items ?? [])
      setIconMap(icons)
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
    setBusyId(item.product_id)
    try {
      await insightsService.respond({
        recommendation_type: 'slow_moving',
        action,
        product_id_1: item.product_id,
      })
      setItems((prev) => prev.filter((i) => i.product_id !== item.product_id))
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
    <div className="space-y-5 pb-2 pr-1">
      <BoldCard className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight">Slow-Moving &amp; Dead Stock</h2>
          <p className="text-xs text-[var(--ss-muted)]">
            Accepting records your decision. Applying a suggested price opens Edit Product without auto-saving.
          </p>
        </div>
        <BoldButton size="sm" variant="secondary" leftIcon={<RefreshCw className="h-4 w-4" />} onClick={loadItems}>
          Refresh
        </BoldButton>
      </BoldCard>

      {acceptedItem && (
        <BoldCard tone="yellow" className="flex flex-col justify-between gap-3 text-[#0B1230] sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-1.5 text-sm font-bold">
              <Sparkles className="h-4 w-4" />
              <span>Clearance accepted for {acceptedItem.name}</span>
            </div>
            <p className="text-xs text-[#0B1230]/80">
              Suggested price: {formatINR(acceptedItem.clearance_suggestion?.suggested_price ?? acceptedItem.selling_price)}
            </p>
          </div>
          <div className="flex gap-2">
            {acceptedItem.clearance_suggestion?.suggested_price != null && (
              <BoldButton
                size="sm"
                variant="brand"
                onClick={() =>
                  navigate(
                    `/inventory/${acceptedItem.product_id}/edit?suggestedPrice=${acceptedItem.clearance_suggestion?.suggested_price}`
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
          No slow-moving stock alerts right now.
        </BoldCard>
      ) : (
        <div className="space-y-3 pb-1 pr-1">
          {items.map((item) => {
            const suggested = item.clearance_suggestion?.suggested_price
            const discountPct = item.clearance_suggestion?.discount_pct
            const iconKey = item.icon_key ?? iconMap[item.product_id]?.icon_key
            const cat = item.category ?? iconMap[item.product_id]?.category

            return (
              <RecommendationCard
                key={item.product_id}
                acceptLabel="Accept"
                busy={busyId === item.product_id}
                onAccept={() => handleRespond(item, 'accepted')}
                onWhy={() => setExplainId(item.product_id)}
                onDismiss={() => handleRespond(item, 'dismissed')}
                icons={<ProductAvatar name={item.name} category={cat} iconKey={iconKey} size="md" />}
                badge={
                  <StatusBadge
                    label={item.units_sold_30_days === 0 ? 'DEAD STOCK' : 'SLOW MOVING'}
                    tone={item.units_sold_30_days === 0 ? 'out_of_stock' : 'low_stock'}
                  />
                }
                metric={item.tied_up_capital != null ? `Tied capital: ${formatINR(item.tied_up_capital)}` : undefined}
                title={<div className="text-balance">{item.name}</div>}
                details={
                  <>
                    Stock: {item.current_stock} · 30d sold: {item.units_sold_30_days} · Price: {formatINR(item.selling_price)}
                    {suggested != null && (
                      <span className="ml-1.5 font-semibold text-[var(--ss-blue)]">
                        → Suggested: {formatINR(suggested)} {discountPct ? `(${discountPct}% off)` : ''}
                      </span>
                    )}
                  </>
                }
              />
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

import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Check, HelpCircle, RefreshCw, Tag, X } from 'lucide-react'
import { BoldButton, BoldCard, SkeletonTable, StatusBadge, useToast } from '../../components'
import { AiExplainDialog } from '../../components/AiExplainDialog'
import { insightsService } from '../../services'
import { normalizeApiError } from '../../utils/apiError'
import { formatINR } from '../../utils/formatters'

interface ProductPairItem {
  product_id_1: number
  product_id_2: number
  product_1_name: string
  product_2_name: string
  combined_price: number
  suggested_offer_price?: number
  co_occurrence_count?: number
  lift?: number
}

export function ProductPairsPage() {
  const navigate = useNavigate()
  const { showToast } = useToast()

  const [pairs, setPairs] = useState<ProductPairItem[]>([])
  const [loading, setLoading] = useState(true)
  const [busyKey, setBusyKey] = useState<string | null>(null)
  const [acceptedPairLabel, setAcceptedPairLabel] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [explainId, setExplainId] = useState<number | null>(null)

  const loadPairs = useCallback(async () => {
    setLoading(true)
    setErrorMessage(null)
    try {
      const res = await insightsService.getProductPairs({ limit: 'all' })
      const d = res.data as { pairs?: ProductPairItem[]; items?: ProductPairItem[] } | undefined
      setPairs(d?.pairs ?? d?.items ?? [])
    } catch (err) {
      setErrorMessage(normalizeApiError(err, 'Failed to load product pairs.').message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadPairs()
  }, [loadPairs])

  const handleRespond = async (pair: ProductPairItem, action: 'accepted' | 'dismissed') => {
    const key = `${pair.product_id_1}-${pair.product_id_2}`
    setBusyKey(key)
    try {
      await insightsService.respond({
        recommendation_type: 'product_pair',
        action,
        product_id_1: pair.product_id_1,
        product_id_2: pair.product_id_2,
      })
      setPairs((prev) =>
        prev.filter((p) => !(p.product_id_1 === pair.product_id_1 && p.product_id_2 === pair.product_id_2))
      )
      if (action === 'accepted') {
        setAcceptedPairLabel(`${pair.product_1_name} + ${pair.product_2_name}`)
      }
      showToast({
        type: action === 'accepted' ? 'success' : 'info',
        title: action === 'accepted' ? 'Bundle offer created' : 'Pair dismissed',
        message: `${pair.product_1_name} + ${pair.product_2_name}`,
      })
      await loadPairs()
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Action failed',
        message: normalizeApiError(err, 'Could not respond to pair.').message,
      })
    } finally {
      setBusyKey(null)
    }
  }

  return (
    <div className="space-y-5">
      <BoldCard className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight">Better Together (Product Pairs)</h2>
          <p className="text-xs text-[var(--ss-muted)]">
            Accepting a pair creates an active 10%-off Bundle Offer automatically applied in Record Sale.
          </p>
        </div>
        <div className="flex gap-2">
          <BoldButton
            size="sm"
            variant="secondary"
            leftIcon={<Tag className="h-4 w-4" />}
            onClick={() => navigate('/offers')}
          >
            Bundle Offers
          </BoldButton>
          <BoldButton size="sm" variant="secondary" leftIcon={<RefreshCw className="h-4 w-4" />} onClick={loadPairs}>
            Refresh
          </BoldButton>
        </div>
      </BoldCard>

      {acceptedPairLabel && (
        <BoldCard tone="yellow" className="flex flex-col justify-between gap-3 text-[#0B1230] sm:flex-row sm:items-center">
          <div>
            <div className="text-sm font-bold">Bundle offer created: {acceptedPairLabel}</div>
            <p className="text-xs text-[#0B1230]/80">
              Now active in Bundle Offers and applied automatically at billing.
            </p>
          </div>
          <div className="flex gap-2">
            <BoldButton size="sm" variant="brand" onClick={() => navigate('/offers')}>
              View offers
            </BoldButton>
            <BoldButton size="sm" variant="secondary" onClick={() => setAcceptedPairLabel(null)}>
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
          <BoldButton size="sm" onClick={loadPairs}>
            Retry
          </BoldButton>
        </BoldCard>
      ) : pairs.length === 0 ? (
        <BoldCard className="py-10 text-center text-sm text-[var(--ss-muted)]">
          No new product-pair recommendations right now.
        </BoldCard>
      ) : (
        <div className="space-y-3">
          {pairs.map((pair) => {
            const key = `${pair.product_id_1}-${pair.product_id_2}`
            return (
              <BoldCard key={key} className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge label="FREQUENTLY BOUGHT TOGETHER" tone="placed" />
                    {pair.co_occurrence_count != null && (
                      <span className="text-xs font-semibold text-[var(--ss-muted)]">
                        {pair.co_occurrence_count} bills together
                      </span>
                    )}
                  </div>
                  <div className="text-base font-bold">
                    {pair.product_1_name} + {pair.product_2_name}
                  </div>
                  <div className="text-xs text-[var(--ss-muted)]">
                    Combined: {formatINR(pair.combined_price)}
                    {pair.suggested_offer_price != null
                      ? ` · Bundle offer: ${formatINR(pair.suggested_offer_price)}`
                      : ''}
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <BoldButton
                    size="sm"
                    variant="secondary"
                    leftIcon={<HelpCircle className="h-3.5 w-3.5" />}
                    onClick={() => setExplainId(pair.product_id_1)}
                  >
                    Why?
                  </BoldButton>
                  <BoldButton
                    size="sm"
                    variant="secondary"
                    disabled={busyKey === key}
                    leftIcon={<X className="h-3.5 w-3.5" />}
                    onClick={() => handleRespond(pair, 'dismissed')}
                  >
                    Dismiss
                  </BoldButton>
                  <BoldButton
                    size="sm"
                    loading={busyKey === key}
                    leftIcon={<Check className="h-3.5 w-3.5" />}
                    onClick={() => handleRespond(pair, 'accepted')}
                  >
                    Accept Bundle
                  </BoldButton>
                </div>
              </BoldCard>
            )
          })}
        </div>
      )}

      <AiExplainDialog
        open={explainId != null}
        type="pair"
        productId={explainId}
        onClose={() => setExplainId(null)}
      />
    </div>
  )
}

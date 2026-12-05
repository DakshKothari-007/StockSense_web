import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { RefreshCw, Tag } from 'lucide-react'
import { BoldButton, BoldCard, SkeletonTable, StatusBadge, useToast } from '../../components'
import { AiExplainDialog } from '../../components/AiExplainDialog'
import { ProductAvatar } from '../../components/ProductAvatar'
import { RecommendationCard } from '../../components/RecommendationCard'
import { insightsService } from '../../services'
import { normalizeApiError } from '../../utils/apiError'
import { formatINR, pluralize } from '../../utils/formatters'
import { fetchProductIconMap, type ProductIconMeta } from '../../utils/productIconLookup'

interface PairProductRef {
  product_id: number
  name: string
  sku?: string
  category?: string
  icon_key?: string | null
  price?: number
}

interface ProductPairItem {
  pair_id: string
  product_1: PairProductRef
  product_2: PairProductRef
  metrics?: {
    bills_together?: number
    total_store_bills?: number
    support?: number
    lift?: number
  }
  suggested_action?: {
    bundle_discount_pct?: number
    combined_regular_price?: number
    bundle_price?: number
  }
}

function formatPriceCompact(value: number): string {
  return formatINR(value, !Number.isInteger(Number(value)))
}

export function ProductPairsPage() {
  const navigate = useNavigate()
  const { showToast } = useToast()

  const [pairs, setPairs] = useState<ProductPairItem[]>([])
  const [iconMap, setIconMap] = useState<Record<number, ProductIconMeta>>({})
  const [loading, setLoading] = useState(true)
  const [busyKey, setBusyKey] = useState<string | null>(null)
  const [acceptedPairLabel, setAcceptedPairLabel] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [explainId, setExplainId] = useState<number | null>(null)

  const loadPairs = useCallback(async () => {
    setLoading(true)
    setErrorMessage(null)
    try {
      const [res, icons] = await Promise.all([
        insightsService.getProductPairs(),
        fetchProductIconMap(),
      ])
      const d = res.data as { pairs?: ProductPairItem[]; items?: ProductPairItem[] } | undefined
      setPairs((d?.items ?? d?.pairs ?? []).slice(0, 5))
      setIconMap(icons)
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
    const p1 = pair.product_1.product_id
    const p2 = pair.product_2.product_id
    const key = `${p1}-${p2}`
    setBusyKey(key)
    try {
      await insightsService.respond({
        recommendation_type: 'product_pair',
        action,
        product_id_1: p1,
        product_id_2: p2,
      })
      setPairs((prev) =>
        prev.filter((p) => !(p.product_1.product_id === p1 && p.product_2.product_id === p2))
      )
      const pairLabel = `${pair.product_1.name} + ${pair.product_2.name}`
      if (action === 'accepted') {
        setAcceptedPairLabel(pairLabel)
      }
      showToast({
        type: action === 'accepted' ? 'success' : 'info',
        title: action === 'accepted' ? 'Bundle offer created' : 'Pair dismissed',
        message: pairLabel,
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
    <div className="space-y-5 pb-2 pr-1">
      <BoldCard className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight">Better Together (Top Bundles)</h2>
          <p className="text-xs text-[var(--ss-muted)]">
            Showing up to the top 5 bundle opportunities. Accepting creates an active 10%-off Bundle Offer.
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
        <div className="space-y-3 pb-1 pr-1">
          {pairs.map((pair) => {
            const p1 = pair.product_1.product_id
            const p2 = pair.product_2.product_id
            const key = `${p1}-${p2}`
            const icon1 = pair.product_1.icon_key ?? iconMap[p1]?.icon_key
            const icon2 = pair.product_2.icon_key ?? iconMap[p2]?.icon_key
            const cat1 = pair.product_1.category ?? iconMap[p1]?.category
            const cat2 = pair.product_2.category ?? iconMap[p2]?.category

            const billsTogether = pair.metrics?.bills_together
            const totalBills = pair.metrics?.total_store_bills
            const supportPct =
              pair.metrics?.support != null
                ? Math.trunc(pair.metrics.support * 100)
                : billsTogether != null && totalBills
                  ? Math.trunc((billsTogether / totalBills) * 100)
                  : null

            const combined =
              pair.suggested_action?.combined_regular_price ??
              (pair.product_1.price ?? 0) + (pair.product_2.price ?? 0)
            const bundlePrice = pair.suggested_action?.bundle_price
            const savings = bundlePrice != null ? Math.max(0, combined - bundlePrice) : null

            return (
              <RecommendationCard
                key={key}
                acceptLabel="Accept Bundle"
                busy={busyKey === key}
                onAccept={() => handleRespond(pair, 'accepted')}
                onWhy={() => setExplainId(p1)}
                onDismiss={() => handleRespond(pair, 'dismissed')}
                icons={
                  <div className="flex items-center gap-1.5">
                    <ProductAvatar name={pair.product_1.name} category={cat1} iconKey={icon1} size="md" />
                    <span className="text-xs font-black text-[var(--ss-muted)]">+</span>
                    <ProductAvatar name={pair.product_2.name} category={cat2} iconKey={icon2} size="md" />
                  </div>
                }
                badge={<StatusBadge label="FREQUENTLY BOUGHT TOGETHER" tone="placed" />}
                metric={
                  billsTogether != null
                    ? `Bought together in ${billsTogether} ${pluralize(billsTogether, 'bill')}${supportPct != null ? ` (${supportPct}% of bills)` : ''}`
                    : undefined
                }
                title={
                  <div className="text-balance">
                    <div>{pair.product_1.name}</div>
                    <div>+ {pair.product_2.name}</div>
                  </div>
                }
                details={
                  <>
                    Combined {formatPriceCompact(combined)}
                    {bundlePrice != null && (
                      <>
                        {' '}
                        · Bundle offer{' '}
                        <span className="font-bold text-[var(--ss-ink)]">{formatPriceCompact(bundlePrice)}</span>
                        {savings != null ? ` (save ${formatPriceCompact(savings)})` : ''}
                      </>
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
        type="pair"
        productId={explainId}
        onClose={() => setExplainId(null)}
      />
    </div>
  )
}

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, Layers, PackagePlus, RefreshCw, Sparkles, Tag, TrendingDown } from 'lucide-react'
import { BoldButton, BoldCard, BoldChip, SkeletonCard, StatCard, StatusBadge, useToast } from '../../components'
import { AiExplainDialog } from '../../components/AiExplainDialog'
import { ProductAvatar } from '../../components/ProductAvatar'
import { RecommendationCard } from '../../components/RecommendationCard'
import { insightsService, offersService, reorderService } from '../../services'
import { normalizeApiError } from '../../utils/apiError'
import { formatDateTime, formatINR, pluralize } from '../../utils/formatters'
import { fetchProductIconMap, type ProductIconMeta } from '../../utils/productIconLookup'

interface ReorderRecItem {
  product: {
    id: number
    name: string
    sku: string
    category?: string
    icon_key?: string | null
    price?: number
  }
  current_stock: number
  min_threshold?: number
  suggested_quantity: number
  days_of_stock_left?: number | null
  reason?: string
  priority?: string
}

interface SlowMovingRecItem {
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

interface PairRecItem {
  pair_id: string
  product_1: {
    product_id: number
    name: string
    sku?: string
    category?: string
    icon_key?: string | null
    price?: number
  }
  product_2: {
    product_id: number
    name: string
    sku?: string
    category?: string
    icon_key?: string | null
    price?: number
  }
  metrics?: {
    bills_together?: number
    total_store_bills?: number
    support?: number
    lift?: number
  }
  suggested_action?: {
    combined_regular_price?: number
    bundle_price?: number
    bundle_discount_pct?: number
  }
}

interface HistoryItem {
  id: number
  recommendation_type: string
  action: string
  product_1?: { product_id: number; name: string } | null
  product_2?: { product_id: number; name: string } | null
  created_at: string
  updated_at?: string
}

type FilterTab = 'all' | 'reorder' | 'slow_moving' | 'bundle'

function formatPriceCompact(value: number): string {
  return formatINR(value, !Number.isInteger(Number(value)))
}

export function InsightsHubPage() {
  const navigate = useNavigate()
  const { showToast } = useToast()

  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [filter, setFilter] = useState<FilterTab>('all')
  const [reorderItems, setReorderItems] = useState<ReorderRecItem[]>([])
  const [slowItems, setSlowItems] = useState<SlowMovingRecItem[]>([])
  const [pairItems, setPairItems] = useState<PairRecItem[]>([])
  const [iconMap, setIconMap] = useState<Record<number, ProductIconMeta>>({})
  const [activeOffersCount, setActiveOffersCount] = useState(0)
  const [history, setHistory] = useState<HistoryItem[]>([])
  const [busyKey, setBusyKey] = useState<string | null>(null)

  const [acceptedSlowBanner, setAcceptedSlowBanner] = useState<{
    productId: number
    name: string
    suggestedPrice?: number
  } | null>(null)
  const [acceptedBundleBanner, setAcceptedBundleBanner] = useState<string | null>(null)
  const [explainTarget, setExplainTarget] = useState<{
    type: 'reorder' | 'slow_moving' | 'pair'
    productId: number
  } | null>(null)

  const loadInsights = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true)
    else setLoading(true)
    try {
      const [reRes, smRes, ppRes, ofRes, hiRes, icons] = await Promise.all([
        reorderService.listRecommendations({ limit: 100 }).catch(() => null),
        insightsService.getSlowMoving().catch(() => null),
        insightsService.getProductPairs().catch(() => null),
        offersService.list('active').catch(() => null),
        insightsService.getHistory({ limit: 25 }).catch(() => null),
        fetchProductIconMap(),
      ])

      const hiData = hiRes?.data as { items?: HistoryItem[] } | undefined
      const hiList = hiData?.items ?? []
      const respondedReorderIds = new Set(
        hiList
          .filter((h) => h.recommendation_type === 'reorder' && h.product_1?.product_id)
          .map((h) => h.product_1!.product_id)
      )

      const reData = reRes?.data as { items?: ReorderRecItem[] } | undefined
      const rawReorders = (reData?.items ?? []).filter(
        (item) => item.product?.id && !respondedReorderIds.has(item.product.id)
      )

      const smData = smRes?.data as { items?: SlowMovingRecItem[]; has_enough_sales_history?: boolean } | undefined
      const rawSlow = smData?.has_enough_sales_history === false ? [] : (smData?.items ?? [])

      const ppData = ppRes?.data as { items?: PairRecItem[]; pairs?: PairRecItem[]; has_enough_sales_history?: boolean } | undefined
      const rawPairs =
        ppData?.has_enough_sales_history === false
          ? []
          : (ppData?.items ?? ppData?.pairs ?? []).slice(0, 5)

      const ofData = ofRes?.data as { active_count?: number } | undefined

      setReorderItems(rawReorders)
      setSlowItems(rawSlow)
      setPairItems(rawPairs)
      setIconMap(icons)
      setActiveOffersCount(ofData?.active_count ?? 0)
      setHistory(hiList.slice(0, 8))
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [])

  useEffect(() => {
    loadInsights(false)
  }, [loadInsights])

  const handleRespond = async (
    key: string,
    payload: {
      recommendation_type: 'slow_moving' | 'product_pair' | 'reorder'
      action: 'accepted' | 'dismissed'
      product_id_1: number
      product_id_2?: number
    },
    meta: { label: string; suggestedPrice?: number }
  ) => {
    setBusyKey(key)
    try {
      await insightsService.respond(payload)
      if (payload.recommendation_type === 'slow_moving' && payload.action === 'accepted') {
        setAcceptedSlowBanner({
          productId: payload.product_id_1,
          name: meta.label,
          suggestedPrice: meta.suggestedPrice,
        })
      } else if (payload.recommendation_type === 'product_pair' && payload.action === 'accepted') {
        setAcceptedBundleBanner(meta.label)
      }
      showToast({
        type: payload.action === 'accepted' ? 'success' : 'info',
        title:
          payload.action === 'accepted'
            ? payload.recommendation_type === 'product_pair'
              ? 'Bundle offer created'
              : 'Recommendation accepted'
            : 'Recommendation dismissed',
        message: meta.label,
      })
      await loadInsights(true)
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Action failed',
        message: normalizeApiError(err, 'Could not record response.').message,
      })
    } finally {
      setBusyKey(null)
    }
  }

  const totalOpportunities = reorderItems.length + slowItems.length + pairItems.length

  const visibleCount = useMemo(() => {
    if (filter === 'reorder') return reorderItems.length
    if (filter === 'slow_moving') return slowItems.length
    if (filter === 'bundle') return pairItems.length
    return totalOpportunities
  }, [filter, reorderItems.length, slowItems.length, pairItems.length, totalOpportunities])

  if (loading) {
    return (
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,14rem),1fr))] gap-3 sm:gap-4">
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
      </div>
    )
  }

  return (
    <div className="space-y-6 pb-2 pr-1">
      <BoldCard tone="lavender" className="flex flex-wrap items-center justify-between gap-4 text-[#0B1230]">
        <div>
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase">
            <Sparkles className="h-3.5 w-3.5" />
            <span>AI Store Intelligence</span>
          </div>
          <h2 className="mt-1 text-2xl font-bold tracking-tight">Insights Hub</h2>
          <p className="mt-0.5 text-xs opacity-85">
            Actionable recommendations computed from your shop sales and inventory.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <StatusBadge
            label={`${totalOpportunities} ${totalOpportunities === 1 ? 'opportunity' : 'opportunities'}`}
            tone="placed"
          />
          <BoldButton
            size="sm"
            variant="secondary"
            loading={refreshing}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            onClick={() => loadInsights(true)}
          >
            Refresh
          </BoldButton>
        </div>
      </BoldCard>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,14rem),1fr))] gap-3 sm:gap-4">
        <StatCard
          label="Reorder"
          value={reorderItems.length}
          subtitle="Low-stock restock items"
          icon={<PackagePlus className="h-4 w-4" />}
          tone="blue"
          onClick={() => navigate('/insights/reorder')}
        />
        <StatCard
          label="Slow Moving"
          value={slowItems.length}
          subtitle="Clearance candidates"
          icon={<TrendingDown className="h-4 w-4" />}
          tone="pink"
          onClick={() => navigate('/insights/slow-moving')}
        />
        <StatCard
          label="Bundles (Top 5)"
          value={pairItems.length}
          subtitle="Frequently bought together"
          icon={<Layers className="h-4 w-4" />}
          tone="yellow"
          onClick={() => navigate('/insights/pairs')}
        />
        <StatCard
          label="Active Offers"
          value={activeOffersCount}
          subtitle="Live bundle promotions"
          icon={<Tag className="h-4 w-4" />}
          tone="default"
          onClick={() => navigate('/offers')}
        />
      </div>

      {acceptedSlowBanner && (
        <BoldCard tone="yellow" className="flex flex-col justify-between gap-3 text-[#0B1230] sm:flex-row sm:items-center">
          <div>
            <div className="text-sm font-bold">Clearance accepted: {acceptedSlowBanner.name}</div>
            {acceptedSlowBanner.suggestedPrice != null && (
              <p className="text-xs text-[#0B1230]/80">
                Suggested price: {formatINR(acceptedSlowBanner.suggestedPrice)} (opens Edit Product without auto-saving)
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {acceptedSlowBanner.suggestedPrice != null && (
              <BoldButton
                size="sm"
                variant="brand"
                onClick={() =>
                  navigate(
                    `/inventory/${acceptedSlowBanner.productId}/edit?suggestedPrice=${acceptedSlowBanner.suggestedPrice}`
                  )
                }
              >
                Apply suggested price
              </BoldButton>
            )}
            <BoldButton size="sm" variant="secondary" onClick={() => setAcceptedSlowBanner(null)}>
              Done
            </BoldButton>
          </div>
        </BoldCard>
      )}

      {acceptedBundleBanner && (
        <BoldCard tone="yellow" className="flex flex-col justify-between gap-3 text-[#0B1230] sm:flex-row sm:items-center">
          <div>
            <div className="text-sm font-bold">Bundle offer created: {acceptedBundleBanner}</div>
            <p className="text-xs text-[#0B1230]/80">
              Active in Bundle Offers and applied automatically when both items are in a bill.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <BoldButton size="sm" variant="brand" onClick={() => navigate('/offers')}>
              View offers
            </BoldButton>
            <BoldButton size="sm" variant="secondary" onClick={() => setAcceptedBundleBanner(null)}>
              Done
            </BoldButton>
          </div>
        </BoldCard>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <BoldChip label={`All (${totalOpportunities})`} selected={filter === 'all'} onClick={() => setFilter('all')} />
        <BoldChip label={`Reorder (${reorderItems.length})`} selected={filter === 'reorder'} onClick={() => setFilter('reorder')} />
        <BoldChip label={`Slow-moving (${slowItems.length})`} selected={filter === 'slow_moving'} onClick={() => setFilter('slow_moving')} />
        <BoldChip label={`Bundles (${pairItems.length})`} selected={filter === 'bundle'} onClick={() => setFilter('bundle')} />
      </div>

      {visibleCount === 0 ? (
        <BoldCard className="py-10 text-center text-sm text-[var(--ss-muted)]">
          No recommendations in this category right now.
        </BoldCard>
      ) : (
        <div className="space-y-3 pb-1 pr-1">
          {(filter === 'all' || filter === 'reorder') &&
            reorderItems.map((item) => {
              const pid = item.product.id
              const key = `reorder-${pid}`
              const iconKey = item.product.icon_key ?? iconMap[pid]?.icon_key
              const cat = item.product.category ?? iconMap[pid]?.category
              return (
                <RecommendationCard
                  key={key}
                  acceptLabel="Accept"
                  busy={busyKey === key}
                  onAccept={() =>
                    handleRespond(
                      key,
                      { recommendation_type: 'reorder', action: 'accepted', product_id_1: pid },
                      { label: item.product.name }
                    )
                  }
                  onWhy={() => setExplainTarget({ type: 'reorder', productId: pid })}
                  onDismiss={() =>
                    handleRespond(
                      key,
                      { recommendation_type: 'reorder', action: 'dismissed', product_id_1: pid },
                      { label: item.product.name }
                    )
                  }
                  icons={<ProductAvatar name={item.product.name} category={cat} iconKey={iconKey} size="md" />}
                  badge={
                    <StatusBadge
                      label={`REORDER · ${(item.priority || 'MEDIUM').toUpperCase()}`}
                      tone={item.priority === 'high' ? 'out_of_stock' : 'info'}
                    />
                  }
                  metric={`Suggested qty: ${item.suggested_quantity}`}
                  title={<div className="text-balance">{item.product.name}</div>}
                  details={
                    <>
                      Stock: {item.current_stock}
                      {item.days_of_stock_left != null ? ` · ${item.days_of_stock_left}d cover left` : ''}
                      {item.reason ? ` · ${item.reason}` : ''}
                    </>
                  }
                />
              )
            })}

          {(filter === 'all' || filter === 'slow_moving') &&
            slowItems.map((item) => {
              const pid = item.product_id
              const key = `slow-${pid}`
              const suggested = item.clearance_suggestion?.suggested_price
              const iconKey = item.icon_key ?? iconMap[pid]?.icon_key
              const cat = item.category ?? iconMap[pid]?.category
              return (
                <RecommendationCard
                  key={key}
                  acceptLabel="Accept"
                  busy={busyKey === key}
                  onAccept={() =>
                    handleRespond(
                      key,
                      { recommendation_type: 'slow_moving', action: 'accepted', product_id_1: pid },
                      { label: item.name, suggestedPrice: suggested }
                    )
                  }
                  onWhy={() => setExplainTarget({ type: 'slow_moving', productId: pid })}
                  onDismiss={() =>
                    handleRespond(
                      key,
                      { recommendation_type: 'slow_moving', action: 'dismissed', product_id_1: pid },
                      { label: item.name }
                    )
                  }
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
                      {suggested != null ? ` → Suggested: ${formatINR(suggested)}` : ''}
                    </>
                  }
                />
              )
            })}

          {(filter === 'all' || filter === 'bundle') &&
            pairItems.map((pair) => {
              const p1 = pair.product_1.product_id
              const p2 = pair.product_2.product_id
              const key = `pair-${p1}-${p2}`
              const label = `${pair.product_1.name} + ${pair.product_2.name}`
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
                  onAccept={() =>
                    handleRespond(
                      key,
                      {
                        recommendation_type: 'product_pair',
                        action: 'accepted',
                        product_id_1: p1,
                        product_id_2: p2,
                      },
                      { label }
                    )
                  }
                  onWhy={() => setExplainTarget({ type: 'pair', productId: p1 })}
                  onDismiss={() =>
                    handleRespond(
                      key,
                      {
                        recommendation_type: 'product_pair',
                        action: 'dismissed',
                        product_id_1: p1,
                        product_id_2: p2,
                      },
                      { label }
                    )
                  }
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

      <BoldCard className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold">Recent Recommendation Activity</h3>
          <button
            type="button"
            onClick={() => navigate('/offers')}
            className="inline-flex cursor-pointer items-center gap-1 text-xs font-bold text-[var(--ss-blue)] hover:underline"
          >
            <span>Manage Offers</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {history.length === 0 ? (
          <p className="py-6 text-center text-sm text-[var(--ss-muted)]">
            No accepted or dismissed recommendations yet.
          </p>
        ) : (
          <div className="divide-y divide-[var(--ss-border)]/15">
            {history.map((item) => {
              const title =
                item.recommendation_type === 'product_pair' && item.product_2?.name
                  ? `${item.product_1?.name || 'Product'} + ${item.product_2.name}`
                  : item.product_1?.name || item.recommendation_type.replace('_', ' ')
              return (
                <div key={item.id} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                  <div>
                    <div className="font-bold">
                      {title}{' '}
                      <span className="font-normal text-[var(--ss-muted)]">
                        ({item.recommendation_type.replace('_', ' ')})
                      </span>
                    </div>
                    <div className="text-[var(--ss-muted)]">
                      {formatDateTime(item.updated_at || item.created_at)}
                    </div>
                  </div>
                  <StatusBadge
                    label={item.action}
                    tone={item.action === 'accepted' ? 'in_stock' : 'ended'}
                  />
                </div>
              )
            })}
          </div>
        )}
      </BoldCard>

      <AiExplainDialog
        open={explainTarget != null}
        type={explainTarget?.type || 'reorder'}
        productId={explainTarget?.productId ?? null}
        onClose={() => setExplainTarget(null)}
      />
    </div>
  )
}

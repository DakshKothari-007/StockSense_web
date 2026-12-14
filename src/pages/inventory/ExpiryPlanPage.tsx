import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  Clock,
  Play,
  RefreshCw,
  Sparkles,
  Square,
  Tag,
} from 'lucide-react'
import { BoldButton, BoldCard, BoldDialog, EmptyState, PageHeader, SkeletonCard, useToast } from '../../components'
import { inventoryService, offersService } from '../../services'
import { useDataRefresh } from '../../store/DataRefreshContext'
import { normalizeApiError } from '../../utils/apiError'
import type {
  ActiveOfferInfo,
  ExpiryExpiredItem,
  ExpiryOnTrackItem,
  ExpiryPlanListItem,
  ExpiryPlanListResponse,
  ExpiryPlanRow,
} from '../../types/inventory'

function wholeRs(v: number | null | undefined): string {
  return `₹${Math.round(Number(v ?? 0)).toLocaleString('en-IN')}`
}

function wholePct(v: number | null | undefined): string {
  return `${Math.round(Number(v ?? 0))}%`
}

export function ExpiryPlanPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const targetProductId = useMemo(() => {
    const raw = searchParams.get('product')
    const n = raw ? Number(raw) : 0
    return Number.isFinite(n) && n > 0 ? n : null
  }, [searchParams])

  const { dataVersion, markStale } = useDataRefresh()
  const { showToast } = useToast()

  const [data, setData] = useState<ExpiryPlanListResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [expandedId, setExpandedId] = useState<number | null>(targetProductId)
  const [activeTabByProduct, setActiveTabByProduct] = useState<Record<number, string>>({})
  const [onTrackOpen, setOnTrackOpen] = useState(false)
  const [writeOffTarget, setWriteOffTarget] = useState<ExpiryExpiredItem | null>(null)
  const [writingOff, setWritingOff] = useState(false)
  const [activeOffers, setActiveOffers] = useState<ActiveOfferInfo[]>([])
  const [sellingPrices, setSellingPrices] = useState<Record<number, number>>({})
  const [startTarget, setStartTarget] = useState<{
    item: ExpiryPlanListItem
    planType: 'gentle' | 'balanced' | 'aggressive'
    fromPrice: number
    toPrice: number
    effectivePct: number
    days: number
  } | null>(null)
  const [stopTarget, setStopTarget] = useState<{ productId: number; name: string } | null>(null)
  const [offerBusy, setOfferBusy] = useState(false)

  const rowRefs = useRef<Record<number, HTMLDivElement | null>>({})
  const hasLoadedOnce = useRef(false)

  const fetchPlans = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    setError('')
    try {
      const [res, activeRes, productsRes] = await Promise.all([
        inventoryService.getExpiryPlans(),
        offersService.listActiveProductOffers().catch(() => null),
        inventoryService.getProducts({ expiry: 'at_risk', limit: 200 }).catch(() => null),
      ])
      const payload = (res.data ?? {}) as unknown as ExpiryPlanListResponse
      setData({
        count: Number(payload.count ?? 0),
        items: Array.isArray(payload.items) ? payload.items : [],
        expired_items: Array.isArray(payload.expired_items) ? payload.expired_items : [],
        on_track_items: Array.isArray(payload.on_track_items) ? payload.on_track_items : [],
        expired_loss_total: Number(payload.expired_loss_total ?? 0),
        source: payload.source,
      })
      const activeList = (activeRes?.data as { offers?: ActiveOfferInfo[] } | undefined)?.offers
      setActiveOffers(Array.isArray(activeList) ? activeList : [])
      const rawProducts = (productsRes?.data as { products?: { id?: number | string; raw_price?: number; price?: number | string }[] } | undefined)?.products
      const priceMap: Record<number, number> = {}
      if (Array.isArray(rawProducts)) {
        for (const p of rawProducts) {
          const pid = Number(p.id)
          const rp =
            p.raw_price != null
              ? Number(p.raw_price)
              : Number(String(p.price ?? 0).replace(/[₹,]/g, '').trim())
          if (Number.isFinite(pid) && pid > 0 && Number.isFinite(rp) && rp > 0) {
            priceMap[pid] = rp
          }
        }
      }
      setSellingPrices(priceMap)
      hasLoadedOnce.current = true
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } }; message?: string })?.response?.data?.message ||
        (err as { message?: string })?.message ||
        'Could not load expiry offer plans.'
      setError(msg)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void fetchPlans(hasLoadedOnce.current)
  }, [fetchPlans, dataVersion])

  useEffect(() => {
    if (!targetProductId || !data?.items?.length) return
    const exists = data.items.some((it) => Number(it.product_id) === targetProductId)
    if (exists) {
      setExpandedId(targetProductId)
      const timer = window.setTimeout(() => {
        rowRefs.current[targetProductId]?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      }, 100)
      return () => window.clearTimeout(timer)
    }
  }, [targetProductId, data])

  const items = data?.items ?? []
  const expiredItems: ExpiryExpiredItem[] = data?.expired_items ?? []
  const onTrackItems: ExpiryOnTrackItem[] = data?.on_track_items ?? []

  const totalValueAtRisk = useMemo(
    () => items.reduce((sum, it) => sum + Math.round(Number(it.value_at_risk ?? 0)), 0),
    [items],
  )
  const totalExpiredLoss = useMemo(
    () => expiredItems.reduce((sum, it) => sum + Math.round(Number(it.loss_at_cost ?? 0)), 0),
    [expiredItems],
  )

  const handleWriteOff = async () => {
    if (!writeOffTarget || writingOff) return
    setWritingOff(true)
    try {
      const res = await inventoryService.writeOffExpired(writeOffTarget.product_id)
      const unitsRemoved = Math.round(Number(res.data?.units_removed ?? writeOffTarget.units ?? 0))
      const loss = Math.round(Number(res.data?.cost_value ?? res.data?.loss ?? writeOffTarget.loss_at_cost ?? 0))
      showToast({
        type: 'success',
        title: `${unitsRemoved} expired units removed (₹${loss})`,
        message: writeOffTarget.name,
      })
      setWriteOffTarget(null)
      markStale()
      window.dispatchEvent(new Event('stocksense:notifications-updated'))
      await fetchPlans(true)
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Write-off failed',
        message: normalizeApiError(err, 'Could not remove expired stock.').message,
      })
    } finally {
      setWritingOff(false)
    }
  }

  const handleStartOffer = async () => {
    if (!startTarget || offerBusy) return
    setOfferBusy(true)
    try {
      await offersService.startProductOffer(startTarget.item.product_id, startTarget.planType)
      showToast({
        type: 'success',
        title: 'Offer started',
        message: `${startTarget.planType} plan is now active for ${startTarget.item.name}.`,
      })
      setStartTarget(null)
      markStale()
      window.dispatchEvent(new Event('stocksense:notifications-updated'))
      await fetchPlans(true)
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Could not start offer',
        message: normalizeApiError(err, 'Unable to start offer plan.').message,
      })
    } finally {
      setOfferBusy(false)
    }
  }

  const handleStopOffer = async () => {
    if (!stopTarget || offerBusy) return
    setOfferBusy(true)
    try {
      await offersService.stopProductOffer(stopTarget.productId)
      showToast({
        type: 'info',
        title: 'Offer stopped',
        message: `Stopped active offer for ${stopTarget.name}.`,
      })
      setStopTarget(null)
      markStale()
      window.dispatchEvent(new Event('stocksense:notifications-updated'))
      await fetchPlans(true)
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Could not stop offer',
        message: normalizeApiError(err, 'Unable to stop offer plan.').message,
      })
    } finally {
      setOfferBusy(false)
    }
  }

  const toggleExpand = (item: ExpiryPlanListItem) => {
    setExpandedId((prev) => (prev === item.product_id ? null : item.product_id))
    setActiveTabByProduct((prev) =>
      prev[item.product_id] ? prev : { ...prev, [item.product_id]: item.chosen_plan || 'balanced' },
    )
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Expiry Offer Plans"
        subtitle="Clear expiring stock before it loses value"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <BoldButton variant="secondary" size="sm" onClick={() => void fetchPlans(false)}>
              <RefreshCw className="h-4 w-4" />
              <span>Refresh</span>
            </BoldButton>
            <BoldButton variant="secondary" size="sm" onClick={() => navigate('/inventory')}>
              <span>Back to Inventory</span>
            </BoldButton>
          </div>
        }
      />

      {loading && !hasLoadedOnce.current ? (
        <div className="space-y-4">
          <BoldCard tone="yellow">
            <div className="flex items-center gap-3 text-sm font-bold text-[#0B1230]">
              <Sparkles className="h-5 w-5 animate-pulse" />
              <span>Generating AI expiry offer plans… This can take a few seconds.</span>
            </div>
          </BoldCard>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
          </div>
        </div>
      ) : error && !data ? (
        <BoldCard>
          <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-bold text-[#E5484D]">Failed to load expiry plans</p>
              <p className="text-sm text-[var(--ss-ink-soft)]">{error}</p>
            </div>
            <BoldButton variant="primary" size="sm" onClick={() => void fetchPlans(false)}>
              <RefreshCw className="h-4 w-4" />
              <span>Retry</span>
            </BoldButton>
          </div>
        </BoldCard>
      ) : (
        <>
          {/* Top summary */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <BoldCard tone="yellow">
              <p className="text-xs font-bold uppercase tracking-wider text-[#0B1230]/75">Products Needing Offers</p>
              <p className="mt-1 text-2xl font-extrabold text-[#0B1230]">{items.length}</p>
              <p className="mt-1 text-xs font-semibold text-[#0B1230]/80">Watch &amp; urgent within 30 days</p>
            </BoldCard>

            <BoldCard tone="peach">
              <p className="text-xs font-bold uppercase tracking-wider text-[#0B1230]/75">Total Value at Risk</p>
              <p className="mt-1 text-2xl font-extrabold text-[#0B1230]">{wholeRs(totalValueAtRisk)}</p>
              <p className="mt-1 text-xs font-semibold text-[#0B1230]/80">At cost price across at-risk units</p>
            </BoldCard>

            <BoldCard tone="default">
              <p className="text-xs font-bold uppercase tracking-wider text-[var(--ss-ink-soft)]">Expired / On Track</p>
              <p className="mt-1 text-2xl font-extrabold text-[var(--ss-ink)]">
                {expiredItems.length} expired · {onTrackItems.length} on track
              </p>
              <p className="mt-1 text-xs font-semibold text-[var(--ss-ink-soft)]">
                Expired loss, last 30 days: Rs {Math.round(Number(data?.expired_loss_total ?? totalExpiredLoss))}
              </p>
            </BoldCard>
          </div>

          {/* Red section for expired items */}
          {expiredItems.length > 0 && (
            <div className="rounded-2xl border-2 border-[#E5484D] bg-[#E5484D]/10 p-4 dark:bg-[#E5484D]/15">
              <div className="flex items-center gap-2 text-[#E5484D]">
                <AlertTriangle className="h-5 w-5 shrink-0" />
                <h2 className="text-base font-extrabold">Expired Products — Remove From Shelf</h2>
              </div>
              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {expiredItems.map((ex) => (
                  <div
                    key={ex.product_id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-[#E5484D]/50 bg-[var(--ss-card)] px-3 py-2"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-[var(--ss-ink)]">{ex.name}</p>
                      <p className="text-xs font-semibold text-[#E5484D]">
                        Remove from shelf, loss Rs {Math.round(Number(ex.loss_at_cost ?? 0))}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="rounded-lg bg-[#E5484D] px-2 py-0.5 text-xs font-bold text-white">
                        {ex.units} units
                      </span>
                      <BoldButton
                        size="sm"
                        variant="danger"
                        onClick={() => setWriteOffTarget(ex)}
                      >
                        Remove {ex.units} expired units
                      </BoldButton>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Main items list with expandable day-by-day plans */}
          {items.length === 0 ? (
            <EmptyState
              icon={<Clock className="h-7 w-7" />}
              title="No expiring products need an offer plan"
              description="Products expiring within 30 days that are at risk of going unsold will appear here."
            />
          ) : (
            <div className="space-y-3">
              <h2 className="text-base font-extrabold text-[var(--ss-ink)]">Recommended Clearance Plans</h2>
              {items.map((item) => {
                const isExpanded = expandedId === item.product_id
                const gentlePlan = item.plans?.gentle
                const balancedPlan = item.plans?.balanced
                const aggressivePlan = item.plans?.aggressive
                const allPlansIdentical =
                  Boolean(gentlePlan && balancedPlan && aggressivePlan) &&
                  gentlePlan?.end_price === balancedPlan?.end_price &&
                  balancedPlan?.end_price === aggressivePlan?.end_price &&
                  gentlePlan?.effective_pct === balancedPlan?.effective_pct &&
                  balancedPlan?.effective_pct === aggressivePlan?.effective_pct
                const activePlanKey = allPlansIdentical
                  ? item.chosen_plan || 'balanced'
                  : activeTabByProduct[item.product_id] || item.chosen_plan || 'balanced'
                const activePlan = item.plans?.[activePlanKey] ?? item.plans?.[item.chosen_plan]
                const rows: ExpiryPlanRow[] = activePlan?.rows ?? item.rows ?? []
                const isAi = item.source === 'ai'

                return (
                  <div
                    key={item.product_id}
                    ref={(el) => {
                      rowRefs.current[item.product_id] = el
                    }}
                    className={`rounded-2xl border-2 border-[var(--ss-border)] bg-[var(--ss-card)] shadow-[3px_3px_0px_var(--ss-shadow)] transition-all ${
                      targetProductId === item.product_id ? 'ring-2 ring-[#FFC93C]' : ''
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleExpand(item)}
                      className="flex w-full cursor-pointer flex-col gap-3 p-4 text-left sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex min-w-0 items-start gap-2.5">
                        {isExpanded ? (
                          <ChevronDown className="mt-0.5 h-5 w-5 shrink-0 text-[var(--ss-ink)]" />
                        ) : (
                          <ChevronRight className="mt-0.5 h-5 w-5 shrink-0 text-[var(--ss-ink)]" />
                        )}
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="truncate text-sm font-extrabold text-[var(--ss-ink)]">{item.name}</span>
                            <span
                              className={`rounded-lg border border-[var(--ss-border)] px-2 py-0.5 text-[11px] font-bold ${
                                item.expiry_status === 'urgent'
                                  ? 'bg-[#FF9F5A] text-[#0B1230]'
                                  : 'bg-[#FFC93C] text-[#0B1230]'
                              }`}
                            >
                              {item.days_left === 0 ? 'Today' : `${item.days_left}d left`}
                            </span>
                            <span
                              className={`rounded-lg border border-[var(--ss-border)] px-2 py-0.5 text-[11px] font-bold ${
                                isAi ? 'bg-[#C9B8FF] text-[#0B1230]' : 'bg-[var(--ss-pale-blue)] text-[var(--ss-ink)]'
                              }`}
                            >
                              {isAi ? 'AI suggestion' : 'Rule-based'}
                            </span>
                          </div>
                          <p className="mt-1 text-xs font-semibold text-[var(--ss-ink-soft)]">
                            {item.batch_units ?? item.units} units expire{' '}
                            {new Date(Date.now() + Number(item.days_left ?? 0) * 86400000).toLocaleDateString('en-GB', {
                              day: 'numeric',
                              month: 'short',
                            })}{' '}
                            ({item.total_units ?? item.units} in stock) · At risk: {item.at_risk_units} · Value at risk:{' '}
                            {wholeRs(item.value_at_risk)}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 pl-7 sm:pl-0">
                        {item.active_offer ? (
                          <div className="rounded-xl border-2 border-[var(--ss-border)] bg-emerald-200 px-3 py-1.5 text-right text-[#0B1230] dark:bg-emerald-300">
                            <p className="text-[11px] font-extrabold">
                              Running · {wholePct(item.active_offer.pct)} off today ·{' '}
                              {item.active_offer.applies_to_units ?? item.batch_units ?? item.units} units
                              {item.active_offer.batch_expiry_date
                                ? ` (exp ${new Date(`${item.active_offer.batch_expiry_date}T00:00:00`).toLocaleDateString('en-GB', {
                                    day: 'numeric',
                                    month: 'short',
                                  })})`
                                : ''}
                            </p>
                          </div>
                        ) : (
                          <div className="rounded-xl border border-[var(--ss-border)] bg-[#D9F99D] px-3 py-1.5 text-right">
                            <p className="text-[10px] font-bold uppercase text-[#0B1230]/75">
                              {item.chosen_plan} · Today
                            </p>
                            <p className="text-sm font-extrabold text-[#0B1230]">
                              {wholePct(item.today_discount_pct)} off · {wholeRs(item.today_price)}
                            </p>
                          </div>
                        )}
                      </div>
                    </button>

                    {isExpanded && (
                      <div className="border-t-2 border-[var(--ss-border)] p-4 space-y-4">
                        {/* Advice & metadata */}
                        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                          {item.reason && (
                            <div className="rounded-xl border border-[var(--ss-border)] bg-[var(--ss-bg)] p-3">
                              <p className="text-[11px] font-bold uppercase text-[var(--ss-ink-soft)]">Why this plan</p>
                              <p className="mt-1 text-sm font-medium text-[var(--ss-ink)]">{item.reason}</p>
                            </div>
                          )}
                          {(item.tip || item.pair_product_name) && (
                            <div className="rounded-xl border border-[var(--ss-border)] bg-[var(--ss-bg)] p-3">
                              <p className="text-[11px] font-bold uppercase text-[var(--ss-ink-soft)]">
                                Merchandising tip
                              </p>
                              {item.tip && <p className="mt-1 text-sm font-medium text-[var(--ss-ink)]">{item.tip}</p>}
                              {item.pair_product_name && (
                                <p className="mt-1 text-xs font-bold text-[#3D52A0] dark:text-[#93C5FD]">
                                  Bundle partner: {item.pair_product_name}
                                </p>
                              )}
                            </div>
                          )}
                        </div>

                        {item.margin_note && (
                          <div className="rounded-xl border border-[#FF9F5A] bg-[#FF9F5A]/15 px-3 py-2 text-xs font-bold text-[var(--ss-ink)]">
                            {item.margin_note}
                          </div>
                        )}

                        {/* Tabs for all 3 plans (or single Offer plan when identical) + Start/Stop controls */}
                        {allPlansIdentical && (
                          <p className="text-xs font-medium text-[var(--ss-muted)]">
                            This product has little margin, so all three plans give the same offer.
                          </p>
                        )}
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            {allPlansIdentical ? (
                              <span className="rounded-xl border-2 border-[var(--ss-border)] bg-[#FFC93C] px-3 py-1.5 text-xs font-bold text-[#0B1230] shadow-[2px_2px_0px_var(--ss-shadow)]">
                                Offer plan
                              </span>
                            ) : (
                              (['gentle', 'balanced', 'aggressive'] as const).map((pKey) => {
                                if (!item.plans?.[pKey]) return null
                                const selected = activePlanKey === pKey
                                const isChosen = item.chosen_plan === pKey
                                return (
                                  <button
                                    key={pKey}
                                    type="button"
                                    onClick={() =>
                                      setActiveTabByProduct((prev) => ({ ...prev, [item.product_id]: pKey }))
                                    }
                                    className={`cursor-pointer rounded-xl border-2 border-[var(--ss-border)] px-3 py-1.5 text-xs font-bold capitalize transition-all ${
                                      selected
                                        ? 'bg-[#FFC93C] text-[#0B1230] shadow-[2px_2px_0px_var(--ss-shadow)]'
                                        : 'bg-[var(--ss-card)] text-[var(--ss-ink)] hover:bg-[var(--ss-pale-blue)]/40'
                                    }`}
                                  >
                                    {pKey}
                                    {isChosen ? ' (AI recommended)' : ''}
                                  </button>
                                )
                              })
                            )}
                          </div>

                          {item.active_offer ? (
                            <BoldButton
                              variant="danger"
                              size="sm"
                              leftIcon={<Square className="h-3.5 w-3.5" />}
                              onClick={() => setStopTarget({ productId: item.product_id, name: item.name })}
                            >
                              Stop offer
                            </BoldButton>
                          ) : item.offer_possible === false ? (
                            <span className="text-xs font-semibold text-[var(--ss-muted)]">
                              No margin for an offer on this product
                            </span>
                          ) : (
                            (() => {
                              const planKey = (
                                ['gentle', 'balanced', 'aggressive'].includes(activePlanKey)
                                  ? activePlanKey
                                  : 'balanced'
                              ) as 'gentle' | 'balanced' | 'aggressive'
                              const canStart = activePlan?.can_start !== false
                              const firstRow = rows[0]
                              const lastRow = rows[rows.length - 1]
                              const firstRowPrice = Number(
                                firstRow?.price ?? firstRow?.offer_price ?? item.today_price ?? 0,
                              )
                              const firstRowPct = Number(firstRow?.discount_pct ?? item.today_discount_pct ?? 0)
                              const inferredSellingPrice =
                                firstRowPct > 0 && firstRowPct < 100
                                  ? Math.round(firstRowPrice / (1 - firstRowPct / 100))
                                  : firstRowPrice
                              const fromPrice = Number(
                                sellingPrices[item.product_id] ?? inferredSellingPrice,
                              )
                              const toPrice = Number(
                                activePlan?.end_price ?? lastRow?.price ?? lastRow?.offer_price ?? firstRowPrice,
                              )
                              const effectivePct = Number(
                                activePlan?.effective_pct ??
                                  (fromPrice > 0 ? Math.round(((fromPrice - toPrice) / fromPrice) * 100) : 0),
                              )
                              const days = item.days_left > 0 ? item.days_left : 1
                              return (
                                <div className="flex flex-col items-end gap-1">
                                  <BoldButton
                                    variant="primary"
                                    size="sm"
                                    disabled={!canStart}
                                    leftIcon={<Play className="h-3.5 w-3.5" />}
                                    onClick={() =>
                                      setStartTarget({
                                        item,
                                        planType: planKey,
                                        fromPrice,
                                        toPrice,
                                        effectivePct,
                                        days,
                                      })
                                    }
                                  >
                                    Start this plan
                                  </BoldButton>
                                  {!canStart && activePlan?.no_offer_reason && (
                                    <span className="text-[11px] font-medium text-[var(--ss-muted)]">
                                      {activePlan.no_offer_reason}
                                    </span>
                                  )}
                                </div>
                              )
                            })()
                          )}
                        </div>

                        {/* Day-by-day schedule */}
                        <div className="overflow-x-auto rounded-xl border-2 border-[var(--ss-border)]">
                          <table className="w-full min-w-[420px] border-collapse text-left text-xs">
                            <thead>
                              <tr className="border-b-2 border-[var(--ss-border)] bg-[var(--ss-pale-blue)]/60 text-[var(--ss-ink)]">
                                <th className="px-3 py-2 font-extrabold">Date</th>
                                <th className="px-3 py-2 font-extrabold">Discount</th>
                                <th className="px-3 py-2 font-extrabold">Offer Price</th>
                                <th className="px-3 py-2 font-extrabold">Profit / Unit</th>
                              </tr>
                            </thead>
                            <tbody>
                              {rows.map((r, idx) => {
                                const rowPrice = r.price ?? r.offer_price ?? 0
                                return (
                                  <tr
                                    key={`${r.date}-${idx}`}
                                    className="border-b border-[var(--ss-border)]/40 last:border-b-0"
                                  >
                                    <td className="px-3 py-2 font-semibold text-[var(--ss-ink)]">
                                      {r.is_summary && r.label ? r.label : r.date}
                                    </td>
                                    <td className="px-3 py-2 font-bold text-[var(--ss-ink)]">
                                      {wholePct(r.discount_pct)}
                                    </td>
                                    <td className="px-3 py-2 font-extrabold text-[var(--ss-ink)]">
                                      {wholeRs(rowPrice)}
                                    </td>
                                    <td className="px-3 py-2 font-semibold text-[var(--ss-ink-soft)]">
                                      {r.profit_per_unit !== null && r.profit_per_unit !== undefined
                                        ? wholeRs(r.profit_per_unit)
                                        : '—'}
                                    </td>
                                  </tr>
                                )
                              })}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}

          {/* Today's offers (running offers only) */}
          <BoldCard>
            <div className="flex items-center gap-2">
              <Tag className="h-4 w-4 text-[var(--ss-ink)]" />
              <h2 className="text-base font-extrabold text-[var(--ss-ink)]">Today&apos;s Offers</h2>
            </div>
            {activeOffers.length === 0 ? (
              <p className="mt-2 text-sm font-medium text-[var(--ss-ink-soft)]">
                No offers running. Start a plan to see today&apos;s offers here.
              </p>
            ) : (
              <div className="mt-3 divide-y divide-[var(--ss-border)]/30">
                {activeOffers.map((ao) => (
                  <div key={`offer-${ao.offer_id}`} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-[var(--ss-ink)]">{ao.name || `Product #${ao.product_id}`}</span>
                      <span className="rounded-lg border border-[var(--ss-border)] bg-emerald-200 px-2 py-0.5 text-[10px] font-bold uppercase text-[#0B1230]">
                        {ao.plan_type}
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-extrabold text-[var(--ss-ink)]">
                        {wholeRs(ao.offer_price)} ({wholePct(ao.pct)} off
                        {(ao.applies_to_units ?? ao.units) != null ? ` on ${ao.applies_to_units ?? ao.units} units` : ''})
                      </span>
                      {ao.product_id && (
                        <BoldButton
                          variant="secondary"
                          size="sm"
                          onClick={() =>
                            setStopTarget({
                              productId: Number(ao.product_id),
                              name: ao.name || `Product #${ao.product_id}`,
                            })
                          }
                        >
                          Stop
                        </BoldButton>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </BoldCard>

          {/* On-track items collapsed list */}
          {onTrackItems.length > 0 && (
            <div className="rounded-2xl border-2 border-[var(--ss-border)] bg-[var(--ss-card)] p-4">
              <button
                type="button"
                onClick={() => setOnTrackOpen((prev) => !prev)}
                className="flex w-full cursor-pointer items-center justify-between text-left text-sm font-extrabold text-[var(--ss-ink)]"
              >
                <span>On-track items ({onTrackItems.length}) — no offer plan needed</span>
                {onTrackOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
              </button>
              {onTrackOpen && (
                <div className="mt-3 divide-y divide-[var(--ss-border)]/30">
                  {onTrackItems.map((ot, idx) => (
                    <div key={`${ot.name}-${idx}`} className="flex items-center justify-between py-1.5 text-xs">
                      <span className="font-semibold text-[var(--ss-ink)]">{ot.name}</span>
                      <span className="font-bold text-[var(--ss-ink-soft)]">{ot.days_left} days left · no plan</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}

      <BoldDialog
        open={Boolean(writeOffTarget)}
        onClose={() => !writingOff && setWriteOffTarget(null)}
        title="Remove expired stock?"
        description={
          writeOffTarget
            ? `Remove ${writeOffTarget.units} expired units (₹${Math.round(Number(writeOffTarget.loss_at_cost ?? 0))})? Fresh stock stays.`
            : undefined
        }
        footer={
          <>
            <BoldButton
              variant="secondary"
              size="sm"
              disabled={writingOff}
              onClick={() => setWriteOffTarget(null)}
            >
              Cancel
            </BoldButton>
            <BoldButton
              variant="danger"
              size="sm"
              loading={writingOff}
              onClick={() => void handleWriteOff()}
            >
              Remove
            </BoldButton>
          </>
        }
      />

      <BoldDialog
        open={Boolean(startTarget)}
        onClose={() => {
          if (!offerBusy) setStartTarget(null)
        }}
        title="Start offer plan?"
        description={
          startTarget
            ? `This offer applies only to the ${startTarget.item.batch_units ?? startTarget.item.units} units expiring ${new Date(
                Date.now() + Number(startTarget.item.days_left ?? 0) * 86400000
              ).toLocaleDateString('en-GB', {
                day: 'numeric',
                month: 'short',
              })}. Other stock stays at the normal price. Billing applies it automatically.`
            : undefined
        }
        footer={
          <>
            <BoldButton
              variant="secondary"
              size="sm"
              disabled={offerBusy}
              onClick={() => setStartTarget(null)}
            >
              Cancel
            </BoldButton>
            <BoldButton
              variant="primary"
              size="sm"
              loading={offerBusy}
              onClick={() => void handleStartOffer()}
            >
              Start plan
            </BoldButton>
          </>
        }
      />

      <BoldDialog
        open={Boolean(stopTarget)}
        onClose={() => {
          if (!offerBusy) setStopTarget(null)
        }}
        title="Stop active offer?"
        description={
          stopTarget
            ? `Stop the running offer for ${stopTarget.name}? Billing will immediately revert to the regular selling price.`
            : undefined
        }
        footer={
          <>
            <BoldButton
              variant="secondary"
              size="sm"
              disabled={offerBusy}
              onClick={() => setStopTarget(null)}
            >
              Cancel
            </BoldButton>
            <BoldButton
              variant="danger"
              size="sm"
              loading={offerBusy}
              onClick={() => void handleStopOffer()}
            >
              Stop offer
            </BoldButton>
          </>
        }
      />
    </div>
  )
}

export default ExpiryPlanPage

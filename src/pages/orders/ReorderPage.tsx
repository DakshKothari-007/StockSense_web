import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  CheckCircle2,
  ClipboardList,
  HelpCircle,
  Minus,
  Plus,
  RefreshCw,
  ShoppingCart,
} from 'lucide-react'
import {
  BoldButton,
  BoldCard,
  BoldChip,
  BoldDialog,
  SkeletonTable,
  StatusBadge,
  useToast,
} from '../../components'
import { AiExplainDialog } from '../../components/AiExplainDialog'
import { ProductAvatar } from '../../components/ProductAvatar'
import { reorderService } from '../../services'
import { useDataRefresh } from '../../store/DataRefreshContext'
import { normalizeApiError } from '../../utils/apiError'
import { formatINR } from '../../utils/formatters'
import { fetchProductIconMap, type ProductIconMeta } from '../../utils/productIconLookup'

const MAX_ORDER_QTY = 10000

interface ReorderItem {
  product?: {
    id: number
    name: string
    sku: string
    category?: string
    icon_key?: string | null
    cost_price?: number
  }
  product_id?: number
  name?: string
  sku?: string
  category?: string
  current_stock: number
  suggested_quantity?: number
  suggested_units?: number
  on_order_units?: number
  priority: 'high' | 'medium' | 'low' | string
  reason?: string
  cost_price?: number
}

interface PlacedOrderBanner {
  order_id?: number
  order_no?: string
  total_items?: number
  total_units?: number
  total_estimated_cost?: number
}

function getReorderId(it: ReorderItem): number {
  return it.product?.id ?? it.product_id ?? 0
}
function getReorderName(it: ReorderItem): string {
  return it.product?.name ?? it.name ?? 'Product'
}
function getReorderSuggested(it: ReorderItem): number {
  return Math.min(MAX_ORDER_QTY, Math.max(0, it.suggested_quantity ?? it.suggested_units ?? 0))
}
function getReorderCost(it: ReorderItem): number {
  return it.product?.cost_price ?? it.cost_price ?? 0
}

export function ReorderPage() {
  const navigate = useNavigate()
  const { showToast } = useToast()
  const { dataVersion, markStale } = useDataRefresh()
  const hasLoadedRef = useRef(false)

  const [priority, setPriority] = useState<string>('all')
  const [allItems, setAllItems] = useState<ReorderItem[]>([])
  const [iconMap, setIconMap] = useState<Record<number, ProductIconMeta>>({})
  const [checkedMap, setCheckedMap] = useState<Record<number, boolean>>({})
  const [quantities, setQuantities] = useState<Record<number, number>>({})
  const [historyWarning, setHistoryWarning] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [placing, setPlacing] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [explainProductId, setExplainProductId] = useState<number | null>(null)

  const [summaryOpen, setSummaryOpen] = useState(false)
  const [singleOrderItem, setSingleOrderItem] = useState<ReorderItem | null>(null)
  const [lastPlacedOrder, setLastPlacedOrder] = useState<PlacedOrderBanner | null>(null)

  const loadRecommendations = useCallback(async (quiet?: unknown) => {
    if (quiet !== true) {
      setLoading(true)
    }
    setErrorMessage(null)
    try {
      const [res, icons] = await Promise.all([
        reorderService.listRecommendations({ limit: 100 }),
        fetchProductIconMap(),
      ])
      const d = res.data as { items?: ReorderItem[]; history_warning?: string | boolean } | undefined
      const list = d?.items ?? []
      setAllItems(list)
      setIconMap(icons)
      setHistoryWarning(typeof d?.history_warning === 'string' ? d.history_warning : null)

      const initialQty: Record<number, number> = {}
      const initialChecked: Record<number, boolean> = {}
      list.forEach((it) => {
        const pid = getReorderId(it)
        if (pid > 0) {
          const sug = getReorderSuggested(it)
          initialQty[pid] = sug
          initialChecked[pid] = sug > 0
        }
      })
      setQuantities(initialQty)
      setCheckedMap(initialChecked)
    } catch (err) {
      setErrorMessage(normalizeApiError(err, 'Failed to load reorder recommendations.').message)
    } finally {
      hasLoadedRef.current = true
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadRecommendations(hasLoadedRef.current)
  }, [loadRecommendations, dataVersion])

  const visibleItems = useMemo(() => {
    if (priority === 'all') return allItems
    return allItems.filter((it) => (it.priority || '').toLowerCase() === priority)
  }, [allItems, priority])

  const isSelected = useCallback(
    (it: ReorderItem) => {
      const pid = getReorderId(it)
      return Boolean(checkedMap[pid]) && (quantities[pid] ?? 0) > 0
    },
    [checkedMap, quantities]
  )

  const selectedItems = useMemo(() => allItems.filter(isSelected), [allItems, isSelected])
  const visibleSelectedCount = useMemo(
    () => visibleItems.filter(isSelected).length,
    [visibleItems, isSelected]
  )
  const hiddenSelectedCount = selectedItems.length - visibleSelectedCount
  const allVisibleSelected = visibleItems.length > 0 && visibleSelectedCount === visibleItems.length

  const totalSelectedCost = useMemo(
    () =>
      selectedItems.reduce((sum, it) => {
        const pid = getReorderId(it)
        return sum + getReorderCost(it) * (quantities[pid] ?? 0)
      }, 0),
    [selectedItems, quantities]
  )

  const handleToggleSelectAllVisible = () => {
    if (visibleItems.length === 0) return
    if (allVisibleSelected) {
      setCheckedMap((prev) => {
        const next = { ...prev }
        visibleItems.forEach((it) => {
          next[getReorderId(it)] = false
        })
        return next
      })
    } else {
      setCheckedMap((prev) => {
        const next = { ...prev }
        visibleItems.forEach((it) => {
          next[getReorderId(it)] = true
        })
        return next
      })
      setQuantities((prev) => {
        const next = { ...prev }
        visibleItems.forEach((it) => {
          const pid = getReorderId(it)
          if ((next[pid] ?? 0) <= 0) {
            next[pid] = Math.max(1, getReorderSuggested(it))
          }
        })
        return next
      })
    }
  }

  const handleToggleItem = (it: ReorderItem) => {
    const pid = getReorderId(it)
    const currentlyChecked = Boolean(checkedMap[pid]) && (quantities[pid] ?? 0) > 0
    if (currentlyChecked) {
      setCheckedMap((prev) => ({ ...prev, [pid]: false }))
    } else {
      setCheckedMap((prev) => ({ ...prev, [pid]: true }))
      if ((quantities[pid] ?? 0) <= 0) {
        setQuantities((prev) => ({ ...prev, [pid]: Math.max(1, getReorderSuggested(it)) }))
      }
    }
  }

  const handleStepQty = (pid: number, delta: number) => {
    setQuantities((prev) => {
      const nextQty = Math.min(MAX_ORDER_QTY, Math.max(0, (prev[pid] ?? 0) + delta))
      setCheckedMap((cPrev) => ({
        ...cPrev,
        [pid]: nextQty > 0 ? (delta > 0 ? true : Boolean(cPrev[pid])) : false,
      }))
      return { ...prev, [pid]: nextQty }
    })
  }

  const submitOrder = async (orderItems: ReorderItem[]) => {
    if (orderItems.length === 0 || placing) return
    setPlacing(true)
    try {
      const res = await reorderService.createOrder({
        items: orderItems.map((it) => {
          const pid = getReorderId(it)
          return {
            product_id: pid,
            quantity: quantities[pid],
          }
        }),
      })
      const d = res.data as PlacedOrderBanner | undefined
      setSummaryOpen(false)
      setSingleOrderItem(null)
      setLastPlacedOrder(d ?? null)
      markStale()
      showToast({
        type: 'success',
        title: 'Purchase order placed',
        message: d?.order_no ? `Order ${d.order_no}` : undefined,
      })
      await loadRecommendations(true)
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Order failed',
        message: normalizeApiError(err, 'Could not place purchase order.').message,
      })
    } finally {
      setPlacing(false)
    }
  }

  return (
    <div className="w-full min-w-0 space-y-5">
      <BoldCard className="flex min-w-0 flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="min-w-0">
          <h2 className="text-xl font-bold tracking-tight">Reorder Recommendations</h2>
          <p className="text-xs text-[var(--ss-muted)]">
            Choose items and adjust quantities before placing your purchase order.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <BoldButton
            size="sm"
            variant="secondary"
            leftIcon={<ClipboardList className="h-4 w-4" />}
            onClick={() => navigate('/orders')}
          >
            Purchase Orders
          </BoldButton>
          {visibleItems.length > 0 && (
            <BoldButton
              size="sm"
              variant="secondary"
              onClick={handleToggleSelectAllVisible}
            >
              {allVisibleSelected ? 'Clear all' : 'Select all'}
            </BoldButton>
          )}
          <BoldButton
            size="sm"
            disabled={selectedItems.length === 0}
            loading={placing}
            leftIcon={<ShoppingCart className="h-4 w-4" />}
            onClick={() => setSummaryOpen(true)}
          >
            Place Order ({selectedItems.length})
          </BoldButton>
        </div>
      </BoldCard>

      {lastPlacedOrder && (
        <BoldCard tone="yellow" className="flex min-w-0 flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5 text-[#0B1230]">
            <CheckCircle2 className="h-5 w-5 shrink-0" />
            <div className="min-w-0">
              <div className="text-sm font-bold">
                Order {lastPlacedOrder.order_no || 'placed'} created
              </div>
              <div className="text-xs text-[#0B1230]/80">
                {lastPlacedOrder.total_items ?? 0} items · {lastPlacedOrder.total_units ?? 0} units
                {lastPlacedOrder.total_estimated_cost != null
                  ? ` · Est. ${formatINR(lastPlacedOrder.total_estimated_cost)}`
                  : ''}
              </div>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {lastPlacedOrder.order_id && (
              <BoldButton
                size="sm"
                variant="primary"
                onClick={() => navigate(`/orders/${lastPlacedOrder.order_id}`)}
              >
                View Order
              </BoldButton>
            )}
            <BoldButton
              size="sm"
              variant="secondary"
              onClick={() => setLastPlacedOrder(null)}
            >
              Dismiss
            </BoldButton>
          </div>
        </BoldCard>
      )}

      {historyWarning && (
        <div className="rounded-xl border-2 border-[var(--ss-border)] bg-[#FFD6A5] px-4 py-2.5 text-xs font-semibold text-[#0B1230]">
          {historyWarning}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          {['all', 'high', 'medium', 'low'].map((p) => (
            <BoldChip
              key={p}
              label={p === 'all' ? 'ALL PRIORITIES' : p.toUpperCase()}
              selected={priority === p}
              onClick={() => setPriority(p)}
            />
          ))}
        </div>
        {hiddenSelectedCount > 0 && (
          <span className="text-xs font-semibold text-[var(--ss-blue)]">
            {hiddenSelectedCount} selected {hiddenSelectedCount === 1 ? 'item' : 'items'} hidden by filter (included in order)
          </span>
        )}
      </div>

      {loading ? (
        <SkeletonTable rows={5} />
      ) : errorMessage ? (
        <BoldCard className="space-y-3 text-center">
          <p className="text-sm font-semibold text-[#E5484D]">{errorMessage}</p>
          <BoldButton size="sm" leftIcon={<RefreshCw className="h-4 w-4" />} onClick={loadRecommendations}>
            Retry
          </BoldButton>
        </BoldCard>
      ) : visibleItems.length === 0 ? (
        <BoldCard className="py-10 text-center text-sm text-[var(--ss-muted)]">
          {allItems.length === 0
            ? 'All stocked up! No reorder recommendations right now.'
            : 'No reorder recommendations match this priority filter.'}
        </BoldCard>
      ) : (
        <div className="space-y-3 pb-1">
          {visibleItems.map((item) => {
            const pid = getReorderId(item)
            const name = getReorderName(item)
            const qty = quantities[pid] ?? 0
            const checked = isSelected(item)
            const iconKey = item.product?.icon_key ?? iconMap[pid]?.icon_key
            const cat = item.product?.category ?? item.category ?? iconMap[pid]?.category
            return (
              <BoldCard
                key={pid}
                className={`flex min-w-0 flex-col justify-between gap-3 transition-opacity sm:flex-row sm:items-center ${
                  checked ? '' : 'opacity-60'
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
                  <label className="flex min-h-11 min-w-9 shrink-0 cursor-pointer items-center justify-center">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => handleToggleItem(item)}
                      aria-label={`Include ${name} in order`}
                      className="h-5 w-5 cursor-pointer accent-[#2B59FF]"
                    />
                  </label>
                  <ProductAvatar name={name} category={cat} iconKey={iconKey} size="md" />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate font-bold">{name}</span>
                      <StatusBadge
                        label={item.priority}
                        tone={
                          item.priority === 'high'
                            ? 'out_of_stock'
                            : item.priority === 'medium'
                              ? 'low_stock'
                              : 'info'
                        }
                      />
                    </div>
                    <div className="text-xs text-[var(--ss-muted)]">
                      Stock: {item.current_stock} · On order: {item.on_order_units ?? 0} · Cost:{' '}
                      {formatINR(getReorderCost(item))}
                    </div>
                    {item.reason && (
                      <div className="text-xs text-[var(--ss-muted)]">{item.reason}</div>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
                  <div className="flex flex-wrap items-center gap-2">
                    <BoldButton
                      size="sm"
                      variant="secondary"
                      leftIcon={<HelpCircle className="h-3.5 w-3.5" />}
                      onClick={() => setExplainProductId(pid)}
                    >
                      Why?
                    </BoldButton>
                    <BoldButton
                      size="sm"
                      variant="secondary"
                      disabled={qty <= 0 || placing}
                      onClick={() => setSingleOrderItem(item)}
                    >
                      Order only this
                    </BoldButton>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      disabled={qty <= 0}
                      onClick={() => handleStepQty(pid, -1)}
                      aria-label={`Decrease quantity for ${name}`}
                      className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border-2 border-[var(--ss-border)] bg-[var(--ss-raised)] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="min-w-8 text-center text-sm font-bold">{qty}</span>
                    <button
                      type="button"
                      disabled={qty >= MAX_ORDER_QTY}
                      onClick={() => handleStepQty(pid, 1)}
                      aria-label={`Increase quantity for ${name}`}
                      className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border-2 border-[var(--ss-border)] bg-[#FFC93C] text-[#0B1230] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </BoldCard>
            )
          })}
        </div>
      )}

      {/* Multi-item Order Summary Dialog */}
      <BoldDialog
        open={summaryOpen}
        onClose={() => setSummaryOpen(false)}
        title={`Confirm Purchase Order (${selectedItems.length} ${selectedItems.length === 1 ? 'item' : 'items'})`}
        description="Review the selected items and estimated cost before placing the order."
        maxWidthClass="max-w-lg"
        footer={
          <>
            <BoldButton variant="secondary" size="sm" onClick={() => setSummaryOpen(false)}>
              Cancel
            </BoldButton>
            <BoldButton
              variant="primary"
              size="sm"
              loading={placing}
              onClick={() => submitOrder(selectedItems)}
            >
              Confirm Order
            </BoldButton>
          </>
        }
      >
        <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
          {selectedItems.map((it) => {
            const pid = getReorderId(it)
            const qty = quantities[pid] ?? 0
            const lineCost = getReorderCost(it) * qty
            return (
              <div
                key={pid}
                className="flex items-center justify-between gap-3 rounded-xl border-2 border-[var(--ss-border)] bg-[var(--ss-raised)] px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="truncate font-bold">{getReorderName(it)}</div>
                  <div className="text-[var(--ss-muted)]">
                    {qty} units × {formatINR(getReorderCost(it))}
                  </div>
                </div>
                <div className="shrink-0 font-bold">{formatINR(lineCost)}</div>
              </div>
            )
          })}
        </div>
        <div className="mt-3 flex items-center justify-between border-t-2 border-[var(--ss-border)] pt-3 text-sm font-bold">
          <span>Estimated Total</span>
          <span>{formatINR(totalSelectedCost)}</span>
        </div>
      </BoldDialog>

      {/* Single-item Order Confirm Dialog */}
      <BoldDialog
        open={singleOrderItem != null}
        onClose={() => setSingleOrderItem(null)}
        title="Place single-item order?"
        description={
          singleOrderItem
            ? `Order ${quantities[getReorderId(singleOrderItem)] ?? 0} units of ${getReorderName(singleOrderItem)} (Est. ${formatINR(
                getReorderCost(singleOrderItem) * (quantities[getReorderId(singleOrderItem)] ?? 0)
              )}).`
            : ''
        }
        footer={
          <>
            <BoldButton variant="secondary" size="sm" onClick={() => setSingleOrderItem(null)}>
              Cancel
            </BoldButton>
            <BoldButton
              variant="primary"
              size="sm"
              loading={placing}
              onClick={() => singleOrderItem && submitOrder([singleOrderItem])}
            >
              Place Order
            </BoldButton>
          </>
        }
      />

      <AiExplainDialog
        open={explainProductId != null}
        type="reorder"
        productId={explainProductId}
        onClose={() => setExplainProductId(null)}
      />
    </div>
  )
}

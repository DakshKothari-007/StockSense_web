import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ClipboardList, HelpCircle, Minus, Plus, RefreshCw, ShoppingCart } from 'lucide-react'
import { BoldButton, BoldCard, BoldChip, SkeletonTable, StatusBadge, useToast } from '../../components'
import { AiExplainDialog } from '../../components/AiExplainDialog'
import { ProductAvatar } from '../../components/ProductAvatar'
import { reorderService } from '../../services'
import { normalizeApiError } from '../../utils/apiError'
import { formatINR } from '../../utils/formatters'
import { fetchProductIconMap, type ProductIconMeta } from '../../utils/productIconLookup'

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
  cost_price?: number
}

function getReorderId(it: ReorderItem): number {
  return it.product?.id ?? it.product_id ?? 0
}
function getReorderName(it: ReorderItem): string {
  return it.product?.name ?? it.name ?? 'Product'
}
function getReorderSuggested(it: ReorderItem): number {
  return it.suggested_quantity ?? it.suggested_units ?? 0
}
function getReorderCost(it: ReorderItem): number {
  return it.product?.cost_price ?? it.cost_price ?? 0
}

export function ReorderPage() {
  const navigate = useNavigate()
  const { showToast } = useToast()

  const [priority, setPriority] = useState<string>('all')
  const [items, setItems] = useState<ReorderItem[]>([])
  const [iconMap, setIconMap] = useState<Record<number, ProductIconMeta>>({})
  const [quantities, setQuantities] = useState<Record<number, number>>({})
  const [historyWarning, setHistoryWarning] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [placing, setPlacing] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [explainProductId, setExplainProductId] = useState<number | null>(null)

  const loadRecommendations = useCallback(async () => {
    setLoading(true)
    setErrorMessage(null)
    try {
      const [res, icons] = await Promise.all([
        reorderService.listRecommendations({
          priority: priority === 'all' ? undefined : priority,
          limit: 50,
        }),
        fetchProductIconMap(),
      ])
      const d = res.data as { items?: ReorderItem[]; history_warning?: string | boolean } | undefined
      const list = d?.items ?? []
      setItems(list)
      setIconMap(icons)
      setHistoryWarning(typeof d?.history_warning === 'string' ? d.history_warning : null)
      const initialQty: Record<number, number> = {}
      list.forEach((it) => {
        const pid = getReorderId(it)
        if (pid > 0) initialQty[pid] = getReorderSuggested(it)
      })
      setQuantities(initialQty)
    } catch (err) {
      setErrorMessage(normalizeApiError(err, 'Failed to load reorder recommendations.').message)
    } finally {
      setLoading(false)
    }
  }, [priority])

  useEffect(() => {
    loadRecommendations()
  }, [loadRecommendations])

  const selectedItems = items.filter((it) => (quantities[getReorderId(it)] ?? 0) > 0)

  const handlePlaceOrder = async () => {
    if (selectedItems.length === 0 || placing) return
    setPlacing(true)
    try {
      const res = await reorderService.createOrder({
        items: selectedItems.map((it) => {
          const pid = getReorderId(it)
          return {
            product_id: pid,
            quantity: quantities[pid],
          }
        }),
      })
      const d = res.data as { order_no?: string; id?: number } | undefined
      showToast({
        type: 'success',
        title: 'Purchase order placed',
        message: d?.order_no ? `Order ${d.order_no}` : undefined,
      })
      navigate('/orders')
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
    <div className="space-y-5">
      <BoldCard className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-bold tracking-tight">Reorder Recommendations</h2>
          <p className="text-xs text-[var(--ss-muted)]">
            Adjust quantities and place a purchase order for low-stock products.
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
          <BoldButton
            size="sm"
            disabled={selectedItems.length === 0}
            loading={placing}
            leftIcon={<ShoppingCart className="h-4 w-4" />}
            onClick={handlePlaceOrder}
          >
            Place Order ({selectedItems.length})
          </BoldButton>
        </div>
      </BoldCard>

      {historyWarning && (
        <div className="rounded-xl border-2 border-[var(--ss-border)] bg-[#FFD6A5] px-4 py-2.5 text-xs font-semibold text-[#0B1230]">
          {historyWarning}
        </div>
      )}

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

      {loading ? (
        <SkeletonTable rows={5} />
      ) : errorMessage ? (
        <BoldCard className="space-y-3 text-center">
          <p className="text-sm font-semibold text-[#E5484D]">{errorMessage}</p>
          <BoldButton size="sm" leftIcon={<RefreshCw className="h-4 w-4" />} onClick={loadRecommendations}>
            Retry
          </BoldButton>
        </BoldCard>
      ) : items.length === 0 ? (
        <BoldCard className="py-10 text-center text-sm text-[var(--ss-muted)]">
          All stocked up! No reorder recommendations right now.
        </BoldCard>
      ) : (
        <div className="space-y-3 pb-1 pr-1">
          {items.map((item) => {
            const pid = getReorderId(item)
            const name = getReorderName(item)
            const qty = quantities[pid] ?? 0
            const iconKey = item.product?.icon_key ?? iconMap[pid]?.icon_key
            const cat = item.product?.category ?? item.category ?? iconMap[pid]?.category
            return (
              <BoldCard key={pid} className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div className="flex min-w-0 items-center gap-3">
                  <ProductAvatar name={name} category={cat} iconKey={iconKey} size="md" />
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold">{name}</span>
                      <StatusBadge
                        label={item.priority}
                        tone={item.priority === 'high' ? 'out_of_stock' : item.priority === 'medium' ? 'low_stock' : 'info'}
                      />
                    </div>
                    <div className="text-xs text-[var(--ss-muted)]">
                      Stock: {item.current_stock} · On order: {item.on_order_units ?? 0} · Cost:{' '}
                      {formatINR(getReorderCost(item))}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <BoldButton
                    size="sm"
                    variant="secondary"
                    leftIcon={<HelpCircle className="h-3.5 w-3.5" />}
                    onClick={() => setExplainProductId(pid)}
                  >
                    Why?
                  </BoldButton>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setQuantities((prev) => ({
                          ...prev,
                          [pid]: Math.max(0, (prev[pid] ?? 0) - 1),
                        }))
                      }
                      className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border-2 border-[var(--ss-border)] bg-[var(--ss-raised)]"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="min-w-8 text-center text-sm font-bold">{qty}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setQuantities((prev) => ({
                          ...prev,
                          [pid]: (prev[pid] ?? 0) + 1,
                        }))
                      }
                      className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border-2 border-[var(--ss-border)] bg-[#FFC93C] text-[#0B1230]"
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

      <AiExplainDialog
        open={explainProductId != null}
        type="reorder"
        productId={explainProductId}
        onClose={() => setExplainProductId(null)}
      />
    </div>
  )
}

import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ClipboardList, HelpCircle, Minus, Plus, RefreshCw, ShoppingCart } from 'lucide-react'
import { BoldButton, BoldCard, BoldChip, SkeletonTable, StatusBadge, useToast } from '../../components'
import { AiExplainDialog } from '../../components/AiExplainDialog'
import { reorderService } from '../../services'
import { normalizeApiError } from '../../utils/apiError'
import { formatINR } from '../../utils/formatters'

interface ReorderItem {
  product_id: number
  name: string
  sku: string
  category: string
  current_stock: number
  suggested_units: number
  on_order_units?: number
  priority: 'high' | 'medium' | 'low' | string
  cost_price?: number
}

export function ReorderPage() {
  const navigate = useNavigate()
  const { showToast } = useToast()

  const [priority, setPriority] = useState<string>('all')
  const [items, setItems] = useState<ReorderItem[]>([])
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
      const res = await reorderService.listRecommendations({
        priority: priority === 'all' ? undefined : priority,
        limit: 50,
      })
      const d = res.data as { items?: ReorderItem[]; history_warning?: string | boolean } | undefined
      const list = d?.items ?? []
      setItems(list)
      setHistoryWarning(typeof d?.history_warning === 'string' ? d.history_warning : null)
      const initialQty: Record<number, number> = {}
      list.forEach((it) => {
        initialQty[it.product_id] = it.suggested_units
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

  const selectedItems = items.filter((it) => (quantities[it.product_id] ?? 0) > 0)

  const handlePlaceOrder = async () => {
    if (selectedItems.length === 0 || placing) return
    setPlacing(true)
    try {
      const res = await reorderService.createOrder({
        items: selectedItems.map((it) => ({
          product_id: it.product_id,
          quantity: quantities[it.product_id],
        })),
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
        <div className="space-y-3">
          {items.map((item) => {
            const qty = quantities[item.product_id] ?? 0
            return (
              <BoldCard key={item.product_id} className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold">{item.name}</span>
                    <StatusBadge
                      label={item.priority}
                      tone={item.priority === 'high' ? 'out_of_stock' : item.priority === 'medium' ? 'low_stock' : 'info'}
                    />
                  </div>
                  <div className="text-xs text-[var(--ss-muted)]">
                    Stock: {item.current_stock} · On order: {item.on_order_units ?? 0} · Cost:{' '}
                    {formatINR(item.cost_price ?? 0)}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <BoldButton
                    size="sm"
                    variant="secondary"
                    leftIcon={<HelpCircle className="h-3.5 w-3.5" />}
                    onClick={() => setExplainProductId(item.product_id)}
                  >
                    Why?
                  </BoldButton>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setQuantities((prev) => ({
                          ...prev,
                          [item.product_id]: Math.max(0, (prev[item.product_id] ?? 0) - 1),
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
                          [item.product_id]: (prev[item.product_id] ?? 0) + 1,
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

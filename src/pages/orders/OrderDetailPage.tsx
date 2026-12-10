import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, Trash2, XCircle } from 'lucide-react'
import { BoldButton, BoldCard, BoldDialog, SkeletonCard, StatusBadge, useToast } from '../../components'
import { reorderService } from '../../services'
import { useAuth } from '../../store/AuthContext'
import { useDataRefresh } from '../../store/DataRefreshContext'
import { normalizeApiError } from '../../utils/apiError'
import { formatDateTime, formatINR } from '../../utils/formatters'
import type { PurchaseOrder } from './PurchaseOrdersPage'

interface OrderDetail extends PurchaseOrder {
  items?: {
    product_id: number
    name?: string
    sku?: string
    quantity: number
    cost_price?: number
    line_estimated_cost?: number
  }[]
}

export function OrderDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { showToast } = useToast()
  const { isStaff } = useAuth()
  const { dataVersion, markStale } = useDataRefresh()
  const hasLoadedRef = useRef(false)

  const [order, setOrder] = useState<OrderDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [actionBusy, setActionBusy] = useState(false)
  const [confirmAction, setConfirmAction] = useState<'receive' | 'cancel' | 'delete' | null>(null)
  const [itemDates, setItemDates] = useState<Record<number, { mfg_date: string; expiry_date: string }>>({})

  const loadOrder = useCallback(async (quiet = false) => {
    if (!quiet) {
      setLoading(true)
    }
    try {
      const res = await reorderService.listOrders({ limit: 100 })
      const d = res.data as { orders?: OrderDetail[] } | undefined
      const found = (d?.orders ?? []).find((o) => String(o.id) === String(id) || o.order_no === id)
      setOrder(found ?? null)
    } catch {
      setOrder(null)
    } finally {
      hasLoadedRef.current = true
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    loadOrder(hasLoadedRef.current)
  }, [loadOrder, dataVersion])

  const executeAction = async () => {
    if (!order || !confirmAction) return
    setActionBusy(true)
    try {
      if (confirmAction === 'receive') {
        const dateItems = (order.items ?? [])
          .map((it) => {
            const d = itemDates[it.product_id]
            const mfg = d?.mfg_date?.trim() || null
            const exp = d?.expiry_date?.trim() || null
            if (!mfg && !exp) return null
            return { product_id: it.product_id, mfg_date: mfg, expiry_date: exp }
          })
          .filter((x): x is { product_id: number; mfg_date: string | null; expiry_date: string | null } => x !== null)
        await reorderService.receiveOrder({
          order_id: order.id,
          ...(dateItems.length > 0 ? { items: dateItems } : {}),
        })
        markStale()
        window.dispatchEvent(new Event('stocksense:notifications-updated'))
        showToast({ type: 'success', title: 'Order received', message: 'Product stock updated.' })
        await loadOrder(true)
      } else if (confirmAction === 'cancel') {
        await reorderService.cancelOrder({ order_id: order.id })
        markStale()
        window.dispatchEvent(new Event('stocksense:notifications-updated'))
        showToast({ type: 'info', title: 'Order cancelled', message: order.order_no })
        await loadOrder(true)
      } else if (confirmAction === 'delete') {
        await reorderService.deleteOrder({ order_id: order.id })
        markStale()
        window.dispatchEvent(new Event('stocksense:notifications-updated'))
        showToast({ type: 'success', title: 'Order deleted', message: order.order_no })
        navigate('/orders', { replace: true })
      }
      setConfirmAction(null)
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Action failed',
        message: normalizeApiError(err, 'Could not update purchase order.').message,
      })
    } finally {
      setActionBusy(false)
    }
  }

  if (loading) return <SkeletonCard />

  if (!order) {
    return (
      <BoldCard className="mx-auto max-w-md space-y-3 text-center">
        <p className="text-sm text-[var(--ss-muted)]">Purchase order not found.</p>
        <BoldButton size="sm" onClick={() => navigate('/orders')}>
          Back to Orders
        </BoldButton>
      </BoldCard>
    )
  }

  const isPlaced = order.status === 'placed'
  const canDelete = order.status !== 'received' && !order.received_at

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <BoldButton
          size="sm"
          variant="secondary"
          leftIcon={<ArrowLeft className="h-4 w-4" />}
          onClick={() => navigate('/orders')}
        >
          Purchase Orders
        </BoldButton>

        <div className="flex flex-wrap gap-2">
          {isPlaced && (
            <>
              <BoldButton
                size="sm"
                variant="primary"
                leftIcon={<CheckCircle2 className="h-4 w-4" />}
                onClick={() => setConfirmAction('receive')}
              >
                {isStaff ? 'Mark received' : 'Receive Order'}
              </BoldButton>
              {!isStaff && (
                <BoldButton
                  size="sm"
                  variant="secondary"
                  leftIcon={<XCircle className="h-4 w-4" />}
                  onClick={() => setConfirmAction('cancel')}
                >
                  Cancel
                </BoldButton>
              )}
            </>
          )}
          {!isStaff && canDelete && (
            <BoldButton
              size="sm"
              variant="danger"
              leftIcon={<Trash2 className="h-4 w-4" />}
              onClick={() => setConfirmAction('delete')}
            >
              Delete
            </BoldButton>
          )}
        </div>
      </div>

      <BoldCard className="space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-mono text-xl font-bold">{order.order_no}</h2>
            <p className="text-xs text-[var(--ss-muted)]">
              Created {formatDateTime(order.created_at)}
              {order.received_at ? ` · Received ${formatDateTime(order.received_at)}` : ''}
            </p>
          </div>
          <StatusBadge
            label={order.status}
            tone={order.status === 'received' ? 'received' : order.status === 'cancelled' ? 'cancelled' : 'placed'}
          />
        </div>

        <div className="divide-y divide-[var(--ss-border)]/15">
          {(order.items ?? []).map((item, idx) => {
            const dates = itemDates[item.product_id] ?? { mfg_date: '', expiry_date: '' }
            return (
              <div key={idx} className="space-y-2 py-2.5 text-sm">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-bold">{item.name || `Product #${item.product_id}`}</div>
                    <div className="text-xs text-[var(--ss-muted)]">
                      {isStaff
                        ? `${item.quantity} units`
                        : `${item.quantity} units × ${formatINR(item.cost_price ?? 0)}`}
                    </div>
                  </div>
                  {!isStaff && (
                    <div className="font-bold">{formatINR(item.line_estimated_cost ?? 0)}</div>
                  )}
                </div>
                {isPlaced && (
                  <div className="grid gap-2 sm:grid-cols-2">
                    <label className="flex flex-col gap-1 text-[11px] font-semibold text-[var(--ss-muted)]">
                      <span>Mfg date (optional)</span>
                      <input
                        type="date"
                        value={dates.mfg_date}
                        onChange={(e) =>
                          setItemDates((prev) => ({
                            ...prev,
                            [item.product_id]: { ...dates, mfg_date: e.target.value },
                          }))
                        }
                        className="rounded-lg border border-[var(--ss-border)] bg-[var(--ss-card)] px-2.5 py-1 text-xs font-semibold text-[var(--ss-ink)]"
                      />
                    </label>
                    <label className="flex flex-col gap-1 text-[11px] font-semibold text-[var(--ss-muted)]">
                      <span>Expiry date (optional)</span>
                      <input
                        type="date"
                        value={dates.expiry_date}
                        onChange={(e) =>
                          setItemDates((prev) => ({
                            ...prev,
                            [item.product_id]: { ...dates, expiry_date: e.target.value },
                          }))
                        }
                        className="rounded-lg border border-[var(--ss-border)] bg-[var(--ss-card)] px-2.5 py-1 text-xs font-semibold text-[var(--ss-ink)]"
                      />
                    </label>
                  </div>
                )}
              </div>
            )
          })}
        </div>

        {!isStaff && (
          <div className="flex items-center justify-between border-t-2 border-[var(--ss-border)] pt-3 text-base font-bold">
            <span>Estimated Total</span>
            <span>{formatINR(order.total_estimated_cost)}</span>
          </div>
        )}
      </BoldCard>

      <BoldDialog
        open={confirmAction != null}
        onClose={() => setConfirmAction(null)}
        title={
          confirmAction === 'receive'
            ? 'Receive Purchase Order?'
            : confirmAction === 'cancel'
              ? 'Cancel Purchase Order?'
              : 'Delete Purchase Order?'
        }
        description={
          confirmAction === 'receive'
            ? 'Receiving will add all ordered quantities into your live product stock.'
            : confirmAction === 'cancel'
              ? 'This marks the order as cancelled.'
              : 'This permanently deletes the unreceived order.'
        }
        footer={
          <>
            <BoldButton variant="secondary" size="sm" onClick={() => setConfirmAction(null)}>
              Back
            </BoldButton>
            <BoldButton
              variant={confirmAction === 'delete' ? 'danger' : 'primary'}
              size="sm"
              loading={actionBusy}
              onClick={executeAction}
            >
              Confirm
            </BoldButton>
          </>
        }
      />
    </div>
  )
}

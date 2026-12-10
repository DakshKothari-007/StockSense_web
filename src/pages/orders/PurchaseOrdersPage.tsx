import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CheckCircle2, ClipboardList, Plus, RefreshCw } from 'lucide-react'
import {
  BoldButton,
  BoldCard,
  BoldChip,
  BoldDialog,
  BoldTable,
  EmptyState,
  PageHeader,
  StatusBadge,
  useToast,
  type TableColumn,
} from '../../components'
import { reorderService } from '../../services'
import { useAuth } from '../../store/AuthContext'
import { useDataRefresh } from '../../store/DataRefreshContext'
import { normalizeApiError } from '../../utils/apiError'
import { formatDateTime, formatINR } from '../../utils/formatters'

export interface PurchaseOrder {
  id: number
  order_no: string
  status: 'placed' | 'received' | 'cancelled' | string
  total_estimated_cost?: number
  total_items: number
  total_units: number
  created_at: string
  received_at?: string | null
}

export function PurchaseOrdersPage() {
  const navigate = useNavigate()
  const { isStaff } = useAuth()
  const { showToast } = useToast()
  const { dataVersion, markStale } = useDataRefresh()
  const hasLoadedRef = useRef(false)
  const [statusFilter, setStatusFilter] = useState<'all' | 'placed' | 'received' | 'cancelled'>(
    isStaff ? 'placed' : 'all'
  )
  const [orders, setOrders] = useState<PurchaseOrder[]>([])
  const [loading, setLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [confirmOrder, setConfirmOrder] = useState<PurchaseOrder | null>(null)
  const [receiving, setReceiving] = useState(false)
  const [receiveWarnings, setReceiveWarnings] = useState<{ product_id: number; name: string; message: string }[]>([])

  const loadOrders = useCallback(async (quiet?: unknown) => {
    if (quiet !== true) {
      setLoading(true)
    }
    setErrorMessage(null)
    try {
      const res = await reorderService.listOrders({
        status: statusFilter === 'all' ? undefined : statusFilter,
        limit: 30,
      })
      const d = res.data as { orders?: PurchaseOrder[] } | undefined
      setOrders(d?.orders ?? [])
    } catch (err) {
      setErrorMessage(normalizeApiError(err, 'Failed to load purchase orders.').message)
    } finally {
      hasLoadedRef.current = true
      setLoading(false)
    }
  }, [statusFilter])

  useEffect(() => {
    loadOrders(hasLoadedRef.current)
  }, [loadOrders, dataVersion])

  const handleMarkReceived = async () => {
    if (!confirmOrder) return
    setReceiving(true)
    try {
      const res = await reorderService.receiveOrder({ order_id: confirmOrder.id })
      const warnings = (res.data as { warnings?: { product_id: number; name: string; message: string }[] } | undefined)?.warnings ?? []
      markStale()
      window.dispatchEvent(new Event('stocksense:notifications-updated'))
      showToast({
        type: 'success',
        title: 'Stock received',
        message: `${confirmOrder.order_no} marked as received and inventory updated.`,
      })
      setConfirmOrder(null)
      if (warnings.length > 0) {
        setReceiveWarnings(warnings)
      }
      await loadOrders(true)
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Receive failed',
        message: normalizeApiError(err, 'Unable to receive order.').message,
      })
    } finally {
      setReceiving(false)
    }
  }

  const columns: TableColumn<PurchaseOrder>[] = [
    { key: 'order_no', header: 'Order No', render: (o) => <span className="font-mono font-bold">{o.order_no}</span> },
    { key: 'items', header: 'Items / Units', render: (o) => `${o.total_items} items · ${o.total_units} units` },
    ...(!isStaff
      ? [
          {
            key: 'cost',
            header: 'Est. Cost',
            align: 'right' as const,
            render: (o: PurchaseOrder) =>
              o.total_estimated_cost != null ? formatINR(o.total_estimated_cost) : '—',
          },
        ]
      : []),
    {
      key: 'status',
      header: 'Status',
      align: 'center',
      render: (o) => (
        <StatusBadge
          label={o.status}
          tone={o.status === 'received' ? 'received' : o.status === 'cancelled' ? 'cancelled' : 'placed'}
        />
      ),
    },
    { key: 'created_at', header: 'Created', render: (o) => formatDateTime(o.created_at) },
    ...(isStaff
      ? [
          {
            key: 'action',
            header: 'Action',
            align: 'right' as const,
            render: (o: PurchaseOrder) =>
              o.status === 'placed' ? (
                <BoldButton
                  size="sm"
                  variant="primary"
                  leftIcon={<CheckCircle2 className="h-4 w-4" />}
                  onClick={(e) => {
                    e.stopPropagation()
                    setConfirmOrder(o)
                  }}
                >
                  Mark received
                </BoldButton>
              ) : (
                <span className="text-xs text-[var(--ss-muted)]">—</span>
              ),
          },
        ]
      : []),
  ]

  const filterChips: ('all' | 'placed' | 'received' | 'cancelled')[] = isStaff
    ? ['placed', 'received']
    : ['all', 'placed', 'received', 'cancelled']

  return (
    <div className="space-y-5">
      <PageHeader
        title={isStaff ? 'Receive Stock' : 'Purchase Orders'}
        subtitle={
          isStaff
            ? 'Review open purchase orders and mark deliveries as received.'
            : 'Track, receive, or cancel supplier purchase orders.'
        }
        actions={
          !isStaff ? (
            <BoldButton
              size="sm"
              leftIcon={<Plus className="h-4 w-4" />}
              onClick={() => navigate('/insights/reorder')}
            >
              New Reorder
            </BoldButton>
          ) : undefined
        }
      />

      <div className="flex flex-wrap gap-2">
        {filterChips.map((st) => (
          <BoldChip
            key={st}
            label={st.toUpperCase()}
            selected={statusFilter === st}
            onClick={() => setStatusFilter(st)}
          />
        ))}
      </div>

      {errorMessage ? (
        <BoldCard className="space-y-3 text-center">
          <p className="text-sm font-semibold text-[#E5484D]">{errorMessage}</p>
          <BoldButton size="sm" leftIcon={<RefreshCw className="h-4 w-4" />} onClick={loadOrders}>
            Retry
          </BoldButton>
        </BoldCard>
      ) : !loading && orders.length === 0 ? (
        <EmptyState
          icon={<ClipboardList className="h-6 w-6" />}
          title={isStaff ? 'No open purchase orders' : 'No purchase orders'}
          description={
            isStaff
              ? 'There are no open purchase orders to receive right now.'
              : 'Create a reorder from low-stock recommendations to track incoming stock.'
          }
          action={
            !isStaff ? (
              <BoldButton size="sm" leftIcon={<Plus className="h-4 w-4" />} onClick={() => navigate('/insights/reorder')}>
                View Reorder List
              </BoldButton>
            ) : undefined
          }
        />
      ) : (
        <BoldTable
          columns={columns}
          data={orders}
          keyExtractor={(o) => o.id}
          loading={loading}
          emptyMessage="No purchase orders found."
          onRowClick={(o) => navigate(`/orders/${o.id}`)}
        />
      )}

      <BoldDialog
        open={confirmOrder != null}
        onClose={() => setConfirmOrder(null)}
        title="Mark order as received?"
        description={
          confirmOrder
            ? `Receiving ${confirmOrder.order_no} (${confirmOrder.total_units} units) will add all ordered quantities to live inventory stock.`
            : ''
        }
        footer={
          <>
            <BoldButton variant="secondary" size="sm" onClick={() => setConfirmOrder(null)}>
              Cancel
            </BoldButton>
            <BoldButton variant="primary" size="sm" loading={receiving} onClick={handleMarkReceived}>
              Mark received
            </BoldButton>
          </>
        }
      />
      <BoldDialog
        open={receiveWarnings.length > 0}
        onClose={() => setReceiveWarnings([])}
        title="Expiry warnings"
        description="Some items still have expired dates from previous stock:"
        footer={
          <BoldButton size="sm" onClick={() => setReceiveWarnings([])}>
            OK
          </BoldButton>
        }
      >
        <ul className="space-y-1.5 text-sm">
          {receiveWarnings.map((w, idx) => (
            <li key={`${w.product_id}-${idx}`} className="font-semibold text-[#E5484D]">
              {w.name}: {w.message}
            </li>
          ))}
        </ul>
      </BoldDialog>
    </div>
  )
}

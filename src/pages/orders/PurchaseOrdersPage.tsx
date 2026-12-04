import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ClipboardList, Plus, RefreshCw } from 'lucide-react'
import { BoldButton, BoldCard, BoldChip, BoldTable, EmptyState, PageHeader, StatusBadge, type TableColumn } from '../../components'
import { reorderService } from '../../services'
import { normalizeApiError } from '../../utils/apiError'
import { formatDateTime, formatINR } from '../../utils/formatters'

export interface PurchaseOrder {
  id: number
  order_no: string
  status: 'placed' | 'received' | 'cancelled' | string
  total_estimated_cost: number
  total_items: number
  total_units: number
  created_at: string
  received_at?: string | null
}

export function PurchaseOrdersPage() {
  const navigate = useNavigate()
  const [statusFilter, setStatusFilter] = useState<'all' | 'placed' | 'received' | 'cancelled'>('all')
  const [orders, setOrders] = useState<PurchaseOrder[]>([])
  const [loading, setLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const loadOrders = useCallback(async () => {
    setLoading(true)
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
      setLoading(false)
    }
  }, [statusFilter])

  useEffect(() => {
    loadOrders()
  }, [loadOrders])

  const columns: TableColumn<PurchaseOrder>[] = [
    { key: 'order_no', header: 'Order No', render: (o) => <span className="font-mono font-bold">{o.order_no}</span> },
    { key: 'items', header: 'Items / Units', render: (o) => `${o.total_items} items · ${o.total_units} units` },
    { key: 'cost', header: 'Est. Cost', align: 'right', render: (o) => formatINR(o.total_estimated_cost) },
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
  ]

  return (
    <div className="space-y-5">
      <PageHeader
        title="Purchase Orders"
        subtitle="Track, receive, or cancel supplier purchase orders."
        actions={
          <BoldButton
            size="sm"
            leftIcon={<Plus className="h-4 w-4" />}
            onClick={() => navigate('/insights/reorder')}
          >
            New Reorder
          </BoldButton>
        }
      />

      <div className="flex flex-wrap gap-2">
        {(['all', 'placed', 'received', 'cancelled'] as const).map((st) => (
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
          title="No purchase orders"
          description="Create a reorder from low-stock recommendations to track incoming stock."
          action={
            <BoldButton size="sm" leftIcon={<Plus className="h-4 w-4" />} onClick={() => navigate('/insights/reorder')}>
              View Reorder List
            </BoldButton>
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
    </div>
  )
}

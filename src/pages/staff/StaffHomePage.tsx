import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowRight,
  Check,
  ClipboardList,
  Package,
  PlusCircle,
  Receipt,
  RefreshCw,
  Send,
} from 'lucide-react'
import {
  BoldButton,
  BoldCard,
  BoldDialog,
  BoldInput,
  EmptyState,
  SkeletonCard,
  StatCard,
  StatusBadge,
  useToast,
} from '../../components'
import { ProductAvatar } from '../../components/ProductAvatar'
import { staffService } from '../../services'
import type { StaffHomeData } from '../../services/staffService'
import { useAuth } from '../../store/AuthContext'
import { useDataRefresh } from '../../store/DataRefreshContext'
import { normalizeApiError } from '../../utils/apiError'
import { formatINR } from '../../utils/formatters'

function getGreeting(): string {
  const hour = new Date().getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}

export function StaffHomePage() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { showToast } = useToast()
  const { dataVersion } = useDataRefresh()
  const hasLoadedRef = useRef(false)
  const [home, setHome] = useState<StaffHomeData | null>(null)
  const [loading, setLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [sentProductIds, setSentProductIds] = useState<Record<number, boolean>>({})
  const [requestTarget, setRequestTarget] = useState<StaffHomeData['low_stock'][number] | null>(null)
  const [requestNote, setRequestNote] = useState('')
  const [sendingRequest, setSendingRequest] = useState(false)

  const loadHome = useCallback(async (quiet?: unknown) => {
    if (quiet !== true) {
      setLoading(true)
    }
    setErrorMessage(null)
    try {
      const res = await staffService.getHome()
      setHome(res.data ?? null)
    } catch (err) {
      setErrorMessage(normalizeApiError(err, 'Unable to load staff home.').message)
    } finally {
      hasLoadedRef.current = true
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadHome(hasLoadedRef.current)
  }, [loadHome, dataVersion])

  const handleSendRestockRequest = async (e: FormEvent) => {
    e.preventDefault()
    if (!requestTarget || sendingRequest) return
    setSendingRequest(true)
    try {
      const cleanNote = requestNote.trim()
      await staffService.requestRestock({
        product_id: requestTarget.id,
        note: cleanNote || undefined,
      })
      setSentProductIds((prev) => ({ ...prev, [requestTarget.id]: true }))
      showToast({
        type: 'success',
        title: 'Request sent',
        message: `Owner notified to reorder ${requestTarget.name}.`,
      })
      setRequestTarget(null)
      setRequestNote('')
    } catch (err) {
      const apiErr = normalizeApiError(err, 'Unable to send restock request.')
      if (apiErr.errorCode === 'RESTOCK_RATE_LIMITED' || apiErr.status === 429) {
        setSentProductIds((prev) => ({ ...prev, [requestTarget.id]: true }))
        setRequestTarget(null)
        setRequestNote('')
        showToast({
          type: 'info',
          title: 'Already requested',
          message: apiErr.message,
        })
      } else {
        showToast({
          type: 'error',
          title: 'Could not send request',
          message: apiErr.message,
        })
      }
    } finally {
      setSendingRequest(false)
    }
  }

  const displayName = home?.staff_name || user?.name || user?.full_name || 'Staff'
  const shopName = home?.shop_name || user?.shop_name || 'Your Store'
  const billsToday = home?.my_sales_today?.bill_count ?? 0
  const salesTodayTotal = home?.my_sales_today?.total_amount ?? 0
  const recentBills = home?.my_recent_bills ?? []
  const openOrders = home?.open_orders_count ?? 0
  const lowStock = home?.low_stock ?? []

  return (
    <div className="mx-auto w-full min-w-0 max-w-4xl space-y-5">
      {/* Greeting & Quick Counter Actions */}
      <BoldCard tone="yellow" className="min-w-0 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-xs font-bold uppercase tracking-wider text-[#0B1230]/75">
              {shopName}
            </div>
            <h2 className="truncate text-xl font-bold tracking-tight text-[#0B1230] sm:text-2xl">
              {getGreeting()}, {displayName}
            </h2>
          </div>
          <BoldButton
            size="sm"
            variant="secondary"
            leftIcon={<RefreshCw className="h-4 w-4" />}
            onClick={loadHome}
          >
            Refresh
          </BoldButton>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <BoldButton
            variant="primary"
            fullWidth
            leftIcon={<PlusCircle className="h-4 w-4 shrink-0" />}
            onClick={() => navigate('/sales/record')}
            className="min-h-12"
          >
            New Sale
          </BoldButton>
          <BoldButton
            variant="secondary"
            fullWidth
            leftIcon={<Package className="h-4 w-4 shrink-0" />}
            onClick={() => navigate('/inventory')}
            className="min-h-12"
          >
            Inventory
          </BoldButton>
        </div>
      </BoldCard>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : errorMessage ? (
        <BoldCard className="space-y-3 text-center">
          <p className="text-sm font-semibold text-[#E5484D]">{errorMessage}</p>
          <BoldButton size="sm" leftIcon={<RefreshCw className="h-4 w-4" />} onClick={loadHome}>
            Retry
          </BoldButton>
        </BoldCard>
      ) : (
        <>
          {/* Summary Cards */}
          <div className="grid gap-4 sm:grid-cols-2">
            <StatCard
              label="Your sales today"
              value={formatINR(salesTodayTotal)}
              subtitle={`${billsToday} ${billsToday === 1 ? 'bill' : 'bills'} recorded`}
              tone="lavender"
            />

            <BoldCard className="flex min-w-0 flex-col justify-between gap-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-[var(--ss-muted)]">
                    Orders to receive
                  </div>
                  <div className="mt-1 text-2xl font-bold text-[var(--ss-ink)]">
                    {openOrders === 0 ? 'Nothing to receive' : `${openOrders} open`}
                  </div>
                </div>
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-[var(--ss-border)] bg-[#DCE6FF] text-[#0B1230]">
                  <ClipboardList className="h-5 w-5" />
                </div>
              </div>
              <BoldButton
                size="sm"
                variant={openOrders > 0 ? 'primary' : 'secondary'}
                rightIcon={<ArrowRight className="h-4 w-4" />}
                onClick={() => navigate('/orders')}
                className="min-h-11 w-full sm:w-auto"
              >
                Receive Stock
              </BoldButton>
            </BoldCard>
          </div>

          {/* Your recent bills */}
          <BoldCard className="min-w-0 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Receipt className="h-4 w-4 text-[var(--ss-blue)]" />
                <h3 className="text-base font-bold">Your recent bills</h3>
              </div>
              <button
                type="button"
                onClick={() => navigate('/sales')}
                className="cursor-pointer text-xs font-bold text-[var(--ss-blue)] hover:underline"
              >
                All bills
              </button>
            </div>

            {recentBills.length === 0 ? (
              <EmptyState
                icon={<Receipt className="h-5 w-5" />}
                title="No sales yet today"
                description="Tap New Sale above to record your first bill."
              />
            ) : (
              <div className="divide-y divide-[var(--ss-border)]/15">
                {recentBills.map((bill) => (
                  <button
                    key={bill.id}
                    type="button"
                    onClick={() => navigate('/sales')}
                    className="flex w-full cursor-pointer items-center justify-between gap-3 py-2.5 text-left transition-colors hover:bg-[var(--ss-pale-blue)]/30"
                  >
                    <div className="min-w-0">
                      <div className="font-mono text-sm font-bold text-[var(--ss-ink)]">
                        {bill.bill_no}
                      </div>
                      <div className="text-xs text-[var(--ss-muted)]">
                        {bill.time} · {bill.item_count} {bill.item_count === 1 ? 'item' : 'items'}
                      </div>
                    </div>
                    <div className="shrink-0 text-sm font-bold text-[var(--ss-ink)]">
                      {formatINR(bill.total_amount)}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </BoldCard>

          {/* Low stock */}
          <BoldCard className="min-w-0 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-[#FF9F5A]" />
                <h3 className="text-base font-bold">Low stock</h3>
              </div>
              <button
                type="button"
                onClick={() => navigate('/inventory')}
                className="cursor-pointer text-xs font-bold text-[var(--ss-blue)] hover:underline"
              >
                View inventory
              </button>
            </div>

            {lowStock.length === 0 ? (
              <EmptyState
                icon={<Package className="h-5 w-5" />}
                title="Stock looks healthy"
                description="No products are below their minimum stock level."
              />
            ) : (
              <div className="divide-y divide-[var(--ss-border)]/15">
                {lowStock.map((prod) => {
                  const isSent = Boolean(sentProductIds[prod.id])
                  return (
                    <div
                      key={prod.id}
                      className="flex min-w-0 items-center justify-between gap-2 py-2.5"
                    >
                      <button
                        type="button"
                        onClick={() => navigate(`/inventory/${prod.id}`)}
                        className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 text-left transition-colors hover:opacity-80"
                      >
                        <ProductAvatar
                          name={prod.name}
                          category={prod.category}
                          iconKey={prod.icon_key}
                          size="sm"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-bold text-[var(--ss-ink)]">
                            {prod.name}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-[var(--ss-muted)]">
                            <span>
                              {prod.units} left · min {prod.min_stock}
                            </span>
                            <StatusBadge
                              label={prod.units <= 0 ? 'OUT' : 'LOW'}
                              tone={prod.units <= 0 ? 'out_of_stock' : 'low_stock'}
                            />
                          </div>
                        </div>
                      </button>

                      <BoldButton
                        size="sm"
                        variant={isSent ? 'secondary' : 'primary'}
                        disabled={isSent}
                        leftIcon={isSent ? <Check className="h-3.5 w-3.5" /> : <Send className="h-3.5 w-3.5" />}
                        onClick={() => {
                          setRequestNote('')
                          setRequestTarget(prod)
                        }}
                        className="min-h-10 shrink-0 px-2.5 text-xs"
                      >
                        {isSent ? 'Sent' : 'Tell owner'}
                      </BoldButton>
                    </div>
                  )
                })}
              </div>
            )}
          </BoldCard>
        </>
      )}

      <BoldDialog
        open={requestTarget != null}
        onClose={() => setRequestTarget(null)}
        title="Ask owner to reorder"
        description={
          requestTarget
            ? `${requestTarget.name} (${requestTarget.units} units left)`
            : ''
        }
      >
        <form onSubmit={handleSendRestockRequest} className="space-y-4">
          <BoldInput
            label="Optional note"
            placeholder="e.g. Need 2 boxes before evening"
            maxLength={100}
            value={requestNote}
            onChange={(e) => setRequestNote(e.target.value.slice(0, 100))}
            hint={`${requestNote.length}/100 characters`}
          />
          <div className="flex justify-end gap-2 pt-1">
            <BoldButton type="button" variant="secondary" size="sm" onClick={() => setRequestTarget(null)}>
              Cancel
            </BoldButton>
            <BoldButton type="submit" variant="primary" size="sm" loading={sendingRequest}>
              Send
            </BoldButton>
          </div>
        </form>
      </BoldDialog>
    </div>
  )
}

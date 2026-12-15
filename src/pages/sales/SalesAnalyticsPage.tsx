import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Plus, Receipt, RefreshCw, Upload } from 'lucide-react'
import {
  BoldButton,
  BoldCard,
  BoldChip,
  BoldTable,
  EmptyState,
  PageHeader,
  SkeletonCard,
  StatCard,
  useToast,
  type TableColumn,
} from '../../components'
import { BillReceiptDialog, type ReceiptBillData } from '../../components/BillReceiptDialog'
import { salesService } from '../../services'
import { useAuth } from '../../store/AuthContext'
import { useDataRefresh } from '../../store/DataRefreshContext'
import { normalizeApiError } from '../../utils/apiError'
import { formatDateTime, formatINR, pluralize } from '../../utils/formatters'

const PERIODS = [
  { label: 'Today', value: 'today' },
  { label: '7 Days', value: '7_days' },
  { label: '30 Days', value: '30_days' },
  { label: '90 Days', value: '90_days' },
  { label: 'This Month', value: 'this_month' },
]

const DEFAULT_PERIOD = '30_days'

function resolveRangeParam(raw: string | null): string {
  if (!raw) return DEFAULT_PERIOD
  const normalized = raw.trim().toLowerCase()
  return PERIODS.some((p) => p.value === normalized) ? normalized : DEFAULT_PERIOD
}

function toYmd(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function getDateRangeForPeriod(period: string): { from: string; to: string } {
  const now = new Date()
  const to = toYmd(now)
  const start = new Date(now)
  switch (period) {
    case 'today':
      return { from: to, to }
    case '7_days':
      start.setDate(start.getDate() - 6)
      return { from: toYmd(start), to }
    case '90_days':
      start.setDate(start.getDate() - 89)
      return { from: toYmd(start), to }
    case 'this_month':
      return { from: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`, to }
    case '30_days':
    default:
      start.setDate(start.getDate() - 29)
      return { from: toYmd(start), to }
  }
}

interface DailySalesPoint {
  date: string
  day_label: string
  sales_amount?: number
  amount?: number
  bills_count: number
  is_current_day?: boolean
}

interface SalesSummaryData {
  total_sales_amount: number
  total_bills_count: number
  average_bill_amount: number
  daily_sales_points: DailySalesPoint[]
  top_selling_products: { product_id: number; name: string; units_sold: number; revenue: number }[]
}

export function SalesAnalyticsPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const { user, isStaff } = useAuth()
  const { showToast } = useToast()
  const { dataVersion, markStale } = useDataRefresh()
  const hasLoadedRef = useRef(false)
  const chartScrollRef = useRef<HTMLDivElement | null>(null)

  const period = resolveRangeParam(searchParams.get('range'))
  const [summary, setSummary] = useState<SalesSummaryData | null>(null)
  const [bills, setBills] = useState<ReceiptBillData[]>([])
  const [loading, setLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [selectedReceipt, setSelectedReceipt] = useState<ReceiptBillData | null>(null)
  const [importing, setImporting] = useState(false)
  const [hoveredPoint, setHoveredPoint] = useState<DailySalesPoint | null>(null)
  const [pinnedPoint, setPinnedPoint] = useState<DailySalesPoint | null>(null)

  const loadAnalytics = useCallback(async (quiet?: unknown) => {
    if (quiet !== true) {
      setLoading(true)
    }
    setErrorMessage(null)
    try {
      const { from, to } = getDateRangeForPeriod(period)
      const [sumRes, listRes] = await Promise.all([
        salesService.getSummary({ period }),
        salesService.listSales({ page: 1, limit: 50, from, to }),
      ])
      setSummary(sumRes.data as unknown as SalesSummaryData)
      setHoveredPoint(null)
      setPinnedPoint(null)
      const listData = listRes.data as { bills?: ReceiptBillData[] } | undefined
      setBills(listData?.bills ?? [])
    } catch (err) {
      setErrorMessage(normalizeApiError(err, 'Failed to load sales analytics.').message)
    } finally {
      hasLoadedRef.current = true
      setLoading(false)
    }
  }, [period])

  useEffect(() => {
    loadAnalytics(hasLoadedRef.current)
  }, [loadAnalytics, dataVersion])

  const handleImportSales = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setImporting(true)
    try {
      await salesService.importSalesFile(file, false)
      markStale()
      showToast({ type: 'success', title: 'Sales history imported', message: file.name })
      loadAnalytics(true)
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Import failed',
        message: normalizeApiError(err, 'Could not import sales file.').message,
      })
    } finally {
      e.target.value = ''
      setImporting(false)
    }
  }

  const billColumns: TableColumn<ReceiptBillData>[] = [
    { key: 'bill_no', header: 'Bill No', render: (b) => <span className="font-mono font-bold">{b.bill_no}</span> },
    { key: 'date', header: 'Date', render: (b) => formatDateTime(b.sale_date) },
    {
      key: 'billed_by',
      header: 'Billed By',
      render: (b) => (
        <span className="text-xs font-semibold">
          {`Billed by ${b.billed_by || b.staff_name || 'Owner'}`}
        </span>
      ),
    },
    {
      key: 'discount',
      header: 'Bundle Discount',
      align: 'right',
      render: (b) => (Number(b.bundle_discount ?? 0) > 0 ? `-${formatINR(b.bundle_discount)}` : '—'),
    },
    { key: 'total', header: 'Total', align: 'right', render: (b) => formatINR(b.total_amount) },
  ]

  const rawPoints = (summary?.daily_sales_points ?? []).map((pt) => ({
    ...pt,
    resolvedAmount: Number(pt.sales_amount ?? pt.amount ?? 0),
  }))

  // Trim leading empty days, but never start later than 30 days before the end
  const firstNonZeroIdx = rawPoints.findIndex((p) => p.resolvedAmount > 0)
  const maxStartIdx = Math.max(0, rawPoints.length - 30)
  const trimStartIdx =
    rawPoints.length > 30
      ? firstNonZeroIdx === -1
        ? maxStartIdx
        : Math.min(firstNonZeroIdx, maxStartIdx)
      : 0
  const trimmedPoints = rawPoints.slice(trimStartIdx)

  // Group by week when period > 31 days (e.g. 90 Days); keep <= 31 days daily
  const isWeeklyGrouped = trimmedPoints.length > 31
  const chartPoints: Array<DailySalesPoint & { resolvedAmount: number; rangeLabel?: string }> = isWeeklyGrouped
    ? (() => {
        const grouped: Array<DailySalesPoint & { resolvedAmount: number; rangeLabel?: string }> = []
        for (let i = 0; i < trimmedPoints.length; i += 7) {
          const chunk = trimmedPoints.slice(i, i + 7)
          const first = chunk[0]
          const last = chunk[chunk.length - 1]
          const sumAmt = chunk.reduce((s, p) => s + p.resolvedAmount, 0)
          const sumBills = chunk.reduce((s, p) => s + Number(p.bills_count ?? 0), 0)
          grouped.push({
            date: first.date === last.date ? first.date : `${first.date} to ${last.date}`,
            day_label: first.day_label,
            sales_amount: sumAmt,
            bills_count: sumBills,
            is_current_day: chunk.some((p) => p.is_current_day),
            resolvedAmount: sumAmt,
            rangeLabel:
              first.day_label === last.day_label
                ? first.day_label
                : `${first.day_label} – ${last.day_label}`,
          })
        }
        return grouped
      })()
    : trimmedPoints

  const maxAmount = Math.max(...chartPoints.map((p) => p.resolvedAmount), 0)
  const chartTotal = chartPoints.reduce((sum, p) => sum + p.resolvedAmount, 0)
  const activePoint = hoveredPoint ?? pinnedPoint
  const labelStep = chartPoints.length > 45 ? 10 : chartPoints.length > 16 ? 5 : chartPoints.length > 10 ? 2 : 1

  useEffect(() => {
    const el = chartScrollRef.current
    if (el) {
      el.scrollLeft = el.scrollWidth
    }
  }, [period, summary, chartPoints.length])

  return (
    <div className="space-y-6">
      <PageHeader
        title={isStaff ? 'Bills & Receipts' : 'Sales Analytics'}
        subtitle={user?.shop_name || 'Revenue trends, bills & receipts'}
        actions={
          <>
            {!isStaff && (
              <label className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl border-2 border-[var(--ss-border)] bg-[var(--ss-card)] px-3 py-1.5 text-xs font-bold shadow-[3px_3px_0px_var(--ss-shadow)] transition-all hover:bg-[var(--ss-pale-blue)]/40">
                <Upload className="h-4 w-4" />
                <span>{importing ? 'Importing...' : 'Import Sales CSV'}</span>
                <input type="file" accept=".csv" className="hidden" disabled={importing} onChange={handleImportSales} />
              </label>
            )}
            <BoldButton
              size="sm"
              leftIcon={<Plus className="h-4 w-4" />}
              onClick={() => navigate('/sales/record')}
            >
              Record sale
            </BoldButton>
          </>
        }
      />

      <div className="flex flex-wrap gap-2">
        {PERIODS.map((p) => (
          <BoldChip
            key={p.value}
            label={p.label}
            selected={period === p.value}
            onClick={() => setSearchParams({ range: p.value })}
          />
        ))}
      </div>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-3">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : errorMessage ? (
        <BoldCard className="space-y-3 text-center">
          <p className="text-sm font-semibold text-[#E5484D]">{errorMessage}</p>
          <BoldButton size="sm" leftIcon={<RefreshCw className="h-4 w-4" />} onClick={loadAnalytics}>
            Retry
          </BoldButton>
        </BoldCard>
      ) : (
        summary && (
          <>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,14rem),1fr))] gap-3 sm:gap-4">
              <StatCard label="Total Revenue" value={formatINR(summary.total_sales_amount, false)} tone="blue" />
              <StatCard label="Bills Count" value={summary.total_bills_count} tone="lavender" />
              <StatCard label="Average Bill" value={formatINR(summary.average_bill_amount)} tone="yellow" />
            </div>

            <div className="grid gap-6 lg:grid-cols-3">
              <BoldCard className="space-y-4 lg:col-span-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold">{isWeeklyGrouped ? 'Weekly Sales Trend' : 'Daily Sales Trend'}</h3>
                    <p className="text-xs text-[var(--ss-muted)]">
                      {activePoint
                        ? `${(activePoint as { rangeLabel?: string }).rangeLabel ?? `${activePoint.day_label} (${activePoint.date})`}: ${formatINR(Number(activePoint.sales_amount ?? activePoint.amount ?? 0))} · ${activePoint.bills_count} ${pluralize(activePoint.bills_count, 'bill')}`
                        : `Period total: ${formatINR(chartTotal, false)} · Hover or tap a bar`}
                    </p>
                  </div>
                </div>
                {chartPoints.length === 0 || (period === 'today' && chartTotal <= 0) ? (
                  <p className="py-8 text-center text-sm text-[var(--ss-muted)]">
                    {period === 'today'
                      ? 'No sales recorded today yet.'
                      : 'No daily sales data in this period.'}
                  </p>
                ) : (
                  <div ref={chartScrollRef} className="overflow-x-auto pb-1">
                    <div
                      className={`flex h-48 items-end gap-1 pt-2 ${
                        chartPoints.length <= 2 ? 'justify-center gap-4' : ''
                      }`}
                      style={{
                        minWidth: chartPoints.length > 35 ? `${chartPoints.length * 14}px` : undefined,
                      }}
                    >
                      {chartPoints.map((pt, idx) => {
                        const amt = pt.resolvedAmount
                        const pct =
                          amt > 0 && maxAmount > 0 ? Math.max((amt / maxAmount) * 100, 6) : 0
                        const isSelected = activePoint?.date === pt.date
                        const showLabel =
                          idx === 0 || idx === chartPoints.length - 1 || idx % labelStep === 0
                        return (
                          <button
                            key={pt.date}
                            type="button"
                            onMouseEnter={() => setHoveredPoint(pt)}
                            onMouseLeave={() => setHoveredPoint(null)}
                            onClick={() =>
                              setPinnedPoint((prev) => (prev?.date === pt.date ? null : pt))
                            }
                            title={`${pt.rangeLabel ?? pt.day_label}: ${formatINR(amt)} (${pt.bills_count} bills)`}
                            className={`group flex flex-col items-center gap-1 focus:outline-none ${
                              chartPoints.length <= 2 ? 'w-20' : 'min-w-0 flex-1'
                            }`}
                          >
                            <div className="flex h-36 w-full items-end">
                              {amt > 0 ? (
                                <div
                                  style={{ height: `${pct}%` }}
                                  className={`w-full rounded-t-md border-2 border-[var(--ss-border)] transition-all ${
                                    isSelected
                                      ? 'bg-[#FFC93C]'
                                      : pt.is_current_day
                                        ? 'bg-[#FFC93C]/90 group-hover:bg-[#FFC93C]'
                                        : 'bg-[var(--ss-blue)] group-hover:brightness-110'
                                  }`}
                                />
                              ) : (
                                <div
                                  style={{ height: '4px' }}
                                  className={`w-full rounded-full transition-all ${
                                    isSelected ? 'bg-[#FFC93C]' : 'bg-[var(--ss-ink)]/15'
                                  }`}
                                />
                              )}
                            </div>
                            <span className="h-4 truncate text-[10px] font-semibold text-[var(--ss-muted)]">
                              {showLabel ? pt.day_label : ''}
                            </span>
                          </button>
                        )
                      })}
                    </div>
                  </div>
                )}
              </BoldCard>

              <BoldCard className="space-y-3">
                <h3 className="text-base font-bold">Top Products</h3>
                {summary.top_selling_products.length === 0 ? (
                  <p className="py-6 text-center text-xs text-[var(--ss-muted)]">
                    No product sales in this period.
                  </p>
                ) : (
                  <div className="divide-y divide-[var(--ss-border)]/15">
                    {summary.top_selling_products.slice(0, 5).map((p) => (
                      <button
                        key={p.product_id}
                        type="button"
                        onClick={() => navigate(`/inventory/${p.product_id}`)}
                        className="flex w-full cursor-pointer items-center justify-between gap-2 py-2 text-left text-xs hover:bg-[var(--ss-pale-blue)]/25"
                      >
                        <div className="min-w-0">
                          <div className="truncate font-bold">{p.name}</div>
                          <div className="text-[var(--ss-muted)]">{p.units_sold} units</div>
                        </div>
                        <span className="shrink-0 font-bold">{formatINR(p.revenue)}</span>
                      </button>
                    ))}
                  </div>
                )}
              </BoldCard>
            </div>

            <div className="space-y-3">
              <h3 className="text-base font-bold">Recent Sales Bills (click a bill to view receipt)</h3>
              {bills.length === 0 ? (
                <EmptyState
                  icon={<Receipt className="h-6 w-6" />}
                  title="No bills recorded yet"
                  description="Record your first sale to generate receipts and track revenue."
                  action={
                    <BoldButton size="sm" leftIcon={<Plus className="h-4 w-4" />} onClick={() => navigate('/sales/record')}>
                      Record sale
                    </BoldButton>
                  }
                />
              ) : (
                <BoldTable
                  columns={billColumns}
                  data={bills}
                  keyExtractor={(b) => b.bill_no}
                  onRowClick={(b) => setSelectedReceipt(b)}
                />
              )}
            </div>
          </>
        )
      )}

      <BillReceiptDialog
        bill={selectedReceipt}
        shopName={user?.shop_name}
        shopLocation={user?.location}
        gstin={user?.gstin}
        onClose={() => setSelectedReceipt(null)}
      />
    </div>
  )
}

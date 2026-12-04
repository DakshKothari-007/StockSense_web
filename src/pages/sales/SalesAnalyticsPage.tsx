import { useCallback, useEffect, useState, type ChangeEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, RefreshCw, Upload } from 'lucide-react'
import { BoldButton, BoldCard, BoldChip, BoldTable, SkeletonCard, StatCard, useToast, type TableColumn } from '../../components'
import { BillReceiptDialog, type ReceiptBillData } from '../../components/BillReceiptDialog'
import { salesService } from '../../services'
import { useAuth } from '../../store/AuthContext'
import { normalizeApiError } from '../../utils/apiError'
import { formatDateTime, formatINR } from '../../utils/formatters'

const PERIODS = [
  { label: 'Today', value: 'today' },
  { label: '7 Days', value: '7_days' },
  { label: '30 Days', value: '30_days' },
  { label: '90 Days', value: '90_days' },
  { label: 'This Month', value: 'this_month' },
]

interface SalesSummaryData {
  total_sales_amount: number
  total_bills_count: number
  average_bill_amount: number
  daily_sales_points: { date: string; day_label: string; amount: number; bills_count: number }[]
  top_selling_products: { product_id: number; name: string; units_sold: number; revenue: number }[]
}

export function SalesAnalyticsPage() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { showToast } = useToast()

  const [period, setPeriod] = useState('30_days')
  const [summary, setSummary] = useState<SalesSummaryData | null>(null)
  const [bills, setBills] = useState<ReceiptBillData[]>([])
  const [loading, setLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [selectedReceipt, setSelectedReceipt] = useState<ReceiptBillData | null>(null)
  const [importing, setImporting] = useState(false)

  const loadAnalytics = useCallback(async () => {
    setLoading(true)
    setErrorMessage(null)
    try {
      const [sumRes, listRes] = await Promise.all([
        salesService.getSummary({ period }),
        salesService.listSales({ page: 1, limit: 20 }),
      ])
      setSummary(sumRes.data as unknown as SalesSummaryData)
      const listData = listRes.data as { bills?: ReceiptBillData[] } | undefined
      setBills(listData?.bills ?? [])
    } catch (err) {
      setErrorMessage(normalizeApiError(err, 'Failed to load sales analytics.').message)
    } finally {
      setLoading(false)
    }
  }, [period])

  useEffect(() => {
    loadAnalytics()
  }, [loadAnalytics])

  const handleImportSales = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setImporting(true)
    try {
      await salesService.importSalesFile(file, false)
      showToast({ type: 'success', title: 'Sales history imported', message: file.name })
      loadAnalytics()
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Import failed',
        message: normalizeApiError(err, 'Could not import sales file.').message,
      })
    } finally {
      setImporting(false)
    }
  }

  const billColumns: TableColumn<ReceiptBillData>[] = [
    { key: 'bill_no', header: 'Bill No', render: (b) => <span className="font-mono font-bold">{b.bill_no}</span> },
    { key: 'date', header: 'Date', render: (b) => formatDateTime(b.sale_date) },
    {
      key: 'discount',
      header: 'Bundle Discount',
      align: 'right',
      render: (b) => (Number(b.bundle_discount ?? 0) > 0 ? `-${formatINR(b.bundle_discount)}` : '—'),
    },
    { key: 'total', header: 'Total', align: 'right', render: (b) => formatINR(b.total_amount) },
  ]

  return (
    <div className="space-y-6">
      <BoldCard className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-bold tracking-tight">Sales Analytics</h2>
          <p className="text-xs text-[var(--ss-muted)]">{user?.shop_name || 'Your Store'}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border-2 border-[var(--ss-border)] bg-[var(--ss-card)] px-3 py-2 text-xs font-bold shadow-[3px_3px_0px_var(--ss-shadow)] hover:bg-[var(--ss-pale-blue)]/40">
            <Upload className="h-4 w-4" />
            <span>{importing ? 'Importing...' : 'Import Sales CSV'}</span>
            <input type="file" accept=".csv" className="hidden" disabled={importing} onChange={handleImportSales} />
          </label>
          <BoldButton
            size="sm"
            leftIcon={<Plus className="h-4 w-4" />}
            onClick={() => navigate('/sales/record')}
          >
            Record sale
          </BoldButton>
        </div>
      </BoldCard>

      <div className="flex flex-wrap gap-2">
        {PERIODS.map((p) => (
          <BoldChip
            key={p.value}
            label={p.label}
            selected={period === p.value}
            onClick={() => setPeriod(p.value)}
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
            <div className="grid gap-4 sm:grid-cols-3">
              <StatCard label="Total Revenue" value={formatINR(summary.total_sales_amount, false)} tone="blue" />
              <StatCard label="Bills Count" value={summary.total_bills_count} tone="lavender" />
              <StatCard label="Average Bill" value={formatINR(summary.average_bill_amount)} tone="yellow" />
            </div>

            <div className="space-y-3">
              <h3 className="text-base font-bold">Recent Sales Bills (click to view receipt)</h3>
              <BoldTable
                columns={billColumns}
                data={bills}
                keyExtractor={(b) => b.bill_no}
                emptyMessage="No sales bills recorded yet."
                onRowClick={(b) => setSelectedReceipt(b)}
              />
            </div>
          </>
        )
      )}

      <BillReceiptDialog
        bill={selectedReceipt}
        shopName={user?.shop_name}
        gstin={user?.gstin}
        onClose={() => setSelectedReceipt(null)}
      />
    </div>
  )
}

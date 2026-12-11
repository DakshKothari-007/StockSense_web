import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Bot,
  Clock,
  FileSpreadsheet,
  Package,
  Plus,
  RefreshCw,
  ShoppingBag,
  Sparkles,
  TrendingUp,
} from 'lucide-react'
import {
  BoldButton,
  BoldCard,
  BoldChip,
  BoldTable,
  SkeletonCard,
  SkeletonTable,
  StatCard,
  StatusBadge,
  type TableColumn,
} from '../components'
import { aiService, dashboardService, insightsService, reorderService, salesService } from '../services'
import { useAuth } from '../store/AuthContext'
import { useDataRefresh } from '../store/DataRefreshContext'
import type {
  AlertStockItem,
  DashboardSummaryData,
  RecentSaleBill,
  TopSellingProduct,
} from '../types/dashboard'
import { normalizeApiError } from '../utils/apiError'
import { formatDateTime, formatINR, pluralize } from '../utils/formatters'

type AlertTab = 'low_stock' | 'out_of_stock' | 'slow_moving'

export function DashboardPage() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { dataVersion } = useDataRefresh()
  const hasLoadedRef = useRef(false)

  const [summary, setSummary] = useState<DashboardSummaryData | null>(null)
  const [recentBills, setRecentBills] = useState<RecentSaleBill[]>([])
  const [dailySummary, setDailySummary] = useState<string | null>(null)
  const [summaryUpdatedAt, setSummaryUpdatedAt] = useState<string>('')
  const [summaryRefreshing, setSummaryRefreshing] = useState(false)
  const [opportunitiesCount, setOpportunitiesCount] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [alertTab, setAlertTab] = useState<AlertTab>('low_stock')
  const [activeChartPoint, setActiveChartPoint] = useState<DashboardSummaryData['sales']['daily_sales_points'][number] | null>(null)

  const formatIndianTime = () =>
    new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: 'numeric',
      month: 'short',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }).format(new Date())

  const refreshDailySummary = useCallback(async () => {
    setSummaryRefreshing(true)
    try {
      const res = await aiService.getDailySummary()
      if (res.data?.summary) {
        setDailySummary(res.data.summary)
        setSummaryUpdatedAt(formatIndianTime())
      }
    } catch {
      // Optional daily summary
    } finally {
      setSummaryRefreshing(false)
    }
  }, [])

  const loadDashboard = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true)
    } else {
      setLoading(true)
    }
    setErrorMessage(null)

    try {
      const [summaryRes, billsRes, dailyRes, reRes, smRes, ppRes, hiRes] = await Promise.all([
        dashboardService.getSummary(),
        salesService.listSales({ page: 1, limit: 5 }).catch(() => null),
        aiService.getDailySummary().catch(() => null),
        reorderService.listRecommendations({ limit: 100 }).catch(() => null),
        insightsService.getSlowMoving().catch(() => null),
        insightsService.getProductPairs().catch(() => null),
        insightsService.getHistory({ limit: 25 }).catch(() => null),
      ])

      setSummary(summaryRes.data as unknown as DashboardSummaryData)

      const billsData = billsRes?.data as { bills?: RecentSaleBill[] } | undefined
      setRecentBills(billsData?.bills ?? [])

      if (dailyRes?.data?.summary) {
        setDailySummary(dailyRes.data.summary)
        setSummaryUpdatedAt(formatIndianTime())
      }

      const hiList = (hiRes?.data as { items?: { recommendation_type: string; product_1?: { product_id: number } | null }[] } | undefined)?.items ?? []
      const respondedReorderIds = new Set(
        hiList
          .filter((h) => h.recommendation_type === 'reorder' && h.product_1?.product_id)
          .map((h) => h.product_1!.product_id)
      )
      const reItems = ((reRes?.data as { items?: { product?: { id: number } }[] } | undefined)?.items ?? []).filter(
        (i) => i.product?.id && !respondedReorderIds.has(i.product.id)
      )
      const smData = smRes?.data as { items?: unknown[]; has_enough_sales_history?: boolean } | undefined
      const smCount = smData?.has_enough_sales_history === false ? 0 : (smData?.items?.length ?? 0)
      const ppData = ppRes?.data as { items?: unknown[]; pairs?: unknown[]; has_enough_sales_history?: boolean } | undefined
      const ppCount =
        ppData?.has_enough_sales_history === false
          ? 0
          : Math.min((ppData?.items ?? ppData?.pairs ?? []).length, 5)
      setOpportunitiesCount(reItems.length + smCount + ppCount)
    } catch (err) {
      setErrorMessage(normalizeApiError(err, 'Failed to load dashboard summary.').message)
    } finally {
      hasLoadedRef.current = true
      setLoading(false)
      setRefreshing(false)
    }
  }, [])

  useEffect(() => {
    loadDashboard(hasLoadedRef.current)
  }, [loadDashboard, dataVersion])

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-4">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <SkeletonTable rows={4} />
          </div>
          <SkeletonCard />
        </div>
      </div>
    )
  }

  if (errorMessage && !summary) {
    return (
      <BoldCard className="mx-auto max-w-lg space-y-4 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-[var(--ss-border)] bg-[#E5484D] text-white">
          <AlertTriangle className="h-6 w-6" />
        </div>
        <div>
          <h2 className="text-lg font-bold">Could not load dashboard</h2>
          <p className="mt-1 text-sm text-[var(--ss-muted)]">{errorMessage}</p>
        </div>
        <BoldButton onClick={() => loadDashboard(false)} leftIcon={<RefreshCw className="h-4 w-4" />}>
          Retry
        </BoldButton>
      </BoldCard>
    )
  }

  if (!summary) return null

  const storeName = summary.store.name || user?.shop_name || 'Your Store'
  const storeLocation = summary.store.location || user?.location || ''
  const alertTotal =
    summary.inventory.low_stock_count +
    summary.inventory.out_of_stock_count +
    summary.inventory.slow_moving_count
  const expiredCount = summary.inventory.expired_count ?? 0
  const urgentCount = summary.inventory.urgent_count ?? 0
  const watchCount = summary.inventory.watch_count ?? 0
  const expiringTotal = expiredCount + urgentCount + watchCount
  const expiredLossTotal = Math.round(Number(summary.inventory.expired_loss_total ?? 0))

  const salesPoints = summary.sales.daily_sales_points.slice(-14)
  const maxSalesAmount = Math.max(...salesPoints.map((p) => p.amount), 1)
  const defaultChartPoint =
    salesPoints.find((p) => p.is_current_day) ?? salesPoints[salesPoints.length - 1] ?? null
  const displayChartPoint = activeChartPoint ?? defaultChartPoint

  const formatTrendBarLabel = (pt: { date: string; day_label: string }, idx: number) => {
    const parts = (pt.date || '').split('-')
    const dayNum = parts.length === 3 ? Number(parts[2]) : NaN
    if (Number.isFinite(dayNum) && dayNum > 0) {
      if (idx === 0 || dayNum === 1) {
        const monthPart = pt.day_label?.trim().split(/\s+/)[1]
        if (monthPart) return `${dayNum} ${monthPart}`
        const parsed = new Date(`${pt.date}T00:00:00`)
        if (!Number.isNaN(parsed.getTime())) {
          return `${dayNum} ${parsed.toLocaleString('en-US', { month: 'short' })}`
        }
      }
      return String(dayNum)
    }
    return pt.day_label
  }

  const topProductColumns: TableColumn<TopSellingProduct>[] = [
    {
      key: 'name',
      header: 'Product',
      render: (p) => (
        <div>
          <div className="font-bold">{p.name}</div>
          <div className="font-mono text-[11px] text-[var(--ss-muted)]">{p.sku}</div>
        </div>
      ),
    },
    { key: 'category', header: 'Category', render: (p) => p.category },
    { key: 'units_sold', header: 'Units Sold', align: 'right', render: (p) => p.units_sold },
    { key: 'revenue', header: 'Revenue', align: 'right', render: (p) => formatINR(p.revenue) },
  ]

  const activeAlerts: AlertStockItem[] =
    alertTab === 'low_stock'
      ? summary.alerts.low_stock_items
      : alertTab === 'out_of_stock'
        ? summary.alerts.out_of_stock_items
        : summary.alerts.slow_moving_items

  return (
    <div className="space-y-5 pb-1 pr-1 sm:space-y-6">
      {/* Store Header & Quick Actions */}
      <BoldCard tone="yellow">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="min-w-0">
            <div className="text-xs font-bold uppercase tracking-wider text-[#0B1230]/75">
              {user?.full_name ? `Welcome, ${user.full_name}` : 'Store Overview'}
              {storeLocation ? ` · ${storeLocation}` : ''}
            </div>
            <h2 className="mt-1 text-[clamp(1.25rem,3vw,1.65rem)] font-bold leading-tight tracking-tight text-[#0B1230]">
              {storeName}
            </h2>
          </div>

          <div className="grid grid-cols-2 gap-2.5 lg:w-80 lg:shrink-0">
            <BoldButton
              size="sm"
              variant="brand"
              className="min-h-11 w-full"
              leftIcon={<Plus className="h-4 w-4 shrink-0" />}
              onClick={() => navigate('/sales/record')}
            >
              Record Sale
            </BoldButton>
            <BoldButton
              size="sm"
              variant="secondary"
              className="min-h-11 w-full"
              leftIcon={<FileSpreadsheet className="h-4 w-4 shrink-0" />}
              onClick={() => navigate('/inventory/import')}
            >
              Import Data
            </BoldButton>
            <BoldButton
              size="sm"
              variant="secondary"
              className="min-h-11 w-full"
              leftIcon={<Bot className="h-4 w-4 shrink-0" />}
              onClick={() => navigate('/ai-chat')}
            >
              Dukaan Mitra
            </BoldButton>
            <BoldButton
              size="sm"
              variant="secondary"
              className="min-h-11 w-full"
              loading={refreshing}
              leftIcon={<RefreshCw className="h-4 w-4 shrink-0" />}
              onClick={() => loadDashboard(true)}
            >
              Refresh
            </BoldButton>
          </div>
        </div>
      </BoldCard>

      {/* 5 KPI Cards */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-5">
        <StatCard
          label="Today's Sales"
          value={formatINR(summary.sales.today_sales_amount, false)}
          subtitle={`${summary.sales.today_bills_count} ${pluralize(summary.sales.today_bills_count, 'bill')} recorded today`}
          icon={<ShoppingBag className="h-4 w-4" />}
          tone="blue"
          onClick={() => navigate('/sales?range=today')}
        />
        <StatCard
          label="7-Day Sales"
          value={formatINR(summary.sales.weekly_sales_total, false)}
          subtitle="Click for full sales analytics"
          icon={<TrendingUp className="h-4 w-4" />}
          tone="lavender"
          onClick={() => navigate('/sales?range=7_days')}
        />
        <StatCard
          label="Inventory Value"
          value={formatINR(summary.inventory.total_stock_value, false)}
          subtitle={`${summary.inventory.total_active_products} active ${pluralize(summary.inventory.total_active_products, 'product')}`}
          icon={<Package className="h-4 w-4" />}
          tone="default"
          onClick={() => navigate('/inventory')}
        />
        <StatCard
          label="Stock Alerts"
          value={alertTotal}
          subtitle={`${summary.inventory.low_stock_count} low · ${summary.inventory.out_of_stock_count} out · ${summary.inventory.slow_moving_count} slow`}
          icon={<AlertTriangle className="h-4 w-4" />}
          tone="peach"
          onClick={() => navigate('/insights')}
        />
        <div className="col-span-2 lg:col-span-1">
          <StatCard
            label="Expiring"
            value={expiringTotal}
            subtitle={
              <div className="space-y-0.5">
                <div>{`${expiredCount} expired · ${urgentCount} in 10d · ${watchCount} in 30d`}</div>
                {expiredLossTotal > 0 && (
                  <div className="text-[10px] opacity-80">{`Loss in 30d: ₹${expiredLossTotal}`}</div>
                )}
              </div>
            }
            icon={<Clock className="h-4 w-4" />}
            tone="yellow"
            onClick={() => navigate('/inventory/expiry-plan')}
          />
        </div>
      </div>

      {/* Charts Row: Daily Sales Trend + Category Breakdown */}
      <div className="grid gap-5 lg:grid-cols-3 lg:gap-6">
        <BoldCard className="min-w-0 self-start space-y-3 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <h3 className="text-base font-bold">Daily Sales Trend (Last 14 Days)</h3>
              {displayChartPoint && (
                <p className="text-xs text-[var(--ss-muted)]">
                  {`${displayChartPoint.day_label}: ${formatINR(displayChartPoint.amount)} (${displayChartPoint.bills_count} ${pluralize(displayChartPoint.bills_count, 'bill')})`}
                </p>
              )}
            </div>
            <BoldButton
              size="sm"
              variant="secondary"
              rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
              onClick={() => navigate('/sales')}
            >
              Analytics
            </BoldButton>
          </div>

          {salesPoints.length === 0 ? (
            <div className="py-8 text-center text-sm text-[var(--ss-muted)]">
              No sales recorded in this period yet.
            </div>
          ) : (
            <div className="flex w-full items-end gap-1 pt-1 sm:gap-2">
              {salesPoints.map((pt, idx) => {
                const heightPct = pt.amount > 0 ? Math.max((pt.amount / maxSalesAmount) * 100, 8) : 3
                const isSelected = activeChartPoint?.date === pt.date
                const showOnMobile = idx === 0 || idx === salesPoints.length - 1 || idx % 2 === 0
                const barLabel = formatTrendBarLabel(pt, idx)
                return (
                  <button
                    key={pt.date}
                    type="button"
                    onMouseEnter={() => setActiveChartPoint(pt)}
                    onMouseLeave={() => setActiveChartPoint(null)}
                    onClick={() =>
                      setActiveChartPoint((prev) => (prev?.date === pt.date ? null : pt))
                    }
                    title={`${pt.day_label}: ${formatINR(pt.amount)} (${pt.bills_count} ${pluralize(pt.bills_count, 'bill')})`}
                    className="group flex min-w-0 flex-1 cursor-pointer flex-col items-center gap-1.5 focus:outline-none"
                  >
                    <div className="flex h-[200px] w-full items-end sm:h-[260px]">
                      <div
                        style={{ height: `${heightPct}%` }}
                        className={`w-full rounded-t-md border-2 border-[var(--ss-border)] transition-all sm:rounded-t-lg ${isSelected
                          ? 'bg-[#FFC93C]'
                          : pt.is_current_day
                            ? 'bg-[#FFC93C]/90'
                            : pt.amount > 0
                              ? 'bg-[var(--ss-blue)] group-hover:brightness-110'
                              : 'bg-[var(--ss-ink)]/10'
                          }`}
                      />
                    </div>
                    <span
                      className={`whitespace-nowrap text-center text-[9.5px] font-semibold leading-tight text-[var(--ss-muted)] sm:text-[10px] ${showOnMobile ? 'block' : 'hidden sm:block'
                        }`}
                    >
                      {barLabel}
                    </span>
                  </button>
                )
              })}
            </div>
          )}
        </BoldCard>

        <BoldCard className="space-y-4">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-[var(--ss-blue)]" />
            <h3 className="text-base font-bold">Category Breakdown</h3>
          </div>

          {summary.category_breakdown.length === 0 ? (
            <p className="py-6 text-center text-sm text-[var(--ss-muted)]">
              No active categories yet.
            </p>
          ) : (
            <div className="space-y-3">
              {summary.category_breakdown.slice(0, 5).map((cat) => (
                <div key={cat.category} className="space-y-1">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="truncate">{cat.category}</span>
                    <span>
                      {formatINR(cat.category_value, false)} ({cat.value_percentage}%)
                    </span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full border border-[var(--ss-border)] bg-[var(--ss-raised)]">
                    <div
                      style={{ width: `${Math.min(Math.max(cat.value_percentage, 4), 100)}%` }}
                      className="h-full bg-[var(--ss-blue)]"
                    />
                  </div>
                  <div className="text-[11px] text-[var(--ss-muted)]">
                    {cat.product_count} products · {cat.total_units} units
                  </div>
                </div>
              ))}
            </div>
          )}
        </BoldCard>
      </div>

      {/* AI Priorities & Stock Alerts */}
      <div className="grid gap-6 lg:grid-cols-3">
        <BoldCard className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[var(--ss-blue)]" />
              <h3 className="text-base font-bold">AI Priorities</h3>
              {opportunitiesCount != null && (
                <StatusBadge
                  label={`${opportunitiesCount} ${opportunitiesCount === 1 ? 'opportunity' : 'opportunities'}`}
                  tone="placed"
                />
              )}
            </div>
            <button
              type="button"
              onClick={() => navigate('/insights')}
              className="cursor-pointer text-xs font-bold text-[var(--ss-blue)] hover:underline"
            >
              View all
            </button>
          </div>

          {summary.ai_priorities.length === 0 ? (
            <p className="py-4 text-center text-sm text-[var(--ss-muted)]">
              No urgent reorder or clearance priorities right now.
            </p>
          ) : (
            <div className="space-y-3">
              {summary.ai_priorities.map((item, idx) => (
                <BoldCard
                  key={`${item.type}-${idx}`}
                  tone={item.type === 'clearance' ? 'pink' : 'blue'}
                  className="p-3.5"
                  onClick={() =>
                    navigate(
                      item.type === 'clearance' ? '/insights/slow-moving' : '/insights/reorder'
                    )
                  }
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-sm font-bold">{item.title}</div>
                    <StatusBadge
                      label={item.type}
                      tone={item.type === 'clearance' ? 'low_stock' : 'info'}
                    />
                  </div>
                  <p className="mt-1 text-xs opacity-85">{item.subtitle}</p>
                </BoldCard>
              ))}
            </div>
          )}

          {dailySummary && (
            <div className="rounded-xl border-2 border-[var(--ss-border)] bg-[var(--ss-raised)] p-3.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 font-bold">
                  <Bot className="h-3.5 w-3.5 text-[var(--ss-blue)]" />
                  <span>Daily summary</span>
                </div>
                <button
                  type="button"
                  onClick={refreshDailySummary}
                  disabled={summaryRefreshing}
                  aria-label="Refresh daily summary"
                  className="cursor-pointer rounded p-1 hover:bg-[var(--ss-pale-blue)]/30"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${summaryRefreshing ? 'animate-spin' : ''}`} />
                </button>
              </div>
              <p className="mt-1.5 whitespace-pre-line leading-relaxed text-[var(--ss-ink)]">
                {dailySummary}
              </p>
              {summaryUpdatedAt && (
                <p className="mt-2 text-[11px] font-medium text-[var(--ss-muted)]">
                  Live store data · Updated {summaryUpdatedAt} IST
                </p>
              )}
            </div>
          )}
        </BoldCard>

        <BoldCard className="space-y-4 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-base font-bold">Inventory Alerts</h3>
            <div className="flex flex-wrap gap-2">
              <BoldChip
                label={`Low Stock (${summary.inventory.low_stock_count})`}
                selected={alertTab === 'low_stock'}
                onClick={() => setAlertTab('low_stock')}
              />
              <BoldChip
                label={`Out (${summary.inventory.out_of_stock_count})`}
                selected={alertTab === 'out_of_stock'}
                onClick={() => setAlertTab('out_of_stock')}
              />
              <BoldChip
                label={`Slow Moving (${summary.inventory.slow_moving_count})`}
                selected={alertTab === 'slow_moving'}
                onClick={() => setAlertTab('slow_moving')}
              />
            </div>
          </div>

          {activeAlerts.length === 0 ? (
            <p className="py-6 text-center text-sm text-[var(--ss-muted)]">
              {alertTab === 'slow_moving' && summary.alerts.slow_moving_metadata?.message
                ? summary.alerts.slow_moving_metadata.message
                : 'No items in this alert category.'}
            </p>
          ) : (
            <div className="divide-y divide-[var(--ss-border)]/15">
              {activeAlerts.slice(0, 6).map((item) => {
                const stock = item.units ?? item.current_stock ?? 0
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigate(`/inventory/${item.id}`)}
                    className="flex w-full cursor-pointer items-center justify-between gap-3 py-2.5 text-left transition-colors hover:bg-[var(--ss-pale-blue)]/25"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-bold">{item.name}</div>
                      <div className="text-xs text-[var(--ss-muted)]">
                        {item.category || 'General'}
                        {item.sku ? ` · ${item.sku}` : ''}
                      </div>
                    </div>
                    <StatusBadge
                      label={`${stock} in stock`}
                      tone={stock <= 0 ? 'out_of_stock' : 'low_stock'}
                    />
                  </button>
                )
              })}
            </div>
          )}
        </BoldCard>
      </div>

      {/* Top Selling Products & Recent Activity */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-3 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold">Top Selling Products</h3>
            <button
              type="button"
              onClick={() => navigate('/sales')}
              className="cursor-pointer text-xs font-bold text-[var(--ss-blue)] hover:underline"
            >
              Full sales report
            </button>
          </div>
          <BoldTable
            columns={topProductColumns}
            data={summary.top_selling_products}
            keyExtractor={(p) => p.product_id}
            emptyMessage="No product sales recorded in this date range."
            onRowClick={(p) => navigate(`/inventory/${p.product_id}`)}
          />
        </div>

        <BoldCard className="space-y-4">
          <h3 className="text-base font-bold">Recent Activity</h3>

          <div className="space-y-2">
            <div className="text-xs font-bold uppercase tracking-wider text-[var(--ss-muted)]">
              Last Import
            </div>
            {summary.last_import ? (
              <div className="rounded-xl border-2 border-[var(--ss-border)] bg-[var(--ss-raised)] p-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-bold">{summary.last_import.file_name}</span>
                  <StatusBadge label={summary.last_import.status} tone="info" />
                </div>
                <div className="mt-1 text-[var(--ss-muted)]">
                  {summary.last_import.success_count}/{summary.last_import.total_rows} rows ·{' '}
                  {formatDateTime(summary.last_import.created_at)}
                </div>
              </div>
            ) : (
              <p className="text-xs text-[var(--ss-muted)]">No imports yet.</p>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[var(--ss-muted)]">
                Recent Bills
              </span>
              <button
                type="button"
                onClick={() => navigate('/sales')}
                className="cursor-pointer text-xs font-bold text-[var(--ss-blue)] hover:underline"
              >
                All bills
              </button>
            </div>
            {recentBills.length === 0 ? (
              <p className="text-xs text-[var(--ss-muted)]">No bills recorded yet.</p>
            ) : (
              <div className="space-y-2">
                {recentBills.map((bill) => (
                  <div
                    key={bill.id}
                    className="flex items-center justify-between rounded-xl border border-[var(--ss-border)]/30 bg-[var(--ss-raised)] px-3 py-2 text-xs"
                  >
                    <div>
                      <div className="font-mono font-bold">{bill.bill_no}</div>
                      <div className="text-[var(--ss-muted)]">
                        {formatDateTime(bill.sale_date)}
                      </div>
                    </div>
                    <div className="font-bold">{formatINR(bill.total_amount)}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </BoldCard>
      </div>
    </div>
  )
}

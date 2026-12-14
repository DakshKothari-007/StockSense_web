import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Download, FileSpreadsheet, Package, Plus, RefreshCw, Search } from 'lucide-react'
import {
  BoldButton,
  BoldCard,
  BoldChip,
  BoldDialog,
  BoldInput,
  BoldTable,
  EmptyState,
  ExpiryBadge,
  PageHeader,
  StatusBadge,
  useToast,
  type TableColumn,
} from '../../components'
import { ProductAvatar } from '../../components/ProductAvatar'
import { useDebounce } from '../../hooks/useDebounce'
import { inventoryService } from '../../services'
import { useAuth } from '../../store/AuthContext'
import { useDataRefresh } from '../../store/DataRefreshContext'
import type { InventoryProduct } from '../../types/inventory'
import { normalizeApiError } from '../../utils/apiError'
import { formatINR } from '../../utils/formatters'

const FILTER_OPTIONS = [
  { label: 'All Products', value: '0' },
  { label: 'Low Stock', value: '1' },
  { label: 'Slow Moving', value: '2' },
]

const EXPIRY_FILTER_OPTIONS = [
  { label: 'All', value: '' },
  { label: 'Expiring in 30 days', value: 'at_risk' },
  { label: 'Expiring in 10 days', value: 'urgent' },
  { label: 'Expired', value: 'expired' },
]

function extractUnits(p: InventoryProduct): number {
  return p.raw_units ?? (Number(p.units) || 0)
}

function extractPrice(p: InventoryProduct): number {
  if (typeof p.raw_price === 'number') return p.raw_price
  return Number(String(p.price ?? 0).replace(/[₹,]/g, '').trim()) || 0
}

export function InventoryPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const { showToast } = useToast()
  const { isStaff } = useAuth()
  const { dataVersion, markStale } = useDataRefresh()
  const hasLoadedRef = useRef(false)

  const [products, setProducts] = useState<InventoryProduct[]>([])
  const [totalCount, setTotalCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const [search, setSearch] = useState('')
  const debouncedSearch = useDebounce(search, 350)
  const [filter, setFilter] = useState('0')
  const [expiryFilter, setExpiryFilter] = useState(() => searchParams.get('expiry') || '')
  const [page, setPage] = useState(1)
  const limit = 20

  const [exportDialogOpen, setExportDialogOpen] = useState(false)
  const [exportFileName, setExportFileName] = useState(
    `stocksense_products_${new Date().toISOString().slice(0, 10)}.csv`
  )
  const [exporting, setExporting] = useState(false)
  const [writeOffProduct, setWriteOffProduct] = useState<InventoryProduct | null>(null)
  const [writingOff, setWritingOff] = useState(false)

  const loadProducts = useCallback(async (quiet?: unknown) => {
    if (quiet !== true) {
      setLoading(true)
    }
    setErrorMessage(null)
    try {
      const res = await inventoryService.getProducts({
        search: debouncedSearch.trim() || undefined,
        filter: filter === '0' ? undefined : filter,
        expiry: expiryFilter || undefined,
        page,
        limit,
      })
      const data = res.data as { products?: InventoryProduct[]; total_count?: number; total_products?: number } | undefined
      setProducts(data?.products ?? [])
      setTotalCount(data?.total_count ?? data?.total_products ?? 0)
    } catch (err) {
      setErrorMessage(normalizeApiError(err, 'Failed to load inventory.').message)
    } finally {
      hasLoadedRef.current = true
      setLoading(false)
    }
  }, [debouncedSearch, filter, expiryFilter, page])

  useEffect(() => {
    loadProducts(hasLoadedRef.current)
  }, [loadProducts, dataVersion])

  const handleExportCsv = async () => {
    setExporting(true)
    try {
      const blob = await inventoryService.exportProductsCsv()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      const cleanName = exportFileName.trim() || 'stocksense_products.csv'
      a.download = cleanName.endsWith('.csv') ? cleanName : `${cleanName}.csv`
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
      setExportDialogOpen(false)
      showToast({ type: 'success', title: 'CSV exported', message: a.download })
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Export failed',
        message: normalizeApiError(err, 'Could not export products.').message,
      })
    } finally {
      setExporting(false)
    }
  }

  const handleWriteOffExpired = async () => {
    if (!writeOffProduct || writingOff) return
    setWritingOff(true)
    try {
      const res = await inventoryService.writeOffExpired(Number(writeOffProduct.id))
      const unitsRemoved = Math.round(Number(res.data?.units_removed ?? extractUnits(writeOffProduct)))
      const loss = Math.round(Number(res.data?.loss ?? 0))
      showToast({
        type: 'success',
        title: `${unitsRemoved} units removed, loss Rs ${loss}`,
        message: writeOffProduct.name,
      })
      setWriteOffProduct(null)
      markStale()
      window.dispatchEvent(new Event('stocksense:notifications-updated'))
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Write-off failed',
        message: normalizeApiError(err, 'Could not remove expired stock.').message,
      })
    } finally {
      setWritingOff(false)
    }
  }

  const columns: TableColumn<InventoryProduct>[] = [
    {
      key: 'name',
      header: 'Product',
      render: (p) => (
        <div className="flex items-center gap-3">
          <ProductAvatar name={p.name} category={p.category} iconKey={p.icon_key} size="sm" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="truncate font-bold">{p.name}</span>
              <ExpiryBadge
                expiryStatus={p.expiry_status}
                daysToExpiry={p.days_to_expiry}
                onClick={!isStaff ? () => navigate(`/inventory/expiry-plan?product=${p.id}`) : undefined}
              />
              {p.active_offer && (
                <span className="rounded-md border border-[var(--ss-border)] bg-emerald-200 px-1.5 py-0.5 text-[10px] font-bold text-[#0B1230]">
                  Offer {Math.round(p.active_offer.pct)}%
                  {p.active_offer.applies_to_units != null ? ` · ${p.active_offer.applies_to_units} units` : ''}
                </span>
              )}
            </div>
            <div className="font-mono text-[11px] text-[var(--ss-muted)]">{p.sku}</div>
            {(p.expired_units ?? 0) > 0 && (
              <div className="text-[11px] text-[var(--ss-muted)]">
                {(p.usable_units ?? extractUnits(p)) <= 0
                  ? `All ${extractUnits(p)} units expired`
                  : `${p.usable_units ?? extractUnits(p)} usable · ${p.expired_units} expired`}
              </div>
            )}
            {p.batch_units != null &&
              p.total_units != null &&
              p.batch_units < p.total_units &&
              p.expiry_date && (
                <div className="text-[11px] text-[var(--ss-muted)]">
                  {p.batch_units} of {p.total_units} units expire{' '}
                  {new Date(`${p.expiry_date}T00:00:00`).toLocaleDateString('en-GB', {
                    day: 'numeric',
                    month: 'short',
                  })}
                </div>
              )}
          </div>
        </div>
      ),
    },
    { key: 'category', header: 'Category', render: (p) => p.category || 'General' },
    {
      key: 'price',
      header: 'Selling Price',
      align: 'right',
      render: (p) => formatINR(extractPrice(p)),
    },
    {
      key: 'units',
      header: 'Stock',
      align: 'right',
      render: (p) => `${extractUnits(p)} units`,
    },
    {
      key: 'status',
      header: 'Status',
      align: 'center',
      render: (p) => {
        const units = extractUnits(p)
        const usableUnits = p.usable_units ?? units
        const min = p.min_stock_threshold ?? 10
        const backendStatus = (p.status || '').toLowerCase()
        const isOut = backendStatus.includes('out of stock') || usableUnits <= 0
        const isLow = !isOut && (backendStatus.includes('low stock') || (min > 0 && usableUnits <= min))
        const showRemoveBtn = !isStaff && p.expiry_status === 'expired' && units > 0
        return (
          <div className="flex flex-col items-center gap-1">
            {isOut ? (
              <StatusBadge label="Out of stock" tone="out_of_stock" />
            ) : isLow ? (
              <StatusBadge label="Low stock" tone="low_stock" />
            ) : (
              <StatusBadge label="In stock" tone="in_stock" />
            )}
            {showRemoveBtn && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  setWriteOffProduct(p)
                }}
                className="cursor-pointer rounded-lg border border-[#E5484D] bg-[#E5484D]/10 px-2 py-0.5 text-[10px] font-bold text-[#E5484D] hover:bg-[#E5484D] hover:text-white"
              >
                Remove expired stock
              </button>
            )}
          </div>
        )
      },
    },
  ]

  const totalPages = Math.max(1, Math.ceil(totalCount / limit))

  return (
    <div className="space-y-5">
      <PageHeader
        title="Product Inventory"
        subtitle={`${totalCount} product(s) matching current filter`}
        actions={
          !isStaff ? (
            <>
              <BoldButton
                size="sm"
                variant="secondary"
                leftIcon={<Download className="h-4 w-4" />}
                onClick={() => setExportDialogOpen(true)}
              >
                Export CSV
              </BoldButton>
              <BoldButton
                size="sm"
                variant="secondary"
                leftIcon={<FileSpreadsheet className="h-4 w-4" />}
                onClick={() => navigate('/inventory/import')}
              >
                Import
              </BoldButton>
              <BoldButton
                size="sm"
                variant="primary"
                leftIcon={<Plus className="h-4 w-4" />}
                onClick={() => navigate('/inventory/add')}
              >
                Add product
              </BoldButton>
            </>
          ) : undefined
        }
      />

      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="w-full md:max-w-sm">
          <BoldInput
            placeholder="Search by name, SKU or barcode..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1)
            }}
            leftIcon={<Search className="h-4 w-4" />}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {FILTER_OPTIONS.map((opt) => (
            <BoldChip
              key={opt.value}
              label={opt.label}
              selected={filter === opt.value}
              onClick={() => {
                setFilter(opt.value)
                setPage(1)
              }}
            />
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-bold uppercase tracking-wider text-[var(--ss-muted)]">Expiry:</span>
        {EXPIRY_FILTER_OPTIONS.map((opt) => (
          <BoldChip
            key={opt.value || 'all'}
            label={opt.label}
            selected={expiryFilter === opt.value}
            onClick={() => {
              setExpiryFilter(opt.value)
              setPage(1)
              if (opt.value) {
                setSearchParams({ expiry: opt.value })
              } else {
                setSearchParams({})
              }
            }}
          />
        ))}
      </div>

      {errorMessage ? (
        <BoldCard className="space-y-3 text-center">
          <p className="text-sm font-semibold text-[#E5484D]">{errorMessage}</p>
          <BoldButton size="sm" leftIcon={<RefreshCw className="h-4 w-4" />} onClick={loadProducts}>
            Retry
          </BoldButton>
        </BoldCard>
      ) : !loading && products.length === 0 ? (
        <EmptyState
          icon={<Package className="h-6 w-6" />}
          title="No products found"
          description={
            debouncedSearch || filter !== '0'
              ? 'Try clearing your search or filter chip.'
              : isStaff
                ? 'No products are in the inventory yet.'
                : 'Add your first product or import a CSV/XLSX sheet to get started.'
          }
          action={
            !isStaff ? (
              <BoldButton
                size="sm"
                leftIcon={<Plus className="h-4 w-4" />}
                onClick={() => navigate('/inventory/add')}
              >
                Add product
              </BoldButton>
            ) : undefined
          }
        />
      ) : (
        <BoldTable
          columns={columns}
          data={products}
          keyExtractor={(p) => p.id}
          loading={loading}
          emptyMessage="No products found."
          onRowClick={(p) => navigate(`/inventory/${p.id}`)}
        />
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-2">
          <span className="text-xs font-semibold text-[var(--ss-muted)]">
            Page {page} of {totalPages}
          </span>
          <div className="flex gap-2">
            <BoldButton
              size="sm"
              variant="secondary"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </BoldButton>
            <BoldButton
              size="sm"
              variant="secondary"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Next
            </BoldButton>
          </div>
        </div>
      )}

      <BoldDialog
        open={exportDialogOpen}
        onClose={() => setExportDialogOpen(false)}
        title="Export Inventory CSV"
        description="Download all shop products as a UTF-8 CSV file."
        footer={
          <>
            <BoldButton variant="secondary" size="sm" onClick={() => setExportDialogOpen(false)}>
              Cancel
            </BoldButton>
            <BoldButton variant="primary" size="sm" loading={exporting} onClick={handleExportCsv}>
              Download CSV
            </BoldButton>
          </>
        }
      >
        <BoldInput
          label="File Name"
          value={exportFileName}
          onChange={(e) => setExportFileName(e.target.value)}
        />
      </BoldDialog>

      <BoldDialog
        open={Boolean(writeOffProduct)}
        onClose={() => !writingOff && setWriteOffProduct(null)}
        title="Remove expired stock?"
        description={
          writeOffProduct
            ? (() => {
                const u = extractUnits(writeOffProduct)
                const cost = writeOffProduct.raw_cost_price ?? (Number(String(writeOffProduct.cost_price ?? 0).replace(/[₹,]/g, '')) || 0)
                const estLoss = Math.round(u * cost)
                return `Remove ${u} units of ${writeOffProduct.name}? Loss at cost: Rs ${estLoss}. This cannot be undone.`
              })()
            : undefined
        }
        footer={
          <>
            <BoldButton variant="secondary" size="sm" disabled={writingOff} onClick={() => setWriteOffProduct(null)}>
              Cancel
            </BoldButton>
            <BoldButton variant="danger" size="sm" loading={writingOff} onClick={() => void handleWriteOffExpired()}>
              Remove
            </BoldButton>
          </>
        }
      />
    </div>
  )
}

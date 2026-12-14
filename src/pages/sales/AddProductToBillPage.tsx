import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Plus, ScanBarcode, Search, X } from 'lucide-react'
import { BoldButton, BoldCard, BoldChip, BoldDialog, BoldInput, SkeletonTable, StatusBadge } from '../../components'
import { ExpiryBadge } from '../../components/ExpiryBadge'
import { BarcodeScannerDialog, type ScannerStatusBanner } from '../../components/BarcodeScannerDialog'
import { ProductAvatar } from '../../components/ProductAvatar'
import { useDebounce } from '../../hooks/useDebounce'
import { inventoryService } from '../../services'
import { useRecordSale } from '../../store/RecordSaleContext'
import type { InventoryProduct } from '../../types/inventory'
import { findProductsByExactSku, isExactSkuMatch } from '../../utils/barcodeSku'
import { formatINR } from '../../utils/formatters'

const FILTERS = [
  { label: 'ALL', value: '0' },
  { label: 'FAST SELLING', value: 'fast' },
  { label: 'LOW STOCK', value: '1' },
]

export function AddProductToBillPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const initialQuery = searchParams.get('q') || ''
  const isMultiInitial = searchParams.get('multi') === '1'

  const { items: billItems, addProductToBill } = useRecordSale()

  const [search, setSearch] = useState(initialQuery)
  const debouncedSearch = useDebounce(search, 300)
  const [selectedFilter, setSelectedFilter] = useState('0')
  const [products, setProducts] = useState<InventoryProduct[]>([])
  const [loading, setLoading] = useState(true)
  const [scannerOpen, setScannerOpen] = useState(false)
  const [scanBanner, setScanBanner] = useState<ScannerStatusBanner | null>(() =>
    isMultiInitial && initialQuery
      ? { message: 'Multiple products match this barcode. Pick one below.', tone: 'warning' }
      : null
  )
  const [expiredConfirmProduct, setExpiredConfirmProduct] = useState<InventoryProduct | null>(null)
  const searchInputRef = useRef<HTMLInputElement | null>(null)

  const fetchProducts = useCallback(async () => {
    setLoading(true)
    try {
      const res = await inventoryService.getProducts({
        search: debouncedSearch.trim() || undefined,
        filter: selectedFilter === '1' ? 'low_stock' : undefined,
      })
      const d = res.data as { products?: InventoryProduct[] } | undefined
      const list = d?.products ?? []
      if (isMultiInitial && debouncedSearch.trim() === initialQuery.trim()) {
        setProducts(list.filter((p) => isExactSkuMatch(p.sku, initialQuery)))
      } else {
        setProducts(list)
      }
    } catch {
      setProducts([])
    } finally {
      setLoading(false)
    }
  }, [debouncedSearch, selectedFilter, isMultiInitial, initialQuery])

  useEffect(() => {
    fetchProducts()
  }, [fetchProducts])

  const totalUnitsInBill = billItems.reduce((acc, i) => acc + i.quantity, 0)

  const handleClose = () => {
    setSearch('')
    setSelectedFilter('0')
    navigate('/sales/record')
  }

  const handleBarcodeLookup = async (rawCode: string, fromCamera: boolean) => {
    const code = rawCode.trim()
    if (!code) return
    try {
      const exactMatches = await findProductsByExactSku(code)
      if (exactMatches.length === 0) {
        if (!fromCamera && !/^\d{5,18}$/.test(code)) {
          return
        }
        setScanBanner({
          message: 'No product with this barcode.',
          tone: 'warning',
          actionLabel: 'Add product',
          onAction: () => {
            setScannerOpen(false)
            navigate(`/inventory/add?sku=${encodeURIComponent(code)}`)
          },
        })
        return
      }

      if (exactMatches.length > 1) {
        setScannerOpen(false)
        setSearch(code)
        setProducts(exactMatches)
        setScanBanner({
          message: 'Multiple products match this barcode. Pick one below.',
          tone: 'warning',
        })
        return
      }

      const product = exactMatches[0]
      const pid = Number(product.id)
      const stock = product.raw_units ?? (Number(product.units) || 0)
      const name = product.name || 'Product'
      const existingQty = billItems.find((i) => i.productId === pid)?.quantity ?? 0

      if (stock <= 0) {
        setScanBanner({ message: `${name} is out of stock.`, tone: 'error' })
        return
      }
      if (existingQty >= stock) {
        setScanBanner({ message: `Only ${stock} in stock for ${name}.`, tone: 'warning' })
        return
      }

      if (product.expiry_status === 'expired') {
        setExpiredConfirmProduct(product)
        return
      }
      addProductToBill(product)
      setScanBanner({ message: `Added: ${name}`, tone: 'success' })
      if (!fromCamera) {
        setSearch('')
      }
    } catch {
      setScanBanner({ message: 'Could not look up barcode. Try again.', tone: 'error' })
    } finally {
      if (!fromCamera) {
        setTimeout(() => searchInputRef.current?.focus(), 0)
      }
    }
  }

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (search.trim()) {
      void handleBarcodeLookup(search, false)
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex items-center justify-between gap-3">
        <BoldButton
          size="sm"
          variant="secondary"
          leftIcon={<ArrowLeft className="h-4 w-4" />}
          onClick={handleClose}
        >
          Back to Bill
        </BoldButton>
        <BoldButton size="sm" onClick={handleClose}>
          {totalUnitsInBill > 0 ? `Done · ${totalUnitsInBill} units` : 'Done'}
        </BoldButton>
      </div>

      <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <BoldInput
            ref={searchInputRef}
            placeholder="Search name, SKU or barcode (press Enter)"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            leftIcon={<Search className="h-4 w-4" />}
            rightElement={
              search ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearch('')
                    searchInputRef.current?.focus()
                  }}
                  aria-label="Clear search"
                  className="cursor-pointer rounded p-1 text-[var(--ss-muted)] hover:text-[var(--ss-ink)]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : undefined
            }
          />
        </div>
        <BoldButton
          type="button"
          variant="primary"
          leftIcon={<ScanBarcode className="h-4 w-4" />}
          onClick={() => {
            setScanBanner(null)
            setScannerOpen(true)
          }}
        >
          Scan
        </BoldButton>
      </form>

      {scanBanner && !scannerOpen && (
        <div
          className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-[var(--ss-border)] px-3.5 py-2.5 text-xs font-bold ${scanBanner.tone === 'error'
            ? 'bg-[#E5484D] text-white'
            : scanBanner.tone === 'warning'
              ? 'bg-[#FFD6A5] text-[#0B1230]'
              : 'bg-[#C9F7D5] text-[#0B1230]'
            }`}
        >
          <span>{scanBanner.message}</span>
          <div className="flex items-center gap-2">
            {scanBanner.actionLabel && scanBanner.onAction && (
              <BoldButton size="sm" variant="secondary" onClick={scanBanner.onAction}>
                {scanBanner.actionLabel}
              </BoldButton>
            )}
            <button
              type="button"
              onClick={() => setScanBanner(null)}
              aria-label="Dismiss message"
              className="cursor-pointer rounded p-1 hover:bg-black/10"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <BoldChip
            key={f.value}
            label={f.label}
            selected={selectedFilter === f.value}
            onClick={() => setSelectedFilter(f.value)}
          />
        ))}
      </div>

      {loading ? (
        <SkeletonTable rows={5} />
      ) : products.length === 0 ? (
        <BoldCard className="py-10 text-center text-sm text-[var(--ss-muted)]">
          No products found matching your search.
        </BoldCard>
      ) : (
        <div className="space-y-3">
          {products.map((product) => {
            const pid = Number(product.id)
            const stock = product.raw_units ?? (Number(product.units) || 0)
            const price =
              product.raw_price ?? (Number(String(product.price ?? 0).replace(/[₹,]/g, '')) || 0)
            const inBillQty = billItems.find((i) => i.productId === pid)?.quantity ?? 0
            const isOutOfStock = stock <= 0

            return (
              <BoldCard
                key={pid}
                className={`flex items-center justify-between gap-3 p-4 ${isOutOfStock ? 'opacity-50' : ''
                  }`}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <ProductAvatar
                    name={product.name}
                    category={product.category}
                    iconKey={product.icon_key}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="truncate text-sm font-bold">{product.name}</span>
                      <ExpiryBadge expiryStatus={product.expiry_status} daysToExpiry={product.days_to_expiry} />
                      {product.active_offer && (
                        <span className="rounded-md border border-[var(--ss-border)] bg-emerald-200 px-1.5 py-0.5 text-[10px] font-bold text-[#0B1230]">
                          {product.active_offer.applies_to_units != null
                            ? `${Math.round(product.active_offer.pct)}% off on first ${product.active_offer.applies_to_units} units`
                            : `${Math.round(product.active_offer.pct)}% off`}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-[var(--ss-muted)]">
                      {product.active_offer ? (
                        <>
                          <span className="font-bold text-[var(--ss-ink)]">
                            {formatINR(product.active_offer.offer_price)}
                          </span>
                          <span className="line-through opacity-70">
                            {formatINR(product.active_offer.original_price)}
                          </span>
                        </>
                      ) : (
                        <span>{formatINR(price)}</span>
                      )}
                      <span>· {stock} in stock</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {inBillQty > 0 && <StatusBadge label={`${inBillQty} in bill`} tone="info" />}
                  <BoldButton
                    size="sm"
                    disabled={isOutOfStock || inBillQty >= stock}
                    leftIcon={<Plus className="h-3.5 w-3.5" />}
                    onClick={() => {
                      if (product.expiry_status === 'expired') {
                        setExpiredConfirmProduct(product)
                      } else {
                        addProductToBill(product)
                      }
                    }}
                  >
                    Add
                  </BoldButton>
                </div>
              </BoldCard>
            )
          })}
        </div>
      )}

      <BarcodeScannerDialog
        open={scannerOpen}
        title="Scan product barcode"
        keepOpenOnScan
        statusBanner={scanBanner}
        onScan={(code) => handleBarcodeLookup(code, true)}
        onClose={() => setScannerOpen(false)}
      />

      <BoldDialog
        open={Boolean(expiredConfirmProduct)}
        onClose={() => setExpiredConfirmProduct(null)}
        title="Expired product"
        description={
          expiredConfirmProduct
            ? `${expiredConfirmProduct.name} expired on ${expiredConfirmProduct.expiry_date || 'an earlier date'}. Sell anyway?`
            : undefined
        }
        footer={
          <>
            <BoldButton variant="secondary" size="sm" onClick={() => setExpiredConfirmProduct(null)}>
              Cancel
            </BoldButton>
            <BoldButton
              variant="danger"
              size="sm"
              onClick={() => {
                if (expiredConfirmProduct) {
                  addProductToBill(expiredConfirmProduct)
                  setScanBanner({ message: `Added: ${expiredConfirmProduct.name}`, tone: 'warning' })
                }
                setExpiredConfirmProduct(null)
              }}
            >
              Sell anyway
            </BoldButton>
          </>
        }
      />
    </div>
  )
}

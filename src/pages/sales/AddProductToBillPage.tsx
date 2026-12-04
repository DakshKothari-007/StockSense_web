import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, Plus, Search } from 'lucide-react'
import { BoldButton, BoldCard, BoldChip, BoldInput, SkeletonTable, StatusBadge } from '../../components'
import { ProductAvatar } from '../../components/ProductAvatar'
import { useDebounce } from '../../hooks/useDebounce'
import { inventoryService } from '../../services'
import { useRecordSale } from '../../store/RecordSaleContext'
import type { InventoryProduct } from '../../types/inventory'
import { formatINR } from '../../utils/formatters'

const FILTERS = [
  { label: 'ALL', value: '0' },
  { label: 'FAST SELLING', value: 'fast' },
  { label: 'LOW STOCK', value: '1' },
]

export function AddProductToBillPage() {
  const navigate = useNavigate()
  const { items: billItems, addProductToBill } = useRecordSale()

  const [search, setSearch] = useState('')
  const debouncedSearch = useDebounce(search, 300)
  const [selectedFilter, setSelectedFilter] = useState('0')
  const [products, setProducts] = useState<InventoryProduct[]>([])
  const [loading, setLoading] = useState(true)

  const fetchProducts = useCallback(async () => {
    setLoading(true)
    try {
      const res = await inventoryService.getProducts({
        search: debouncedSearch.trim() || undefined,
        filter: selectedFilter === '1' ? 'low_stock' : undefined,
      })
      const d = res.data as { products?: InventoryProduct[] } | undefined
      setProducts(d?.products ?? [])
    } catch {
      setProducts([])
    } finally {
      setLoading(false)
    }
  }, [debouncedSearch, selectedFilter])

  useEffect(() => {
    fetchProducts()
  }, [fetchProducts])

  // Clear search and filter state when leaving
  useEffect(() => {
    return () => {
      setSearch('')
      setSelectedFilter('0')
    }
  }, [])

  const totalUnitsInBill = billItems.reduce((acc, i) => acc + i.quantity, 0)

  const handleClose = () => {
    setSearch('')
    setSelectedFilter('0')
    navigate('/sales/record')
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

      <BoldInput
        placeholder="Search name, SKU or barcode"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        leftIcon={<Search className="h-4 w-4" />}
      />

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
                className={`flex items-center justify-between gap-3 p-4 ${
                  isOutOfStock ? 'opacity-50' : ''
                }`}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <ProductAvatar name={product.name} category={product.category} iconKey={product.icon_key} size="sm" />
                  <div className="min-w-0">
                    <div className="truncate text-sm font-bold">{product.name}</div>
                    <div className="text-xs text-[var(--ss-muted)]">
                      {formatINR(price)} · {stock} in stock
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {inBillQty > 0 && <StatusBadge label={`${inBillQty} in bill`} tone="info" />}
                  <BoldButton
                    size="sm"
                    disabled={isOutOfStock || inBillQty >= stock}
                    leftIcon={<Plus className="h-3.5 w-3.5" />}
                    onClick={() => addProductToBill(product)}
                  >
                    Add
                  </BoldButton>
                </div>
              </BoldCard>
            )
          })}
        </div>
      )}
    </div>
  )
}

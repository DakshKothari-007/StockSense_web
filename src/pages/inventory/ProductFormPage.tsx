import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ScanBarcode, Sparkles } from 'lucide-react'
import { BoldButton, BoldCard, BoldInput, BoldSelect, BoldTextarea, SkeletonCard, useToast } from '../../components'
import { ProductAvatar } from '../../components/ProductAvatar'
import { ProductIconPickerDialog } from '../../components/ProductIconPickerDialog'
import { BarcodeScannerDialog } from '../../components/BarcodeScannerDialog'
import { inventoryService } from '../../services'
import { useDataRefresh } from '../../store/DataRefreshContext'
import type { InventoryProduct, ProductDetailData } from '../../types/inventory'
import { normalizeApiError } from '../../utils/apiError'
import { findProductsByExactSku } from '../../utils/barcodeSku'
import { getProductIconName } from '../../utils/productIconCatalog'

const CATEGORIES = ['General', 'Dairy', 'Beverages', 'Snacks', 'Groceries', 'Personal Care', 'Pharmacy', 'Kitchen']

export function ProductFormPage() {
  const { id } = useParams<{ id: string }>()
  const isEdit = Boolean(id)
  const [searchParams] = useSearchParams()
  const suggestedPrice = searchParams.get('suggestedPrice')
  const prefilledSku = searchParams.get('sku') || ''

  const navigate = useNavigate()
  const { showToast } = useToast()
  const { markStale } = useDataRefresh()

  const [loading, setLoading] = useState(isEdit)
  const [saving, setSaving] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [scannerOpen, setScannerOpen] = useState(false)
  const [duplicateProduct, setDuplicateProduct] = useState<InventoryProduct | null>(null)

  const [name, setName] = useState('')
  const [sku, setSku] = useState(prefilledSku)
  const [category, setCategory] = useState('General')
  const [description, setDescription] = useState('')
  const [price, setPrice] = useState(suggestedPrice || '')
  const [costPrice, setCostPrice] = useState('')
  const [units, setUnits] = useState('')
  const [minThreshold, setMinThreshold] = useState('10')
  const [mfgDate, setMfgDate] = useState('')
  const [expiryDate, setExpiryDate] = useState('')
  const [iconKey, setIconKey] = useState<string>('')
  const [iconAuto, setIconAuto] = useState(false)
  const [iconTouched, setIconTouched] = useState(false)
  const [showIconPicker, setShowIconPicker] = useState(false)

  useEffect(() => {
    if (!isEdit || !id) return
    let cancelled = false
    setLoading(true)
    inventoryService
      .getProductDetail({ id })
      .then((res) => {
        if (cancelled) return
        const d = res.data as unknown as { product?: ProductDetailData } & ProductDetailData
        const p = d.product ?? d
        setName(p.name || '')
        setSku(p.sku || '')
        setCategory(p.category || 'General')
        setDescription(p.description || '')
        setPrice(
          suggestedPrice ||
          String(p.raw_price ?? (Number(String(p.price ?? 0).replace(/[₹,]/g, '')) || 0))
        )
        setCostPrice(
          String(p.raw_cost_price ?? (Number(String(p.cost_price ?? 0).replace(/[₹,]/g, '')) || 0))
        )
        setUnits(String(p.raw_units ?? (Number(p.units) || 0)))
        setMinThreshold(String(p.min_stock_threshold ?? 10))
        setMfgDate(p.mfg_date || '')
        setExpiryDate(p.expiry_date || '')
        setIconKey(p.icon_key || '')
        setIconAuto(false)
        setIconTouched(false)
      })
      .catch((err) => {
        if (!cancelled) setErrorMessage(normalizeApiError(err, 'Failed to load product.').message)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [id, isEdit, suggestedPrice])

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setErrorMessage(null)

    const priceNum = Number(price)
    const costNum = costPrice.trim() ? Number(costPrice) : 0
    const unitsNum = Number(units)
    const minNum = Number(minThreshold || 10)

    if (!name.trim()) {
      setErrorMessage('Product name is required.')
      return
    }
    if (Number.isNaN(priceNum) || priceNum < 0) {
      setErrorMessage('Selling price must be 0 or greater.')
      return
    }
    if (Number.isNaN(unitsNum) || unitsNum < 0) {
      setErrorMessage('Units in stock must be 0 or greater.')
      return
    }

    setSaving(true)
    try {
      if (isEdit && id) {
        await inventoryService.updateProduct({
          id,
          name: name.trim(),
          new_sku: sku.trim() || undefined,
          category,
          description: description.trim(),
          price: priceNum,
          cost_price: costNum,
          units: Math.floor(unitsNum),
          min_stock_threshold: Math.floor(minNum),
          mfg_date: mfgDate.trim() || null,
          expiry_date: expiryDate.trim() || null,
          icon_key: iconTouched && !iconAuto ? (iconKey || undefined) : undefined,
          icon_auto: iconTouched && iconAuto ? true : undefined,
        })
        markStale()
        window.dispatchEvent(new Event('stocksense:notifications-updated'))
        showToast({ type: 'success', title: 'Product updated', message: name.trim() })
        navigate(`/inventory/${id}`, { replace: true })
      } else {
        await inventoryService.addProduct({
          name: name.trim(),
          sku: sku.trim() || undefined,
          category,
          description: description.trim() || undefined,
          price: priceNum,
          cost_price: costNum,
          units: Math.floor(unitsNum),
          min_stock_threshold: Math.floor(minNum),
          mfg_date: mfgDate.trim() || null,
          expiry_date: expiryDate.trim() || null,
          icon_key: iconKey || undefined,
        })
        markStale()
        showToast({ type: 'success', title: 'Product added', message: name.trim() })
        window.dispatchEvent(new Event('stocksense:notifications-updated'))
        navigate('/inventory', { replace: true })
      }
    } catch (err) {
      setErrorMessage(normalizeApiError(err, 'Failed to save product.').message)
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return <SkeletonCard />
  }

  const priceNumPreview = Number(price)
  const costNumPreview = Number(costPrice)
  const isBelowCostPrice =
    price.trim().length > 0 &&
    costPrice.trim().length > 0 &&
    !Number.isNaN(priceNumPreview) &&
    !Number.isNaN(costNumPreview) &&
    priceNumPreview > 0 &&
    costNumPreview > priceNumPreview

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <BoldButton
        size="sm"
        variant="secondary"
        leftIcon={<ArrowLeft className="h-4 w-4" />}
        onClick={() => navigate(-1)}
      >
        Back
      </BoldButton>

      <BoldCard className="space-y-5">
        <div>
          <h2 className="text-xl font-bold tracking-tight">
            {isEdit ? 'Edit Product' : 'Add Product'}
          </h2>
          <p className="text-xs text-[var(--ss-muted)]">
            {isEdit ? 'Update pricing, stock, or category.' : 'Create a new product in your shop inventory.'}
          </p>
        </div>

        {suggestedPrice && (
          <div className="flex items-center gap-2 rounded-xl border-2 border-[var(--ss-border)] bg-[#FFC93C] px-3.5 py-2.5 text-xs font-bold text-[#0B1230]">
            <Sparkles className="h-4 w-4 shrink-0" />
            <span>Suggested by Slow-moving insight. Review and Save.</span>
          </div>
        )}

        {errorMessage && (
          <div className="rounded-xl border-2 border-[var(--ss-border)] bg-[#E5484D] px-3.5 py-2.5 text-xs font-semibold text-white">
            {errorMessage}
          </div>
        )}

        {duplicateProduct && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-[var(--ss-border)] bg-[#FFD6A5] px-3.5 py-2.5 text-xs font-bold text-[#0B1230]">
            <span>
              A product with this barcode already exists ({duplicateProduct.name}).
            </span>
            <BoldButton
              size="sm"
              variant="secondary"
              onClick={() => navigate(`/inventory/${duplicateProduct.id}/edit`)}
            >
              Open existing product
            </BoldButton>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <BoldInput
            label="Product Name"
            placeholder="e.g. Amul Taaza Milk 1L"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <BoldInput
              label="SKU / Barcode"
              placeholder="Auto-generated if empty"
              value={sku}
              onChange={(e) => {
                setSku(e.target.value)
                setDuplicateProduct(null)
              }}
              rightElement={
                <button
                  type="button"
                  onClick={() => setScannerOpen(true)}
                  aria-label="Scan barcode"
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border-2 border-[var(--ss-border)] bg-[#FFC93C] px-2.5 py-1 text-xs font-bold text-[#0B1230] hover:brightness-95"
                >
                  <ScanBarcode className="h-3.5 w-3.5" />
                  <span>Scan</span>
                </button>
              }
            />
            <BoldSelect
              label="Category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </BoldSelect>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <BoldInput
              label="Selling Price (₹)"
              type="number"
              step="0.01"
              min="0"
              placeholder="0.00"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              required
            />
            <BoldInput
              label="Cost Price (₹)"
              type="number"
              step="0.01"
              min="0"
              placeholder="0.00"
              value={costPrice}
              onChange={(e) => setCostPrice(e.target.value)}
            />
          </div>

          {isBelowCostPrice && (
            <div className="rounded-xl border-2 border-[var(--ss-border)] bg-[#FFD6A5] px-3.5 py-2 text-xs font-bold text-[#0B1230]">
              Below cost price · Cost is higher than selling price
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <BoldInput
              label="Units in Stock"
              type="number"
              min="0"
              placeholder="0"
              value={units}
              onChange={(e) => setUnits(e.target.value)}
              required
            />
            <BoldInput
              label="Min Stock Threshold"
              type="number"
              min="0"
              placeholder="10"
              value={minThreshold}
              onChange={(e) => setMinThreshold(e.target.value)}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold uppercase tracking-wider text-[var(--ss-ink)]">
                  Manufacturing date (optional)
                </label>
                {mfgDate && (
                  <button
                    type="button"
                    onClick={() => setMfgDate('')}
                    className="cursor-pointer text-xs font-bold text-[#3D52A0] hover:underline dark:text-[#93C5FD]"
                  >
                    Clear
                  </button>
                )}
              </div>
              <input
                type="date"
                value={mfgDate}
                onChange={(e) => setMfgDate(e.target.value)}
                className="w-full rounded-xl border-2 border-[var(--ss-border)] bg-[var(--ss-card)] px-3 py-2 text-sm font-semibold text-[var(--ss-ink)] focus:outline-none focus:ring-2 focus:ring-[#3D52A0]"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold uppercase tracking-wider text-[var(--ss-ink)]">
                  {isEdit ? 'Nearest batch expiry' : 'Expiry date (optional)'}
                </label>
                {expiryDate && (
                  <button
                    type="button"
                    onClick={() => setExpiryDate('')}
                    className="cursor-pointer text-xs font-bold text-[#3D52A0] hover:underline dark:text-[#93C5FD]"
                  >
                    Clear
                  </button>
                )}
              </div>
              <input
                type="date"
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
                className="w-full rounded-xl border-2 border-[var(--ss-border)] bg-[var(--ss-card)] px-3 py-2 text-sm font-semibold text-[var(--ss-ink)] focus:outline-none focus:ring-2 focus:ring-[#3D52A0]"
              />
            </div>
          </div>
          <p className="-mt-2 text-xs text-[var(--ss-muted)]">
            {isEdit
              ? 'If you add units, these dates apply to the added units. If units stay the same, they correct the nearest batch.'
              : 'Dates apply to the opening stock (one batch).'}
          </p>

          <div className="rounded-xl border-2 border-[var(--ss-border)] bg-[var(--ss-bg)] p-3 shadow-[3px_3px_0px_var(--ss-shadow)]">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setShowIconPicker(true)}
                aria-label="Change product icon"
                className="shrink-0 cursor-pointer rounded-xl focus:outline-none focus:ring-2 focus:ring-[var(--ss-blue)]"
              >
                <ProductAvatar
                  name={name}
                  category={category}
                  iconKey={iconAuto ? null : (iconKey || null)}
                  size="md"
                />
              </button>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[11px] font-bold uppercase tracking-wider text-[var(--ss-ink)]">
                  PRODUCT ICON
                </div>
                <div className="truncate text-xs text-[var(--ss-muted)]">
                  {iconAuto || !iconKey
                    ? 'Auto (matches from name)'
                    : (getProductIconName(iconKey) ?? iconKey.replace(/_/g, ' '))}
                </div>
              </div>
              <BoldButton
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => setShowIconPicker(true)}
                className="shrink-0"
              >
                Change
              </BoldButton>
            </div>
          </div>

          <ProductIconPickerDialog
            open={showIconPicker}
            currentIconKey={iconKey || null}
            isAutoSelected={iconAuto || !iconKey}
            productName={name}
            productCategory={category}
            onSelect={(selectedKey) => {
              if (selectedKey === null) {
                setIconKey('')
                setIconAuto(true)
              } else {
                setIconKey(selectedKey)
                setIconAuto(false)
              }
              setIconTouched(true)
            }}
            onClose={() => setShowIconPicker(false)}
          />

          <BoldTextarea
            label="Description (Optional)"
            placeholder="Notes or pack size"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />

          <div className="flex justify-end gap-2.5 pt-2">
            <BoldButton variant="secondary" onClick={() => navigate(-1)}>
              Cancel
            </BoldButton>
            <BoldButton type="submit" loading={saving}>
              {isEdit ? 'Save changes' : 'Add product'}
            </BoldButton>
          </div>
        </form>
      </BoldCard>

      <BarcodeScannerDialog
        open={scannerOpen}
        title="Scan SKU / Barcode"
        onScan={async (code) => {
          const clean = code.trim()
          setSku(clean)
          setDuplicateProduct(null)
          try {
            const matches = await findProductsByExactSku(clean)
            const currentId = isEdit && id ? Number(id) : null
            const existing = matches.find((p) => Number(p.id) !== currentId) ?? null
            if (existing) {
              setDuplicateProduct(existing)
            }
          } catch {
            // Keep scanned SKU even if duplicate lookup fails
          }
        }}
        onClose={() => setScannerOpen(false)}
      />
    </div>
  )
}

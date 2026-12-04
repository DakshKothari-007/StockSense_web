import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Sparkles } from 'lucide-react'
import { BoldButton, BoldCard, BoldChip, BoldInput, BoldSelect, BoldTextarea, SkeletonCard, useToast } from '../../components'
import { inventoryService } from '../../services'
import type { ProductDetailData } from '../../types/inventory'
import { normalizeApiError } from '../../utils/apiError'

const CATEGORIES = ['General', 'Dairy', 'Beverages', 'Snacks', 'Groceries', 'Personal Care', 'Pharmacy', 'Kitchen']
const ICON_KEYS = ['dairy', 'beverage', 'snacks', 'produce', 'groceries', 'personal_care', 'pharmacy', 'kitchen']

export function ProductFormPage() {
  const { id } = useParams<{ id: string }>()
  const isEdit = Boolean(id)
  const [searchParams] = useSearchParams()
  const suggestedPrice = searchParams.get('suggestedPrice')

  const navigate = useNavigate()
  const { showToast } = useToast()

  const [loading, setLoading] = useState(isEdit)
  const [saving, setSaving] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const [name, setName] = useState('')
  const [sku, setSku] = useState('')
  const [category, setCategory] = useState('General')
  const [description, setDescription] = useState('')
  const [price, setPrice] = useState(suggestedPrice || '')
  const [costPrice, setCostPrice] = useState('')
  const [units, setUnits] = useState('')
  const [minThreshold, setMinThreshold] = useState('10')
  const [iconKey, setIconKey] = useState<string>('')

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
        setIconKey(p.icon_key || '')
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
          description: description.trim() || undefined,
          price: priceNum,
          cost_price: costNum,
          units: Math.floor(unitsNum),
          min_stock_threshold: Math.floor(minNum),
          icon_key: iconKey || null,
        })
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
          icon_key: iconKey || undefined,
        })
        showToast({ type: 'success', title: 'Product added', message: name.trim() })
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
              onChange={(e) => setSku(e.target.value)}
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

          <div className="space-y-1.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--ss-ink)]">
              Product Icon (Optional)
            </div>
            <div className="flex flex-wrap gap-2">
              <BoldChip
                label="Auto"
                selected={iconKey === ''}
                onClick={() => setIconKey('')}
              />
              {ICON_KEYS.map((key) => (
                <BoldChip
                  key={key}
                  label={key.replace('_', ' ')}
                  selected={iconKey === key}
                  onClick={() => setIconKey(key)}
                />
              ))}
            </div>
          </div>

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
    </div>
  )
}

import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Edit, PackagePlus, RefreshCw, Tag, Trash2 } from 'lucide-react'
import { BoldButton, BoldCard, BoldDialog, ExpiryBadge, SkeletonCard, StatusBadge, useToast } from '../../components'
import { ProductAvatar } from '../../components/ProductAvatar'
import { inventoryService, offersService, salesService } from '../../services'
import { useAuth } from '../../store/AuthContext'
import { useDataRefresh } from '../../store/DataRefreshContext'
import type { ProductBatch, ProductDetailData, ProductHistoryPoint } from '../../types/inventory'
import { normalizeApiError } from '../../utils/apiError'
import { formatINR } from '../../utils/formatters'

export function ProductDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { showToast } = useToast()
  const { isStaff } = useAuth()
  const { dataVersion, markStale } = useDataRefresh()
  const hasLoadedRef = useRef(false)

  const [product, setProduct] = useState<ProductDetailData | null>(null)
  const [history, setHistory] = useState<ProductHistoryPoint[]>([])
  const [bundlePartnerName, setBundlePartnerName] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [writeOffDialogOpen, setWriteOffDialogOpen] = useState(false)
  const [writingOff, setWritingOff] = useState(false)
  const [editBatch, setEditBatch] = useState<ProductBatch | null>(null)
  const [batchExpiry, setBatchExpiry] = useState('')
  const [batchMfg, setBatchMfg] = useState('')
  const [batchUnits, setBatchUnits] = useState('')
  const [batchError, setBatchError] = useState<string | null>(null)
  const [savingBatch, setSavingBatch] = useState(false)
  const [assignDateOpen, setAssignDateOpen] = useState(false)
  const [assignExpiry, setAssignExpiry] = useState('')
  const [assignMfg, setAssignMfg] = useState('')
  const [assignUnits, setAssignUnits] = useState('')
  const [assignError, setAssignError] = useState<string | null>(null)
  const [assigningDate, setAssigningDate] = useState(false)

  const loadDetail = useCallback(async (quiet?: unknown) => {
    if (!id) return
    if (quiet !== true) {
      setLoading(true)
    }
    setErrorMessage(null)
    try {
      const [detailRes, historyRes, offersRes] = await Promise.all([
        inventoryService.getProductDetail({ id }),
        isStaff ? Promise.resolve(null) : salesService.getProductHistory({ id }).catch(() => null),
        isStaff ? Promise.resolve(null) : offersService.list('active').catch(() => null),
      ])
      const detailData = detailRes.data as unknown as { product?: ProductDetailData } & ProductDetailData
      const resolvedProduct = detailData.product ?? detailData
      setProduct(resolvedProduct)

      const histData = historyRes?.data as { history?: ProductHistoryPoint[]; points?: ProductHistoryPoint[] } | undefined
      setHistory(histData?.history ?? histData?.points ?? [])

      const offersData = offersRes?.data as {
        offers?: { product_id_1?: number; product_id_2?: number; product_1_name?: string; product_2_name?: string }[]
      } | undefined
      const pidNum = Number(resolvedProduct.id)
      const matchingOffer = (offersData?.offers ?? []).find(
        (o) => Number(o.product_id_1) === pidNum || Number(o.product_id_2) === pidNum
      )
      setBundlePartnerName(
        matchingOffer
          ? Number(matchingOffer.product_id_1) === pidNum
            ? matchingOffer.product_2_name || null
            : matchingOffer.product_1_name || null
          : null
      )
    } catch (err) {
      setErrorMessage(normalizeApiError(err, 'Failed to load product details.').message)
    } finally {
      hasLoadedRef.current = true
      setLoading(false)
    }
  }, [id, isStaff])

  useEffect(() => {
    loadDetail(hasLoadedRef.current)
  }, [loadDetail, dataVersion])

  const handleDelete = async () => {
    if (!product) return
    setDeleting(true)
    try {
      await inventoryService.deleteProduct({ id: product.id })
      markStale()
      showToast({ type: 'success', title: 'Product deleted', message: product.name })
      navigate('/inventory', { replace: true })
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Cannot delete product',
        message: normalizeApiError(err, 'Failed to delete product.').message,
      })
      setDeleteDialogOpen(false)
    } finally {
      setDeleting(false)
    }
  }

  const handleWriteOffExpired = async () => {
    if (!product || writingOff) return
    setWritingOff(true)
    try {
      const res = await inventoryService.writeOffExpired(Number(product.id))
      const unitsRemoved = Math.round(Number(res.data?.units_removed ?? 0))
      const loss = Math.round(Number(res.data?.loss ?? 0))
      showToast({
        type: 'success',
        title: `${unitsRemoved} units removed, loss Rs ${loss}`,
        message: product.name,
      })
      setWriteOffDialogOpen(false)
      markStale()
      window.dispatchEvent(new Event('stocksense:notifications-updated'))
      await loadDetail(true)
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

  if (loading) {
    return (
      <div className="grid gap-4 sm:grid-cols-2">
        <SkeletonCard />
        <SkeletonCard />
      </div>
    )
  }

  if (errorMessage || !product) {
    return (
      <BoldCard className="mx-auto max-w-md space-y-4 text-center">
        <p className="text-sm font-semibold text-[#E5484D]">{errorMessage || 'Product not found.'}</p>
        <div className="flex justify-center gap-2">
          <BoldButton size="sm" variant="secondary" onClick={() => navigate('/inventory')}>
            Back to Inventory
          </BoldButton>
          <BoldButton size="sm" leftIcon={<RefreshCw className="h-4 w-4" />} onClick={loadDetail}>
            Retry
          </BoldButton>
        </div>
      </BoldCard>
    )
  }

  const units = product.raw_units ?? (Number(product.units) || 0)
  const minThreshold = product.min_stock_threshold ?? 10
  const sellPrice = product.raw_price ?? (Number(String(product.price ?? 0).replace(/[₹,]/g, '')) || 0)
  const costPrice = product.raw_cost_price ?? (Number(String(product.cost_price ?? 0).replace(/[₹,]/g, '')) || 0)
  const maxHistUnits = Math.max(...history.map((h) => h.units), 1)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <BoldButton
          size="sm"
          variant="secondary"
          leftIcon={<ArrowLeft className="h-4 w-4" />}
          onClick={() => navigate('/inventory')}
        >
          Inventory
        </BoldButton>

        {!isStaff && (
          <div className="flex flex-wrap gap-2">
            {product.expiry_status === 'expired' && units > 0 && (
              <BoldButton
                size="sm"
                variant="danger"
                onClick={() => setWriteOffDialogOpen(true)}
              >
                Remove expired stock
              </BoldButton>
            )}
            <BoldButton
              size="sm"
              variant="secondary"
              leftIcon={<PackagePlus className="h-4 w-4" />}
              onClick={() => navigate('/insights/reorder')}
            >
              Reorder
            </BoldButton>
            <BoldButton
              size="sm"
              variant="primary"
              leftIcon={<Edit className="h-4 w-4" />}
              onClick={() => navigate(`/inventory/${product.id}/edit`)}
            >
              Edit
            </BoldButton>
            <BoldButton
              size="sm"
              variant="danger"
              leftIcon={<Trash2 className="h-4 w-4" />}
              onClick={() => setDeleteDialogOpen(true)}
            >
              Delete
            </BoldButton>
          </div>
        )}
      </div>

      <BoldCard className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-4">
          <ProductAvatar
            name={product.name}
            category={product.category}
            iconKey={product.icon_key}
            size="lg"
          />
          <div>
            <h2 className="text-2xl font-bold tracking-tight">{product.name}</h2>
            <p className="text-xs font-medium text-[var(--ss-muted)]">
              SKU: <span className="font-mono">{product.sku}</span> · {product.category || 'General'}
            </p>
            {product.description && (
              <p className="mt-1 text-xs text-[var(--ss-muted)]">{product.description}</p>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ExpiryBadge
            expiryStatus={product.expiry_status}
            daysToExpiry={product.days_to_expiry}
            onClick={!isStaff ? () => navigate(`/inventory/expiry-plan?product=${product.id}`) : undefined}
          />
          {product.active_offer && (
            <span className="rounded-md border border-[var(--ss-border)] bg-emerald-200 px-2 py-0.5 text-[11px] font-bold text-[#0B1230]">
              Offer {Math.round(product.active_offer.pct)}%
              {product.active_offer.applies_to_units != null ? ` · ${product.active_offer.applies_to_units} units` : ''}
            </span>
          )}
          {bundlePartnerName && (
            <button
              type="button"
              onClick={() => navigate('/offers')}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border-2 border-[var(--ss-border)] bg-[#FFC93C] px-3 py-1 text-xs font-bold text-[#0B1230]"
            >
              <Tag className="h-3.5 w-3.5" />
              <span>In bundle offer with {bundlePartnerName}</span>
            </button>
          )}
          {(() => {
            const usableUnits = product.usable_units ?? units
            const backendStatus = (product.status || '').toLowerCase()
            const isOut = backendStatus.includes('out of stock') || usableUnits <= 0
            const isLow = !isOut && (backendStatus.includes('low stock') || (minThreshold > 0 && usableUnits <= minThreshold))
            return (
              <StatusBadge
                label={isOut ? 'Out of stock' : isLow ? 'Low stock' : 'In stock'}
                tone={isOut ? 'out_of_stock' : isLow ? 'low_stock' : 'in_stock'}
              />
            )
          })()}
        </div>
      </BoldCard>

      <div className={`grid gap-4 sm:grid-cols-2 ${isStaff ? '' : 'lg:grid-cols-4'}`}>
        <BoldCard>
          <div className="text-xs font-bold uppercase text-[var(--ss-muted)]">Current Stock</div>
          <div className="mt-2 text-2xl font-bold">{units} units</div>
          {(product.expired_units ?? 0) > 0 && (
            <div className="text-xs font-semibold text-[var(--ss-muted)]">
              {product.usable_units ?? units} usable · {product.expired_units} expired
            </div>
          )}
          <div className="text-xs text-[var(--ss-muted)]">Min threshold: {minThreshold}</div>
        </BoldCard>
        <BoldCard>
          <div className="text-xs font-bold uppercase text-[var(--ss-muted)]">Pricing</div>
          <div className="mt-2 text-2xl font-bold">{formatINR(sellPrice)}</div>
          <div className="text-xs text-[var(--ss-muted)]">
            {isStaff ? 'Selling price' : `Cost: ${formatINR(costPrice)}`}
          </div>
        </BoldCard>
        {!isStaff && (
          <>
            <BoldCard>
              <div className="text-xs font-bold uppercase text-[var(--ss-muted)]">30-Day Velocity</div>
              <div className="mt-2 text-2xl font-bold">{product.sold_last_30_days ?? 0} sold</div>
              <div className="text-xs text-[var(--ss-muted)]">
                {product.stock_cover_days != null ? `${product.stock_cover_days} days cover` : 'No recent sales'}
              </div>
            </BoldCard>
            <BoldCard>
              <div className="text-xs font-bold uppercase text-[var(--ss-muted)]">Reorder Status</div>
              <div className="mt-2 text-2xl font-bold">
                {product.unitsToReorder ?? product.suggested_reorder_units ?? 0} units
              </div>
              <div className="text-xs text-[var(--ss-muted)]">
                On order: {product.on_order_units ?? 0} units
              </div>
            </BoldCard>
          </>
        )}
      </div>

      {(product.mfg_date || product.expiry_date || (product.expiry_status && product.expiry_status !== 'none')) && (
        <BoldCard>
          <div className="mb-2 text-xs font-bold uppercase text-[var(--ss-muted)]">Expiry &amp; Shelf Life</div>
          <div className="grid gap-3 sm:grid-cols-4">
            <div>
              <div className="text-[11px] font-semibold text-[var(--ss-muted)]">Manufacturing Date</div>
              <div className="text-sm font-bold text-[var(--ss-ink)]">{product.mfg_date || '—'}</div>
            </div>
            <div>
              <div className="text-[11px] font-semibold text-[var(--ss-muted)]">Expiry Date</div>
              <div className="text-sm font-bold text-[var(--ss-ink)]">{product.expiry_date || '—'}</div>
            </div>
            <div>
              <div className="text-[11px] font-semibold text-[var(--ss-muted)]">Status</div>
              <div className="text-sm font-bold capitalize text-[var(--ss-ink)]">
                {product.expiry_status && product.expiry_status !== 'none'
                  ? `${product.expiry_status}${typeof product.days_to_expiry === 'number'
                    ? ` (${product.days_to_expiry < 0 ? `${Math.abs(product.days_to_expiry)}d ago` : `${product.days_to_expiry}d left`})`
                    : ''
                  }`
                  : '—'}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-semibold text-[var(--ss-muted)]">Shelf Life Used</div>
              <div className="text-sm font-bold text-[var(--ss-ink)]">
                {product.shelf_life_used_pct != null ? `${Math.round(product.shelf_life_used_pct)}%` : '—'}
              </div>
            </div>
          </div>
        </BoldCard>
      )}

      {(() => {
        const batches = product.batches ?? []
        const totalUnitsVal = product.total_units ?? units
        const sumBatchUnits = batches.reduce((s, b) => s + Number(b.units || 0), 0)
        const undatedUnits = product.undated_units ?? Math.max(0, totalUnitsVal - sumBatchUnits)
        if (batches.length === 0 && undatedUnits === 0) return null
        return (
          <BoldCard>
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="text-xs font-bold uppercase text-[var(--ss-muted)]">Batches</div>
              <div className="text-xs font-semibold text-[var(--ss-muted)]">Total: {totalUnitsVal} units</div>
            </div>
            <div className="space-y-2">
              {batches.map((b) => (
                <div
                  key={b.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--ss-border)] bg-[var(--ss-bg)] px-3 py-2"
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-[var(--ss-ink)]">{b.units} units</span>
                      <span className="text-xs font-semibold text-[var(--ss-ink)]">
                        Exp: {b.expiry_date || '—'}
                      </span>
                      <ExpiryBadge expiryStatus={b.expiry_status} daysToExpiry={b.days_left} />
                    </div>
                    {b.mfg_date && (
                      <div className="text-[11px] text-[var(--ss-muted)]">Mfg: {b.mfg_date}</div>
                    )}
                  </div>
                  {!isStaff && (
                    <BoldButton
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setEditBatch(b)
                        setBatchExpiry(b.expiry_date || '')
                        setBatchMfg(b.mfg_date || '')
                        setBatchUnits(String(b.units))
                        setBatchError(null)
                      }}
                    >
                      Edit
                    </BoldButton>
                  )}
                </div>
              ))}
              {undatedUnits > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-[var(--ss-border)]/50 px-3 py-2">
                  <span className="text-xs font-semibold text-[var(--ss-muted)]">
                    No expiry date: {undatedUnits} units
                  </span>
                  {!isStaff && (
                    <BoldButton
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setAssignExpiry('')
                        setAssignMfg('')
                        setAssignUnits(String(undatedUnits))
                        setAssignError(null)
                        setAssignDateOpen(true)
                      }}
                    >
                      Set date
                    </BoldButton>
                  )}
                </div>
              )}
            </div>
          </BoldCard>
        )
      })()}

      {!isStaff && (
        <BoldCard className="space-y-4">
          <h3 className="text-base font-bold">7-Day Sales History</h3>
          {history.length === 0 ? (
            <p className="py-6 text-center text-sm text-[var(--ss-muted)]">
              No sales recorded for this product in the last 7 days.
            </p>
          ) : (
            <div className="flex h-40 items-end gap-3 pt-2">
              {history.map((pt) => {
                const pct = pt.units > 0 ? Math.max((pt.units / maxHistUnits) * 100, 10) : 4
                return (
                  <div key={pt.date} className="flex flex-1 flex-col items-center gap-1.5">
                    <span className="text-[11px] font-bold">{pt.units}</span>
                    <div className="flex h-24 w-full items-end">
                      <div
                        style={{ height: `${pct}%` }}
                        className={`w-full rounded-t-lg border-2 border-[var(--ss-border)] ${pt.units > 0 ? 'bg-[var(--ss-blue)]' : 'bg-[var(--ss-ink)]/10'
                          }`}
                      />
                    </div>
                    <span className="text-[10px] font-semibold text-[var(--ss-muted)]">
                      {pt.day_label}
                    </span>
                  </div>
                )
              })}
            </div>
          )}
        </BoldCard>
      )}

      <BoldDialog
        open={deleteDialogOpen}
        onClose={() => setDeleteDialogOpen(false)}
        title="Delete product?"
        description={`Are you sure you want to delete "${product.name}"? Products with open purchase orders or sales history cannot be deleted.`}
        footer={
          <>
            <BoldButton variant="secondary" size="sm" onClick={() => setDeleteDialogOpen(false)}>
              Cancel
            </BoldButton>
            <BoldButton variant="danger" size="sm" loading={deleting} onClick={handleDelete}>
              Delete product
            </BoldButton>
          </>
        }
      />

      <BoldDialog
        open={writeOffDialogOpen}
        onClose={() => !writingOff && setWriteOffDialogOpen(false)}
        title="Remove expired stock?"
        description={`Remove ${units} units of ${product.name}? Loss at cost: Rs ${Math.round(units * costPrice)}. This cannot be undone.`}
        footer={
          <>
            <BoldButton variant="secondary" size="sm" disabled={writingOff} onClick={() => setWriteOffDialogOpen(false)}>
              Cancel
            </BoldButton>
            <BoldButton variant="danger" size="sm" loading={writingOff} onClick={() => void handleWriteOffExpired()}>
              Remove
            </BoldButton>
          </>
        }
      />
      <BoldDialog
        open={Boolean(editBatch)}
        onClose={() => !savingBatch && setEditBatch(null)}
        title="Edit batch"
        footer={
          <>
            <BoldButton
              variant="secondary"
              size="sm"
              disabled={savingBatch}
              onClick={() => setEditBatch(null)}
            >
              Cancel
            </BoldButton>
            <BoldButton
              variant="primary"
              size="sm"
              loading={savingBatch}
              onClick={async () => {
                if (!editBatch) return
                const exp = batchExpiry.trim()
                const mfg = batchMfg.trim()
                const parsedUnits = Number(batchUnits)
                if (!exp) {
                  setBatchError('Expiry date is required.')
                  return
                }
                if (mfg && exp < mfg) {
                  setBatchError('Expiry date cannot be before manufacturing date.')
                  return
                }
                if (!Number.isInteger(parsedUnits) || parsedUnits < 0) {
                  setBatchError('Units must be a whole number (0 or more).')
                  return
                }
                setSavingBatch(true)
                setBatchError(null)
                try {
                  await inventoryService.batchUpdate({
                    batch_id: editBatch.id,
                    expiry_date: exp,
                    mfg_date: mfg || null,
                    units: parsedUnits,
                  })
                  showToast({ type: 'success', title: 'Batch updated' })
                  setEditBatch(null)
                  markStale()
                  await loadDetail(true)
                } catch (err) {
                  const msg = normalizeApiError(err, 'Failed to update batch.').message
                  setBatchError(msg)
                  showToast({ type: 'error', title: 'Update failed', message: msg })
                } finally {
                  setSavingBatch(false)
                }
              }}
            >
              Save
            </BoldButton>
          </>
        }
      >
        <div className="space-y-3">
          {batchError && (
            <div className="rounded-xl border border-[#E5484D] bg-[#E5484D]/10 px-3 py-2 text-xs font-semibold text-[#E5484D]">
              {batchError}
            </div>
          )}
          <label className="block space-y-1">
            <span className="text-xs font-bold uppercase text-[var(--ss-ink)]">Expiry date</span>
            <input
              type="date"
              value={batchExpiry}
              onChange={(e) => setBatchExpiry(e.target.value)}
              className="w-full rounded-xl border-2 border-[var(--ss-border)] bg-[var(--ss-card)] px-3 py-2 text-sm font-semibold text-[var(--ss-ink)] focus:outline-none focus:ring-2 focus:ring-[#3D52A0]"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-bold uppercase text-[var(--ss-ink)]">Manufacturing date (optional)</span>
            <input
              type="date"
              value={batchMfg}
              onChange={(e) => setBatchMfg(e.target.value)}
              className="w-full rounded-xl border-2 border-[var(--ss-border)] bg-[var(--ss-card)] px-3 py-2 text-sm font-semibold text-[var(--ss-ink)] focus:outline-none focus:ring-2 focus:ring-[#3D52A0]"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-bold uppercase text-[var(--ss-ink)]">Units</span>
            <input
              type="number"
              min={0}
              step={1}
              value={batchUnits}
              onChange={(e) => setBatchUnits(e.target.value)}
              className="w-full rounded-xl border-2 border-[var(--ss-border)] bg-[var(--ss-card)] px-3 py-2 text-sm font-semibold text-[var(--ss-ink)] focus:outline-none focus:ring-2 focus:ring-[#3D52A0]"
            />
          </label>
        </div>
      </BoldDialog>

      <BoldDialog
        open={assignDateOpen}
        onClose={() => !assigningDate && setAssignDateOpen(false)}
        title="Set expiry date"
        description={product ? `${product.name} · Assign an expiry date to undated stock.` : undefined}
        footer={
          <>
            <BoldButton
              variant="secondary"
              size="sm"
              disabled={assigningDate}
              onClick={() => setAssignDateOpen(false)}
            >
              Cancel
            </BoldButton>
            <BoldButton
              variant="primary"
              size="sm"
              loading={assigningDate}
              onClick={async () => {
                if (!product) return
                const batches = product.batches ?? []
                const totalUnitsVal = product.total_units ?? units
                const sumBatchUnits = batches.reduce((s, b) => s + Number(b.units || 0), 0)
                const maxUndated = product.undated_units ?? Math.max(0, totalUnitsVal - sumBatchUnits)
                const exp = assignExpiry.trim()
                const mfg = assignMfg.trim()
                const parsedUnits = Number(assignUnits)
                if (!exp) {
                  setAssignError('Expiry date is required.')
                  return
                }
                if (mfg && exp < mfg) {
                  setAssignError('Expiry date cannot be before manufacturing date.')
                  return
                }
                if (!Number.isInteger(parsedUnits) || parsedUnits < 1 || parsedUnits > maxUndated) {
                  setAssignError(`Units must be a whole number between 1 and ${maxUndated}.`)
                  return
                }
                setAssigningDate(true)
                setAssignError(null)
                try {
                  await inventoryService.batchAssignDate({
                    product_id: Number(product.id),
                    expiry_date: exp,
                    mfg_date: mfg || null,
                    units: parsedUnits,
                  })
                  showToast({ type: 'success', title: 'Expiry date assigned' })
                  setAssignDateOpen(false)
                  markStale()
                  await loadDetail(true)
                } catch (err) {
                  const msg = normalizeApiError(err, 'Failed to assign expiry date.').message
                  setAssignError(msg)
                  showToast({ type: 'error', title: 'Set date failed', message: msg })
                } finally {
                  setAssigningDate(false)
                }
              }}
            >
              Save
            </BoldButton>
          </>
        }
      >
        {(() => {
          const batches = product?.batches ?? []
          const totalUnitsVal = product?.total_units ?? units
          const sumBatchUnits = batches.reduce((s, b) => s + Number(b.units || 0), 0)
          const maxUndated = product?.undated_units ?? Math.max(0, totalUnitsVal - sumBatchUnits)
          const now = new Date()
          const todayYmd = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
          const isPast = Boolean(assignExpiry && assignExpiry < todayYmd)
          return (
            <div className="space-y-3">
              {assignError && (
                <div className="rounded-xl border border-[#E5484D] bg-[#E5484D]/10 px-3 py-2 text-xs font-semibold text-[#E5484D]">
                  {assignError}
                </div>
              )}
              {isPast && (
                <div className="rounded-xl border border-amber-500/60 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-700 dark:text-amber-300">
                  This date is in the past. These units will count as expired.
                </div>
              )}
              <label className="block space-y-1">
                <span className="text-xs font-bold uppercase text-[var(--ss-ink)]">Expiry date</span>
                <input
                  type="date"
                  value={assignExpiry}
                  onChange={(e) => setAssignExpiry(e.target.value)}
                  className="w-full rounded-xl border-2 border-[var(--ss-border)] bg-[var(--ss-card)] px-3 py-2 text-sm font-semibold text-[var(--ss-ink)] focus:outline-none focus:ring-2 focus:ring-[#3D52A0]"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-bold uppercase text-[var(--ss-ink)]">Manufacturing date (optional)</span>
                <input
                  type="date"
                  value={assignMfg}
                  onChange={(e) => setAssignMfg(e.target.value)}
                  className="w-full rounded-xl border-2 border-[var(--ss-border)] bg-[var(--ss-card)] px-3 py-2 text-sm font-semibold text-[var(--ss-ink)] focus:outline-none focus:ring-2 focus:ring-[#3D52A0]"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-bold uppercase text-[var(--ss-ink)]">
                  Units (max {maxUndated})
                </span>
                <input
                  type="number"
                  min={1}
                  max={maxUndated}
                  step={1}
                  value={assignUnits}
                  onChange={(e) => setAssignUnits(e.target.value)}
                  className="w-full rounded-xl border-2 border-[var(--ss-border)] bg-[var(--ss-card)] px-3 py-2 text-sm font-semibold text-[var(--ss-ink)] focus:outline-none focus:ring-2 focus:ring-[#3D52A0]"
                />
              </label>
            </div>
          )
        })()}
      </BoldDialog>
    </div>
  )
}

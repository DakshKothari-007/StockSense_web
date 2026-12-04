import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Minus, Plus, Search, Tag, Trash2, X } from 'lucide-react'
import { BoldButton, BoldCard, BoldDialog, StatusBadge, useToast } from '../../components'
import { BillReceiptDialog, type ReceiptBillData } from '../../components/BillReceiptDialog'
import { ProductAvatar } from '../../components/ProductAvatar'
import { salesService } from '../../services'
import { useAuth } from '../../store/AuthContext'
import { useRecordSale } from '../../store/RecordSaleContext'
import { normalizeApiError } from '../../utils/apiError'
import { formatINR } from '../../utils/formatters'

export function RecordSalePage() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { showToast } = useToast()
  const {
    billNo,
    items,
    removedOfferIds,
    appliedOffers,
    bundleDiscount,
    netTotalAmount,
    incrementQuantity,
    decrementQuantity,
    removeOfferOnBill,
    clearBill,
  } = useRecordSale()

  const [saving, setSaving] = useState(false)
  const [discardDialogOpen, setDiscardDialogOpen] = useState(false)
  const [receiptBill, setReceiptBill] = useState<ReceiptBillData | null>(null)

  const subtotal = items.reduce((acc, i) => acc + i.quantity * i.unitPrice, 0)
  const displayTotal = netTotalAmount ?? Math.max(0, subtotal - bundleDiscount)
  const totalUnits = items.reduce((acc, i) => acc + i.quantity, 0)

  const handleSaveSale = async () => {
    if (items.length === 0 || saving) return
    setSaving(true)
    try {
      const res = await salesService.createSale({
        bill_no: billNo,
        sale_date: null,
        items: items.map((i) => ({
          product_id: i.productId,
          quantity: i.quantity,
          unit_price: i.unitPrice,
        })),
        removed_offer_ids: removedOfferIds.length > 0 ? removedOfferIds : undefined,
      })

      const data = res.data as Partial<ReceiptBillData> | undefined
      setReceiptBill({
        bill_no: data?.bill_no || billNo,
        sale_date: data?.sale_date || new Date().toISOString(),
        total_amount: Number(data?.total_amount ?? displayTotal),
        bundle_discount: Number(data?.bundle_discount ?? bundleDiscount),
        items:
          data?.items && data.items.length > 0
            ? data.items
            : items.map((i) => ({
                name: i.name,
                quantity: i.quantity,
                unit_price: i.unitPrice,
                line_total: i.quantity * i.unitPrice,
              })),
      })

      clearBill()
      showToast({ type: 'success', title: 'Sale recorded', message: `Bill ${billNo}` })
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Could not save sale',
        message: normalizeApiError(err, 'Failed to record sale.').message,
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <BoldCard className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-xs font-bold uppercase text-[var(--ss-muted)]">
            {user?.shop_name || 'Store POS'} · Bill <span className="font-mono">{billNo}</span>
          </div>
          <h2 className="text-xl font-bold tracking-tight">Record Sale</h2>
        </div>
        {items.length > 0 && (
          <BoldButton
            size="sm"
            variant="danger"
            leftIcon={<Trash2 className="h-4 w-4" />}
            onClick={() => setDiscardDialogOpen(true)}
          >
            Discard bill
          </BoldButton>
        )}
      </BoldCard>

      {/* Top Search Trigger */}
      <button
        type="button"
        onClick={() => navigate('/sales/add-product')}
        className="flex w-full cursor-pointer items-center gap-3 rounded-2xl border-2 border-[var(--ss-border)] bg-[var(--ss-card)] px-4 py-3.5 text-left text-sm font-medium text-[var(--ss-muted)] shadow-[3px_3px_0px_var(--ss-shadow)] hover:bg-[var(--ss-pale-blue)]/30"
      >
        <Search className="h-4 w-4 text-[var(--ss-ink)]" />
        <span>Search name, SKU or barcode</span>
      </button>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Bill Items */}
        <div className="space-y-3 lg:col-span-2">
          {items.length === 0 ? (
            <BoldCard className="space-y-4 py-10 text-center">
              <h3 className="text-base font-bold">Add a product to start a bill</h3>
              <p className="text-xs text-[var(--ss-muted)]">
                Use the search bar above or click the button below to add items.
              </p>
              <BoldButton
                variant="secondary"
                fullWidth
                leftIcon={<Plus className="h-4 w-4" />}
                onClick={() => navigate('/sales/add-product')}
              >
                Add product
              </BoldButton>
            </BoldCard>
          ) : (
            <>
              {items.map((item) => (
                <BoldCard key={item.productId} className="flex items-center justify-between gap-3 p-4">
                  <div className="flex min-w-0 items-center gap-3">
                    <ProductAvatar name={item.name} category={item.category} iconKey={item.iconKey} size="sm" />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-bold">{item.name}</div>
                      <div className="text-xs text-[var(--ss-muted)]">
                        {formatINR(item.unitPrice)} · {item.availableStock} in stock
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => decrementQuantity(item.productId)}
                      aria-label="Decrease quantity"
                      className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border-2 border-[var(--ss-border)] bg-[var(--ss-raised)]"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="min-w-6 text-center text-sm font-bold">{item.quantity}</span>
                    <button
                      type="button"
                      disabled={item.quantity >= item.availableStock}
                      onClick={() => incrementQuantity(item.productId)}
                      aria-label="Increase quantity"
                      className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border-2 border-[var(--ss-border)] bg-[#FFC93C] text-[#0B1230] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </BoldCard>
              ))}

              <BoldButton
                variant="secondary"
                fullWidth
                leftIcon={<Plus className="h-4 w-4" />}
                onClick={() => navigate('/sales/add-product')}
              >
                Add product
              </BoldButton>
            </>
          )}
        </div>

        {/* Summary & Bundle Offers */}
        <BoldCard className="h-fit space-y-4">
          <h3 className="text-base font-bold">Bill Summary</h3>

          {appliedOffers.length > 0 && (
            <div className="space-y-2">
              {appliedOffers.map((offer) => {
                const pairText =
                  offer.product_1_name && offer.product_2_name
                    ? `${offer.product_1_name} + ${offer.product_2_name}`
                    : offer.title || 'Bundle offer'
                return (
                  <div
                    key={offer.offer_id}
                    className="flex items-start justify-between gap-2 rounded-xl border-2 border-[var(--ss-border)] bg-[#DCE6FF] px-3 py-2 text-xs text-[#0B1230]"
                  >
                    <div className="flex items-start gap-1.5 font-bold">
                      <Tag className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>
                        Bundle offer applied: {pairText}. You save {formatINR(offer.discount_amount)}.
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeOfferOnBill(offer.offer_id)}
                      aria-label="Remove bundle offer"
                      className="shrink-0 cursor-pointer rounded p-0.5 hover:bg-white/60"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )
              })}
            </div>
          )}

          <div className="space-y-1.5 text-sm">
            <div className="flex justify-between text-[var(--ss-muted)]">
              <span>Items / Units</span>
              <span>
                {items.length} items · {totalUnits} units
              </span>
            </div>
            <div className="flex justify-between text-[var(--ss-muted)]">
              <span>Subtotal</span>
              <span>{formatINR(subtotal)}</span>
            </div>
            {bundleDiscount > 0 && (
              <div className="flex justify-between font-bold text-[var(--ss-blue)]">
                <span>Bundle offer</span>
                <span>-{formatINR(bundleDiscount)}</span>
              </div>
            )}
            <div className="flex justify-between border-t-2 border-[var(--ss-border)] pt-2 text-lg font-bold">
              <span>Total</span>
              <span>{formatINR(displayTotal)}</span>
            </div>
          </div>

          <BoldButton
            fullWidth
            disabled={items.length === 0}
            loading={saving}
            onClick={handleSaveSale}
          >
            Save sale
          </BoldButton>

          <StatusBadge label="Stock deducts on save" tone="info" />
        </BoldCard>
      </div>

      <BoldDialog
        open={discardDialogOpen}
        onClose={() => setDiscardDialogOpen(false)}
        title="Discard current bill?"
        description="All added items in this bill will be cleared."
        footer={
          <>
            <BoldButton variant="secondary" size="sm" onClick={() => setDiscardDialogOpen(false)}>
              Keep editing
            </BoldButton>
            <BoldButton
              variant="danger"
              size="sm"
              onClick={() => {
                clearBill()
                setDiscardDialogOpen(false)
              }}
            >
              Discard
            </BoldButton>
          </>
        }
      />

      <BillReceiptDialog
        bill={receiptBill}
        shopName={user?.shop_name}
        gstin={user?.gstin}
        onClose={() => setReceiptBill(null)}
      />
    </div>
  )
}

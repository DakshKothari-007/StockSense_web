import { useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Minus, Plus, ScanBarcode, Search, Tag, Trash2, X } from 'lucide-react'
import { BoldButton, BoldCard, BoldDialog, BoldInput, StatusBadge, useToast } from '../../components'
import { ExpiryBadge } from '../../components/ExpiryBadge'
import { BarcodeScannerDialog, type ScannerStatusBanner } from '../../components/BarcodeScannerDialog'
import { BillReceiptDialog, type ReceiptBillData } from '../../components/BillReceiptDialog'
import { ProductAvatar } from '../../components/ProductAvatar'
import { salesService } from '../../services'
import { useAuth } from '../../store/AuthContext'
import { useDataRefresh } from '../../store/DataRefreshContext'
import { useRecordSale } from '../../store/RecordSaleContext'
import type { InventoryProduct } from '../../types/inventory'
import { normalizeApiError } from '../../utils/apiError'
import { findProductsByExactSku } from '../../utils/barcodeSku'
import { formatINR } from '../../utils/formatters'

export function RecordSalePage() {
  const navigate = useNavigate()
  const { user, isStaff } = useAuth()
  const { markStale } = useDataRefresh()
  const { showToast } = useToast()
  const [expiredConfirmProduct, setExpiredConfirmProduct] = useState<InventoryProduct | null>(null)
  const {
    billNo,
    items,
    removedOfferIds,
    appliedOffers,
    bundleDiscount,
    previewSubtotal,
    netTotalAmount,
    addProductToBill,
    incrementQuantity,
    decrementQuantity,
    removeOfferOnBill,
    clearBill,
  } = useRecordSale()

  const [saving, setSaving] = useState(false)
  const [discardDialogOpen, setDiscardDialogOpen] = useState(false)
  const [receiptBill, setReceiptBill] = useState<ReceiptBillData | null>(null)
  const [searchText, setSearchText] = useState('')
  const [scannerOpen, setScannerOpen] = useState(false)
  const [scanBanner, setScanBanner] = useState<(ScannerStatusBanner & { missingSku?: string }) | null>(null)
  const searchInputRef = useRef<HTMLInputElement | null>(null)

  const handleBarcodeLookup = async (rawCode: string, fromCamera: boolean) => {
    const code = rawCode.trim()
    if (!code) return
    try {
      const exactMatches = await findProductsByExactSku(code)
      if (exactMatches.length === 0) {
        if (!fromCamera && !/^\d{5,18}$/.test(code)) {
          navigate(`/sales/add-product?q=${encodeURIComponent(code)}`)
          return
        }
        setScanBanner({
          message: 'No product with this barcode.',
          tone: 'warning',
          missingSku: code,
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
        navigate(`/sales/add-product?q=${encodeURIComponent(code)}&multi=1`)
        return
      }

      const product = exactMatches[0]
      const pid = Number(product.id)
      const stock = product.raw_units ?? (Number(product.units) || 0)
      const name = product.name || 'Product'
      const existingQty = items.find((i) => i.productId === pid)?.quantity ?? 0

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
        setSearchText('')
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
    if (!searchText.trim()) {
      navigate('/sales/add-product')
      return
    }
    void handleBarcodeLookup(searchText, false)
  }

  const subtotal = previewSubtotal ?? items.reduce((acc, i) => acc + i.quantity * i.unitPrice, 0)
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
      const savedBillNo = data?.bill_no || billNo
      const resolvedStaffName =
        data?.billed_by ||
        data?.staff_name ||
        (isStaff ? user?.name || user?.full_name || 'Staff' : null)
      setReceiptBill({
        bill_no: savedBillNo,
        sale_date: data?.sale_date || new Date().toISOString(),
        total_amount: Number(data?.total_amount ?? displayTotal),
        bundle_discount: Number(data?.bundle_discount ?? bundleDiscount),
        staff_name: resolvedStaffName,
        billed_by: resolvedStaffName ?? 'Owner',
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
      markStale()
      window.dispatchEvent(new Event('stocksense:notifications-updated'))
      showToast({ type: 'success', title: 'Sale recorded', message: `Bill ${savedBillNo}` })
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
    <div className="mx-auto w-full min-w-0 max-w-4xl space-y-5">
      <BoldCard className="flex min-w-0 flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-xs font-bold uppercase text-[var(--ss-muted)]">
            {user?.shop_name || 'Store POS'} · New Bill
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

      {/* Top Search & Barcode Scanner */}
      <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <BoldInput
            ref={searchInputRef}
            placeholder="Scan or search name, SKU or barcode (press Enter)"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            leftIcon={<Search className="h-4 w-4" />}
            rightElement={
              searchText ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearchText('')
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
          variant="secondary"
          leftIcon={<Search className="h-4 w-4" />}
          onClick={() =>
            navigate(searchText.trim() ? `/sales/add-product?q=${encodeURIComponent(searchText.trim())}` : '/sales/add-product')
          }
          className="hidden sm:inline-flex"
        >
          Browse
        </BoldButton>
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

      <div className="grid min-w-0 gap-6 lg:grid-cols-3">
        {/* Bill Items */}
        <div className="min-w-0 space-y-3 lg:col-span-2">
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
                <BoldCard key={item.productId} className="flex min-w-0 items-center justify-between gap-2 p-3 sm:gap-3 sm:p-4">
                  <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
                    <ProductAvatar name={item.name} category={item.category} iconKey={item.iconKey} size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate text-sm font-bold">{item.name}</span>
                        <ExpiryBadge expiryStatus={item.expiryStatus} daysToExpiry={item.daysToExpiry} />
                        {item.offerDiscountPct != null && (
                          <span className="rounded-md border border-[var(--ss-border)] bg-emerald-200 px-1.5 py-0.5 text-[10px] font-bold text-[#0B1230]">
                            {Math.round(item.offerDiscountPct)}% off
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 truncate text-xs text-[var(--ss-muted)]">
                        {item.originalPrice != null && item.offerDiscountPct != null ? (
                          <>
                            <span className="font-bold text-[var(--ss-ink)]">{formatINR(item.unitPrice)}</span>
                            <span className="line-through opacity-70">{formatINR(item.originalPrice)}</span>
                          </>
                        ) : (
                          <span>{formatINR(item.unitPrice)}</span>
                        )}
                        <span>· {item.availableStock} in stock</span>
                      </div>
                      {item.priceBreakdown && item.priceBreakdown.length > 1 && (
                        <div className="mt-0.5 text-[11px] font-semibold text-[var(--ss-muted)]">
                          {item.priceBreakdown
                            .map((b) =>
                              b.offer_discount_pct != null
                                ? `${b.qty} × ${formatINR(b.unit_price)} (${Math.round(b.offer_discount_pct)}% off)`
                                : `${b.qty} × ${formatINR(b.unit_price)}`
                            )
                            .join(' · ')}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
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
        <BoldCard className="h-fit min-w-0 space-y-4">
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

          <div className="max-h-[40vh] space-y-2 overflow-y-auto border-b border-[var(--ss-border)]/20 pb-3 pr-1">
            {items.length === 0 ? (
              <p className="text-xs text-[var(--ss-muted)]">No items yet</p>
            ) : (
              items.map((item) => {
                const hasOffer =
                  item.originalPrice != null &&
                  item.originalPrice > item.unitPrice &&
                  item.offerDiscountPct != null &&
                  item.offerDiscountPct > 0;
                return (
                  <div
                    key={item.productId}
                    className="flex items-start justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="break-words font-medium text-[var(--ss-text)]">
                        {item.name} × {item.quantity}
                      </p>
                      {hasOffer && (
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] text-[var(--ss-muted)] line-through">
                            {formatINR(item.originalPrice!)}
                          </span>
                          <span className="rounded-md border border-[var(--ss-border)] bg-emerald-200 px-1.5 py-0.5 text-[10px] font-bold text-[#0B1230]">
                            {Math.round(item.offerDiscountPct!)}% off
                          </span>
                        </div>
                      )}
                    </div>
                    <span className="shrink-0 font-bold text-[var(--ss-text)]">
                      {formatINR(item.previewLineTotal ?? item.quantity * item.unitPrice)}
                    </span>
                  </div>
                );
              })
            )}
          </div>

          <div className="space-y-1.5 text-sm">
            {(() => {
              const offerSavings = items.reduce((acc, i) => {
                if (i.priceBreakdown && i.priceBreakdown.length > 0) {
                  return (
                    acc +
                    i.priceBreakdown.reduce(
                      (s, b) =>
                        b.original_price != null && b.original_price > b.unit_price
                          ? s + (b.original_price - b.unit_price) * b.qty
                          : s,
                      0
                    )
                  )
                }
                return i.originalPrice != null &&
                  i.originalPrice > i.unitPrice &&
                  i.offerDiscountPct != null &&
                  i.offerDiscountPct > 0
                  ? acc + (i.originalPrice - i.unitPrice) * i.quantity
                  : acc
              }, 0);
              return offerSavings > 0 ? (
                <div className="flex justify-between font-bold text-[#059669] dark:text-[#34D399]">
                  <span>Offer savings</span>
                  <span>−{formatINR(offerSavings)}</span>
                </div>
              ) : null;
            })()}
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
        shopLocation={user?.location}
        gstin={user?.gstin}
        onClose={() => setReceiptBill(null)}
      />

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

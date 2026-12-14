import { createPortal } from 'react-dom'
import { Printer, Share2 } from 'lucide-react'
import { BoldButton, BoldDialog, useToast } from './index'
import { formatINR } from '../utils/formatters'

function formatPlainAmount(value: number): string {
  const num = Number.isFinite(value) ? value : 0
  return num.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

function formatReceiptDate(raw?: string): string {
  if (!raw) return '—'
  const normalized = raw.includes('T') ? raw : raw.replace(' ', 'T')
  const dt = new Date(normalized)
  if (Number.isNaN(dt.getTime())) return raw
  const day = String(dt.getDate()).padStart(2, '0')
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  const mon = months[dt.getMonth()]
  const year = dt.getFullYear()
  let hours = dt.getHours()
  const mins = String(dt.getMinutes()).padStart(2, '0')
  const ampm = hours >= 12 ? 'PM' : 'AM'
  hours = hours % 12
  if (hours === 0) hours = 12
  const hh = String(hours).padStart(2, '0')
  return `${day}-${mon}-${year} ${hh}:${mins} ${ampm}`
}

export interface ReceiptLineItem {
  product_id?: number
  name?: string
  product_name?: string
  category?: string
  icon_key?: string | null
  quantity: number
  unit_price: number
  original_price?: number | null
  offer_discount_pct?: number | null
  line_total?: number
}

export interface ReceiptBillData {
  bill_no: string
  sale_date?: string
  total_amount: number
  bundle_discount?: number
  staff_name?: string | null
  billed_by?: string | null
  items?: ReceiptLineItem[]
}

interface BillReceiptDialogProps {
  bill: ReceiptBillData | null
  shopName?: string
  shopLocation?: string
  gstin?: string | null
  onClose: () => void
}

function buildBarcodePattern(billNo: string): number[] {
  const clean = (billNo || 'INV').trim()
  const pattern: number[] = [2, 1, 2]
  for (let i = 0; i < clean.length; i++) {
    const code = clean.charCodeAt(i)
    for (let bit = 0; bit < 6; bit++) {
      pattern.push(((code >> bit) & 1) === 1 ? 2 : 1)
    }
  }
  pattern.push(2, 1, 2)
  return pattern
}

function ReceiptBarcode({ billNo }: { billNo: string }) {
  const pattern = buildBarcodePattern(billNo)
  const totalUnits = pattern.reduce((a, b) => a + b, 0)
  let cursor = 0

  return (
    <svg
      viewBox={`0 0 ${totalUnits} 20`}
      className="mx-auto h-6 w-44"
      aria-hidden="true"
      preserveAspectRatio="none"
    >
      {pattern.map((w, idx) => {
        const x = cursor
        cursor += w
        if (idx % 2 !== 0) return null
        return <rect key={idx} x={x} y={0} width={w} height={20} fill="#0B1230" />
      })}
    </svg>
  )
}

function PaperTillReceipt({
  bill,
  shopName,
  shopLocation,
  gstin,
  billedBy,
}: {
  bill: ReceiptBillData
  shopName?: string
  shopLocation?: string
  gstin?: string | null
  billedBy: string
}) {
  const items = bill.items ?? []
  const totalQty = items.reduce((sum, it) => sum + Number(it.quantity || 0), 0)
  const discount = Number(bill.bundle_discount ?? 0)
  const subtotal = discount > 0 ? Number(bill.total_amount) + discount : Number(bill.total_amount)
  const cleanLocation = shopLocation?.trim()
  const cleanGstin = gstin?.trim()

  return (
    <div className="w-full font-mono text-[11.5px] leading-[1.35] text-black">
      {/* Centered Header */}
      <div className="text-center">
        <div className="text-[14px] font-bold uppercase tracking-wide">
          {shopName?.trim() || 'StockSense Store'}
        </div>
        {cleanLocation && <div className="mt-0.5 text-[10.5px]">{cleanLocation}</div>}
        {cleanGstin && <div className="mt-0.5 text-[10.5px]">GSTIN: {cleanGstin}</div>}
      </div>

      <div className="my-2 border-t border-dashed border-black/60" />

      {/* Meta Lines (left aligned with colon) */}
      <div className="space-y-0.5 text-left">
        <div>
          Bill No: <span className="font-bold">{bill.bill_no}</span>
        </div>
        <div>Date: {formatReceiptDate(bill.sale_date)}</div>
        <div>Cashier: {billedBy}</div>
      </div>

      <div className="my-2 border-t border-dashed border-black/60" />

      {/* Table Header */}
      <div className="flex justify-between text-[11px] font-bold uppercase">
        <span>ITEM</span>
        <span>AMOUNT</span>
      </div>

      <div className="my-1.5 border-t border-dashed border-black/60" />

      {/* Two-Line Items */}
      <div className="space-y-1.5">
        {items.length === 0 ? (
          <div className="py-2 text-center">No items in this bill</div>
        ) : (
          items.map((item, idx) => {
            const lineTotal = item.line_total ?? item.quantity * item.unit_price
            const hasOffer = item.offer_discount_pct != null && item.original_price != null
            return (
              <div key={idx} className="ss-receipt-row">
                <div className="break-words">{item.name || item.product_name || 'Item'}</div>
                <div className="flex justify-between gap-2 pl-3">
                  <span>
                    {item.quantity} x {formatPlainAmount(item.unit_price)}
                    {hasOffer
                      ? ` (was ₹${Math.round(Number(item.original_price))}, ${Math.round(Number(item.offer_discount_pct))}% off)`
                      : ''}
                  </span>
                  <span className="font-bold">{formatPlainAmount(lineTotal)}</span>
                </div>
              </div>
            )
          })
        )}
      </div>

      <div className="my-2 border-t border-dashed border-black/60" />

      {/* Counts & Totals */}
      <div className="space-y-1">
        <div className="ss-receipt-row flex justify-between gap-2">
          <span>
            Items: {items.length > 0 ? new Set(items.map((i) => i.product_id ?? i.name ?? '')).size : 0}
          </span>
          <span>Qty: {totalQty}</span>
        </div>
        <div className="ss-receipt-row flex justify-between gap-2">
          <span>Sub total</span>
          <span>{formatPlainAmount(subtotal)}</span>
        </div>
        {discount > 0 && (
          <div className="ss-receipt-row flex justify-between gap-2 font-bold">
            <span>Bundle discount</span>
            <span>-{formatPlainAmount(discount)}</span>
          </div>
        )}
      </div>

      <div className="my-2 border-t border-dashed border-black/60" />

      <div className="ss-receipt-row flex items-baseline justify-between gap-2 text-[14px] font-bold">
        <span>TOTAL</span>
        <span className="text-[16px]">{formatINR(bill.total_amount)}</span>
      </div>

      <div className="my-2 border-t border-dashed border-black/60" />

      {discount > 0 && (
        <div className="ss-receipt-row mb-2 text-center text-[11.5px] font-bold">
          You saved {formatINR(discount)}
        </div>
      )}

      {/* Footer & Barcode */}
      <div className="space-y-0.5 text-center text-[10.5px]">
        <div>Thank you for shopping!</div>
        <div>Visit again</div>
      </div>
      <div className="mt-2">
        <ReceiptBarcode billNo={bill.bill_no} />
      </div>
    </div>
  )
}

export function BillReceiptDialog({
  bill,
  shopName,
  shopLocation,
  gstin,
  onClose,
}: BillReceiptDialogProps) {
  const { showToast } = useToast()
  if (!bill) return null

  const items = bill.items ?? []
  const totalQty = items.reduce((sum, it) => sum + Number(it.quantity || 0), 0)
  const discount = Number(bill.bundle_discount ?? 0)
  const subtotal = discount > 0 ? Number(bill.total_amount) + discount : Number(bill.total_amount)
  const billedBy = bill.billed_by || bill.staff_name || 'Owner'

  const handlePrint = () => {
    const printEl = document.getElementById('ss-print-receipt')
    if (printEl) {
      const prevClass = printEl.className
      const prevStyle = printEl.getAttribute('style')
      printEl.className = 'block'
      printEl.setAttribute(
        'style',
        'position:fixed;left:-9999px;top:0;width:80mm;visibility:hidden;pointer-events:none;'
      )
      const measuredPx = printEl.getBoundingClientRect().height
      printEl.className = prevClass
      if (prevStyle === null) {
        printEl.removeAttribute('style')
      } else {
        printEl.setAttribute('style', prevStyle)
      }

      const heightMm = Math.max(80, Math.ceil((measuredPx * 25.4) / 96) + 6)
      let styleEl = document.getElementById('ss-dynamic-print-page') as HTMLStyleElement | null
      if (!styleEl) {
        styleEl = document.createElement('style')
        styleEl.id = 'ss-dynamic-print-page'
        document.head.appendChild(styleEl)
      }
      styleEl.textContent = `@media print { @page { size: 80mm ${heightMm}mm; margin: 0; } }`
      window.addEventListener(
        'afterprint',
        () => {
          document.getElementById('ss-dynamic-print-page')?.remove()
        },
        { once: true }
      )
    }
    window.print()
  }

  const handleShare = async () => {
    const lines = [
      (shopName?.trim() || 'StockSense Store').toUpperCase(),
      ...(shopLocation?.trim() ? [shopLocation.trim()] : []),
      ...(gstin?.trim() ? [`GSTIN: ${gstin.trim()}`] : []),
      '--------------------------------',
      `Bill No: ${bill.bill_no}`,
      `Date: ${formatReceiptDate(bill.sale_date)}`,
      `Cashier: ${billedBy}`,
      '--------------------------------',
      'ITEM                      AMOUNT',
      '--------------------------------',
      ...items.flatMap((it) => [
        it.name || it.product_name || 'Item',
        `  ${it.quantity} x ${formatPlainAmount(it.unit_price)}   ${formatPlainAmount(it.line_total ?? it.quantity * it.unit_price)}`,
      ]),
      '--------------------------------',
      `Items: ${items.length}   Qty: ${totalQty}`,
      `Sub total: ${formatPlainAmount(subtotal)}`,
      ...(discount > 0 ? [`Bundle discount: -${formatPlainAmount(discount)}`] : []),
      '--------------------------------',
      `TOTAL: ${formatINR(bill.total_amount)}`,
      '--------------------------------',
      ...(discount > 0 ? [`You saved ${formatINR(discount)}`] : []),
      'Thank you for shopping!',
      'Visit again',
    ]
    const text = lines.join('\n')
    try {
      if (navigator.share) {
        await navigator.share({ title: `Receipt ${bill.bill_no}`, text })
        return
      }
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(text)
        showToast({ type: 'success', title: 'Receipt copied', message: 'Shareable receipt text copied to clipboard.' })
      }
    } catch {
      // User cancelled share sheet
    }
  }

  return (
    <BoldDialog
      open={Boolean(bill)}
      onClose={onClose}
      title="Sales Receipt"
      description={shopName || 'StockSense Store'}
      maxWidthClass="max-w-md"
      footer={
        <div className="flex w-full flex-col items-end gap-1.5">
          <div className="flex flex-wrap items-center justify-end gap-2.5">
            <BoldButton
              size="sm"
              variant="secondary"
              leftIcon={<Share2 className="h-4 w-4" />}
              onClick={handleShare}
            >
              Share
            </BoldButton>
            <BoldButton
              size="sm"
              variant="secondary"
              leftIcon={<Printer className="h-4 w-4" />}
              onClick={handlePrint}
            >
              Print / Save PDF
            </BoldButton>
            <BoldButton size="sm" onClick={onClose}>
              Done
            </BoldButton>
          </div>
          <p className="text-[11px] text-[var(--ss-muted)]">
            In the print dialog, set Margins to None and turn off Headers and footers
          </p>
        </div>
      }
    >
      {/* Narrow ~80mm paper till strip with zigzag top & bottom, always light */}
      <div className="mx-auto w-full max-w-[320px] drop-shadow-[0_4px_10px_rgba(11,18,48,0.18)]">
        <div className="ss-till-zigzag-top" aria-hidden="true" />
        <div className="bg-white px-[4mm] py-[4mm] text-black">
          <PaperTillReceipt
            bill={bill}
            shopName={shopName}
            shopLocation={shopLocation}
            gstin={gstin}
            billedBy={billedBy}
          />
        </div>
        <div className="ss-till-zigzag-bottom" aria-hidden="true" />
      </div>

      {typeof document !== 'undefined' &&
        createPortal(
          <div id="ss-print-receipt" className="hidden">
            <div className="w-[80mm] bg-white px-[4mm] py-[4mm] text-black">
              <PaperTillReceipt
                bill={bill}
                shopName={shopName}
                shopLocation={shopLocation}
                gstin={gstin}
                billedBy={billedBy}
              />
            </div>
          </div>,
          document.body
        )}
    </BoldDialog>
  )
}

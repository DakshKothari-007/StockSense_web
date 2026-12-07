import { createPortal } from 'react-dom'
import { Printer, Share2 } from 'lucide-react'
import { BoldButton, BoldDialog, useToast } from './index'
import { formatDateTime, formatINR } from '../utils/formatters'

export interface ReceiptLineItem {
  name?: string
  product_name?: string
  category?: string
  icon_key?: string | null
  quantity: number
  unit_price: number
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
  const discount = Number(bill.bundle_discount ?? 0)
  const subtotal = discount > 0 ? Number(bill.total_amount) + discount : Number(bill.total_amount)
  const cleanLocation = shopLocation?.trim()
  const cleanGstin = gstin?.trim()

  return (
    <div className="w-full font-mono text-[11px] leading-snug text-[#0B1230]">
      {/* Centered Header */}
      <div className="text-center">
        <div className="text-base font-bold uppercase tracking-wide">
          {shopName?.trim() || 'StockSense Store'}
        </div>
        {cleanLocation && <div className="mt-0.5 text-[10.5px] text-[#4A5275]">{cleanLocation}</div>}
        {cleanGstin && <div className="mt-0.5 text-[10.5px] text-[#4A5275]">GSTIN: {cleanGstin}</div>}
      </div>

      <div className="my-2.5 border-t border-dashed border-[#0B1230]/45" />

      {/* Meta Lines */}
      <div className="space-y-1">
        <div className="flex justify-between gap-2">
          <span className="text-[#4A5275]">Bill No</span>
          <span className="font-bold">{bill.bill_no}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-[#4A5275]">Date</span>
          <span>{formatDateTime(bill.sale_date)}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-[#4A5275]">Billed by</span>
          <span>{billedBy}</span>
        </div>
      </div>

      <div className="my-2.5 border-t border-dashed border-[#0B1230]/45" />

      {/* Items Table */}
      <div className="grid grid-cols-[1fr_2.2rem_3.6rem_4.2rem] gap-1 text-[10px] font-bold uppercase">
        <span>ITEM</span>
        <span className="text-center">QTY</span>
        <span className="text-right">RATE</span>
        <span className="text-right">AMOUNT</span>
      </div>

      <div className="my-1.5 border-t border-dashed border-[#0B1230]/45" />

      <div className="space-y-1.5">
        {items.length === 0 ? (
          <div className="py-2 text-center text-[#4A5275]">No items in this bill</div>
        ) : (
          items.map((item, idx) => {
            const lineTotal = item.line_total ?? item.quantity * item.unit_price
            return (
              <div
                key={idx}
                className="ss-receipt-row grid grid-cols-[1fr_2.2rem_3.6rem_4.2rem] items-start gap-1"
              >
                <span className="break-words">{item.name || item.product_name || 'Item'}</span>
                <span className="text-center">{item.quantity}</span>
                <span className="text-right text-[#4A5275]">{formatINR(item.unit_price)}</span>
                <span className="text-right font-bold">{formatINR(lineTotal)}</span>
              </div>
            )
          })
        )}
      </div>

      <div className="my-2.5 border-t border-dashed border-[#0B1230]/45" />

      {/* Totals */}
      <div className="space-y-1">
        <div className="ss-receipt-row flex justify-between gap-2">
          <span className="text-[#4A5275]">Sub total</span>
          <span>{formatINR(subtotal)}</span>
        </div>
        {discount > 0 && (
          <div className="ss-receipt-row flex justify-between gap-2 font-bold">
            <span>Bundle discount</span>
            <span>-{formatINR(discount)}</span>
          </div>
        )}
      </div>

      <div className="my-2 border-t border-dashed border-[#0B1230]/45" />

      <div className="ss-receipt-row flex items-baseline justify-between gap-2 text-sm font-bold">
        <span>TOTAL</span>
        <span className="text-base">{formatINR(bill.total_amount)}</span>
      </div>

      {discount > 0 && (
        <div className="ss-receipt-row mt-1 text-center text-xs font-bold">
          YOU SAVED {formatINR(discount)}
        </div>
      )}

      <div className="my-2.5 border-t border-dashed border-[#0B1230]/45" />

      {/* Footer & Barcode */}
      <div className="space-y-0.5 text-center text-[10.5px] text-[#4A5275]">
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
  const discount = Number(bill.bundle_discount ?? 0)
  const subtotal = discount > 0 ? Number(bill.total_amount) + discount : Number(bill.total_amount)
  const billedBy = bill.billed_by || bill.staff_name || 'Owner'

  const handleShare = async () => {
    const lines = [
      (shopName?.trim() || 'StockSense Store').toUpperCase(),
      ...(shopLocation?.trim() ? [shopLocation.trim()] : []),
      ...(gstin?.trim() ? [`GSTIN: ${gstin.trim()}`] : []),
      '--------------------------------',
      `Bill No: ${bill.bill_no}`,
      `Date: ${formatDateTime(bill.sale_date)}`,
      `Billed by: ${billedBy}`,
      '--------------------------------',
      'ITEM   QTY   RATE   AMOUNT',
      '--------------------------------',
      ...items.flatMap((it) => [
        it.name || it.product_name || 'Item',
        `  ${it.quantity} x ${formatINR(it.unit_price)} = ${formatINR(it.line_total ?? it.quantity * it.unit_price)}`,
      ]),
      '--------------------------------',
      `Sub total: ${formatINR(subtotal)}`,
      ...(discount > 0 ? [`Bundle discount: -${formatINR(discount)}`] : []),
      '--------------------------------',
      `TOTAL: ${formatINR(bill.total_amount)}`,
      ...(discount > 0 ? [`YOU SAVED ${formatINR(discount)}`] : []),
      '--------------------------------',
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
              onClick={() => window.print()}
            >
              Print / Save PDF
            </BoldButton>
            <BoldButton size="sm" onClick={onClose}>
              Done
            </BoldButton>
          </div>
          <p className="text-[11px] text-[var(--ss-muted)]">
            In the print dialog, turn off Headers and footers
          </p>
        </div>
      }
    >
      {/* Narrow ~80mm paper till strip with zigzag top & bottom, always light */}
      <div className="mx-auto w-full max-w-[320px] drop-shadow-[0_4px_10px_rgba(11,18,48,0.18)]">
        <div className="ss-till-zigzag-top" aria-hidden="true" />
        <div className="bg-white px-4 py-3 text-[#0B1230]">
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
            <div className="mx-auto w-full max-w-[80mm] bg-white p-1 text-[#0B1230]">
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

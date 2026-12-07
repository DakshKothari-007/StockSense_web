import { createPortal } from 'react-dom'
import { Printer, Share2 } from 'lucide-react'
import { BoldButton, BoldDialog, useToast } from './index'
import { ProductAvatar } from './ProductAvatar'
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
  gstin?: string | null
  onClose: () => void
}

export function BillReceiptDialog({ bill, shopName, gstin, onClose }: BillReceiptDialogProps) {
  const { showToast } = useToast()
  if (!bill) return null

  const items = bill.items ?? []
  const discount = Number(bill.bundle_discount ?? 0)
  const billedBy = bill.billed_by || bill.staff_name || 'Owner'

  const handleShare = async () => {
    const lines = [
      `${shopName || 'StockSense Store'}`,
      `Bill: ${bill.bill_no}`,
      `Date: ${formatDateTime(bill.sale_date)}`,
      `Billed by: ${billedBy}`,
      '---',
      ...items.map(
        (it) =>
          `${it.name || it.product_name || 'Item'} x${it.quantity} = ${formatINR(it.line_total ?? it.quantity * it.unit_price)}`
      ),
      '---',
      `Total: ${formatINR(bill.total_amount)}`,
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
      maxWidthClass="max-w-lg"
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
      <div className="space-y-3 rounded-xl border-2 border-[var(--ss-border)] bg-[var(--ss-raised)] p-4 text-xs">
        <div className="flex items-start justify-between border-b border-[var(--ss-border)]/20 pb-2">
          <div>
            <div className="text-sm font-bold">{shopName || 'StockSense Store'}</div>
            {gstin && <div className="font-mono text-[11px] text-[var(--ss-muted)]">GSTIN: {gstin}</div>}
            <div className="text-[11px] text-[var(--ss-muted)]">Billed by: {billedBy}</div>
          </div>
          <div className="text-right">
            <div className="font-mono font-bold">{bill.bill_no}</div>
            <div className="text-[var(--ss-muted)]">{formatDateTime(bill.sale_date)}</div>
          </div>
        </div>

        <div className="divide-y divide-[var(--ss-border)]/15">
          {items.map((item, idx) => {
            const lineTotal = item.line_total ?? item.quantity * item.unit_price
            return (
              <div key={idx} className="flex items-center justify-between gap-2 py-1.5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <ProductAvatar
                    name={item.name || item.product_name}
                    category={item.category}
                    iconKey={item.icon_key}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <div className="truncate font-bold">{item.name || item.product_name || 'Item'}</div>
                    <div className="text-[11px] text-[var(--ss-muted)]">
                      {item.quantity} × {formatINR(item.unit_price)}
                    </div>
                  </div>
                </div>
                <div className="shrink-0 font-bold">{formatINR(lineTotal)}</div>
              </div>
            )
          })}
        </div>

        {discount > 0 && (
          <div className="flex items-center justify-between border-t border-[var(--ss-border)]/20 pt-2 font-bold text-[var(--ss-blue)]">
            <span>Bundle offer</span>
            <span>-{formatINR(discount)}</span>
          </div>
        )}

        <div className="flex items-center justify-between border-t-2 border-[var(--ss-border)] pt-2 text-sm font-bold">
          <span>Net Total</span>
          <span>{formatINR(bill.total_amount)}</span>
        </div>
      </div>

      {typeof document !== 'undefined' &&
        createPortal(
          <div id="ss-print-receipt" className="hidden">
            <div className="w-full space-y-2.5 text-xs text-black">
              <div className="flex items-start justify-between gap-2 border-b border-black pb-2">
                <div className="min-w-0">
                  <div className="text-sm font-bold">{shopName || 'StockSense Store'}</div>
                  {gstin && <div className="font-mono text-[11px]">GSTIN: {gstin}</div>}
                  <div className="text-[11px]">Billed by: {billedBy}</div>
                </div>
                <div className="shrink-0 text-right">
                  <div className="font-mono font-bold">{bill.bill_no}</div>
                  <div className="text-[11px]">{formatDateTime(bill.sale_date)}</div>
                </div>
              </div>

              <div className="divide-y divide-black/25">
                {items.map((item, idx) => {
                  const lineTotal = item.line_total ?? item.quantity * item.unit_price
                  return (
                    <div
                      key={idx}
                      className="ss-receipt-row flex items-start justify-between gap-2 py-1"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="font-bold">{item.name || item.product_name || 'Item'}</div>
                        <div className="text-[11px]">
                          {item.quantity} × {formatINR(item.unit_price)}
                        </div>
                      </div>
                      <div className="shrink-0 font-bold">{formatINR(lineTotal)}</div>
                    </div>
                  )
                })}
              </div>

              {discount > 0 && (
                <div className="ss-receipt-row flex items-center justify-between border-t border-black/40 pt-1.5 font-bold">
                  <span>Bundle offer</span>
                  <span>-{formatINR(discount)}</span>
                </div>
              )}

              <div className="ss-receipt-row flex items-center justify-between border-t-2 border-black pt-1.5 text-sm font-bold">
                <span>Net Total</span>
                <span>{formatINR(bill.total_amount)}</span>
              </div>
            </div>
          </div>,
          document.body
        )}
    </BoldDialog>
  )
}

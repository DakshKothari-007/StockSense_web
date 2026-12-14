import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { salesService } from '../services'
import type { InventoryProduct, PriceBreakdownEntry } from '../types/inventory'
import { useAuth } from './AuthContext'

export interface BillCartItem {
  productId: number
  name: string
  sku: string
  category: string
  iconKey?: string | null
  unitPrice: number
  originalPrice?: number | null
  offerDiscountPct?: number | null
  appliesToUnits?: number | null
  priceBreakdown?: PriceBreakdownEntry[]
  previewLineTotal?: number | null
  availableStock: number
  quantity: number
  expiryDate?: string | null
  daysToExpiry?: number | null
  expiryStatus?: string | null
}

export interface AppliedOfferItem {
  offer_id: number
  title?: string
  product_1_name?: string
  product_2_name?: string
  discount_amount: number
  offer_count?: number
}

interface RecordSaleContextValue {
  billNo: string
  items: BillCartItem[]
  removedOfferIds: number[]
  appliedOffers: AppliedOfferItem[]
  bundleDiscount: number
  previewSubtotal: number | null
  netTotalAmount: number | null
  addProductToBill: (product: InventoryProduct) => void
  incrementQuantity: (productId: number) => void
  decrementQuantity: (productId: number) => void
  removeOfferOnBill: (offerId: number) => void
  clearBill: () => void
  regenerateBillNo: () => void
}

const RecordSaleContext = createContext<RecordSaleContextValue | undefined>(undefined)

function generateBillNo(): string {
  const now = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  const datePart = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`
  const suffix = Math.random().toString(36).substring(2, 6).toUpperCase()
  return `WEB-${datePart}-${suffix}`
}

export function RecordSaleProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const prevUserIdRef = useRef<number | null | undefined>(user?.id)
  const [billNo, setBillNo] = useState<string>(() => generateBillNo())
  const [items, setItems] = useState<BillCartItem[]>([])
  const [removedOfferIds, setRemovedOfferIds] = useState<number[]>([])
  const [appliedOffers, setAppliedOffers] = useState<AppliedOfferItem[]>([])
  const [bundleDiscount, setBundleDiscount] = useState(0)
  const [previewSubtotal, setPreviewSubtotal] = useState<number | null>(null)
  const [netTotalAmount, setNetTotalAmount] = useState<number | null>(null)

  const refreshOfferPreview = useCallback(async (nextItems: BillCartItem[], nextRemoved: number[]) => {
    if (nextItems.length === 0) {
      setAppliedOffers([])
      setBundleDiscount(0)
      setPreviewSubtotal(null)
      setNetTotalAmount(null)
      return
    }
    try {
      const res = await salesService.previewOffers({
        items: nextItems.map((i) => ({ product_id: i.productId, quantity: i.quantity })),
        removed_offer_ids: nextRemoved.length > 0 ? nextRemoved : undefined,
      })
      const d = res.data as {
        applied_offers?: AppliedOfferItem[]
        subtotal?: number
        bundle_discount?: number
        total_amount?: number
        items?: {
          product_id: number
          line_total?: number
          price_breakdown?: PriceBreakdownEntry[]
        }[]
      }
      setAppliedOffers(d.applied_offers ?? [])
      setBundleDiscount(Number(d.bundle_discount ?? 0))
      setPreviewSubtotal(d.subtotal != null ? Number(d.subtotal) : null)
      setNetTotalAmount(d.total_amount != null ? Number(d.total_amount) : null)
      if (Array.isArray(d.items)) {
        const byPid = new Map(d.items.map((pi) => [Number(pi.product_id), pi]))
        setItems((prev) =>
          prev.map((ci) => {
            const matched = byPid.get(ci.productId)
            if (!matched) return ci
            return {
              ...ci,
              priceBreakdown: matched.price_breakdown,
              previewLineTotal: matched.line_total != null ? Number(matched.line_total) : null,
            }
          }),
        )
      }
    } catch {
      // If preview fails, bill normally with no discount
      setAppliedOffers([])
      setBundleDiscount(0)
      setPreviewSubtotal(null)
      setNetTotalAmount(null)
    }
  }, [])

  const addProductToBill = useCallback(
    (product: InventoryProduct) => {
      const pid = Number(product.id)
      const stock = product.raw_units ?? (Number(product.units) || 0)
      const basePrice =
        product.raw_price ?? (Number(String(product.price ?? 0).replace(/[₹,]/g, '').trim()) || 0)
      const activeOffer = product.active_offer
      const unitPrice = activeOffer ? Number(activeOffer.offer_price) : basePrice
      const originalPrice = activeOffer ? Number(activeOffer.original_price) : null
      const offerDiscountPct = activeOffer ? Number(activeOffer.pct) : null
      if (!pid || stock <= 0) return

      setItems((prev) => {
        const existing = prev.find((i) => i.productId === pid)
        let next: BillCartItem[]
        if (existing) {
          if (existing.quantity >= stock) return prev
          next = prev.map((i) => (i.productId === pid ? { ...i, quantity: i.quantity + 1 } : i))
        } else {
          next = [
            ...prev,
            {
              productId: pid,
              name: product.name,
              sku: product.sku,
              category: product.category || 'General',
              iconKey: product.icon_key ?? null,
              unitPrice,
              originalPrice,
              offerDiscountPct,
              appliesToUnits: activeOffer?.applies_to_units ?? activeOffer?.batch_units ?? null,
              availableStock: stock,
              quantity: 1,
              expiryDate: product.expiry_date ?? null,
              daysToExpiry: product.days_to_expiry ?? null,
              expiryStatus: product.expiry_status ?? null,
            },
          ]
        }
        refreshOfferPreview(next, removedOfferIds)
        return next
      })
    },
    [refreshOfferPreview, removedOfferIds]
  )

  const incrementQuantity = useCallback(
    (productId: number) => {
      setItems((prev) => {
        const next = prev.map((i) =>
          i.productId === productId && i.quantity < i.availableStock
            ? { ...i, quantity: i.quantity + 1 }
            : i
        )
        refreshOfferPreview(next, removedOfferIds)
        return next
      })
    },
    [refreshOfferPreview, removedOfferIds]
  )

  const decrementQuantity = useCallback(
    (productId: number) => {
      setItems((prev) => {
        const next = prev
          .map((i) => (i.productId === productId ? { ...i, quantity: i.quantity - 1 } : i))
          .filter((i) => i.quantity > 0)
        refreshOfferPreview(next, removedOfferIds)
        return next
      })
    },
    [refreshOfferPreview, removedOfferIds]
  )

  const removeOfferOnBill = useCallback(
    (offerId: number) => {
      setRemovedOfferIds((prev) => {
        const next = prev.includes(offerId) ? prev : [...prev, offerId]
        refreshOfferPreview(items, next)
        return next
      })
    },
    [items, refreshOfferPreview]
  )

  const clearBill = useCallback(() => {
    setItems([])
    setRemovedOfferIds([])
    setAppliedOffers([])
    setBundleDiscount(0)
    setPreviewSubtotal(null)
    setNetTotalAmount(null)
    setBillNo(generateBillNo())
  }, [])

  const regenerateBillNo = useCallback(() => {
    setBillNo(generateBillNo())
  }, [])

  // Clear bill cart and offer state on logout or user switch
  useEffect(() => {
    const currentId = user?.id ?? null
    if (prevUserIdRef.current !== currentId) {
      if (currentId === null || (prevUserIdRef.current != null && prevUserIdRef.current !== currentId)) {
        clearBill()
      }
      prevUserIdRef.current = currentId
    }
  }, [user?.id, clearBill])

  return (
    <RecordSaleContext.Provider
      value={{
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
        regenerateBillNo,
      }}
    >
      {children}
    </RecordSaleContext.Provider>
  )
}

export function useRecordSale() {
  const ctx = useContext(RecordSaleContext)
  if (!ctx) throw new Error('useRecordSale must be used inside RecordSaleProvider')
  return ctx
}

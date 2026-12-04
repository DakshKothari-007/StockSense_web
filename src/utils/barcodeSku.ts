import { inventoryService } from '../services'
import type { InventoryProduct } from '../types/inventory'

/**
 * Normalizes a SKU/barcode for exact comparison.
 * Trims whitespace, lowercases, and converts a 13-digit leading-zero EAN-13
 * to its 12-digit UPC-A equivalent so both forms match identically.
 */
export function normalizeBarcodeSku(raw: string | null | undefined): string {
  const trimmed = (raw ?? '').trim().toLowerCase()
  if (/^0\d{12}$/.test(trimmed)) {
    return trimmed.slice(1)
  }
  return trimmed
}

export function isExactSkuMatch(skuA: string | null | undefined, skuB: string | null | undefined): boolean {
  const a = normalizeBarcodeSku(skuA)
  const b = normalizeBarcodeSku(skuB)
  return a.length > 0 && a === b
}

/**
 * Strips a leading zero on 13-digit codes before sending to backend LIKE search
 * so both 12-digit UPC-A and 13-digit 0-prefixed EAN-13 SKUs are returned.
 */
export function getBarcodeSearchQuery(raw: string): string {
  const trimmed = raw.trim()
  if (/^0\d{12}$/.test(trimmed)) {
    return trimmed.slice(1)
  }
  return trimmed
}

export async function findProductsByExactSku(rawCode: string): Promise<InventoryProduct[]> {
  const code = rawCode.trim()
  if (!code) return []
  const res = await inventoryService.getProducts({
    search: getBarcodeSearchQuery(code),
    limit: 50,
  })
  const d = res.data as { products?: InventoryProduct[] } | undefined
  const candidates = d?.products ?? []
  return candidates.filter((p) => isExactSkuMatch(p.sku, code))
}

import { inventoryService } from '../services'
import type { InventoryProduct } from '../types/inventory'

export interface ProductIconMeta {
  icon_key?: string | null
  category?: string
}

/**
 * Fetches the shop's product list to resolve icon_key and category by product_id
 * for endpoints (like insights/* and reorder/list.php) that omit icon_key.
 */
export async function fetchProductIconMap(): Promise<Record<number, ProductIconMeta>> {
  try {
    const res = await inventoryService.getProducts({ limit: 500 })
    const d = res.data as { items?: InventoryProduct[]; products?: InventoryProduct[] } | undefined
    const list = d?.items ?? d?.products ?? []
    const map: Record<number, ProductIconMeta> = {}
    for (const p of list) {
      const id = Number(p.id)
      if (id > 0) {
        map[id] = {
          icon_key: p.icon_key ?? null,
          category: p.category,
        }
      }
    }
    return map
  } catch {
    return {}
  }
}

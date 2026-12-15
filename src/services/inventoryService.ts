import { apiClient } from './api'
import type { ApiResponse } from '../types'
import type { ProductBatch } from '../types/inventory'

export interface GetProductsParams {
  search?: string
  filter?: string
  expiry?: 'watch' | 'urgent' | 'expired' | 'at_risk' | string
  category?: string
  page?: number
  limit?: number
}

export interface ProductPayload {
  id?: number | string
  sku?: string
  new_sku?: string
  name: string
  category?: string
  description?: string
  price: number
  cost_price?: number
  units: number
  min_stock_threshold?: number
  status?: string
  icon_type?: number
  icon_key?: string | null
  icon_auto?: boolean
  mfg_date?: string | null
  expiry_date?: string | null
}

export const inventoryService = {
  async getProducts(params?: GetProductsParams) {
    const { data } = await apiClient.get<ApiResponse<Record<string, unknown>>>('inventory/get_products.php', { params })
    return data
  },

  async getProductDetail(params: { id?: number | string; sku?: string }) {
    const { data } = await apiClient.get<ApiResponse<Record<string, unknown>>>('inventory/get_product_detail.php', {
      params,
    })
    return data
  },

  async addProduct(payload: ProductPayload) {
    const { data } = await apiClient.post<ApiResponse<Record<string, unknown>>>('inventory/add_product.php', payload)
    return data
  },

  async updateProduct(payload: Partial<ProductPayload> & { id?: number | string; sku?: string }) {
    const { data } = await apiClient.post<ApiResponse<Record<string, unknown>>>('inventory/update_product.php', payload)
    return data
  },

  async deleteProduct(payload: { id?: number | string; sku?: string }) {
    const { data } = await apiClient.post<ApiResponse>('inventory/delete_product.php', payload)
    return data
  },

  async exportProductsCsv(): Promise<Blob> {
    const { data } = await apiClient.get<Blob>('inventory/export_products.php', {
      responseType: 'blob',
    })
    return data
  },

  async importInventoryBatch(payload: { items: Partial<ProductPayload>[]; mode?: 'add_units' | 'set_units' }) {
    const { data } = await apiClient.post<ApiResponse>('inventory/import_inventory.php', payload)
    return data
  },

  async getExpiryPlans(params?: { product_id?: number; ai?: 0 | 1; lang?: string }) {
    const { data } = await apiClient.get<ApiResponse<Record<string, unknown>>>('inventory/expiry_plan.php', { params })
    return data
  },

  async writeOffExpired(productId: number) {
    const { data } = await apiClient.post<
      ApiResponse<{
        product_id: number
        units_removed: number
        loss: number
        cost_value?: number
        batches_removed?: number
        new_status: string
      }>
    >('inventory/write_off_expired.php', { product_id: productId })
    return data
  },

  async batchUpdate(payload: {
    batch_id: number
    expiry_date?: string
    mfg_date?: string | null
    units?: number
  }) {
    const { data } = await apiClient.post<
      ApiResponse<{
        merged: boolean
        total_units: number
        batch: {
          id: number
          product_id: number
          units: number
          mfg_date?: string | null
          expiry_date?: string | null
          expiry_status?: string
          days_left?: number | null
        }
      }>
    >('inventory/batch_update.php', payload)
    return data
  },
  async batchAssignDate(payload: {
    product_id: number
    expiry_date: string
    mfg_date?: string | null
    units?: number
  }) {
    const { data } = await apiClient.post<
      ApiResponse<{
        product_id: number
        assigned_units: number
        total_units: number
        usable_units: number
        expired_units: number
        undated_units: number
        batches: ProductBatch[]
      }>
    >('inventory/batch_assign_date.php', payload)
    return data
  },
}

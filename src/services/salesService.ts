import { apiClient } from './api'
import type { ApiResponse } from '../types'

export interface SaleItemInput {
  product_id?: number
  sku?: string
  quantity: number
  unit_price?: number
}

export const salesService = {
  async previewOffers(payload: { items: SaleItemInput[]; removed_offer_ids?: number[] }) {
    const { data } = await apiClient.post<ApiResponse<Record<string, unknown>>>('sales/preview_offers.php', payload)
    return data
  },

  async createSale(payload: {
    bill_no: string
    sale_date?: string | null
    notes?: string
    items: SaleItemInput[]
    removed_offer_ids?: number[]
  }) {
    const { data } = await apiClient.post<ApiResponse<Record<string, unknown>>>('sales/create.php', payload)
    return data
  },

  async listSales(params?: {
    page?: number
    limit?: number
    from?: string
    to?: string
    start_date?: string
    end_date?: string
  }) {
    const { data } = await apiClient.get<ApiResponse<Record<string, unknown>>>('sales/list.php', { params })
    return data
  },

  async getSummary(params?: { period?: string; from?: string; to?: string }) {
    const { data } = await apiClient.get<ApiResponse<Record<string, unknown>>>('sales/summary.php', { params })
    return data
  },

  async getProductHistory(params: { id?: number | string; sku?: string }) {
    const { data } = await apiClient.get<ApiResponse<Record<string, unknown>>>('sales/product_history.php', { params })
    return data
  },

  async importSalesFile(file: File, deductStock = false) {
    const formData = new FormData()
    formData.append('file', file)
    const { data } = await apiClient.post<ApiResponse<Record<string, unknown>>>('sales/import.php', formData, {
      params: { deduct_stock: deductStock ? 1 : 0 },
    })
    return data
  },

  async importSalesRows(rows: Record<string, unknown>[], deductStock = false) {
    const { data } = await apiClient.post<ApiResponse<Record<string, unknown>>>(
      'sales/import.php',
      { rows, deduct_stock: deductStock },
      { params: { deduct_stock: deductStock ? 1 : 0 } }
    )
    return data
  },
}

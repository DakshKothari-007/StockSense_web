import { apiClient } from './api'
import type { ApiResponse } from '../types'

export const reorderService = {
  async listRecommendations(params?: { priority?: string; category?: string; page?: number; limit?: number }) {
    const { data } = await apiClient.get<ApiResponse<Record<string, unknown>>>('reorder/list.php', { params })
    return data
  },

  async createOrder(payload: { items: { product_id?: number; sku?: string; quantity: number }[]; notes?: string }) {
    const { data } = await apiClient.post<ApiResponse<Record<string, unknown>>>('reorder/create_order.php', payload)
    return data
  },

  async listOrders(params?: { status?: 'placed' | 'received' | 'cancelled'; page?: number; limit?: number }) {
    const { data } = await apiClient.get<ApiResponse<Record<string, unknown>>>('reorder/orders.php', { params })
    return data
  },

  async receiveOrder(payload: {
    order_id?: number
    order_no?: string
    items?: { product_id: number; mfg_date?: string | null; expiry_date?: string | null }[]
  }) {
    const { data } = await apiClient.post<ApiResponse>('reorder/receive.php', payload)
    return data
  },

  async cancelOrder(payload: { order_id?: number; order_no?: string }) {
    const { data } = await apiClient.post<ApiResponse>('reorder/cancel.php', payload)
    return data
  },

  async deleteOrder(payload: { order_id?: number; order_no?: string }) {
    const { data } = await apiClient.post<ApiResponse>('reorder/delete.php', payload)
    return data
  },
}

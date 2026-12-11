import { apiClient } from './api'
import type { ApiResponse } from '../types'

export const offersService = {
  async list(status?: 'active' | 'ended') {
    const { data } = await apiClient.get<ApiResponse<Record<string, unknown>>>('offers/list.php', {
      params: status ? { status } : undefined,
    })
    return data
  },

  async endOffer(offerId: number) {
    const { data } = await apiClient.post<ApiResponse>('offers/end.php', { offer_id: offerId })
    return data
  },

  async startProductOffer(productId: number, planType: 'gentle' | 'balanced' | 'aggressive') {
    const { data } = await apiClient.post<ApiResponse<{ offer?: Record<string, unknown> }>>('offers/start.php', {
      product_id: productId,
      plan_type: planType,
    })
    return data
  },

  async stopProductOffer(productId: number) {
    const { data } = await apiClient.post<ApiResponse>('offers/stop.php', { product_id: productId })
    return data
  },

  async listActiveProductOffers() {
    const { data } = await apiClient.get<ApiResponse<{ count?: number; offers?: Record<string, unknown>[] }>>('offers/active.php')
    return data
  },
}

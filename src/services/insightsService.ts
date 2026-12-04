import { apiClient } from './api'
import type { ApiResponse } from '../types'

export const insightsService = {
  async getSlowMoving(params?: { include_dismissed?: number; include_accepted?: number }) {
    const { data } = await apiClient.get<ApiResponse<Record<string, unknown>>>('insights/slow_moving.php', { params })
    return data
  },

  async getProductPairs(params?: { min_support?: number; include_dismissed?: number; limit?: number | string }) {
    const { data } = await apiClient.get<ApiResponse<Record<string, unknown>>>('insights/product_pairs.php', { params })
    return data
  },

  async respond(payload: {
    recommendation_type: 'slow_moving' | 'product_pair' | 'reorder'
    action: 'accepted' | 'dismissed'
    product_id_1: number
    product_id_2?: number
    notes?: string
  }) {
    const { data } = await apiClient.post<ApiResponse<Record<string, unknown>>>('insights/respond.php', payload)
    return data
  },

  async getHistory(params?: { type?: string; action?: string; page?: number; limit?: number }) {
    const { data } = await apiClient.get<ApiResponse<Record<string, unknown>>>('insights/history.php', { params })
    return data
  },
}

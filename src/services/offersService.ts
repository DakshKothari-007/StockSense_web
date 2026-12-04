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
}

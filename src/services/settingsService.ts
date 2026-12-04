import { apiClient } from './api'
import type { ApiResponse } from '../types'

export const settingsService = {
  async getSettings() {
    const { data } = await apiClient.get<ApiResponse<Record<string, unknown>>>('settings/get.php')
    return data
  },

  async updateSettings(payload: Record<string, unknown>) {
    const { data } = await apiClient.post<ApiResponse<Record<string, unknown>>>('settings/update.php', payload)
    return data
  },

  async resetDefaults() {
    const { data } = await apiClient.post<ApiResponse<Record<string, unknown>>>('settings/reset_defaults.php', {})
    return data
  },
}

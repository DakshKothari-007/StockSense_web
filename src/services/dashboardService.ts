import { apiClient } from './api'
import type { ApiResponse } from '../types'

export interface DashboardSummaryParams {
  from?: string
  to?: string
}

export const dashboardService = {
  async getSummary(params?: DashboardSummaryParams) {
    const { data } = await apiClient.get<ApiResponse<Record<string, unknown>>>('dashboard/summary.php', { params })
    return data
  },
}

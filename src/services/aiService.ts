import { aiApiClient } from './api'
import type { ApiResponse } from '../types'

export const aiService = {
  async chat(payload: { message: string; language_hint?: string; history?: { role: string; text: string }[] }) {
    const { data } = await aiApiClient.post<ApiResponse<Record<string, unknown>>>('ai/chat.php', payload)
    return data
  },

  async explain(payload: { type: 'slow_moving' | 'reorder' | 'pair'; product_id: number }) {
    const { data } = await aiApiClient.post<ApiResponse<{ explanation: string }>>('ai/explain.php', payload)
    return data
  },

  async getDailySummary() {
    const { data } = await aiApiClient.get<ApiResponse<{ summary: string }>>('ai/daily_summary.php')
    return data
  },
}

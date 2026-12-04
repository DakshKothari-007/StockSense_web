import { apiClient } from './api'
import type { ApiResponse } from '../types'

export const notificationService = {
  async list(params?: { type?: string; unread_only?: boolean | number; limit?: number; page?: number }) {
    const { data } = await apiClient.get<ApiResponse<Record<string, unknown>>>('notifications/list.php', { params })
    return data
  },

  async getUnreadCount() {
    const { data } = await apiClient.get<ApiResponse<{ unread_count: number }>>('notifications/unread_count.php')
    return data
  },

  async markRead(key: string) {
    const { data } = await apiClient.post<ApiResponse>('notifications/mark_read.php', { key })
    return data
  },

  async markAllRead() {
    const { data } = await apiClient.post<ApiResponse<{ updated_count: number }>>('notifications/mark_all_read.php', {})
    return data
  },

  async dismiss(key: string) {
    const { data } = await apiClient.post<ApiResponse>('notifications/dismiss.php', { key })
    return data
  },

  async registerDevice(fcmToken: string, platform = 'web') {
    const { data } = await apiClient.post<ApiResponse>('notifications/register_device.php', {
      fcm_token: fcmToken,
      platform,
    })
    return data
  },

  async unregisterDevice(fcmToken: string) {
    const { data } = await apiClient.post<ApiResponse>('notifications/unregister_device.php', {
      fcm_token: fcmToken,
    })
    return data
  },
}

import { apiClient } from './api'
import type { ApiResponse, StaffAccount } from '../types'

export interface CreateStaffRequest {
  name: string
  username: string
  pin: string
}

export interface UpdateStaffRequest {
  staff_id: number
  name?: string
  status?: 'active' | 'disabled'
  pin?: string
}

export interface StaffHomeData {
  role: 'owner' | 'staff'
  staff_name: string
  shop_name: string
  my_sales_today: {
    bill_count: number
    total_amount: number
  }
  my_recent_bills: {
    id: number
    bill_no: string
    sale_date: string
    time: string
    total_amount: number
    item_count: number
  }[]
  open_orders_count: number
  low_stock: {
    id: number
    name: string
    sku: string
    category?: string
    icon_key?: string | null
    units: number
    min_stock: number
  }[]
}

export const staffService = {
  async getHome() {
    const { data } = await apiClient.get<ApiResponse<StaffHomeData>>('staff/home.php')
    return data
  },

  async requestRestock(payload: { product_id: number; note?: string }) {
    const { data } = await apiClient.post<
      ApiResponse<{ request_id: number; product_id: number; product_name: string; units: number; note: string | null }>
    >('staff/request_restock.php', payload)
    return data
  },

  async listStaff() {
    const { data } = await apiClient.get<
      ApiResponse<{ count: number; max_staff: number; staff: StaffAccount[] }>
    >('staff/list.php')
    return data
  },

  async createStaff(payload: CreateStaffRequest) {
    const { data } = await apiClient.post<ApiResponse<{ staff: StaffAccount }>>('staff/create.php', payload)
    return data
  },

  async updateStaff(payload: UpdateStaffRequest) {
    const { data } = await apiClient.post<ApiResponse<{ staff: StaffAccount }>>('staff/update.php', payload)
    return data
  },

  async deleteStaff(payload: { staff_id: number }) {
    const { data } = await apiClient.post<ApiResponse<{ deleted_staff_id: number; staff_id: number }>>(
      'staff/delete.php',
      payload
    )
    return data
  },
}

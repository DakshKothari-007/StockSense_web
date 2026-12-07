export interface StoreProfile {
  id: number
  staff_id?: number | null
  full_name: string
  name?: string
  username?: string | null
  shop_name: string
  store_id?: string
  location: string
  store_type: string
  currency: string
  gstin?: string | null
  email?: string
  role?: string
  plan?: string
}

export interface StaffAccount {
  id: number
  shop_owner_id: number
  name: string
  username: string
  status: 'active' | 'disabled'
  failed_attempts: number
  locked_until: string | null
  created_at: string
  last_login_at: string | null
}

export interface ApiResponse<T = unknown> {
  status?: string
  success?: boolean
  message?: string
  data?: T
}

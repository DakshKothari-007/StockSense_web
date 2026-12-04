export interface StoreProfile {
  id: number
  full_name: string
  shop_name: string
  store_id?: string
  location: string
  store_type: string
  currency: string
  gstin?: string | null
  email: string
  role?: string
  plan?: string
}

export interface ApiResponse<T = unknown> {
  status?: string
  success?: boolean
  message?: string
  data?: T
}

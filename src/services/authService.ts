import { apiClient } from './api'
import type { ApiResponse, StoreProfile } from '../types'
import type { AvatarCode } from '../utils/avatarUrl'

export interface LoginRequest {
  email: string
  password: string
}

export interface SignupRequest {
  full_name: string
  shop_name: string
  email: string
  password: string
  location?: string
  store_type?: string
  currency?: string
}

export interface StaffLoginRequest {
  username: string
  pin: string
}

export interface AuthResponse extends ApiResponse {
  token: string
  expires_at: string
  role?: string
  staff_id?: number
  staff_name?: string
  shop_name?: string
  user: StoreProfile & { avatar?: AvatarCode | null }
}

export const authService = {
  async login(payload: LoginRequest) {
    const { data } = await apiClient.post<AuthResponse>('auth/login.php', payload)
    return data
  },

  async staffLogin(payload: StaffLoginRequest) {
    const { data } = await apiClient.post<AuthResponse>('auth/staff_login.php', payload)
    return data
  },

  async getMe() {
    const { data } = await apiClient.get<ApiResponse<StoreProfile & { avatar?: AvatarCode | null }>>('auth/me.php')
    return data
  },

  async signup(payload: SignupRequest) {
    const { data } = await apiClient.post<AuthResponse>('auth/signup.php', payload)
    return data
  },

  async logout(fcmToken?: string) {
    const { data } = await apiClient.post<ApiResponse>(
      'auth/logout.php',
      fcmToken ? { fcm_token: fcmToken } : {}
    )
    return data
  },

  async getProfile(params?: { id?: number; email?: string }) {
    const { data } = await apiClient.get<ApiResponse<StoreProfile & { avatar?: AvatarCode | null }> & {
      user?: StoreProfile & { avatar?: AvatarCode | null }
      profile?: StoreProfile & { avatar?: AvatarCode | null }
    }>('auth/profile.php', { params })
    return data
  },

  async updateProfile(payload: { full_name?: string; name?: string; new_email?: string; email?: string }) {
    const { data } = await apiClient.post<ApiResponse>('auth/update_profile.php', payload)
    return data
  },

  async updateShop(payload: {
    shop_name: string
    location?: string
    store_type?: string
    currency?: string
    gstin?: string | null
  }) {
    const { data } = await apiClient.post<ApiResponse>('auth/update_shop.php', payload)
    return data
  },

  async updateAvatar(avatar: Required<AvatarCode>) {
    const { data } = await apiClient.post<ApiResponse>('auth/update_avatar.php', avatar)
    return data
  },

  async removeAvatar() {
    const { data } = await apiClient.post<ApiResponse>('auth/remove_avatar.php', {})
    return data
  },

  async forgotPassword(email: string) {
    const { data } = await apiClient.post<ApiResponse<{ email: string }>>('auth/forgot_password.php', { email })
    return data
  },

  async resetPassword(payload: { email: string; new_password: string; confirm_password: string }) {
    const { data } = await apiClient.post<ApiResponse>('auth/reset_password.php', payload)
    return data
  },

  async deleteAccount(payload: { current_password: string; confirm_text: 'DELETE' }) {
    const { data } = await apiClient.post<ApiResponse>('auth/delete_account.php', payload)
    return data
  },
}

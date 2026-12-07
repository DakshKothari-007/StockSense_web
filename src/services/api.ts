import axios, { type AxiosInstance } from 'axios'
import { ENV } from '../utils/env'

const TOKEN_STORAGE_KEY = 'stocksense_auth_token'

export const getStoredToken = (): string | null => localStorage.getItem(TOKEN_STORAGE_KEY)

export const setStoredToken = (token: string | null) => {
  if (token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token)
  } else {
    localStorage.removeItem(TOKEN_STORAGE_KEY)
  }
}

let unauthorizedHandler: (() => void) | null = null
let forbiddenHandler: ((message: string) => void) | null = null

export const registerUnauthorizedHandler = (handler: () => void) => {
  unauthorizedHandler = handler
}

export const registerForbiddenHandler = (handler: (message: string) => void) => {
  forbiddenHandler = handler
}

function attachInterceptors(instance: AxiosInstance): AxiosInstance {
  instance.interceptors.request.use((config) => {
    const token = getStoredToken()
    if (token && !config.headers.Authorization) {
      config.headers.Authorization = `Bearer ${token}`
    }

    // Let browser/Axios set multipart boundary automatically for FormData
    if (config.data instanceof FormData) {
      delete config.headers['Content-Type']
    }

    return config
  })

  instance.interceptors.response.use(
    (response) => response,
    (error) => {
      if (error.response?.status === 401) {
        const hadToken = Boolean(getStoredToken())
        setStoredToken(null)
        if (hadToken) {
          unauthorizedHandler?.()
        }
      } else if (error.response?.status === 403 && getStoredToken()) {
        forbiddenHandler?.('You do not have access to this')
      }
      return Promise.reject(error)
    }
  )

  return instance
}

/** Default API client (30s timeout, matches NetworkClient.okHttpClient) */
export const apiClient = attachInterceptors(
  axios.create({
    baseURL: ENV.API_BASE_URL,
    timeout: 30000,
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
  })
)

/** Import API client (60s timeout for CSV/XLSX uploads & execution) */
export const importApiClient = attachInterceptors(
  axios.create({
    baseURL: ENV.API_BASE_URL,
    timeout: 60000,
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
  })
)

/** AI API client (75s timeout for Dukaan Mitra AI endpoints) */
export const aiApiClient = attachInterceptors(
  axios.create({
    baseURL: ENV.API_BASE_URL,
    timeout: 75000,
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
  })
)

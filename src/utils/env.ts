const rawApiBaseUrl = (import.meta.env.VITE_API_BASE_URL || 'http://localhost/StockSense_backend').replace(/\/+$/, '')

export const ENV = {
  /** Direct PHP backend URL (from .env VITE_API_BASE_URL) */
  BACKEND_URL: rawApiBaseUrl,
  /** In Vite dev mode, route through /api proxy to avoid browser CORS issues */
  API_BASE_URL: import.meta.env.DEV ? '/api' : rawApiBaseUrl,
  DICEBEAR_BASE_URL: (import.meta.env.VITE_DICEBEAR_BASE_URL || 'https://api.dicebear.com/10.x').replace(/\/+$/, ''),
  SUPPORT_EMAIL: (import.meta.env.VITE_SUPPORT_EMAIL || '').trim(),
  APP_VERSION: '1.0',
} as const

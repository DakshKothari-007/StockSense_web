import axios from 'axios'

export interface NormalizedApiError {
  status: number
  message: string
  errorCode?: string
  attemptsLeft?: number
  retryAfterSeconds?: number
}

interface BackendErrorPayload {
  message?: string
  error?: string
  error_code?: string
  attempts_left?: number
  retry_after_seconds?: number
}

export function normalizeApiError(err: unknown, fallback = 'Something went wrong. Please try again.'): NormalizedApiError {
  if (axios.isAxiosError(err)) {
    const status = err.response?.status ?? 0
    const data = err.response?.data as BackendErrorPayload | undefined

    if (err.code === 'ECONNABORTED') {
      return { status, message: 'Request timed out. Please try again.' }
    }
    if (!err.response) {
      return { status: 0, message: 'Unable to reach the server. Check your connection or backend.' }
    }

    return {
      status,
      message: data?.message || data?.error || err.message || fallback,
      errorCode: data?.error_code,
      attemptsLeft: data?.attempts_left,
      retryAfterSeconds: data?.retry_after_seconds,
    }
  }

  if (err instanceof Error) {
    return { status: 0, message: err.message || fallback }
  }

  return { status: 0, message: fallback }
}

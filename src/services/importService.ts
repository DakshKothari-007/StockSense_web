import { importApiClient } from './api'
import type { ApiResponse } from '../types'

export interface ImportCorrection {
  row_number?: number
  row_index?: number
  field: string
  value: string | number
}

export const importService = {
  async uploadFile(file: File) {
    const formData = new FormData()
    formData.append('file', file)
    const { data } = await importApiClient.post<ApiResponse<Record<string, unknown>>>('import/upload.php', formData)
    return data
  },

  async preview(payload: { file_token: string; column_mapping?: Record<string, string> }) {
    const { data } = await importApiClient.post<ApiResponse<Record<string, unknown>>>('import/preview.php', payload)
    return data
  },

  async validate(payload: {
    file_token: string
    column_mapping?: Record<string, string>
    corrections?: ImportCorrection[]
    import_mode?: 'ADD' | 'REPLACE'
  }) {
    const { data } = await importApiClient.post<ApiResponse<Record<string, unknown>>>('import/validate.php', payload)
    return data
  },

  async execute(
    payload: {
      file_token: string
      file_name?: string
      column_mapping?: Record<string, string>
      corrections?: ImportCorrection[]
      allow_partial?: boolean
      skip_invalid_rows?: boolean
      confirm_replace?: boolean
      idempotency_key?: string
    },
    idempotencyKey?: string
  ) {
    const { data } = await importApiClient.post<ApiResponse<Record<string, unknown>>>('import/execute.php', payload, {
      headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
    })
    return data
  },

  async getHistory(params?: { limit?: number; offset?: number }) {
    const { data } = await importApiClient.get<ApiResponse<Record<string, unknown>>>('import/get_history.php', { params })
    return data
  },
}

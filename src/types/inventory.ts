export interface InventoryProduct {
  id: string | number
  name: string
  sku: string
  category: string
  description?: string
  price: string | number
  raw_price?: number
  cost_price?: string | number
  raw_cost_price?: number
  units: string | number
  raw_units?: number
  min_stock_threshold?: number
  status?: string | null
  iconType?: number
  icon_key?: string | null
  created_at?: string
  updated_at?: string
}

export interface ProductDetailData extends InventoryProduct {
  sold_last_30_days?: number
  daily_sales_rate?: number
  stock_cover_days?: number | null
  on_order_units?: number
  unitsToReorder?: number
  suggested_reorder_units?: number
  estimatedCost?: number
  history_warning?: boolean
}

export interface ProductHistoryPoint {
  date: string
  day_label: string
  day_of_week?: string
  units: number
  revenue: number
  height_ratio?: number
}

export interface ImportHistoryItem {
  id: number
  file_name: string
  file_size: number
  total_rows: number
  success_count: number
  failed_count: number
  status: 'completed' | 'failed' | 'partial' | string
  details?: string | null
  created_at: string
}

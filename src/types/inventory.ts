export interface ActiveOfferInfo {
  offer_id: number
  batch_id?: number | null
  plan_type: 'gentle' | 'balanced' | 'aggressive' | string
  pct: number
  offer_price: number
  original_price: number
  ends_on: string
  applies_to_units?: number | null
  batch_units?: number | null
  batch_expiry_date?: string | null
  product_id?: number
  name?: string
  sku?: string
  units?: number
  expiry_date?: string | null
}

export interface PriceBreakdownEntry {
  qty: number
  unit_price: number
  original_price?: number | null
  offer_discount_pct?: number | null
}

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
  total_units?: number
  usable_units?: number
  expired_units?: number
  batch_units?: number | null
  min_stock_threshold?: number
  status?: string | null
  iconType?: number
  icon_key?: string | null
  mfg_date?: string | null
  expiry_date?: string | null
  days_to_expiry?: number | null
  expiry_status?: 'none' | 'ok' | 'watch' | 'urgent' | 'expired' | string
  shelf_life_used_pct?: number | null
  active_offer?: ActiveOfferInfo | null
  created_at?: string
  updated_at?: string
}

export interface ExpiryPlanRow {
  date: string
  days_left: number
  discount_pct: number
  price?: number
  offer_price?: number
  profit_per_unit?: number | null
  is_summary?: boolean
  label?: string
}

export interface ExpiryPlanOption {
  key?: string
  label?: string
  peak_discount_pct?: number
  end_price?: number | null
  effective_pct?: number
  can_start?: boolean
  no_offer_reason?: string | null
  rows: ExpiryPlanRow[]
}

export interface ExpiryPlanListItem {
  product_id: number
  name: string
  units: number
  total_units?: number
  batch_units?: number
  days_left: number
  expiry_status: string
  at_risk_units: number
  value_at_risk: number
  chosen_plan: 'gentle' | 'balanced' | 'aggressive' | string
  today_discount_pct: number
  today_price: number
  rows: ExpiryPlanRow[]
  plans: {
    gentle?: ExpiryPlanOption
    balanced?: ExpiryPlanOption
    aggressive?: ExpiryPlanOption
    [key: string]: ExpiryPlanOption | undefined
  }
  reason: string
  tip: string
  pair_product_name?: string | null
  margin_note?: string | null
  source: 'ai' | 'rules' | string
  offer_possible?: boolean
  active_offer?: ActiveOfferInfo | null
}

export interface ExpiryExpiredItem {
  product_id: number
  name: string
  units: number
  days_left?: number
  expiry_status?: string
  loss_at_cost: number
  action: string
}

export interface ExpiryOnTrackItem {
  product_id?: number
  name: string
  days_left: number
  note?: string
}

export interface ExpiryPlanListResponse {
  count: number
  items: ExpiryPlanListItem[]
  expired_items: ExpiryExpiredItem[]
  on_track_items: ExpiryOnTrackItem[]
  expired_loss_total?: number
  source?: string
}

export interface ProductBatch {
  id: number
  units: number
  mfg_date?: string | null
  expiry_date?: string | null
  expiry_status?: 'none' | 'ok' | 'watch' | 'urgent' | 'expired' | string
  days_left?: number | null
}

export interface ProductDetailData extends InventoryProduct {
  undated_units?: number
  batches?: ProductBatch[]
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

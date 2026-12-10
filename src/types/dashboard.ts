export interface DailySalesPoint {
  date: string
  day_label: string
  amount: number
  bills_count: number
  is_current_day: boolean
}

export interface TopSellingProduct {
  product_id: number
  name: string
  sku: string
  category: string
  units_sold: number
  revenue: number
}

export interface AlertStockItem {
  id: number
  name: string
  sku?: string
  category?: string
  units?: number
  current_stock?: number
  min_stock_threshold?: number
  price?: number
  sold_last_30_days?: number
  stock_cover_days?: number | null
  cash_tied_up_at_cost?: number
}

export interface AiPriorityItem {
  type: 'reorder' | 'clearance' | string
  title: string
  subtitle: string
  product_id?: number
  sku?: string
  units?: number
  cash_tied_up?: number
  rule?: string
}

export interface CategoryBreakdownItem {
  category: string
  product_count: number
  total_units: number
  category_value: number
  value_percentage: number
}

export interface LastImportInfo {
  file_name: string
  file_size: number
  total_rows: number
  success_count: number
  failed_count: number
  status: string
  created_at: string
}

export interface DashboardSummaryData {
  store: {
    name: string
    location: string
    currency: string
  }
  date_range: {
    from: string
    to: string
  }
  sales: {
    today_sales_amount: number
    today_bills_count: number
    weekly_sales_total: number
    daily_sales_points: DailySalesPoint[]
  }
  inventory: {
    total_active_products: number
    total_stock_value: number
    low_stock_count: number
    out_of_stock_count: number
    slow_moving_count: number
    watch_count?: number
    urgent_count?: number
    expired_count?: number
    expired_loss_total?: number
  }
  top_selling_products: TopSellingProduct[]
  alerts: {
    low_stock_items: AlertStockItem[]
    out_of_stock_items: AlertStockItem[]
    slow_moving_items: AlertStockItem[]
    slow_moving_metadata?: {
      has_enough_sales_history: boolean
      history_days_available: number
      rule: string
      message: string
    }
  }
  ai_priorities: AiPriorityItem[]
  category_breakdown: CategoryBreakdownItem[]
  last_import: LastImportInfo | null
}

export interface RecentSaleBill {
  id: number
  bill_no: string
  sale_date: string
  total_amount: number
  bundle_discount?: number
  total_items?: number
  total_quantity?: number
}

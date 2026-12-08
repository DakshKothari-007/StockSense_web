import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, Search, Sparkles, X } from 'lucide-react'
import {
  PRODUCT_ICON_CATALOG,
  matchProductIconKey,
  type ProductIconCatalogItem,
} from '../utils/productIconCatalog'
import { ProductAvatar } from './ProductAvatar'

const DEPARTMENT_LABELS: Record<string, string> = {
  FRUITS: 'Fruits',
  VEGETABLES: 'Vegetables',
  DAIRY: 'Dairy & Eggs',
  BAKERY: 'Bakery',
  SNACKS: 'Snacks',
  SWEETS: 'Sweets',
  STAPLES: 'Grains & Staples',
  SPICES_OILS: 'Spices & Oils',
  BEVERAGES: 'Beverages',
  MEAT_FISH: 'Meat & Seafood',
  CLEANING: 'Cleaning',
  PERSONAL_CARE: 'Personal Care',
  BABY_CARE: 'Baby Care',
  PET_CARE: 'Pet Supplies',
  STATIONERY: 'Stationery',
  KITCHENWARE: 'Kitchenware',
  ELECTRONICS: 'Electronics',
  HEALTH: 'Health & Medicine',
  TOYS_GIFTS: 'Toys & Gifts',
  GENERAL: 'General & Packaging',
}

interface ProductIconPickerDialogProps {
  open: boolean
  currentIconKey: string | null
  isAutoSelected: boolean
  productName: string
  productCategory: string
  onSelect: (iconKey: string | null) => void
  onClose: () => void
}

export function ProductIconPickerDialog({
  open,
  currentIconKey,
  isAutoSelected,
  productName,
  productCategory,
  onSelect,
  onClose,
}: ProductIconPickerDialogProps) {
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedDepartment, setSelectedDepartment] = useState<string | null>(null)
  const searchInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!open) return
    setSearchQuery('')
    setSelectedDepartment(null)
    const timer = window.setTimeout(() => {
      searchInputRef.current?.focus()
    }, 20)
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [open, onClose])

  const departmentCounts = useMemo(() => {
    const counts: Record<string, number> = {}
    for (const item of PRODUCT_ICON_CATALOG) {
      counts[item.department] = (counts[item.department] ?? 0) + 1
    }
    return Object.entries(DEPARTMENT_LABELS)
      .filter(([dept]) => (counts[dept] ?? 0) > 0)
      .map(([dept, label]) => ({
        dept,
        label,
        count: counts[dept] ?? 0,
      }))
  }, [])

  const autoMatchedKey = useMemo(
    () => matchProductIconKey(productName, productCategory),
    [productName, productCategory]
  )

  const filteredIcons = useMemo<ProductIconCatalogItem[]>(() => {
    const q = searchQuery.trim().toLowerCase()
    return PRODUCT_ICON_CATALOG.filter((item) => {
      if (selectedDepartment && item.department !== selectedDepartment) {
        return false
      }
      if (!q) return true
      if (item.name_en.toLowerCase().includes(q)) return true
      if (item.icon_key.toLowerCase().includes(q)) return true
      const deptLabel = DEPARTMENT_LABELS[item.department]?.toLowerCase() ?? ''
      if (deptLabel.includes(q)) return true
      return item.keywords.some((kw) => kw.toLowerCase().includes(q))
    })
  }, [searchQuery, selectedDepartment])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1230]/55 p-0 backdrop-blur-[2px] sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="icon-picker-title"
    >
      <div
        className="animate-ss-modal flex h-[100dvh] w-full flex-col overflow-hidden bg-[var(--ss-bg)] p-4 text-[var(--ss-ink)] sm:h-[85dvh] sm:max-w-[560px] sm:rounded-2xl sm:border-2 sm:border-[var(--ss-border)] sm:shadow-[6px_6px_0px_var(--ss-shadow)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 1. Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 id="icon-picker-title" className="text-lg font-bold tracking-tight">
              Choose Product Icon
            </h2>
            <p className="text-xs text-[var(--ss-muted)]">
              Search in English, हिंदी, தமிழ்
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close icon picker"
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border-2 border-[var(--ss-border)] bg-[var(--ss-card)] text-[var(--ss-ink)] shadow-[2px_2px_0px_var(--ss-shadow)] hover:bg-[var(--ss-pale-blue)]/40"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 2. Search Bar (pinned on top) */}
        <div className="relative mt-3">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ss-muted)]" />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search icon (e.g. milk, दूध, பால்)"
            className="w-full rounded-xl border-2 border-[var(--ss-border)] bg-[var(--ss-card)] py-2.5 pl-9 pr-9 text-sm text-[var(--ss-ink)] placeholder:text-[var(--ss-muted)]/70 focus:outline-none focus:ring-2 focus:ring-[var(--ss-blue)]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('')
                searchInputRef.current?.focus()
              }}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer rounded-md p-1 text-[var(--ss-muted)] hover:text-[var(--ss-ink)]"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* 3. Department Chips (horizontal scroll) */}
        <div className="mt-3 flex shrink-0 gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedDepartment(null)}
            className={`shrink-0 cursor-pointer rounded-full border-2 border-[var(--ss-border)] px-3 py-1 text-xs font-bold transition-colors ${
              selectedDepartment === null
                ? 'bg-[var(--ss-yellow)] text-[#0B1230] shadow-[2px_2px_0px_var(--ss-shadow)]'
                : 'bg-[var(--ss-card)] text-[var(--ss-ink)] hover:bg-[var(--ss-pale-blue)]/40'
            }`}
          >
            All ({PRODUCT_ICON_CATALOG.length})
          </button>
          {departmentCounts.map(({ dept, label, count }) => {
            const active = selectedDepartment === dept
            return (
              <button
                key={dept}
                type="button"
                onClick={() => setSelectedDepartment(active ? null : dept)}
                className={`shrink-0 cursor-pointer rounded-full border-2 border-[var(--ss-border)] px-3 py-1 text-xs font-bold transition-colors ${
                  active
                    ? 'bg-[var(--ss-yellow)] text-[#0B1230] shadow-[2px_2px_0px_var(--ss-shadow)]'
                    : 'bg-[var(--ss-card)] text-[var(--ss-ink)] hover:bg-[var(--ss-pale-blue)]/40'
                }`}
              >
                {label} ({count})
              </button>
            )
          })}
        </div>

        {/* 4. Auto (Smart Match) Row */}
        <button
          type="button"
          onClick={() => {
            onSelect(null)
            onClose()
          }}
          className={`mt-3 flex w-full shrink-0 cursor-pointer items-center gap-3 rounded-xl border-2 border-[var(--ss-border)] px-3 py-2.5 text-left shadow-[2px_2px_0px_var(--ss-shadow)] transition-colors ${
            isAutoSelected
              ? 'bg-[var(--ss-pale-blue)] text-[var(--ss-ink)]'
              : 'bg-[var(--ss-card)] text-[var(--ss-ink)] hover:bg-[var(--ss-pale-blue)]/30'
          }`}
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-[var(--ss-border)] bg-[var(--ss-yellow)] text-[#0B1230]">
            <Sparkles className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="truncate text-[13px] font-bold">Auto (Smart Match)</div>
            <div className="truncate text-[11px] text-[var(--ss-muted)]">
              {autoMatchedKey
                ? `Matches '${autoMatchedKey}' from name`
                : 'Detects icon automatically from name'}
            </div>
          </div>
          {isAutoSelected && (
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-[var(--ss-border)] bg-[var(--ss-blue)] text-white">
              <Check className="h-3.5 w-3.5" />
            </span>
          )}
        </button>

        {/* 5. Scrollable Icon Grid */}
        <div className="mt-3 min-h-0 flex-1 overflow-y-auto pr-0.5">
          {filteredIcons.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center gap-2 py-8 text-center">
              <p className="text-sm font-medium text-[var(--ss-muted)]">
                No icons found for &ldquo;{searchQuery.trim()}&rdquo;
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('')
                  setSelectedDepartment(null)
                  searchInputRef.current?.focus()
                }}
                className="cursor-pointer rounded-lg border-2 border-[var(--ss-border)] bg-[var(--ss-card)] px-3 py-1.5 text-xs font-bold hover:bg-[var(--ss-pale-blue)]/40"
              >
                Show all icons
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2 pb-2 sm:grid-cols-4 md:grid-cols-5">
              {filteredIcons.map((item) => {
                const isSelected = !isAutoSelected && currentIconKey === item.icon_key
                return (
                  <button
                    key={item.icon_key}
                    type="button"
                    onClick={() => {
                      onSelect(item.icon_key)
                      onClose()
                    }}
                    title={item.name_en}
                    className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-[var(--ss-border)] px-1.5 py-2 text-center transition-transform active:scale-[0.98] ${
                      isSelected
                        ? 'bg-[var(--ss-yellow)] text-[#0B1230] shadow-[2px_2px_0px_var(--ss-shadow)]'
                        : 'bg-[var(--ss-card)] text-[var(--ss-ink)] shadow-[1px_1px_0px_var(--ss-shadow)] hover:bg-[var(--ss-pale-blue)]/30'
                    }`}
                  >
                    <ProductAvatar
                      name={item.name_en}
                      category={DEPARTMENT_LABELS[item.department]}
                      iconKey={item.icon_key}
                      size="sm"
                    />
                    <span
                      className={`mt-1.5 w-full truncate text-[11px] leading-tight ${
                        isSelected ? 'font-bold text-[#0B1230]' : 'font-medium'
                      }`}
                    >
                      {item.name_en}
                    </span>
                  </button>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

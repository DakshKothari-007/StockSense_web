import {
  Apple,
  Coffee,
  Cookie,
  Milk,
  Package,
  Pill,
  ShoppingBasket,
  Sparkles,
  Utensils,
} from 'lucide-react'

const ICON_MAP: Record<string, typeof Package> = {
  dairy: Milk,
  milk: Milk,
  beverage: Coffee,
  beverages: Coffee,
  drinks: Coffee,
  snacks: Cookie,
  biscuits: Cookie,
  produce: Apple,
  fruits: Apple,
  vegetables: Apple,
  groceries: ShoppingBasket,
  staples: ShoppingBasket,
  personal_care: Sparkles,
  hygiene: Sparkles,
  pharmacy: Pill,
  kitchen: Utensils,
}

interface ProductAvatarProps {
  name?: string
  category?: string
  iconKey?: string | null
  size?: 'sm' | 'md' | 'lg'
}

export function ProductAvatar({
  category,
  iconKey,
  size = 'md',
}: ProductAvatarProps) {
  const key = (iconKey || category || '').toLowerCase().trim()
  const matchedEntry = Object.entries(ICON_MAP).find(([k]) => key.includes(k))
  const Icon = matchedEntry ? matchedEntry[1] : Package

  const sizeClass =
    size === 'sm' ? 'h-8 w-8 rounded-lg' : size === 'lg' ? 'h-12 w-12 rounded-2xl' : 'h-10 w-10 rounded-xl'
  const iconClass = size === 'sm' ? 'h-4 w-4' : size === 'lg' ? 'h-6 w-6' : 'h-5 w-5'

  return (
    <div
      className={`flex shrink-0 items-center justify-center border-2 border-[var(--ss-border)] bg-[#DCE6FF] text-[#0B1230] ${sizeClass}`}
    >
      <Icon className={iconClass} />
    </div>
  )
}

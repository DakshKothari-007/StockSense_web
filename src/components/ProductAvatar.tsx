import { useState } from 'react'
import { Package } from 'lucide-react'
import { useTheme } from '../store/ThemeContext'
import { PRODUCT_ICON_DEPARTMENTS, matchProductIconKey } from '../utils/productIconCatalog'

interface DepartmentStyle {
  id: string
  lightBg: string
  darkBg: string
  keywords: string[]
}

const DEPARTMENTS: DepartmentStyle[] = [
  { id: 'fruits', lightBg: '#FFF1F2', darkBg: '#4C1D24', keywords: ['fruit', 'berry', 'apple'] },
  { id: 'vegetables', lightBg: '#F3E8FF', darkBg: '#3B0764', keywords: ['veg', 'greens', 'herb'] },
  { id: 'dairy', lightBg: '#F0F9FF', darkBg: '#164E63', keywords: ['dairy', 'milk', 'cheese', 'egg', 'curd', 'paneer'] },
  { id: 'bakery', lightBg: '#FFFBEB', darkBg: '#451A03', keywords: ['bake', 'bread', 'roti', 'bun'] },
  { id: 'snacks', lightBg: '#FFF7ED', darkBg: '#431407', keywords: ['snack', 'biscuit', 'chip', 'namkeen', 'cookie'] },
  { id: 'sweets', lightBg: '#FDF2F8', darkBg: '#500724', keywords: ['sweet', 'choc', 'dessert', 'candy'] },
  { id: 'staples', lightBg: '#FEFCE8', darkBg: '#422006', keywords: ['staple', 'grain', 'rice', 'flour', 'atta', 'dal', 'pulse'] },
  { id: 'spices_oils', lightBg: '#FEF3C7', darkBg: '#3F2D06', keywords: ['spice', 'oil', 'masala', 'sauce'] },
  { id: 'beverages', lightBg: '#EFF6FF', darkBg: '#1E3A8A', keywords: ['bev', 'drink', 'tea', 'coffee', 'juice', 'soda'] },
  { id: 'meat_fish', lightBg: '#FFF1F2', darkBg: '#4C0519', keywords: ['meat', 'fish', 'poultry', 'chicken', 'seafood'] },
  { id: 'cleaning', lightBg: '#EEF2FF', darkBg: '#1E1B4B', keywords: ['clean', 'wash', 'detergent', 'house'] },
  { id: 'personal_care', lightBg: '#F5F3FF', darkBg: '#2E1065', keywords: ['person', 'care', 'cosmetic', 'shampoo', 'hygiene'] },
  { id: 'baby_care', lightBg: '#EFF6FF', darkBg: '#172554', keywords: ['baby', 'infant', 'diaper'] },
  { id: 'pet_care', lightBg: '#FDF8F6', darkBg: '#382319', keywords: ['pet', 'dog', 'cat'] },
  { id: 'stationery', lightBg: '#F8FAFC', darkBg: '#1E293B', keywords: ['station', 'office', 'pen', 'book'] },
  { id: 'kitchenware', lightBg: '#F4F4F5', darkBg: '#27272A', keywords: ['kitchen', 'utensil', 'cook', 'plate'] },
  { id: 'electronics', lightBg: '#EFF6FF', darkBg: '#1E3A8A', keywords: ['electr', 'battery', 'gadget', 'appliance'] },
  { id: 'health', lightBg: '#FFE4E6', darkBg: '#4C0519', keywords: ['health', 'med', 'pharma', 'pill'] },
  { id: 'toys_gifts', lightBg: '#FAF5FF', darkBg: '#3B0764', keywords: ['toy', 'gift', 'game', 'puja', 'festiv'] },
  { id: 'general', lightBg: '#F3F4F6', darkBg: '#1F2937', keywords: [] },
]

function resolveDepartment(iconKey: string | null | undefined, category?: string): DepartmentStyle {
  const cleanKey = iconKey?.trim().toLowerCase()
  if (cleanKey && PRODUCT_ICON_DEPARTMENTS[cleanKey]) {
    const deptId = PRODUCT_ICON_DEPARTMENTS[cleanKey]
    const match = DEPARTMENTS.find((d) => d.id === deptId)
    if (match) return match
  }
  const cleanCat = (category || '').trim().toLowerCase()
  if (cleanCat) {
    const match = DEPARTMENTS.find((d) => d.keywords.some((kw) => cleanCat.includes(kw)))
    if (match) return match
  }
  return DEPARTMENTS[DEPARTMENTS.length - 1]
}

interface ProductAvatarProps {
  name?: string
  category?: string
  iconKey?: string | null
  iconType?: number | null
  size?: 'sm' | 'md' | 'lg'
}

export function ProductAvatar({
  name,
  category,
  iconKey,
  size = 'md',
}: ProductAvatarProps) {
  const { isDark } = useTheme()
  const [imgError, setImgError] = useState(false)

  const explicitKey = iconKey?.trim().toLowerCase() || ''
  const cleanKey = (explicitKey && PRODUCT_ICON_DEPARTMENTS[explicitKey])
    ? explicitKey
    : (matchProductIconKey(name, category) || '')
  const hasCatalogIcon = Boolean(cleanKey && PRODUCT_ICON_DEPARTMENTS[cleanKey] && !imgError)
  const dept = resolveDepartment(cleanKey, category)

  const bgColor = isDark ? dept.darkBg : dept.lightBg
  const iconColor = isDark ? '#FFF4DC' : '#0B1230'

  const sizeClass =
    size === 'sm'
      ? 'h-[2.25rem] w-[2.25rem] rounded-xl'
      : size === 'lg'
        ? 'h-[3rem] w-[3rem] rounded-2xl'
        : 'h-[2.5rem] w-[2.5rem] rounded-xl'
  const imgClass =
    size === 'sm'
      ? 'h-[1.5rem] w-[1.5rem]'
      : size === 'lg'
        ? 'h-[2rem] w-[2rem]'
        : 'h-[1.75rem] w-[1.75rem]'
  const fallbackClass =
    size === 'sm'
      ? 'h-[1rem] w-[1rem]'
      : size === 'lg'
        ? 'h-[1.5rem] w-[1.5rem]'
        : 'h-[1.25rem] w-[1.25rem]'

  return (
    <div
      style={{ backgroundColor: bgColor, color: iconColor }}
      aria-label={name ? `${name} icon` : 'Product icon'}
      className={`flex shrink-0 items-center justify-center border-2 border-[var(--ss-border)] ${sizeClass}`}
    >
      {hasCatalogIcon ? (
        <img
          src={`/icons/${encodeURIComponent(cleanKey)}.svg`}
          alt={name ? `${name} icon` : cleanKey}
          loading="lazy"
          decoding="async"
          onError={() => setImgError(true)}
          className={`${imgClass} object-contain`}
        />
      ) : (
        <Package className={fallbackClass} />
      )}
    </div>
  )
}

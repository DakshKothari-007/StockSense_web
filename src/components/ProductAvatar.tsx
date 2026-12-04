import {
  Apple,
  Baby,
  BatteryCharging,
  Beef,
  Candy,
  Carrot,
  Coffee,
  Cookie,
  Croissant,
  Dog,
  Droplet,
  Gift,
  Milk,
  Package,
  PenTool,
  Pill,
  Sparkles,
  SprayCan,
  Utensils,
  Wheat,
} from 'lucide-react'
import { useTheme } from '../store/ThemeContext'

interface DepartmentStyle {
  id: string
  icon: typeof Package
  lightBg: string
  darkBg: string
  keywords: string[]
}

const DEPARTMENTS: DepartmentStyle[] = [
  { id: 'fruits', icon: Apple, lightBg: '#FFF1F2', darkBg: '#4C1D24', keywords: ['fruit', 'apple', 'mango', 'banana', 'berry', 'orange'] },
  { id: 'vegetables', icon: Carrot, lightBg: '#F3E8FF', darkBg: '#3B0764', keywords: ['veg', 'potato', 'onion', 'tomato', 'greens', 'carrot'] },
  { id: 'dairy', icon: Milk, lightBg: '#F0F9FF', darkBg: '#164E63', keywords: ['dairy', 'milk', 'butter', 'cheese', 'egg', 'curd', 'paneer', 'ghee'] },
  { id: 'bakery', icon: Croissant, lightBg: '#FFFBEB', darkBg: '#451A03', keywords: ['bake', 'bread', 'roti', 'bun', 'cake', 'rusk'] },
  { id: 'snacks', icon: Cookie, lightBg: '#FFF7ED', darkBg: '#431407', keywords: ['snack', 'biscuit', 'chip', 'namkeen', 'cookie', 'noodle'] },
  { id: 'sweets', icon: Candy, lightBg: '#FDF2F8', darkBg: '#500724', keywords: ['sweet', 'choc', 'dessert', 'candy', 'mithai', 'sugar'] },
  { id: 'staples', icon: Wheat, lightBg: '#FEFCE8', darkBg: '#422006', keywords: ['staple', 'grain', 'rice', 'flour', 'atta', 'dal', 'pulse', 'salt', 'grocer'] },
  { id: 'spices_oils', icon: Droplet, lightBg: '#FEF3C7', darkBg: '#3F2D06', keywords: ['spice', 'oil', 'masala', 'sauce', 'pickle'] },
  { id: 'beverages', icon: Coffee, lightBg: '#EFF6FF', darkBg: '#1E3A8A', keywords: ['bev', 'drink', 'tea', 'coffee', 'juice', 'soda', 'water'] },
  { id: 'meat_fish', icon: Beef, lightBg: '#FFF1F2', darkBg: '#4C0519', keywords: ['meat', 'fish', 'poultry', 'chicken', 'seafood'] },
  { id: 'cleaning', icon: SprayCan, lightBg: '#EEF2FF', darkBg: '#1E1B4B', keywords: ['clean', 'wash', 'detergent', 'soap', 'house'] },
  { id: 'personal_care', icon: Sparkles, lightBg: '#F5F3FF', darkBg: '#2E1065', keywords: ['person', 'care', 'cosmetic', 'shampoo', 'hygiene', 'tooth'] },
  { id: 'baby_care', icon: Baby, lightBg: '#EFF6FF', darkBg: '#172554', keywords: ['baby', 'infant', 'diaper'] },
  { id: 'pet_care', icon: Dog, lightBg: '#FDF8F6', darkBg: '#382319', keywords: ['pet', 'dog', 'cat'] },
  { id: 'stationery', icon: PenTool, lightBg: '#F8FAFC', darkBg: '#1E293B', keywords: ['station', 'office', 'pen', 'book', 'paper'] },
  { id: 'kitchenware', icon: Utensils, lightBg: '#F4F4F5', darkBg: '#27272A', keywords: ['kitchen', 'utensil', 'cook', 'plate'] },
  { id: 'electronics', icon: BatteryCharging, lightBg: '#EFF6FF', darkBg: '#1E3A8A', keywords: ['electr', 'battery', 'gadget', 'appliance', 'bulb'] },
  { id: 'health', icon: Pill, lightBg: '#FFE4E6', darkBg: '#4C0519', keywords: ['health', 'med', 'pharma', 'pill'] },
  { id: 'toys_gifts', icon: Gift, lightBg: '#FAF5FF', darkBg: '#3B0764', keywords: ['toy', 'gift', 'game', 'puja', 'festiv'] },
]

interface ProductAvatarProps {
  name?: string
  category?: string
  iconKey?: string | null
  size?: 'sm' | 'md' | 'lg'
}

export function ProductAvatar({
  name,
  category,
  iconKey,
  size = 'md',
}: ProductAvatarProps) {
  const { isDark } = useTheme()
  const haystack = `${iconKey || ''} ${category || ''} ${name || ''}`.toLowerCase()

  const dept =
    DEPARTMENTS.find(
      (d) =>
        (iconKey && iconKey.toLowerCase().includes(d.id)) ||
        d.keywords.some((kw) => haystack.includes(kw))
    ) ?? null

  const Icon = dept?.icon ?? Package
  const bgColor = dept ? (isDark ? dept.darkBg : dept.lightBg) : isDark ? '#1F2937' : '#F3F4F6'
  const iconColor = isDark ? '#FFF4DC' : '#0B1230'

  const sizeClass =
    size === 'sm' ? 'h-9 w-9 rounded-xl' : size === 'lg' ? 'h-12 w-12 rounded-2xl' : 'h-10 w-10 rounded-xl'
  const iconClass = size === 'sm' ? 'h-4 w-4' : size === 'lg' ? 'h-6 w-6' : 'h-5 w-5'

  return (
    <div
      style={{ backgroundColor: bgColor, color: iconColor }}
      aria-label={name ? `${name} icon` : 'Product icon'}
      className={`flex shrink-0 items-center justify-center border-2 border-[var(--ss-border)] ${sizeClass}`}
    >
      <Icon className={iconClass} />
    </div>
  )
}

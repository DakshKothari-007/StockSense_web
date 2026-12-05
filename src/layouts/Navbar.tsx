import { useLocation, useNavigate } from 'react-router-dom'
import { Bell, Menu, Monitor, Moon, Plus, Sun, User } from 'lucide-react'
import { BoldButton } from '../components/BoldButton'
import { settingsService } from '../services'
import { useAuth } from '../store/AuthContext'
import { useTheme, type ThemeMode } from '../store/ThemeContext'
import { buildAvatarUrl } from '../utils/avatarUrl'

interface NavbarProps {
  onMenuClick: () => void
  unreadCount?: number
}

const ROUTE_TITLES: { match: (path: string) => boolean; title: string }[] = [
  { match: (p) => p === '/', title: 'Dashboard' },
  { match: (p) => p.startsWith('/inventory/import'), title: 'Import Inventory' },
  { match: (p) => p.startsWith('/inventory/add'), title: 'Add Product' },
  { match: (p) => p.includes('/edit'), title: 'Edit Product' },
  { match: (p) => p.startsWith('/inventory/'), title: 'Product Details' },
  { match: (p) => p === '/inventory', title: 'Inventory' },
  { match: (p) => p === '/sales/record', title: 'Record Sale' },
  { match: (p) => p === '/sales/add-product', title: 'Add Product to Bill' },
  { match: (p) => p.startsWith('/sales'), title: 'Sales Analytics' },
  { match: (p) => p.startsWith('/insights/reorder'), title: 'Reorder Recommendations' },
  { match: (p) => p.startsWith('/insights/slow-moving'), title: 'Slow-Moving Clearance' },
  { match: (p) => p.startsWith('/insights/pairs'), title: 'Product Pairs' },
  { match: (p) => p.startsWith('/insights'), title: 'Insights Hub' },
  { match: (p) => p.startsWith('/offers'), title: 'Bundle Offers' },
  { match: (p) => p.startsWith('/orders/'), title: 'Order Details' },
  { match: (p) => p.startsWith('/orders'), title: 'Purchase Orders' },
  { match: (p) => p.startsWith('/notifications'), title: 'Notifications' },
  { match: (p) => p.startsWith('/ai-chat'), title: 'Dukaan Mitra AI' },
  { match: (p) => p.startsWith('/profile/avatar'), title: 'Avatar Customizer' },
  { match: (p) => p.startsWith('/profile'), title: 'Profile' },
  { match: (p) => p.startsWith('/settings'), title: 'Settings' },
]

export function Navbar({ onMenuClick, unreadCount = 0 }: NavbarProps) {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { themeMode, setThemeMode } = useTheme()
  const { user } = useAuth()
  const avatarUrl = buildAvatarUrl(user?.avatar)

  const handleCycleTheme = () => {
    const order: ThemeMode[] = ['LIGHT', 'DARK', 'SYSTEM']
    const next = order[(order.indexOf(themeMode) + 1) % order.length]
    setThemeMode(next)
    if (user) {
      settingsService.updateSettings({ theme_mode: next }).catch(() => {
        // Local storage preference already updated
      })
    }
  }

  const pageTitle =
    ROUTE_TITLES.find((item) => item.match(pathname))?.title || 'StockSense'

  const ThemeIcon = themeMode === 'DARK' ? Moon : themeMode === 'LIGHT' ? Sun : Monitor

  return (
    <header className="sticky top-0 z-30 border-b-2 border-[var(--ss-border)] bg-[var(--ss-card)]">
      <div className="flex min-h-16 items-center justify-between gap-2 px-3 sm:gap-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={onMenuClick}
            aria-label="Open navigation menu"
            className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl border-2 border-[var(--ss-border)] bg-[var(--ss-raised)] text-[var(--ss-ink)] lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>
          <h1 className="truncate text-[clamp(1rem,2.4vw,1.25rem)] font-bold tracking-tight text-[var(--ss-ink)]">
            {pageTitle}
          </h1>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
          <BoldButton
            size="sm"
            variant="primary"
            leftIcon={<Plus className="h-4 w-4 shrink-0" />}
            onClick={() => navigate('/sales/record')}
            aria-label="Record sale"
            className="min-h-11 px-2.5 sm:px-3"
          >
            <span className="sm:hidden">Sale</span>
            <span className="hidden sm:inline">Record sale</span>
          </BoldButton>

          <button
            type="button"
            onClick={handleCycleTheme}
            title={`Theme: ${themeMode}`}
            aria-label={`Switch theme (current: ${themeMode})`}
            className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border-2 border-[var(--ss-border)] bg-[var(--ss-raised)] text-[var(--ss-ink)] hover:bg-[var(--ss-pale-blue)]/40"
          >
            <ThemeIcon className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => navigate('/notifications')}
            aria-label="Notifications"
            className="relative flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border-2 border-[var(--ss-border)] bg-[var(--ss-raised)] text-[var(--ss-ink)] hover:bg-[var(--ss-pale-blue)]/40"
          >
            <Bell className="h-4 w-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-[var(--ss-border)] bg-[#E5484D] px-1 text-[10px] font-bold text-white">
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => navigate('/profile')}
            aria-label="Profile"
            className="flex h-11 w-11 cursor-pointer items-center justify-center overflow-hidden rounded-xl border-2 border-[var(--ss-border)] bg-[#C9B8FF] text-[#0B1230] hover:brightness-95"
          >
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={user?.full_name || 'Owner'}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover"
              />
            ) : (
              <User className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>
    </header>
  )
}

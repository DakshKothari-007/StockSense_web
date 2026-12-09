import { useLocation, useNavigate } from 'react-router-dom'
import { Bell, LogOut, Menu, Monitor, Moon, Plus, Sun, User } from 'lucide-react'
import { BoldButton } from '../components/BoldButton'
import { settingsService } from '../services'
import { useAuth } from '../store/AuthContext'
import { useDataRefresh } from '../store/DataRefreshContext'
import { useTheme, type ThemeMode } from '../store/ThemeContext'
import { buildAvatarUrl } from '../utils/avatarUrl'

interface NavbarProps {
  onMenuClick: () => void
  unreadCount?: number
}

const ROUTE_TITLES: { match: (path: string) => boolean; title: string }[] = [
  { match: (p) => p === '/', title: 'Dashboard' },
  { match: (p) => p === '/home', title: 'Staff Home' },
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
  { match: (p) => p.startsWith('/staff'), title: 'Staff' },
]

export function Navbar({ onMenuClick, unreadCount = 0 }: NavbarProps) {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { themeMode, setThemeMode } = useTheme()
  const { user, isStaff, logout } = useAuth()
  const { markStale } = useDataRefresh()
  const avatarUrl = buildAvatarUrl(user?.avatar)

  const handleCycleTheme = () => {
    const order: ThemeMode[] = ['LIGHT', 'DARK', 'SYSTEM']
    const next = order[(order.indexOf(themeMode) + 1) % order.length]
    setThemeMode(next)
    if (user && !isStaff) {
      settingsService
        .updateSettings({ theme_mode: next })
        .then(() => {
          markStale()
        })
        .catch(() => {
          // Local storage preference already updated
        })
    }
  }

  const handleSignOut = () => {
    logout()
    navigate('/login', { replace: true })
  }

  let pageTitle =
    ROUTE_TITLES.find((item) => item.match(pathname))?.title || 'StockSense'
  if (isStaff) {
    if (pathname === '/sales') pageTitle = 'Bills'
    else if (pathname === '/orders') pageTitle = 'Receive Stock'
  }

  const ThemeIcon = themeMode === 'DARK' ? Moon : themeMode === 'LIGHT' ? Sun : Monitor

  return (
    <header className="sticky top-0 z-30 border-b-2 border-[var(--ss-border)] bg-[var(--ss-card)]">
      <div className="flex min-h-16 items-center justify-between gap-1.5 px-2.5 sm:gap-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-3">
          <button
            type="button"
            onClick={onMenuClick}
            aria-label="Open navigation menu"
            className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border-2 border-[var(--ss-border)] bg-[var(--ss-raised)] text-[var(--ss-ink)] sm:h-11 sm:w-11 lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>
          <h1 className="truncate text-[clamp(0.95rem,2.4vw,1.25rem)] font-bold tracking-tight text-[var(--ss-ink)]">
            {pageTitle}
          </h1>
        </div>

        <div className="flex shrink-0 items-center gap-1 sm:gap-2.5">
          <BoldButton
            size="sm"
            variant="primary"
            leftIcon={<Plus className="h-4 w-4 shrink-0" />}
            onClick={() => navigate('/sales/record')}
            aria-label="Record sale"
            className="min-h-10 px-2 sm:min-h-11 sm:px-3"
          >
            <span className="sm:hidden">Sale</span>
            <span className="hidden sm:inline">Record sale</span>
          </BoldButton>

          <button
            type="button"
            onClick={handleCycleTheme}
            title={`Theme: ${themeMode}`}
            aria-label={`Switch theme (current: ${themeMode})`}
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border-2 border-[var(--ss-border)] bg-[var(--ss-raised)] text-[var(--ss-ink)] hover:bg-[var(--ss-pale-blue)]/40 sm:h-11 sm:w-11"
          >
            <ThemeIcon className="h-4 w-4" />
          </button>

          {isStaff ? (
            <div className="flex items-center gap-1 sm:gap-2">
              <div className="flex items-center gap-1 rounded-xl border-2 border-[var(--ss-border)] bg-[var(--ss-raised)] px-2 py-1 text-xs font-bold sm:gap-1.5 sm:px-2.5 sm:py-1.5">
                <span className="max-w-[64px] truncate text-[11px] text-[var(--ss-ink)] sm:max-w-[120px] sm:text-xs">
                  {user?.name || user?.full_name || 'Staff'}
                </span>
                <span className="rounded-md border border-[var(--ss-border)] bg-[#C9B8FF] px-1 py-0.5 text-[9px] font-bold uppercase text-[#0B1230] sm:px-1.5 sm:text-[10px]">
                  Staff
                </span>
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                title="Sign out"
                aria-label="Sign out"
                className="flex h-10 w-10 cursor-pointer items-center justify-center gap-1.5 rounded-xl border-2 border-[var(--ss-border)] bg-[var(--ss-raised)] text-xs font-bold text-[#E5484D] hover:bg-[#E5484D] hover:text-white sm:h-11 sm:w-auto sm:px-2.5"
              >
                <LogOut className="h-4 w-4 shrink-0" />
                <span className="hidden sm:inline">Sign out</span>
              </button>
            </div>
          ) : (
            <>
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
            </>
          )}
        </div>
      </div>
    </header>
  )
}

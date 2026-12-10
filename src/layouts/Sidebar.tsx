import { NavLink, useNavigate } from 'react-router-dom'
import {
  BarChart3,
  Bell,
  Bot,
  ClipboardList,
  Clock,
  Home,
  LayoutDashboard,
  LogOut,
  Package,
  PlusCircle,
  Settings,
  Sparkles,
  Tag,
  User,
  Users,
  X,
} from 'lucide-react'
import { StockSenseLogo } from '../components/StockSenseLogo'
import { useAuth } from '../store/AuthContext'

interface NavItem {
  label: string
  to: string
  icon: typeof LayoutDashboard
  end?: boolean
}

const NAV_GROUPS: { title: string; items: NavItem[] }[] = [
  {
    title: 'Operations',
    items: [
      { label: 'Dashboard', to: '/', icon: LayoutDashboard, end: true },
      { label: 'Inventory', to: '/inventory', icon: Package },
      { label: 'Record Sale', to: '/sales/record', icon: PlusCircle },
      { label: 'Sales Analytics', to: '/sales', icon: BarChart3, end: true },
      { label: 'Purchase Orders', to: '/orders', icon: ClipboardList },
    ],
  },
  {
    title: 'Intelligence',
    items: [
      { label: 'Insights Hub', to: '/insights', icon: Sparkles },
      { label: 'Expiry Plan', to: '/inventory/expiry-plan', icon: Clock },
      { label: 'Bundle Offers', to: '/offers', icon: Tag },
      { label: 'Dukaan Mitra AI', to: '/ai-chat', icon: Bot },
    ],
  },
  {
    title: 'Store',
    items: [
      { label: 'Notifications', to: '/notifications', icon: Bell },
      { label: 'Staff', to: '/staff', icon: Users },
      { label: 'Profile', to: '/profile', icon: User },
      { label: 'Settings', to: '/settings', icon: Settings },
    ],
  },
]

const STAFF_NAV_GROUPS: { title: string; items: NavItem[] }[] = [
  {
    title: 'Counter',
    items: [
      { label: 'Home', to: '/home', icon: Home, end: true },
      { label: 'Sale', to: '/sales/record', icon: PlusCircle },
      { label: 'Inventory', to: '/inventory', icon: Package },
      { label: 'Bills', to: '/sales', icon: BarChart3, end: true },
      { label: 'Receive', to: '/orders', icon: ClipboardList },
    ],
  },
]

interface SidebarProps {
  open: boolean
  onClose: () => void
}

export function Sidebar({ open, onClose }: SidebarProps) {
  const { user, isStaff, logout } = useAuth()
  const navigate = useNavigate()
  const navGroups = isStaff ? STAFF_NAV_GROUPS : NAV_GROUPS

  const handleSignOut = () => {
    onClose()
    logout()
    navigate('/login', { replace: true })
  }

  const navContent = (
    <div className="flex h-full min-h-0 flex-col border-r-2 border-[var(--ss-border)] bg-[var(--ss-card)]">
      <div className="flex shrink-0 items-center justify-between border-b-2 border-[var(--ss-border)] px-4 py-3.5">
        <StockSenseLogo size={38} subtitle="Smart Retail OS" />
        <button
          type="button"
          onClick={onClose}
          aria-label="Close navigation"
          className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border-2 border-[var(--ss-border)] bg-[var(--ss-raised)] text-[var(--ss-ink)] lg:hidden"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {isStaff && (
        <div className="flex shrink-0 items-center justify-between gap-2 border-b-2 border-[var(--ss-border)] bg-[var(--ss-pale-blue)]/50 px-4 py-2 text-xs font-bold lg:hidden">
          <span className="truncate text-[var(--ss-ink)]">
            {user?.name || user?.full_name || 'Staff'}
          </span>
          <span className="shrink-0 rounded-md border border-[var(--ss-border)] bg-[#C9B8FF] px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#0B1230]">
            Staff
          </span>
        </div>
      )}

      <nav className="min-h-0 flex-1 space-y-5 overflow-y-auto px-3 py-4" aria-label="Primary">
        {navGroups.map((group) => (
          <div key={group.title} className="space-y-1.5">
            <div className="px-3 text-[11px] font-bold uppercase tracking-wider text-[var(--ss-muted)]">
              {group.title}
            </div>
            <div className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={onClose}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-xl border-2 px-3 py-2.5 text-sm font-bold transition-all ${isActive
                        ? 'border-[var(--ss-border)] bg-[#FFC93C] text-[#0B1230] shadow-[3px_3px_0px_var(--ss-shadow)]'
                        : 'border-transparent text-[var(--ss-ink)] hover:border-[var(--ss-border)]/25 hover:bg-[var(--ss-pale-blue)]/35'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </NavLink>
                )
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="shrink-0 space-y-2 border-t-2 border-[var(--ss-border)] p-3">
        <div className="rounded-xl border-2 border-[var(--ss-border)] bg-[var(--ss-pale-blue)]/50 px-3 py-2 text-xs">
          <div className="truncate font-bold text-[var(--ss-ink)]">
            {user?.shop_name || 'StockSense Store'}
          </div>
          <div className="flex items-center justify-between gap-2 text-[var(--ss-muted)]">
            <span className="truncate">{user?.name || user?.full_name || 'Shop Owner'}</span>
            <span
              className={`shrink-0 rounded-md border border-[var(--ss-border)] px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#0B1230] ${isStaff ? 'bg-[#C9B8FF]' : 'bg-[#FFC93C]'
                }`}
            >
              {isStaff ? 'Staff' : 'Owner'}
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={handleSignOut}
          className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-[var(--ss-border)] bg-[var(--ss-card)] px-3 py-2 text-xs font-bold text-[#E5484D] hover:bg-[#E5484D] hover:text-white"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Sign out</span>
        </button>
      </div>
    </div>
  )

  return (
    <>
      {/* Desktop Sticky Full-Height Sidebar */}
      <aside className="hidden w-64 shrink-0 lg:sticky lg:top-0 lg:block lg:h-dvh">{navContent}</aside>

      {/* Mobile & Tablet Drawer */}
      {open && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#0B1230]/50 backdrop-blur-[1px]"
            onClick={onClose}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-dvh w-72 max-w-[85vw]">{navContent}</aside>
        </div>
      )}
    </>
  )
}

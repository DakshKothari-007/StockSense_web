import { useCallback, useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Bot, Home, Package, Sparkles, User } from 'lucide-react'
import { notificationService } from '../services'
import { Navbar } from './Navbar'
import { Sidebar } from './Sidebar'

const MOBILE_TABS = [
  { label: 'Home', to: '/', icon: Home, end: true },
  { label: 'Inventory', to: '/inventory', icon: Package },
  { label: 'Insights', to: '/insights', icon: Sparkles },
  { label: 'Profile', to: '/profile', icon: User },
]

export function MainLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [unreadCount, setUnreadCount] = useState(0)
  const lastFetchedRef = useRef(0)
  const navigate = useNavigate()
  const { pathname } = useLocation()

  const activeTabIndex = MOBILE_TABS.findIndex((tab) =>
    tab.end ? pathname === tab.to : pathname === tab.to || pathname.startsWith(`${tab.to}/`)
  )

  const fetchUnreadCount = useCallback((force = false) => {
    const now = Date.now()
    if (!force && now - lastFetchedRef.current < 30000) return
    lastFetchedRef.current = now

    notificationService
      .getUnreadCount()
      .then((res) => {
        setUnreadCount(res.data?.unread_count ?? 0)
      })
      .catch(() => {
        // Ignore transient badge fetch errors
      })
  }, [])

  useEffect(() => {
    fetchUnreadCount(true)

    const onFocus = () => fetchUnreadCount(false)
    const onNotifsUpdated = () => fetchUnreadCount(true)

    window.addEventListener('focus', onFocus)
    window.addEventListener('stocksense:notifications-updated', onNotifsUpdated)
    return () => {
      window.removeEventListener('focus', onFocus)
      window.removeEventListener('stocksense:notifications-updated', onNotifsUpdated)
    }
  }, [fetchUnreadCount])

  return (
    <div className="flex min-h-dvh bg-[var(--ss-bg)] text-[var(--ss-ink)]">
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="flex min-w-0 flex-1 flex-col">
        <Navbar onMenuClick={() => setSidebarOpen(true)} unreadCount={unreadCount} />

        <main className="mx-auto w-full max-w-[1320px] flex-1 scroll-pt-20 px-3 py-4 pb-[calc(9.5rem+env(safe-area-inset-bottom))] sm:px-6 sm:py-6 lg:px-8 lg:pb-10">
          <Outlet />
        </main>
      </div>

      {/* Floating Dukaan Mitra AI launcher on mobile/tablet */}
      <button
        type="button"
        onClick={() => navigate('/ai-chat')}
        aria-label="Open Dukaan Mitra AI"
        className="fixed right-4 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-30 flex h-12 w-12 cursor-pointer items-center justify-center rounded-2xl border-2 border-[var(--ss-border)] bg-[var(--ss-blue)] text-white shadow-[3px_3px_0px_var(--ss-shadow)] transition-transform active:translate-x-[2px] active:translate-y-[2px] active:shadow-none md:hidden"
      >
        <Bot className="h-5 w-5" />
      </button>

      {/* Mobile Floating Liquid-Glass Bottom Navigation */}
      <div className="pointer-events-none fixed inset-x-0 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-30 mx-auto w-full max-w-[440px] px-3 md:hidden">
        <nav
          aria-label="Mobile Navigation"
          className="ss-liquid-nav pointer-events-auto relative grid grid-cols-4 items-center rounded-[24px] p-1.5"
        >
          {activeTabIndex >= 0 && (
            <div
              aria-hidden="true"
              className="ss-liquid-pill pointer-events-none absolute top-1.5 bottom-1.5 left-1.5 rounded-[18px]"
              style={{
                width: 'calc((100% - 0.75rem) / 4)',
                transform: `translateX(${activeTabIndex * 100}%)`,
              }}
            />
          )}
          {MOBILE_TABS.map((tab) => {
            const Icon = tab.icon
            return (
              <NavLink
                key={tab.to}
                to={tab.to}
                end={tab.end}
                className={({ isActive }) =>
                  `relative z-10 flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-[18px] px-1 py-1.5 text-[12px] leading-tight font-bold transition-colors ${
                    isActive
                      ? 'text-[#0B1230]'
                      : 'text-[#1E264D] hover:text-[#0B1230] dark:text-[#E8ECFF] dark:hover:text-white'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{tab.label}</span>
              </NavLink>
            )
          })}
        </nav>
      </div>
    </div>
  )
}

import { Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Bot, ClipboardList, Home, Package, PlusCircle, Receipt, Sparkles, User } from 'lucide-react'
import { SkeletonCard, SkeletonTable, useToast } from '../components'
import { ErrorBoundary } from '../components/ErrorBoundary'
import { notificationService, registerForbiddenHandler } from '../services'
import { useAuth } from '../store/AuthContext'
import { useDataRefresh } from '../store/DataRefreshContext'
import { Navbar } from './Navbar'
import { Sidebar } from './Sidebar'

const OWNER_MOBILE_TABS = [
  { label: 'Home', to: '/', icon: Home, end: true },
  { label: 'Inventory', to: '/inventory', icon: Package },
  { label: 'Insights', to: '/insights', icon: Sparkles },
  { label: 'Profile', to: '/profile', icon: User },
]

const STAFF_MOBILE_TABS = [
  { label: 'Home', to: '/home', icon: Home, end: true },
  { label: 'Sale', to: '/sales/record', icon: PlusCircle },
  { label: 'Inventory', to: '/inventory', icon: Package },
  { label: 'Bills', to: '/sales', icon: Receipt, end: true },
  { label: 'Receive', to: '/orders', icon: ClipboardList },
]

function OutletFallback() {
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <SkeletonCard />
        <SkeletonCard />
      </div>
      <SkeletonTable rows={4} />
    </div>
  )
}

export function MainLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [unreadCount, setUnreadCount] = useState(0)
  const lastFetchedRef = useRef(0)
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const { isStaff } = useAuth()
  const { dataVersion } = useDataRefresh()
  const { showToast } = useToast()

  const mobileTabs = isStaff ? STAFF_MOBILE_TABS : OWNER_MOBILE_TABS

  const navRef = useRef<HTMLElement | null>(null)
  const tabRefs = useRef<(HTMLAnchorElement | null)[]>([])
  const [pillRect, setPillRect] = useState<{ left: number; width: number }>({ left: 6, width: 0 })
  const [pillReady, setPillReady] = useState(false)

  const activeTabIndex = mobileTabs.findIndex((tab) =>
    tab.end ? pathname === tab.to : pathname === tab.to || pathname.startsWith(`${tab.to}/`)
  )
  const activeTabIndexRef = useRef(activeTabIndex)
  activeTabIndexRef.current = activeTabIndex

  const measureCurrentPill = useCallback(() => {
    const idx = activeTabIndexRef.current
    if (idx < 0) return
    const tabEl = tabRefs.current[idx]
    if (!tabEl) return
    setPillRect({
      left: tabEl.offsetLeft,
      width: tabEl.offsetWidth,
    })
  }, [])

  useLayoutEffect(() => {
    measureCurrentPill()
  }, [activeTabIndex, measureCurrentPill])

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      setPillReady(true)
    })
    return () => cancelAnimationFrame(raf)
  }, [])

  useEffect(() => {
    const navEl = navRef.current
    if (!navEl) return

    const observer =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measureCurrentPill) : null
    observer?.observe(navEl)
    window.addEventListener('resize', measureCurrentPill)
    window.addEventListener('orientationchange', measureCurrentPill)

    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', measureCurrentPill)
      window.removeEventListener('orientationchange', measureCurrentPill)
    }
  }, [measureCurrentPill])

  useEffect(() => {
    registerForbiddenHandler((message) => {
      showToast({
        type: 'error',
        title: 'Restricted',
        message,
      })
    })
  }, [showToast])

  const fetchUnreadCount = useCallback(
    (force = false) => {
      if (isStaff) return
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
    },
    [isStaff]
  )

  useEffect(() => {
    if (isStaff) {
      setUnreadCount(0)
      return
    }
    fetchUnreadCount(true)

    const onFocus = () => fetchUnreadCount(false)
    const onNotifsUpdated = () => fetchUnreadCount(true)

    window.addEventListener('focus', onFocus)
    window.addEventListener('stocksense:notifications-updated', onNotifsUpdated)
    return () => {
      window.removeEventListener('focus', onFocus)
      window.removeEventListener('stocksense:notifications-updated', onNotifsUpdated)
    }
  }, [fetchUnreadCount, isStaff])

  useEffect(() => {
    if (isStaff || dataVersion === 0) return
    fetchUnreadCount(true)
  }, [dataVersion, fetchUnreadCount, isStaff])

  return (
    <div className="flex min-h-dvh bg-[var(--ss-bg)] text-[var(--ss-ink)]">
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="flex min-w-0 flex-1 flex-col">
        <Navbar onMenuClick={() => setSidebarOpen(true)} unreadCount={unreadCount} />

        <main className="mx-auto w-full max-w-[1320px] flex-1 scroll-pt-20 px-3 py-4 pb-[calc(9.5rem+env(safe-area-inset-bottom))] sm:px-6 sm:py-6 lg:px-8 lg:pb-10">
          <ErrorBoundary resetKey={pathname}>
            <Suspense fallback={<OutletFallback />}>
              <Outlet />
            </Suspense>
          </ErrorBoundary>
        </main>
      </div>

      {/* Floating Dukaan Mitra AI launcher on mobile/tablet (Owner only) */}
      {!isStaff && (
        <button
          type="button"
          onClick={() => navigate('/ai-chat')}
          aria-label="Open Dukaan Mitra AI"
          className="fixed right-4 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-30 flex h-12 w-12 cursor-pointer items-center justify-center rounded-2xl border-2 border-[var(--ss-border)] bg-[var(--ss-blue)] text-white shadow-[3px_3px_0px_var(--ss-shadow)] transition-transform active:scale-95 md:hidden"
        >
          <Bot className="h-5 w-5" />
        </button>
      )}

      {/* Mobile Floating Liquid-Glass Bottom Navigation */}
      <div className="pointer-events-none fixed inset-x-0 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-30 mx-auto w-full max-w-[440px] px-3 md:hidden">
        <nav
          ref={navRef}
          aria-label="Mobile Navigation"
          className={`ss-liquid-nav pointer-events-auto relative grid items-center rounded-[24px] p-1.5 ${
            isStaff ? 'grid-cols-5' : 'grid-cols-4'
          }`}
        >
          {/* Single persistent sliding glass pill */}
          <div
            aria-hidden="true"
            className={`ss-liquid-pill pointer-events-none absolute top-1.5 bottom-1.5 left-0 rounded-[18px] ${
              pillReady ? 'ss-liquid-pill--animated' : ''
            }`}
            style={{
              width: `${pillRect.width}px`,
              transform: `translateX(${pillRect.left}px)`,
              opacity: activeTabIndex >= 0 && pillRect.width > 0 ? 1 : 0,
            }}
          />

          {mobileTabs.map((tab, idx) => {
            const Icon = tab.icon
            return (
              <NavLink
                key={tab.to}
                ref={(el) => {
                  tabRefs.current[idx] = el
                }}
                to={tab.to}
                end={tab.end}
                className={({ isActive }) =>
                  `relative z-10 flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-[18px] px-0.5 py-1.5 leading-tight font-bold transition-transform duration-150 active:scale-[0.96] ${
                    isStaff ? 'text-[10.5px]' : 'text-[12px]'
                  } ${
                    isActive
                      ? 'text-[#0B1230]'
                      : 'text-[#1E264D] hover:text-[#0B1230] dark:text-[#E8ECFF] dark:hover:text-white'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon
                      className={`h-4 w-4 shrink-0 transition-transform duration-200 ${
                        isActive ? '-translate-y-0.5' : ''
                      }`}
                    />
                    <span className="truncate">{tab.label}</span>
                  </>
                )}
              </NavLink>
            )
          })}
        </nav>
      </div>
    </div>
  )
}

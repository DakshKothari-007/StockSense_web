import { Outlet } from 'react-router-dom'
import { Monitor, Moon, Sun } from 'lucide-react'
import { StockSenseLogo } from '../components/StockSenseLogo'
import { useTheme } from '../store/ThemeContext'

export function AuthLayout() {
  const { themeMode, cycleThemeMode } = useTheme()
  const ThemeIcon = themeMode === 'DARK' ? Moon : themeMode === 'LIGHT' ? Sun : Monitor

  return (
    <div className="flex min-h-screen flex-col bg-[var(--ss-bg)] text-[var(--ss-ink)]">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-4 py-4 sm:px-6">
        <StockSenseLogo size={40} subtitle="Smart Retail & Inventory" />
        <button
          type="button"
          onClick={cycleThemeMode}
          aria-label={`Switch theme (current: ${themeMode})`}
          className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border-2 border-[var(--ss-border)] bg-[var(--ss-card)] text-[var(--ss-ink)] shadow-[2px_2px_0px_var(--ss-shadow)]"
        >
          <ThemeIcon className="h-4 w-4" />
        </button>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-8">
        <div className="w-full max-w-md">
          <Outlet />
        </div>
      </main>
    </div>
  )
}

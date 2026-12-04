import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'

export type ThemeMode = 'LIGHT' | 'DARK' | 'SYSTEM'

const THEME_STORAGE_KEY = 'stocksense_theme_mode'

interface ThemeContextValue {
  themeMode: ThemeMode
  isDark: boolean
  setThemeMode: (mode: ThemeMode) => void
  cycleThemeMode: () => void
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined)

function resolveIsDark(mode: ThemeMode): boolean {
  if (mode === 'DARK') return true
  if (mode === 'LIGHT') return false
  return window.matchMedia('(prefers-color-scheme: dark)').matches
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [themeMode, setThemeModeState] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem(THEME_STORAGE_KEY)
    if (saved === 'LIGHT' || saved === 'DARK' || saved === 'SYSTEM') {
      return saved
    }
    return 'SYSTEM'
  })

  const [isDark, setIsDark] = useState<boolean>(() => resolveIsDark(themeMode))

  useEffect(() => {
    const apply = () => {
      const dark = resolveIsDark(themeMode)
      setIsDark(dark)
      document.documentElement.classList.toggle('dark', dark)
    }

    apply()

    if (themeMode !== 'SYSTEM') return

    const media = window.matchMedia('(prefers-color-scheme: dark)')
    media.addEventListener('change', apply)
    return () => media.removeEventListener('change', apply)
  }, [themeMode])

  const setThemeMode = (mode: ThemeMode) => {
    localStorage.setItem(THEME_STORAGE_KEY, mode)
    setThemeModeState(mode)
  }

  const cycleThemeMode = () => {
    const order: ThemeMode[] = ['LIGHT', 'DARK', 'SYSTEM']
    const next = order[(order.indexOf(themeMode) + 1) % order.length]
    setThemeMode(next)
  }

  return (
    <ThemeContext.Provider value={{ themeMode, isDark, setThemeMode, cycleThemeMode }}>
      {children}
    </ThemeContext.Provider>
  )
}

export function useTheme() {
  const ctx = useContext(ThemeContext)
  if (!ctx) {
    throw new Error('useTheme must be used inside ThemeProvider')
  }
  return ctx
}

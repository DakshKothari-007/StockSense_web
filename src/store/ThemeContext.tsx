import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'

export type ThemeMode = 'LIGHT' | 'DARK' | 'SYSTEM'

export const THEME_STORAGE_KEY = 'stocksense_theme_mode'

function readStoredTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY)
    if (saved === 'LIGHT' || saved === 'DARK' || saved === 'SYSTEM') {
      return saved
    }
  } catch {
    // Ignore storage access errors
  }
  return 'SYSTEM'
}

function writeStoredTheme(mode: ThemeMode) {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, mode)
  } catch {
    // Ignore storage access errors
  }
}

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
  const [themeMode, setThemeModeState] = useState<ThemeMode>(() => readStoredTheme())

  const [isDark, setIsDark] = useState<boolean>(() => resolveIsDark(themeMode))

  const setThemeMode = useCallback((mode: ThemeMode) => {
    writeStoredTheme(mode)
    setThemeModeState(mode)
    const dark = resolveIsDark(mode)
    setIsDark(dark)
    document.documentElement.classList.toggle('dark', dark)
  }, [])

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

  useEffect(() => {
    const handleSync = (e: Event) => {
      const mode = (e as CustomEvent<ThemeMode>).detail
      if (mode === 'LIGHT' || mode === 'DARK' || mode === 'SYSTEM') {
        setThemeMode(mode)
      }
    }
    window.addEventListener('stocksense:theme-sync', handleSync)
    return () => window.removeEventListener('stocksense:theme-sync', handleSync)
  }, [setThemeMode])

  const cycleThemeMode = useCallback(() => {
    const order: ThemeMode[] = ['LIGHT', 'DARK', 'SYSTEM']
    const next = order[(order.indexOf(themeMode) + 1) % order.length]
    setThemeMode(next)
  }, [setThemeMode, themeMode])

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

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { authService, getStoredToken, registerUnauthorizedHandler, setStoredToken, settingsService } from '../services'
import type { StoreProfile } from '../types'
import { ENV } from '../utils/env'
import type { AvatarCode } from '../utils/avatarUrl'

const USER_STORAGE_KEY = 'stocksense_user_profile'
export const SESSION_EXPIRED_MSG_KEY = 'stocksense_session_expired_msg'

export type AuthUser = StoreProfile & { avatar?: AvatarCode | null }
export type AuthRole = 'owner' | 'staff'

interface AuthContextValue {
  token: string | null
  user: AuthUser | null
  role: AuthRole
  isStaff: boolean
  isAuthenticated: boolean
  isBootstrapping: boolean
  setSession: (token: string, user: AuthUser) => void
  updateUser: (user: AuthUser) => void
  refreshProfile: () => Promise<void>
  logout: () => void
  clearLocalSession: () => void
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

function readCachedUser(): AuthUser | null {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY)
    return raw ? (JSON.parse(raw) as AuthUser) : null
  } catch {
    return null
  }
}

function writeCachedUser(user: AuthUser | null) {
  if (user) {
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user))
  } else {
    localStorage.removeItem(USER_STORAGE_KEY)
  }
}

function clearPerUserBrowserStorage() {
  try {
    const keysToRemove: string[] = []
    for (let i = 0; i < sessionStorage.length; i++) {
      const k = sessionStorage.key(i)
      if (k && k.startsWith('stocksense_')) keysToRemove.push(k)
    }
    keysToRemove.forEach((k) => sessionStorage.removeItem(k))
  } catch {
    // Ignore storage access errors
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() => getStoredToken())
  const [user, setUser] = useState<AuthUser | null>(() => readCachedUser())
  const [isBootstrapping, setIsBootstrapping] = useState<boolean>(() => Boolean(getStoredToken() && !readCachedUser()))
  const skipNextHydrateRef = useRef(false)

  const clearLocalSession = useCallback(() => {
    setStoredToken(null)
    writeCachedUser(null)
    clearPerUserBrowserStorage()
    setToken(null)
    setUser(null)
  }, [])

  const setSession = useCallback((nextToken: string, nextUser: AuthUser) => {
    skipNextHydrateRef.current = true
    setUser((prev) => {
      if (
        prev &&
        (prev.id !== nextUser.id ||
          (prev.role || 'owner').toLowerCase() !== (nextUser.role || 'owner').toLowerCase() ||
          (prev.staff_id ?? null) !== (nextUser.staff_id ?? null))
      ) {
        clearPerUserBrowserStorage()
      }
      return nextUser
    })
    sessionStorage.removeItem(SESSION_EXPIRED_MSG_KEY)
    setStoredToken(nextToken)
    writeCachedUser(nextUser)
    setToken(nextToken)

    // For owner logins, read saved theme_mode from backend (Light/Dark wins over System)
    if ((nextUser.role || 'owner').toLowerCase() !== 'staff') {
      settingsService
        .getSettings()
        .then((res) => {
          const mode = (res.data as { appearance?: { theme_mode?: string } } | undefined)?.appearance?.theme_mode
          if (mode === 'LIGHT' || mode === 'DARK') {
            window.dispatchEvent(new CustomEvent('stocksense:theme-sync', { detail: mode }))
          }
        })
        .catch(() => {
          // Keep current local theme if settings fetch fails
        })
    }
  }, [])

  const updateUser = useCallback((nextUser: AuthUser) => {
    writeCachedUser(nextUser)
    setUser(nextUser)
  }, [])

  const refreshProfile = useCallback(async () => {
    if (!getStoredToken()) return
    const meRes = await authService.getMe()
    const meUser = meRes.data
    if (meUser) {
      updateUser(meUser)
      if ((meUser.role || 'owner').toLowerCase() === 'staff') {
        return
      }
    }
    const res = await authService.getProfile()
    const profile = res.user ?? res.profile ?? res.data
    if (profile) {
      updateUser(profile)
    }
  }, [updateUser])

  const logout = useCallback(() => {
    const savedToken = getStoredToken()
    // Clear local session immediately so navigation to /login is instant
    clearLocalSession()

    // Revoke token on server in the background without blocking UI
    if (savedToken) {
      fetch(`${ENV.API_BASE_URL}/auth/logout.php`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${savedToken}`,
        },
        body: JSON.stringify({}),
      }).catch(() => {
        // Ignore network errors/timeouts during background logout
      })
    }
  }, [clearLocalSession])

  useEffect(() => {
    registerUnauthorizedHandler(() => {
      clearLocalSession()
      try {
        sessionStorage.setItem(SESSION_EXPIRED_MSG_KEY, 'Your session expired. Please sign in again.')
      } catch {
        // Ignore storage access errors
      }
    })
  }, [clearLocalSession])

  useEffect(() => {
    if (!token) {
      setIsBootstrapping(false)
      return
    }
    if (skipNextHydrateRef.current) {
      skipNextHydrateRef.current = false
      setIsBootstrapping(false)
      return
    }

    let cancelled = false
    refreshProfile()
      .catch(() => {
        // 401 is already handled by interceptor; keep cached profile on transient offline errors
      })
      .finally(() => {
        if (!cancelled) setIsBootstrapping(false)
      })

    return () => {
      cancelled = true
    }
  }, [token, refreshProfile])

  const role: AuthRole = (user?.role || 'owner').toLowerCase() === 'staff' ? 'staff' : 'owner'
  const isStaff = role === 'staff'

  return (
    <AuthContext.Provider
      value={{
        token,
        user,
        role,
        isStaff,
        isAuthenticated: Boolean(token),
        isBootstrapping,
        setSession,
        updateUser,
        refreshProfile,
        logout,
        clearLocalSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider')
  }
  return ctx
}

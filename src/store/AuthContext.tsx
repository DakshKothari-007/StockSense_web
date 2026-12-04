import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { authService, getStoredToken, registerUnauthorizedHandler, setStoredToken } from '../services'
import type { StoreProfile } from '../types'
import { ENV } from '../utils/env'
import type { AvatarCode } from '../utils/avatarUrl'

const USER_STORAGE_KEY = 'stocksense_user_profile'

export type AuthUser = StoreProfile & { avatar?: AvatarCode | null }

interface AuthContextValue {
  token: string | null
  user: AuthUser | null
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

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() => getStoredToken())
  const [user, setUser] = useState<AuthUser | null>(() => readCachedUser())
  const [isBootstrapping, setIsBootstrapping] = useState<boolean>(() => Boolean(getStoredToken() && !readCachedUser()))
  const skipNextHydrateRef = useRef(false)

  const clearLocalSession = useCallback(() => {
    setStoredToken(null)
    writeCachedUser(null)
    setToken(null)
    setUser(null)
  }, [])

  const setSession = useCallback((nextToken: string, nextUser: AuthUser) => {
    skipNextHydrateRef.current = true
    setStoredToken(nextToken)
    writeCachedUser(nextUser)
    setToken(nextToken)
    setUser(nextUser)
  }, [])

  const updateUser = useCallback((nextUser: AuthUser) => {
    writeCachedUser(nextUser)
    setUser(nextUser)
  }, [])

  const refreshProfile = useCallback(async () => {
    if (!getStoredToken()) return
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

  return (
    <AuthContext.Provider
      value={{
        token,
        user,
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

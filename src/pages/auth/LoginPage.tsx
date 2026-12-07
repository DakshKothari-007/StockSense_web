import { useEffect, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { AlertCircle, Eye, EyeOff, KeyRound, Lock, Mail, UserCheck } from 'lucide-react'
import { BoldButton, BoldCard, BoldInput, useToast } from '../../components'
import { authService } from '../../services'
import { SESSION_EXPIRED_MSG_KEY, useAuth } from '../../store/AuthContext'
import { normalizeApiError } from '../../utils/apiError'

type LoginTab = 'owner' | 'staff'

export function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { setSession } = useAuth()
  const { showToast } = useToast()

  const [tab, setTab] = useState<LoginTab>('owner')

  // Owner login state
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)

  // Staff login state (never persisted)
  const [username, setUsername] = useState('')
  const [pin, setPin] = useState('')
  const [showPin, setShowPin] = useState(false)

  const [loading, setLoading] = useState(false)
  const [errorBanner, setErrorBanner] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<{
    email?: string
    password?: string
    username?: string
    pin?: string
  }>({})

  const redirectTo = (location.state as { from?: string } | null)?.from || '/'

  useEffect(() => {
    try {
      const expiredMsg = sessionStorage.getItem(SESSION_EXPIRED_MSG_KEY)
      if (expiredMsg) {
        setErrorBanner(expiredMsg)
        sessionStorage.removeItem(SESSION_EXPIRED_MSG_KEY)
      }
    } catch {
      // Ignore storage access errors
    }
  }, [])

  const switchTab = (next: LoginTab) => {
    setTab(next)
    setErrorBanner(null)
    setFieldErrors({})
  }

  const validateOwner = () => {
    const errors: { email?: string; password?: string } = {}
    const trimmedEmail = email.trim()
    if (!trimmedEmail) {
      errors.email = 'Email is required.'
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      errors.email = 'Please enter a valid email address.'
    }
    if (!password) {
      errors.password = 'Password is required.'
    }
    setFieldErrors(errors)
    return Object.keys(errors).length === 0
  }

  const validateStaff = () => {
    const errors: { username?: string; pin?: string } = {}
    const cleanUser = username.trim().toLowerCase()
    if (!cleanUser) {
      errors.username = 'Username is required.'
    } else if (!/^[a-z0-9._]{3,20}$/.test(cleanUser)) {
      errors.username = 'Username must be 3-20 characters (lowercase letters, digits, dot, or underscore).'
    }
    if (!/^\d{6}$/.test(pin)) {
      errors.pin = 'Enter your 6-digit PIN.'
    }
    setFieldErrors(errors)
    return Object.keys(errors).length === 0
  }

  const handleOwnerSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setErrorBanner(null)
    if (!validateOwner()) return

    setLoading(true)
    try {
      const res = await authService.login({
        email: email.trim().toLowerCase(),
        password,
      })

      if (!res.token || !res.user) {
        setErrorBanner(res.message || 'Invalid response from server.')
        return
      }

      setSession(res.token, res.user)
      showToast({
        type: 'success',
        title: `Welcome back, ${res.user.full_name}`,
        message: res.user.shop_name,
      })
      navigate(redirectTo, { replace: true })
    } catch (err) {
      const apiErr = normalizeApiError(err, 'Unable to sign in.')
      if (apiErr.errorCode === 'ACCOUNT_LOCKED' && apiErr.retryAfterSeconds) {
        const mins = Math.ceil(apiErr.retryAfterSeconds / 60)
        setErrorBanner(`${apiErr.message} Try again in about ${mins} minute(s).`)
      } else if (apiErr.errorCode === 'WRONG_PASSWORD' && typeof apiErr.attemptsLeft === 'number') {
        setErrorBanner(`${apiErr.message} (${apiErr.attemptsLeft} attempt(s) remaining)`)
      } else {
        setErrorBanner(apiErr.message)
      }
    } finally {
      setLoading(false)
    }
  }

  const handleStaffSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setErrorBanner(null)
    if (!validateStaff()) return

    setLoading(true)
    try {
      const res = await authService.staffLogin({
        username: username.trim().toLowerCase(),
        pin,
      })

      if (!res.token || !res.user) {
        setErrorBanner(res.message || 'Invalid response from server.')
        return
      }

      setPin('')
      setSession(res.token, {
        ...res.user,
        role: 'staff',
      })
      showToast({
        type: 'success',
        title: `Signed in as ${res.staff_name || res.user.full_name}`,
        message: res.shop_name || res.user.shop_name,
      })
      navigate('/home', { replace: true })
    } catch (err) {
      const apiErr = normalizeApiError(err, 'Unable to sign in.')
      if (apiErr.errorCode === 'ACCOUNT_LOCKED') {
        const mins = apiErr.retryAfterSeconds ? Math.ceil(apiErr.retryAfterSeconds / 60) : 5
        setErrorBanner(`Too many failed PIN attempts. Try again in ${mins} minute(s).`)
      } else {
        setErrorBanner(apiErr.message)
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <BoldCard className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Sign in to StockSense</h1>
        <p className="mt-1 text-sm text-[var(--ss-muted)]">
          {tab === 'owner'
            ? 'Use your StockSense shop owner account.'
            : 'Sign in with your staff username and 6-digit PIN.'}
        </p>
      </div>

      {/* Owner / Staff tabs */}
      <div
        role="tablist"
        aria-label="Sign in mode"
        className="grid grid-cols-2 gap-2 rounded-xl border-2 border-[var(--ss-border)] bg-[var(--ss-raised)] p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'owner'}
          onClick={() => switchTab('owner')}
          className={`min-h-11 cursor-pointer rounded-lg px-3 py-2 text-sm font-bold transition-all ${
            tab === 'owner'
              ? 'border-2 border-[var(--ss-border)] bg-[#FFC93C] text-[#0B1230] shadow-[2px_2px_0px_var(--ss-shadow)]'
              : 'border-2 border-transparent text-[var(--ss-muted)] hover:text-[var(--ss-ink)]'
          }`}
        >
          Owner login
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'staff'}
          onClick={() => switchTab('staff')}
          className={`min-h-11 cursor-pointer rounded-lg px-3 py-2 text-sm font-bold transition-all ${
            tab === 'staff'
              ? 'border-2 border-[var(--ss-border)] bg-[#FFC93C] text-[#0B1230] shadow-[2px_2px_0px_var(--ss-shadow)]'
              : 'border-2 border-transparent text-[var(--ss-muted)] hover:text-[var(--ss-ink)]'
          }`}
        >
          Staff login
        </button>
      </div>

      {errorBanner && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border-2 border-[var(--ss-border)] bg-[#E5484D] px-3.5 py-2.5 text-xs font-semibold text-white"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errorBanner}</span>
        </div>
      )}

      {tab === 'owner' ? (
        <>
          <form onSubmit={handleOwnerSubmit} className="space-y-4" noValidate>
            <BoldInput
              label="Email"
              type="email"
              autoComplete="email"
              placeholder="owner@yourshop.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              error={fieldErrors.email}
              leftIcon={<Mail className="h-4 w-4" />}
            />

            <BoldInput
              label="Password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              error={fieldErrors.password}
              leftIcon={<Lock className="h-4 w-4" />}
              rightElement={
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="cursor-pointer p-1 text-[var(--ss-muted)] hover:text-[var(--ss-ink)]"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              }
            />

            <div className="flex items-center justify-between text-xs font-semibold">
              <Link to="/onboarding" className="text-[var(--ss-muted)] hover:text-[var(--ss-ink)]">
                New to StockSense?
              </Link>
              <Link to="/forgot-password" className="text-[var(--ss-blue)] hover:underline">
                Forgot password?
              </Link>
            </div>

            <BoldButton type="submit" fullWidth loading={loading}>
              Sign in
            </BoldButton>
          </form>

          <div className="border-t border-[var(--ss-border)]/15 pt-4 text-center text-sm text-[var(--ss-muted)]">
            Don&apos;t have a shop account?{' '}
            <Link to="/signup" className="font-bold text-[var(--ss-blue)] hover:underline">
              Create account
            </Link>
          </div>
        </>
      ) : (
        <form onSubmit={handleStaffSubmit} className="space-y-4" noValidate>
          <BoldInput
            label="Staff username"
            type="text"
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            placeholder="e.g. raju.pos"
            value={username}
            onChange={(e) => setUsername(e.target.value.toLowerCase())}
            error={fieldErrors.username}
            leftIcon={<UserCheck className="h-4 w-4" />}
          />

          <BoldInput
            label="6-digit PIN"
            type={showPin ? 'text' : 'password'}
            inputMode="numeric"
            pattern="\d{6}"
            maxLength={6}
            autoComplete="off"
            placeholder="••••••"
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
            error={fieldErrors.pin}
            leftIcon={<KeyRound className="h-4 w-4" />}
            rightElement={
              <button
                type="button"
                onClick={() => setShowPin((v) => !v)}
                aria-label={showPin ? 'Hide PIN' : 'Show PIN'}
                className="cursor-pointer p-1 text-[var(--ss-muted)] hover:text-[var(--ss-ink)]"
              >
                {showPin ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            }
          />

          <BoldButton type="submit" fullWidth loading={loading}>
            Sign in as Staff
          </BoldButton>
        </form>
      )}
    </BoldCard>
  )
}

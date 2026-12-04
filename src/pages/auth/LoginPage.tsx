import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { AlertCircle, Eye, EyeOff, Lock, Mail } from 'lucide-react'
import { BoldButton, BoldCard, BoldInput, useToast } from '../../components'
import { authService } from '../../services'
import { useAuth } from '../../store/AuthContext'
import { normalizeApiError } from '../../utils/apiError'

export function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { setSession } = useAuth()
  const { showToast } = useToast()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [errorBanner, setErrorBanner] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({})

  const redirectTo = (location.state as { from?: string } | null)?.from || '/'

  const validate = () => {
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

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setErrorBanner(null)
    if (!validate()) return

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

  return (
    <BoldCard className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Sign in to StockSense</h1>
        <p className="mt-1 text-sm text-[var(--ss-muted)]">
          Use your existing StockSense shop owner account.
        </p>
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

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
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
    </BoldCard>
  )
}

import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AlertCircle, Eye, EyeOff, Lock, Mail, MapPin, Store, User } from 'lucide-react'
import { BoldButton, BoldCard, BoldInput, BoldSelect, useToast } from '../../components'
import { authService } from '../../services'
import { useAuth } from '../../store/AuthContext'
import { normalizeApiError } from '../../utils/apiError'

const STORE_TYPES = [
  'Neighbourhood supermarket',
  'Medium supermarket',
  'Grocery / Kirana store',
  'Other',
]

export function SignUpPage() {
  const navigate = useNavigate()
  const { setSession } = useAuth()
  const { showToast } = useToast()

  const [fullName, setFullName] = useState('')
  const [shopName, setShopName] = useState('')
  const [email, setEmail] = useState('')
  const [location, setLocation] = useState('Indiranagar, Bengaluru')
  const [storeType, setStoreType] = useState(STORE_TYPES[0])
  const [currency] = useState('₹ INR / IST')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [errorBanner, setErrorBanner] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

  const validate = () => {
    const errors: Record<string, string> = {}
    if (!fullName.trim()) errors.fullName = 'Full name is required.'
    if (!shopName.trim()) errors.shopName = 'Shop name is required.'
    if (!email.trim()) {
      errors.email = 'Email is required.'
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errors.email = 'Please enter a valid email address.'
    }
    if (password.length < 8 || password.length > 72) {
      errors.password = 'Password must be between 8 and 72 characters.'
    }
    if (confirmPassword !== password) {
      errors.confirmPassword = 'Passwords do not match.'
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
      const res = await authService.signup({
        full_name: fullName.trim(),
        shop_name: shopName.trim(),
        email: email.trim().toLowerCase(),
        password,
        location: location.trim() || 'Indiranagar, Bengaluru',
        store_type: storeType,
        currency,
      })

      if (!res.token || !res.user) {
        setErrorBanner(res.message || 'Signup succeeded but session token was missing.')
        return
      }

      setSession(res.token, res.user)
      showToast({
        type: 'success',
        title: 'Shop account created',
        message: `Welcome to StockSense, ${res.user.shop_name}!`,
      })
      navigate('/', { replace: true })
    } catch (err) {
      const apiErr = normalizeApiError(err, 'Unable to create account.')
      setErrorBanner(apiErr.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <BoldCard className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Create your shop account</h1>
        <p className="mt-1 text-sm text-[var(--ss-muted)]">
          Set up your store profile to sync across Android and Web.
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

      <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
        <BoldInput
          label="Owner Full Name"
          placeholder="e.g. Rajesh Kumar"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          error={fieldErrors.fullName}
          leftIcon={<User className="h-4 w-4" />}
        />

        <BoldInput
          label="Shop Name"
          placeholder="e.g. Sri Lakshmi Supermart"
          value={shopName}
          onChange={(e) => setShopName(e.target.value)}
          error={fieldErrors.shopName}
          leftIcon={<Store className="h-4 w-4" />}
        />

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

        <div className="grid gap-3.5 sm:grid-cols-2">
          <BoldInput
            label="Location"
            placeholder="City, Area"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            leftIcon={<MapPin className="h-4 w-4" />}
          />

          <BoldSelect
            label="Store Type"
            value={storeType}
            onChange={(e) => setStoreType(e.target.value)}
          >
            {STORE_TYPES.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </BoldSelect>
        </div>

        <BoldInput
          label="Password"
          type={showPassword ? 'text' : 'password'}
          autoComplete="new-password"
          placeholder="Minimum 8 characters"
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

        <BoldInput
          label="Confirm Password"
          type={showPassword ? 'text' : 'password'}
          autoComplete="new-password"
          placeholder="Re-enter password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          error={fieldErrors.confirmPassword}
          leftIcon={<Lock className="h-4 w-4" />}
        />

        <BoldButton type="submit" fullWidth loading={loading}>
          Create shop account
        </BoldButton>
      </form>

      <div className="border-t border-[var(--ss-border)]/15 pt-4 text-center text-sm text-[var(--ss-muted)]">
        Already registered?{' '}
        <Link to="/login" className="font-bold text-[var(--ss-blue)] hover:underline">
          Sign in
        </Link>
      </div>
    </BoldCard>
  )
}

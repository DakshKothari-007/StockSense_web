import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AlertCircle, ArrowLeft, CheckCircle2, Eye, EyeOff, Lock, Mail } from 'lucide-react'
import { BoldButton, BoldCard, BoldInput, useToast } from '../../components'
import { authService } from '../../services'
import { normalizeApiError } from '../../utils/apiError'

export function ForgotPasswordPage() {
  const navigate = useNavigate()
  const { showToast } = useToast()

  const [step, setStep] = useState<'verify_email' | 'reset_password'>('verify_email')
  const [email, setEmail] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [errorBanner, setErrorBanner] = useState<string | null>(null)

  const handleVerifyEmail = async (e: FormEvent) => {
    e.preventDefault()
    setErrorBanner(null)
    const trimmed = email.trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setErrorBanner('Please enter a valid email address.')
      return
    }

    setLoading(true)
    try {
      await authService.forgotPassword(trimmed)
      setEmail(trimmed)
      setStep('reset_password')
    } catch (err) {
      const apiErr = normalizeApiError(err, 'Could not verify email address.')
      if (apiErr.status === 429) {
        setErrorBanner('Too many attempts, try again later')
      } else if (apiErr.status === 404) {
        setErrorBanner('Unable to verify email. Please check the address and try again.')
      } else {
        setErrorBanner(apiErr.message)
      }
    } finally {
      setLoading(false)
    }
  }

  const handleResetPassword = async (e: FormEvent) => {
    e.preventDefault()
    setErrorBanner(null)

    if (newPassword.length < 8) {
      setErrorBanner('Password must be at least 8 characters long.')
      return
    }
    if (newPassword !== confirmPassword) {
      setErrorBanner('Passwords do not match.')
      return
    }

    setLoading(true)
    try {
      await authService.resetPassword({
        email,
        new_password: newPassword,
        confirm_password: confirmPassword,
      })
      showToast({
        type: 'success',
        title: 'Password updated',
        message: 'Sign in with your new password.',
      })
      navigate('/login', { replace: true })
    } catch (err) {
      const apiErr = normalizeApiError(err, 'Failed to reset password.')
      if (apiErr.status === 429) {
        setErrorBanner('Too many attempts, try again later')
      } else if (apiErr.status === 404) {
        setErrorBanner('Unable to reset password. Please check your details and try again.')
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
        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--ss-muted)] hover:text-[var(--ss-ink)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Sign in
        </Link>
        <h1 className="mt-3 text-2xl font-bold tracking-tight">Reset password</h1>
        <p className="mt-1 text-sm text-[var(--ss-muted)]">
          {step === 'verify_email'
            ? 'Enter your registered shop owner email to verify your account.'
            : `Set a new password for ${email}.`}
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

      {step === 'verify_email' ? (
        <form onSubmit={handleVerifyEmail} className="space-y-4" noValidate>
          <BoldInput
            label="Registered Email"
            type="email"
            placeholder="owner@yourshop.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            leftIcon={<Mail className="h-4 w-4" />}
          />
          <BoldButton type="submit" fullWidth loading={loading}>
            Verify email
          </BoldButton>
        </form>
      ) : (
        <form onSubmit={handleResetPassword} className="space-y-4" noValidate>
          <div className="flex items-center gap-2 rounded-xl border-2 border-[var(--ss-border)] bg-[#C9B8FF]/50 px-3 py-2 text-xs font-bold text-[#0B1230]">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>Account verified: {email}</span>
          </div>

          <BoldInput
            label="New Password"
            type={showPassword ? 'text' : 'password'}
            placeholder="Minimum 8 characters"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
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
            label="Confirm New Password"
            type={showPassword ? 'text' : 'password'}
            placeholder="Re-enter new password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            leftIcon={<Lock className="h-4 w-4" />}
          />

          <BoldButton type="submit" fullWidth loading={loading}>
            Update password
          </BoldButton>
        </form>
      )}
    </BoldCard>
  )
}

import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Edit, Eye, EyeOff, KeyRound, LogOut, Settings, Sparkles, Store, Trash2, User } from 'lucide-react'
import { BoldButton, BoldCard, BoldDialog, BoldInput, BoldSelect, StatusBadge, useToast } from '../../components'
import { LocationFieldWithPicker } from '../../components/LocationFieldWithPicker'
import { authService } from '../../services'
import { useAuth } from '../../store/AuthContext'
import { normalizeApiError } from '../../utils/apiError'
import { buildAvatarUrl } from '../../utils/avatarUrl'

const STORE_TYPES = [
  'Neighbourhood supermarket',
  'Medium supermarket',
  'Grocery / Kirana store',
  'Other',
]

export function ProfilePage() {
  const navigate = useNavigate()
  const { user, refreshProfile, logout } = useAuth()
  const { showToast } = useToast()

  const avatarUrl = buildAvatarUrl(user?.avatar)

  const [editShopOpen, setEditShopOpen] = useState(false)
  const [editUserOpen, setEditUserOpen] = useState(false)
  const [passwordOpen, setPasswordOpen] = useState(false)
  const [saving, setSaving] = useState(false)

  const [shopName, setShopName] = useState(user?.shop_name || '')
  const [location, setLocation] = useState(user?.location || '')
  const [storeType, setStoreType] = useState(user?.store_type || STORE_TYPES[0])
  const [gstin, setGstin] = useState(user?.gstin || '')

  const [fullName, setFullName] = useState(user?.full_name || '')
  const [email, setEmail] = useState(user?.email || '')

  const [passwordEmail, setPasswordEmail] = useState(user?.email || '')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [passwordError, setPasswordError] = useState<string | null>(null)

  const handleSaveShop = async (e: FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      await authService.updateShop({
        shop_name: shopName.trim(),
        location: location.trim(),
        store_type: storeType,
        gstin: gstin.trim() || null,
      })
      await refreshProfile()
      setEditShopOpen(false)
      showToast({ type: 'success', title: 'Shop details updated' })
    } catch (err) {
      showToast({ type: 'error', title: 'Update failed', message: normalizeApiError(err).message })
    } finally {
      setSaving(false)
    }
  }

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      await authService.updateProfile({
        full_name: fullName.trim(),
        new_email: email.trim().toLowerCase(),
      })
      await refreshProfile()
      setEditUserOpen(false)
      showToast({ type: 'success', title: 'Owner profile updated' })
    } catch (err) {
      showToast({ type: 'error', title: 'Update failed', message: normalizeApiError(err).message })
    } finally {
      setSaving(false)
    }
  }

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault()
    if (saving) return
    setPasswordError(null)

    const trimmedEmail = passwordEmail.trim().toLowerCase()
    const accountEmail = (user?.email || '').trim().toLowerCase()

    if (!trimmedEmail || !newPassword || !confirmPassword) {
      setPasswordError('Please fill in all fields.')
      return
    }
    if (accountEmail && trimmedEmail !== accountEmail) {
      setPasswordError('This email does not match your account.')
      return
    }
    if (newPassword.length < 8) {
      setPasswordError('Password must be at least 8 characters.')
      return
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('Passwords do not match.')
      return
    }

    setSaving(true)
    try {
      await authService.resetPassword({
        email: trimmedEmail,
        new_password: newPassword,
        confirm_password: confirmPassword,
      })
      setPasswordOpen(false)
      setNewPassword('')
      setConfirmPassword('')
      showToast({ type: 'success', title: 'Password updated' })
      logout()
      navigate('/login', { replace: true })
    } catch (err) {
      const apiErr = normalizeApiError(err, 'Unable to update password. Please try again.')
      if (apiErr.status === 429) {
        setPasswordError('Too many attempts, try again later')
      } else if (apiErr.status === 404) {
        setPasswordError('Unable to update password. Please check your details and try again.')
      } else {
        setPasswordError(apiErr.message)
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <BoldCard className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-4">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 border-[var(--ss-border)] bg-[#C9B8FF] text-[#0B1230]">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={user?.full_name || 'Avatar'}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover"
              />
            ) : (
              <User className="h-7 w-7" />
            )}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-bold">{user?.full_name || 'Shop Owner'}</h2>
              <StatusBadge label={user?.role || 'Owner'} tone="info" />
            </div>
            <p className="text-xs text-[var(--ss-muted)]">{user?.email}</p>
            <p className="text-xs font-semibold text-[var(--ss-muted)]">
              {[user?.plan || 'StockSense Starter', user?.store_id || user?.store_type]
                .filter(Boolean)
                .join(' · ')}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <BoldButton
            size="sm"
            variant="secondary"
            leftIcon={<Edit className="h-3.5 w-3.5" />}
            onClick={() => {
              setFullName(user?.full_name || '')
              setEmail(user?.email || '')
              setEditUserOpen(true)
            }}
          >
            Edit
          </BoldButton>
          <BoldButton
            size="sm"
            variant="secondary"
            leftIcon={<Sparkles className="h-4 w-4" />}
            onClick={() => navigate('/profile/avatar')}
          >
            Customize Avatar
          </BoldButton>
        </div>
      </BoldCard>

      <div className="grid items-stretch gap-6 md:grid-cols-2">
        <BoldCard className="flex h-full flex-col justify-between space-y-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold">
                <Store className="h-4 w-4 text-[var(--ss-blue)]" />
                <span>Store Information</span>
              </div>
              <BoldButton
                size="sm"
                variant="secondary"
                leftIcon={<Edit className="h-3.5 w-3.5" />}
                onClick={() => {
                  setShopName(user?.shop_name || '')
                  setLocation(user?.location || '')
                  setStoreType(user?.store_type || STORE_TYPES[0])
                  setGstin(user?.gstin || '')
                  setEditShopOpen(true)
                }}
              >
                Edit
              </BoldButton>
            </div>
            <div className="space-y-2.5 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-[var(--ss-muted)]">Shop Name</span>
                <span className="text-right font-bold">{user?.shop_name || '—'}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--ss-muted)]">Location</span>
                {user?.location ? (
                  <span className="text-right font-bold">{user.location}</span>
                ) : (
                  <div className="flex items-center gap-2">
                    <span className="text-[var(--ss-muted)]">Not set</span>
                    <button
                      type="button"
                      onClick={() => {
                        setShopName(user?.shop_name || '')
                        setLocation('')
                        setStoreType(user?.store_type || STORE_TYPES[0])
                        setGstin(user?.gstin || '')
                        setEditShopOpen(true)
                      }}
                      className="cursor-pointer font-bold text-[var(--ss-blue)] hover:underline"
                    >
                      Add location
                    </button>
                  </div>
                )}
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[var(--ss-muted)]">Store Type</span>
                <span className="text-right font-bold">{user?.store_type || '—'}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[var(--ss-muted)]">GSTIN</span>
                <span className="text-right font-mono font-bold">{user?.gstin || 'Not set'}</span>
              </div>
            </div>
          </div>
        </BoldCard>

        <BoldCard className="flex h-full flex-col justify-between space-y-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold">
                <User className="h-4 w-4 text-[var(--ss-blue)]" />
                <span>Account & Security</span>
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <BoldButton
                size="sm"
                variant="secondary"
                className="flex-1 whitespace-nowrap"
                leftIcon={<KeyRound className="h-4 w-4 shrink-0" />}
                onClick={() => {
                  setPasswordEmail(user?.email || '')
                  setNewPassword('')
                  setConfirmPassword('')
                  setPasswordError(null)
                  setPasswordOpen(true)
                }}
              >
                Change Password
              </BoldButton>
              <BoldButton
                size="sm"
                variant="secondary"
                className="flex-1 whitespace-nowrap"
                leftIcon={<Settings className="h-4 w-4 shrink-0" />}
                onClick={() => navigate('/settings')}
              >
                Settings
              </BoldButton>
              <BoldButton
                size="sm"
                variant="secondary"
                className="flex-1 whitespace-nowrap"
                leftIcon={<LogOut className="h-4 w-4 shrink-0" />}
                onClick={() => {
                  logout()
                  navigate('/login', { replace: true })
                }}
              >
                Sign Out
              </BoldButton>
            </div>
          </div>

          <div className="border-t border-[var(--ss-border)]/15 pt-3">
            <BoldButton
              size="sm"
              variant="danger"
              className="w-full sm:w-auto"
              leftIcon={<Trash2 className="h-4 w-4" />}
              onClick={() => navigate('/delete-account')}
            >
              Delete Account
            </BoldButton>
          </div>
        </BoldCard>
      </div>

      {/* Edit Shop Dialog */}
      <BoldDialog open={editShopOpen} onClose={() => setEditShopOpen(false)} title="Edit Store Details">
        <form onSubmit={handleSaveShop} className="space-y-3.5">
          <BoldInput label="Shop Name" value={shopName} onChange={(e) => setShopName(e.target.value)} required />
          <LocationFieldWithPicker value={location} onChange={setLocation} />
          <BoldSelect label="Store Type" value={storeType} onChange={(e) => setStoreType(e.target.value)}>
            {STORE_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </BoldSelect>
          <BoldInput
            label="GSTIN (Optional)"
            placeholder="15-character GSTIN"
            value={gstin}
            onChange={(e) => setGstin(e.target.value.toUpperCase())}
          />
          <div className="flex justify-end gap-2 pt-2">
            <BoldButton variant="secondary" size="sm" onClick={() => setEditShopOpen(false)}>
              Cancel
            </BoldButton>
            <BoldButton type="submit" size="sm" loading={saving}>
              Save
            </BoldButton>
          </div>
        </form>
      </BoldDialog>

      {/* Edit Profile Dialog */}
      <BoldDialog open={editUserOpen} onClose={() => setEditUserOpen(false)} title="Edit Owner Info">
        <form onSubmit={handleSaveProfile} className="space-y-3.5">
          <BoldInput label="Full Name" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
          <BoldInput label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <div className="flex justify-end gap-2 pt-2">
            <BoldButton variant="secondary" size="sm" onClick={() => setEditUserOpen(false)}>
              Cancel
            </BoldButton>
            <BoldButton type="submit" size="sm" loading={saving}>
              Save
            </BoldButton>
          </div>
        </form>
      </BoldDialog>

      {/* Change Password Dialog */}
      <BoldDialog
        open={passwordOpen}
        onClose={() => {
          if (!saving) setPasswordOpen(false)
        }}
        title="Change Password"
        description="Confirm your account email and set a new password. You will be signed out to log in again."
      >
        <form onSubmit={handleChangePassword} className="space-y-3.5" noValidate>
          {passwordError && (
            <div
              role="alert"
              className="rounded-xl border-2 border-[var(--ss-border)] bg-[#E5484D] px-3.5 py-2 text-xs font-semibold text-white"
            >
              {passwordError}
            </div>
          )}
          <BoldInput
            label="Email address"
            type="email"
            value={passwordEmail}
            onChange={(e) => {
              setPasswordEmail(e.target.value)
              setPasswordError(null)
            }}
            required
          />
          <BoldInput
            label="New password"
            type={showNewPassword ? 'text' : 'password'}
            placeholder="Minimum 8 characters"
            value={newPassword}
            onChange={(e) => {
              setNewPassword(e.target.value)
              setPasswordError(null)
            }}
            rightElement={
              <button
                type="button"
                onClick={() => setShowNewPassword((v) => !v)}
                aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                className="cursor-pointer p-1 text-[var(--ss-muted)] hover:text-[var(--ss-ink)]"
              >
                {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            }
            required
          />
          <BoldInput
            label="Confirm new password"
            type={showConfirmPassword ? 'text' : 'password'}
            placeholder="Re-enter new password"
            value={confirmPassword}
            error={
              confirmPassword.length > 0 && confirmPassword !== newPassword
                ? 'Passwords do not match.'
                : undefined
            }
            onChange={(e) => {
              setConfirmPassword(e.target.value)
              setPasswordError(null)
            }}
            rightElement={
              <button
                type="button"
                onClick={() => setShowConfirmPassword((v) => !v)}
                aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                className="cursor-pointer p-1 text-[var(--ss-muted)] hover:text-[var(--ss-ink)]"
              >
                {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            }
            required
          />
          <div className="flex justify-end gap-2 pt-2">
            <BoldButton
              variant="secondary"
              size="sm"
              disabled={saving}
              onClick={() => setPasswordOpen(false)}
            >
              Cancel
            </BoldButton>
            <BoldButton type="submit" size="sm" loading={saving}>
              Update Password
            </BoldButton>
          </div>
        </form>
      </BoldDialog>
    </div>
  )
}

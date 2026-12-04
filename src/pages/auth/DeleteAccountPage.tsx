import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertTriangle, Lock } from 'lucide-react'
import { BoldButton, BoldCard, BoldInput, useToast } from '../../components'
import { authService } from '../../services'
import { useAuth } from '../../store/AuthContext'
import { normalizeApiError } from '../../utils/apiError'

export function DeleteAccountPage() {
  const navigate = useNavigate()
  const { user, clearLocalSession } = useAuth()
  const { showToast } = useToast()

  const [password, setPassword] = useState('')
  const [confirmText, setConfirmText] = useState('')
  const [loading, setLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const canSubmit = password.length > 0 && confirmText === 'DELETE' && !loading

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!canSubmit) return
    setErrorMessage(null)
    setLoading(true)

    try {
      await authService.deleteAccount({
        current_password: password,
        confirm_text: 'DELETE',
      })
      clearLocalSession()
      showToast({
        type: 'info',
        title: 'Account deleted',
        message: 'Your shop account and data have been permanently removed.',
      })
      navigate('/login', { replace: true })
    } catch (err) {
      setErrorMessage(normalizeApiError(err, 'Failed to delete account.').message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="mx-auto max-w-xl">
      <BoldCard className="space-y-5">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border-2 border-[var(--ss-border)] bg-[#E5484D] text-white">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-xl font-bold tracking-tight">Delete shop account</h2>
            <p className="mt-1 text-sm text-[var(--ss-muted)]">
              This permanently deletes <span className="font-bold text-[var(--ss-ink)]">{user?.shop_name || 'your shop'}</span>, all products, sales bills, purchase orders, and settings. This action cannot be undone.
            </p>
          </div>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="rounded-xl border-2 border-[var(--ss-border)] bg-[#E5484D] px-3.5 py-2.5 text-xs font-semibold text-white"
          >
            {errorMessage}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <BoldInput
            label="Current Password"
            type="password"
            placeholder="Enter your current password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            leftIcon={<Lock className="h-4 w-4" />}
          />

          <BoldInput
            label='Type "DELETE" to confirm'
            placeholder="DELETE"
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
          />

          <div className="flex flex-wrap justify-end gap-2.5 pt-2">
            <BoldButton variant="secondary" onClick={() => navigate(-1)}>
              Cancel
            </BoldButton>
            <BoldButton type="submit" variant="danger" disabled={!canSubmit} loading={loading}>
              Delete permanently
            </BoldButton>
          </div>
        </form>
      </BoldCard>
    </div>
  )
}

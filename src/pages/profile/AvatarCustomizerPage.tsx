import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, Shuffle, Trash2 } from 'lucide-react'
import { BoldButton, BoldCard, BoldChip, BoldInput, useToast } from '../../components'
import { authService } from '../../services'
import { useAuth } from '../../store/AuthContext'
import { normalizeApiError } from '../../utils/apiError'
import { buildAvatarUrl } from '../../utils/avatarUrl'

const STYLES = ['open-peeps', 'micah', 'personas'] as const

export function AvatarCustomizerPage() {
  const navigate = useNavigate()
  const { user, refreshProfile } = useAuth()
  const { showToast } = useToast()

  const [style, setStyle] = useState<string>(user?.avatar?.style || 'open-peeps')
  const [seed, setSeed] = useState<string>(user?.avatar?.seed || user?.full_name?.replace(/\s+/g, '') || 'StockSenseOwner')
  const [saving, setSaving] = useState(false)

  const previewUrl = buildAvatarUrl({ style, seed, options: {} })

  const handleSave = async () => {
    setSaving(true)
    try {
      await authService.updateAvatar({ style, seed: seed.trim() || 'Owner', options: {} })
      await refreshProfile()
      showToast({ type: 'success', title: 'Avatar updated' })
      navigate('/profile')
    } catch (err) {
      showToast({ type: 'error', title: 'Save failed', message: normalizeApiError(err).message })
    } finally {
      setSaving(false)
    }
  }

  const handleRemove = async () => {
    setSaving(true)
    try {
      await authService.removeAvatar()
      await refreshProfile()
      showToast({ type: 'info', title: 'Avatar removed' })
      navigate('/profile')
    } catch (err) {
      showToast({ type: 'error', title: 'Remove failed', message: normalizeApiError(err).message })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="mx-auto max-w-xl space-y-5">
      <BoldButton
        size="sm"
        variant="secondary"
        leftIcon={<ArrowLeft className="h-4 w-4" />}
        onClick={() => navigate('/profile')}
      >
        Profile
      </BoldButton>

      <BoldCard className="space-y-5">
        <h2 className="text-xl font-bold tracking-tight">Customize Avatar</h2>

        <div className="flex justify-center">
          <div className="flex h-32 w-32 items-center justify-center overflow-hidden rounded-3xl border-2 border-[var(--ss-border)] bg-[#C9B8FF] shadow-[4px_4px_0px_var(--ss-shadow)]">
            {previewUrl && (
              <img
                src={previewUrl}
                alt="Avatar preview"
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover"
              />
            )}
          </div>
        </div>

        <div className="space-y-2">
          <div className="text-xs font-bold uppercase tracking-wider">Style</div>
          <div className="flex flex-wrap gap-2">
            {STYLES.map((s) => (
              <BoldChip key={s} label={s} selected={style === s} onClick={() => setStyle(s)} />
            ))}
          </div>
        </div>

        <div className="flex items-end gap-2">
          <div className="flex-1">
            <BoldInput
              label="Avatar Seed"
              value={seed}
              onChange={(e) => setSeed(e.target.value.replace(/[^A-Za-z0-9_-]/g, ''))}
            />
          </div>
          <BoldButton
            variant="secondary"
            leftIcon={<Shuffle className="h-4 w-4" />}
            onClick={() => setSeed(`Owner_${Math.random().toString(36).substring(2, 7)}`)}
          >
            Random
          </BoldButton>
        </div>

        <div className="flex justify-between pt-2">
          <BoldButton variant="danger" size="sm" leftIcon={<Trash2 className="h-4 w-4" />} onClick={handleRemove}>
            Remove
          </BoldButton>
          <BoldButton loading={saving} onClick={handleSave}>
            Save Avatar
          </BoldButton>
        </div>
      </BoldCard>
    </div>
  )
}

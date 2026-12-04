import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, Shuffle, Trash2 } from 'lucide-react'
import { BoldButton, BoldCard, BoldChip, BoldSelect, useToast } from '../../components'
import { authService } from '../../services'
import { useAuth } from '../../store/AuthContext'
import { normalizeApiError } from '../../utils/apiError'
import { buildAvatarUrl } from '../../utils/avatarUrl'

type AvatarStyleId = 'open-peeps' | 'micah' | 'personas'

const STYLES: { id: AvatarStyleId; label: string }[] = [
  { id: 'open-peeps', label: 'Open Peeps' },
  { id: 'micah', label: 'Micah' },
  { id: 'personas', label: 'Personas' },
]

const BACKGROUND_COLORS = [
  'fff4dc', 'dce6ff', '9db8ff', 'ffc93c', 'ffd6a5', 'ffb8d0',
  'c9b8ff', 'b6e3f4', 'c0aede', 'd1d4f9', 'ffd5dc', 'ffdfbf',
  'ffffff', 'transparent',
]

const BASE_SEEDS_BY_STYLE: Record<AvatarStyleId, string[]> = {
  'open-peeps': [
    'op_m4x9k2a1', 'op_p7r3w8b2', 'op_c5t1n6d3', 'op_h8v4z9e4',
    'op_k2j7y3f5', 'op_q6l5m1g6', 'op_w9n8p4h7', 'op_z3b2x7j8',
    'op_f4d6r2k9', 'op_g8s1v5m0', 'op_t2c9h4n1', 'op_x5y3q8p2',
  ],
  micah: [
    'mc_r8k3v2n1', 'mc_w4t9p6m2', 'mc_d7x2l5q3', 'mc_b1z8c4f4',
    'mc_h6y5g9j5', 'mc_n3m1w7k6', 'mc_s9p4r2t7', 'mc_j2f6d8v8',
    'mc_l5c3x1y9', 'mc_q7h9b4n0', 'mc_v4g2k8p1', 'mc_a8w6t3z2',
  ],
  personas: [
    'ps_t6n2r9w1', 'ps_y3v8k4m2', 'ps_p5h1z7c3', 'ps_x9d4b2q4',
    'ps_g1w7j6l5', 'ps_c8f3n5v6', 'ps_k4m9t2p7', 'ps_b2q6x8h8',
    'ps_z7l1y4r9', 'ps_n5p8d3w0', 'ps_m3r6v9k1', 'ps_f9c2g7t2',
  ],
}

const STYLE_OPTIONS: Record<
  AvatarStyleId,
  {
    skinKey: string
    skinColors: string[]
    hairKey: string
    hairVariants: string[]
    hairColorKey: string
    hairColors: string[]
    expressionKey: string
    expressions: string[]
    eyesKey?: string
    eyes?: string[]
    eyebrowsKey?: string
    eyebrows?: string[]
    glassesKey?: string
    glassesProbKey?: string
    glasses?: string[]
    clothingColorKey: string
    clothingColors: string[]
  }
> = {
  'open-peeps': {
    skinKey: 'skinColor',
    skinColors: ['ffdbb4', 'edb98a', 'd08b5b', 'ae5d29', '694d3d'],
    hairKey: 'headVariant',
    hairVariants: [
      'short1', 'short2', 'short3', 'short4', 'short5', 'medium1', 'medium2', 'medium3',
      'long', 'longCurly', 'longBangs', 'bangs', 'bun', 'buns', 'afro', 'hijab', 'turban', 'pomp',
    ],
    hairColorKey: 'headContrastColor',
    hairColors: ['2c1b18', '4a312c', '724133', 'a55728', 'b58143', 'd6b370', 'ecdcbf', 'e8e1e1'],
    expressionKey: 'expressionVariant',
    expressions: ['smile', 'smileBig', 'smileLOL', 'calm', 'cute', 'cheeky', 'lovingGrin1', 'eatingHappy', 'awe'],
    glassesKey: 'accessoriesVariant',
    glassesProbKey: 'accessoriesProbability',
    glasses: ['glasses', 'glasses2', 'glasses3', 'glasses4', 'glasses5', 'sunglasses', 'sunglasses2'],
    clothingColorKey: 'clothingColor',
    clothingColors: ['8fa7df', '78e185', 'ffcf77', 'e279c7', 'e78276', '9ddadb', 'fdea6b'],
  },
  micah: {
    skinKey: 'baseColor',
    skinColors: ['f9c9b6', 'ac6651', '77311d'],
    hairKey: 'hairVariant',
    hairVariants: ['fonze', 'full', 'pixie', 'dannyPhantom', 'dougFunny', 'mrClean', 'mrT', 'turban'],
    hairColorKey: 'hairColor',
    hairColors: ['000000', '77311d', 'ac6651', 'f4d150', '9287ff', 'fc909f', '6bd9e9', 'ffffff'],
    expressionKey: 'mouthVariant',
    expressions: ['smile', 'laughing', 'smirk', 'pucker'],
    eyesKey: 'eyesVariant',
    eyes: ['eyes', 'round', 'smiling', 'eyesShadow', 'smilingShadow'],
    eyebrowsKey: 'eyebrowsVariant',
    eyebrows: ['up', 'eyelashesUp'],
    glassesKey: 'glassesVariant',
    glassesProbKey: 'glassesProbability',
    glasses: ['round', 'square'],
    clothingColorKey: 'shirtColor',
    clothingColors: ['000000', '9287ff', '6bd9e9', 'f4d150', 'fc909f', 'e0ddff', 'ffffff'],
  },
  personas: {
    skinKey: 'skinColor',
    skinColors: ['eeb4a4', 'e7a391', 'e5a07e', 'd78774', 'b16a5b', '92594b', '623d36'],
    hairKey: 'hairVariant',
    hairVariants: [
      'bobBangs', 'bobCut', 'curly', 'curlyBun', 'long', 'extraLong', 'fade',
      'shortCombover', 'buzzcut', 'beanie', 'cap', 'pigtails', 'straightBun', 'bald',
    ],
    hairColorKey: 'hairColor',
    hairColors: ['362c47', '6c4545', 'f29c65', 'f27d65', 'e16381', 'e15c66', 'dee1f5'],
    expressionKey: 'mouthVariant',
    expressions: ['smile', 'bigSmile', 'lips', 'smirk'],
    eyesKey: 'eyesVariant',
    eyes: ['happy', 'open', 'glasses', 'sunglasses', 'wink'],
    clothingColorKey: 'clothingColor',
    clothingColors: ['456dff', '6dbb58', 'f55d81', '7555ca', 'e24553', '54d7c7', 'f3b63a'],
  },
}

function toStringOptions(raw?: Record<string, string | number | boolean> | null): Record<string, string> {
  if (!raw) return {}
  const out: Record<string, string> = {}
  for (const [k, v] of Object.entries(raw)) {
    out[k] = String(v)
  }
  return out
}

export function AvatarCustomizerPage() {
  const navigate = useNavigate()
  const { user, refreshProfile } = useAuth()
  const { showToast } = useToast()

  const initialStyle: AvatarStyleId =
    user?.avatar?.style === 'open-peeps' || user?.avatar?.style === 'micah' || user?.avatar?.style === 'personas'
      ? user.avatar.style
      : 'open-peeps'

  const [style, setStyle] = useState<AvatarStyleId>(initialStyle)
  const [seed, setSeed] = useState<string>(user?.avatar?.seed || BASE_SEEDS_BY_STYLE[initialStyle][0])
  const [options, setOptions] = useState<Record<string, string>>(() => toStringOptions(user?.avatar?.options))
  const [saving, setSaving] = useState(false)

  const cfg = STYLE_OPTIONS[style]
  const previewUrl = buildAvatarUrl({ style, seed, options })

  const handleStyleChange = (nextStyle: AvatarStyleId) => {
    setStyle(nextStyle)
    setSeed(BASE_SEEDS_BY_STYLE[nextStyle][0])
    setOptions((prev): Record<string, string> =>
      prev.backgroundColor ? { backgroundColor: prev.backgroundColor } : {}
    )
  }

  const updateOption = (key: string, value: string) => {
    setOptions((prev) => {
      const next = { ...prev }
      if (!value) {
        delete next[key]
      } else {
        next[key] = value
      }
      return next
    })
  }

  const handleGlassesChange = (value: string) => {
    if (!cfg.glassesKey || !cfg.glassesProbKey) return
    setOptions((prev) => {
      const next = { ...prev }
      if (!value) {
        delete next[cfg.glassesKey!]
        next[cfg.glassesProbKey!] = '0'
      } else {
        next[cfg.glassesKey!] = value
        next[cfg.glassesProbKey!] = '100'
      }
      return next
    })
  }

  const handleSurprise = () => {
    const seeds = BASE_SEEDS_BY_STYLE[style]
    const randomSeed = seeds[Math.floor(Math.random() * seeds.length)]
    setSeed(randomSeed)
  }

  const handleSave = async () => {
    setSaving(true)
    try {
      await authService.updateAvatar({ style, seed: seed.trim() || BASE_SEEDS_BY_STYLE[style][0], options })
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
    <div className="mx-auto max-w-2xl space-y-5">
      <BoldButton
        size="sm"
        variant="secondary"
        leftIcon={<ArrowLeft className="h-4 w-4" />}
        onClick={() => navigate('/profile')}
      >
        Profile
      </BoldButton>

      <BoldCard className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-bold tracking-tight">Customize Avatar</h2>
          <BoldButton size="sm" variant="secondary" leftIcon={<Shuffle className="h-4 w-4" />} onClick={handleSurprise}>
            Surprise
          </BoldButton>
        </div>

        <div className="flex justify-center">
          <div className="flex h-32 w-32 items-center justify-center overflow-hidden rounded-3xl border-2 border-[var(--ss-border)] bg-[#C9B8FF] shadow-[4px_4px_0px_var(--ss-shadow)]">
            {previewUrl && (
              <img
                src={previewUrl}
                alt="Avatar preview"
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
              <BoldChip key={s.id} label={s.label} selected={style === s.id} onClick={() => handleStyleChange(s.id)} />
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <div className="text-xs font-bold uppercase tracking-wider">Base Avatar</div>
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
            {BASE_SEEDS_BY_STYLE[style].map((presetSeed) => {
              const thumbUrl = buildAvatarUrl({ style, seed: presetSeed, options: {} })
              const selected = seed === presetSeed
              return (
                <button
                  key={presetSeed}
                  type="button"
                  onClick={() => setSeed(presetSeed)}
                  className={`flex aspect-square cursor-pointer items-center justify-center overflow-hidden rounded-2xl border-2 transition-all ${
                    selected
                      ? 'border-[var(--ss-blue)] bg-[var(--ss-pale-blue)] ring-2 ring-[var(--ss-blue)]'
                      : 'border-[var(--ss-border)] bg-[var(--ss-raised)] hover:brightness-95'
                  }`}
                >
                  {thumbUrl && (
                    <img src={thumbUrl} alt={presetSeed} loading="lazy" className="h-full w-full object-cover" />
                  )}
                </button>
              )
            })}
          </div>
        </div>

        <div className="space-y-2">
          <div className="text-xs font-bold uppercase tracking-wider">Background Color</div>
          <div className="flex flex-wrap gap-2">
            {BACKGROUND_COLORS.map((hex) => {
              const selected = (options.backgroundColor || '') === hex
              return (
                <button
                  key={hex}
                  type="button"
                  title={hex}
                  onClick={() => updateOption('backgroundColor', hex)}
                  style={{ backgroundColor: hex === 'transparent' ? 'transparent' : `#${hex}` }}
                  className={`h-8 w-8 cursor-pointer rounded-full border-2 ${
                    selected ? 'border-[var(--ss-blue)] ring-2 ring-[var(--ss-blue)]' : 'border-[var(--ss-border)]'
                  }`}
                >
                  {hex === 'transparent' && <span className="text-[10px] font-bold">×</span>}
                </button>
              )
            })}
          </div>
        </div>

        <div className="space-y-2">
          <div className="text-xs font-bold uppercase tracking-wider">Skin Tone</div>
          <div className="flex flex-wrap gap-2">
            {cfg.skinColors.map((hex) => {
              const selected = (options[cfg.skinKey] || '') === hex
              return (
                <button
                  key={hex}
                  type="button"
                  title={hex}
                  onClick={() => updateOption(cfg.skinKey, hex)}
                  style={{ backgroundColor: `#${hex}` }}
                  className={`h-8 w-8 cursor-pointer rounded-full border-2 ${
                    selected ? 'border-[var(--ss-blue)] ring-2 ring-[var(--ss-blue)]' : 'border-[var(--ss-border)]'
                  }`}
                />
              )
            })}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <BoldSelect
            label="Hair / Head"
            value={options[cfg.hairKey] || ''}
            onChange={(e) => updateOption(cfg.hairKey, e.target.value)}
          >
            <option value="">Default</option>
            {cfg.hairVariants.map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </BoldSelect>

          <BoldSelect
            label={style === 'open-peeps' ? 'Expression' : 'Mouth'}
            value={options[cfg.expressionKey] || ''}
            onChange={(e) => updateOption(cfg.expressionKey, e.target.value)}
          >
            <option value="">Default</option>
            {cfg.expressions.map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </BoldSelect>

          {cfg.eyesKey && cfg.eyes && (
            <BoldSelect
              label="Eyes"
              value={options[cfg.eyesKey] || ''}
              onChange={(e) => updateOption(cfg.eyesKey!, e.target.value)}
            >
              <option value="">Default</option>
              {cfg.eyes.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </BoldSelect>
          )}

          {cfg.eyebrowsKey && cfg.eyebrows && (
            <BoldSelect
              label="Eyebrows"
              value={options[cfg.eyebrowsKey] || ''}
              onChange={(e) => updateOption(cfg.eyebrowsKey!, e.target.value)}
            >
              <option value="">Default</option>
              {cfg.eyebrows.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </BoldSelect>
          )}

          {cfg.glassesKey && cfg.glasses && (
            <BoldSelect
              label="Glasses"
              value={options[cfg.glassesProbKey || ''] === '0' ? '' : options[cfg.glassesKey] || ''}
              onChange={(e) => handleGlassesChange(e.target.value)}
            >
              <option value="">None</option>
              {cfg.glasses.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </BoldSelect>
          )}
        </div>

        <div className="space-y-2">
          <div className="text-xs font-bold uppercase tracking-wider">Hair Color</div>
          <div className="flex flex-wrap gap-2">
            {cfg.hairColors.map((hex) => {
              const selected = (options[cfg.hairColorKey] || '') === hex
              return (
                <button
                  key={hex}
                  type="button"
                  title={hex}
                  onClick={() => updateOption(cfg.hairColorKey, hex)}
                  style={{ backgroundColor: `#${hex}` }}
                  className={`h-7 w-7 cursor-pointer rounded-full border-2 ${
                    selected ? 'border-[var(--ss-blue)] ring-2 ring-[var(--ss-blue)]' : 'border-[var(--ss-border)]'
                  }`}
                />
              )
            })}
          </div>
        </div>

        <div className="space-y-2">
          <div className="text-xs font-bold uppercase tracking-wider">Clothing Color</div>
          <div className="flex flex-wrap gap-2">
            {cfg.clothingColors.map((hex) => {
              const selected = (options[cfg.clothingColorKey] || '') === hex
              return (
                <button
                  key={hex}
                  type="button"
                  title={hex}
                  onClick={() => updateOption(cfg.clothingColorKey, hex)}
                  style={{ backgroundColor: `#${hex}` }}
                  className={`h-7 w-7 cursor-pointer rounded-full border-2 ${
                    selected ? 'border-[var(--ss-blue)] ring-2 ring-[var(--ss-blue)]' : 'border-[var(--ss-border)]'
                  }`}
                />
              )
            })}
          </div>
        </div>

        <div className="flex flex-wrap gap-2 pt-2">
          <BoldButton loading={saving} onClick={handleSave}>
            Save Avatar
          </BoldButton>
          <BoldButton variant="danger" disabled={saving} leftIcon={<Trash2 className="h-4 w-4" />} onClick={handleRemove}>
            Remove Avatar
          </BoldButton>
        </div>
      </BoldCard>
    </div>
  )
}

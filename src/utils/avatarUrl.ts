import { ENV } from './env'

export interface AvatarCode {
  style?: string | null
  seed?: string | null
  options?: Record<string, string | number | boolean> | null
}

/**
 * Deterministic DiceBear 10.x SVG URL builder matching Android AvatarUrlBuilder.kt.
 * Enforces facialHairProbability=0 (and maskProbability=0 for open-peeps).
 */
export function buildAvatarUrl(
  avatar: AvatarCode | null | undefined,
  baseUrl: string = ENV.DICEBEAR_BASE_URL
): string | null {
  if (!avatar?.style || !avatar?.seed) return null
  const trimmedBase = baseUrl.trim().replace(/\/+$/, '')
  if (!trimmedBase) return null

  const params = new URLSearchParams()
  params.set('seed', avatar.seed)

  const sortedEntries = Object.entries(avatar.options ?? {}).sort(([a], [b]) => a.localeCompare(b))
  for (const [key, value] of sortedEntries) {
    params.set(key, String(value))
  }

  params.set('facialHairProbability', '0')
  if (avatar.style === 'open-peeps') {
    params.set('maskProbability', '0')
  }

  return `${trimmedBase}/${encodeURIComponent(avatar.style)}/svg?${params.toString()}`
}

/**
 * Resolves a backend-relative or absolute image URL safely.
 */
export function resolveImageUrl(pathOrUrl: string | null | undefined): string | null {
  if (!pathOrUrl) return null
  const trimmed = pathOrUrl.trim()
  if (!trimmed) return null
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith('data:') || trimmed.startsWith('blob:')) {
    return trimmed
  }
  return `${ENV.BACKEND_URL}/${trimmed.replace(/^\/+/, '')}`
}

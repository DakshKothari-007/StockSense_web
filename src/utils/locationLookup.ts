let activeLookupPromise: Promise<string> | null = null

interface NominatimAddress {
  neighbourhood?: string
  suburb?: string
  quarter?: string
  city_district?: string
  locality?: string
  village?: string
  town?: string
  city?: string
  state_district?: string
  county?: string
  state?: string
}

function formatAreaAndCity(addr: NominatimAddress | undefined): string {
  if (!addr) return ''
  const area = (
    addr.neighbourhood ||
    addr.suburb ||
    addr.quarter ||
    addr.locality ||
    addr.city_district ||
    addr.village ||
    ''
  ).trim()
  const city = (
    addr.city ||
    addr.town ||
    addr.state_district ||
    addr.county ||
    addr.state ||
    ''
  ).trim()

  if (area && city && area.toLowerCase() !== city.toLowerCase()) {
    return `${area}, ${city}`
  }
  return area || city
}

/**
 * Requests one approximate browser position and reverse-geocodes it via OpenStreetMap Nominatim.
 * Coordinates are rounded to 3 decimal places (~110m) before sending and never stored or logged.
 */
export function detectAreaAndCityFromBrowser(): Promise<string> {
  if (activeLookupPromise) return activeLookupPromise

  activeLookupPromise = (async () => {
    if (typeof window === 'undefined' || !('geolocation' in navigator)) {
      throw new Error('Location is not supported on this device. Please type your area and city.')
    }

    const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(resolve, reject, {
        enableHighAccuracy: false,
        timeout: 10000,
        maximumAge: 60000,
      })
    }).catch((err: GeolocationPositionError) => {
      if (err?.code === 1) {
        throw new Error('Location permission was denied. You can type your area and city manually.')
      }
      if (err?.code === 3) {
        throw new Error('Location request timed out. Please type your area and city manually.')
      }
      throw new Error('Could not get your location right now. Please type your area and city manually.')
    })

    const lat = Number(pos.coords.latitude.toFixed(3))
    const lon = Number(pos.coords.longitude.toFixed(3))

    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
      lat
    )}&lon=${encodeURIComponent(lon)}&zoom=14&addressdetails=1`

    const response = await fetch(url, {
      headers: {
        Accept: 'application/json',
        'Accept-Language': 'en',
      },
    })

    if (!response.ok) {
      throw new Error('Could not look up area and city. Please type it manually.')
    }

    const data = (await response.json()) as { address?: NominatimAddress }
    const formatted = formatAreaAndCity(data.address)
    if (!formatted) {
      throw new Error('Could not determine area and city. Please type it manually.')
    }
    return formatted
  })().finally(() => {
    activeLookupPromise = null
  })

  return activeLookupPromise
}

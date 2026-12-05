import { useState } from 'react'
import { LocateFixed, MapPin } from 'lucide-react'
import { BoldButton, BoldDialog, BoldInput } from './index'
import { detectAreaAndCityFromBrowser } from '../utils/locationLookup'

interface LocationFieldWithPickerProps {
  value: string
  onChange: (next: string) => void
  label?: string
  placeholder?: string
}

export function LocationFieldWithPicker({
  value,
  onChange,
  label = 'Location (Optional)',
  placeholder = 'Area, City',
}: LocationFieldWithPickerProps) {
  const [explainOpen, setExplainOpen] = useState(false)
  const [detecting, setDetecting] = useState(false)
  const [statusError, setStatusError] = useState<string | null>(null)
  const [usedNominatim, setUsedNominatim] = useState(false)

  const handleAllow = async () => {
    setExplainOpen(false)
    setStatusError(null)
    setDetecting(true)
    try {
      const areaCity = await detectAreaAndCityFromBrowser()
      onChange(areaCity)
      setUsedNominatim(true)
    } catch (err) {
      setStatusError(
        err instanceof Error
          ? err.message
          : 'Could not detect location. Please type your area and city manually.'
      )
    } finally {
      setDetecting(false)
    }
  }

  return (
    <div className="space-y-2">
      <BoldInput
        label={label}
        placeholder={placeholder}
        value={value}
        onChange={(e) => {
          onChange(e.target.value)
          setStatusError(null)
        }}
        leftIcon={<MapPin className="h-4 w-4" />}
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <BoldButton
          type="button"
          size="sm"
          variant="secondary"
          loading={detecting}
          leftIcon={<LocateFixed className="h-3.5 w-3.5" />}
          onClick={() => {
            setStatusError(null)
            setExplainOpen(true)
          }}
        >
          {detecting ? 'Getting location...' : 'Use my current location'}
        </BoldButton>
        {usedNominatim && (
          <span className="text-[11px] text-[var(--ss-muted)]">
            (c) OpenStreetMap contributors
          </span>
        )}
      </div>

      {statusError && (
        <p className="text-xs font-medium text-[#E5484D]">{statusError}</p>
      )}

      <BoldDialog
        open={explainOpen}
        onClose={() => setExplainOpen(false)}
        title="Use approximate location?"
        description="StockSense will ask your device for your approximate location once, to fill in your area and city. Your coordinates are not saved."
        footer={
          <>
            <BoldButton
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => setExplainOpen(false)}
            >
              Type manually
            </BoldButton>
            <BoldButton type="button" size="sm" onClick={() => void handleAllow()}>
              Allow
            </BoldButton>
          </>
        }
      />
    </div>
  )
}

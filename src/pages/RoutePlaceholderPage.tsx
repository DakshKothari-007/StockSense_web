import { useNavigate } from 'react-router-dom'
import { ArrowLeft, Layers } from 'lucide-react'
import { BoldButton, BoldCard, StatusBadge } from '../components'

interface RoutePlaceholderPageProps {
  title: string
  description: string
  phaseLabel?: string
}

export function RoutePlaceholderPage({
  title,
  description,
  phaseLabel = 'Ready for Feature Phase',
}: RoutePlaceholderPageProps) {
  const navigate = useNavigate()

  return (
    <BoldCard className="mx-auto max-w-2xl space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-[var(--ss-border)] bg-[#DCE6FF] text-[#0B1230]">
            <Layers className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold tracking-tight">{title}</h2>
            <p className="text-xs text-[var(--ss-muted)]">{description}</p>
          </div>
        </div>
        <StatusBadge label={phaseLabel} tone="info" />
      </div>

      <div className="pt-2">
        <BoldButton
          size="sm"
          variant="secondary"
          leftIcon={<ArrowLeft className="h-4 w-4" />}
          onClick={() => navigate(-1)}
        >
          Go Back
        </BoldButton>
      </div>
    </BoldCard>
  )
}

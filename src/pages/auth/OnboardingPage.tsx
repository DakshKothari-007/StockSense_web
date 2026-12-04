import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, BarChart3, Package, Sparkles } from 'lucide-react'
import { BoldButton, BoldCard } from '../../components'

const SLIDES = [
  {
    title: 'Manage Stock Without Guesswork',
    description:
      'Track live product quantities, low-stock thresholds, and bulk CSV/XLSX imports in one unified workspace.',
    icon: Package,
    tone: 'blue' as const,
  },
  {
    title: 'Fast POS Billing & Bundle Offers',
    description:
      'Record bills in seconds with automatic stock deduction, printable receipts, and active bundle discounts.',
    icon: BarChart3,
    tone: 'yellow' as const,
  },
  {
    title: 'AI Insights & Dukaan Mitra',
    description:
      'Get reorder recommendations, slow-moving clearance suggestions, and conversational AI help anytime.',
    icon: Sparkles,
    tone: 'lavender' as const,
  },
]

export function OnboardingPage() {
  const navigate = useNavigate()
  const [step, setStep] = useState(0)

  const current = SLIDES[step]
  const Icon = current.icon
  const isLast = step === SLIDES.length - 1

  return (
    <BoldCard className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex gap-1.5">
          {SLIDES.map((_, i) => (
            <span
              key={i}
              className={`h-2 rounded-full border border-[var(--ss-border)] transition-all ${
                i === step ? 'w-7 bg-[#FFC93C]' : 'w-2.5 bg-[var(--ss-raised)]'
              }`}
            />
          ))}
        </div>
        <button
          type="button"
          onClick={() => navigate('/login')}
          className="cursor-pointer text-xs font-bold text-[var(--ss-muted)] hover:text-[var(--ss-ink)]"
        >
          Skip
        </button>
      </div>

      <BoldCard tone={current.tone} className="flex flex-col items-start gap-4">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-[var(--ss-border)] bg-white text-[#0B1230]">
          <Icon className="h-6 w-6" />
        </div>
        <div>
          <h1 className="text-xl font-bold tracking-tight">{current.title}</h1>
          <p className="mt-1.5 text-sm opacity-85">{current.description}</p>
        </div>
      </BoldCard>

      <div className="flex items-center justify-between gap-3">
        {step > 0 ? (
          <BoldButton variant="secondary" onClick={() => setStep((s) => s - 1)}>
            Back
          </BoldButton>
        ) : (
          <BoldButton variant="secondary" onClick={() => navigate('/signup')}>
            Create account
          </BoldButton>
        )}

        <BoldButton
          rightIcon={<ArrowRight className="h-4 w-4" />}
          onClick={() => {
            if (isLast) {
              navigate('/login')
            } else {
              setStep((s) => s + 1)
            }
          }}
        >
          {isLast ? 'Sign in' : 'Next'}
        </BoldButton>
      </div>
    </BoldCard>
  )
}

import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bug, ChevronDown, ChevronUp, Mail, Sparkles } from 'lucide-react'
import { BoldButton, BoldCard, PageHeader } from '../../components'
import { ENV } from '../../utils/env'

interface FaqItem {
  question: string
  answer: string
}

const FAQ_ITEMS: FaqItem[] = [
  {
    question: 'How do I add a product?',
    answer:
      'Open the Inventory tab and tap Add product. Enter the product name, selling price and units in stock (plus optional SKU, category or icon), then tap Save.',
  },
  {
    question: 'How do I record a sale?',
    answer:
      'Tap Record sale from Home or Sales analytics. Search or tap Add product to add items, adjust quantities, then tap Save sale to deduct stock and create a bill receipt.',
  },
  {
    question: 'How do I import products from a CSV file?',
    answer:
      'Open Import data from Home or Inventory. Upload your CSV or Excel file, review the column mapping and validation checks, then confirm to import your products.',
  },
  {
    question: 'How do I export my products?',
    answer:
      'Go to Settings and tap Export products to CSV in the Inventory section. Enter a file name and confirm to save or share the CSV file.',
  },
  {
    question: 'What do the Reorder, Slow-moving and Bundle insights mean?',
    answer:
      'Reorder highlights low-stock items using your sales velocity and lead, safety and cover days. Slow-moving finds items with low recent sales. Bundle insights show product pairs frequently bought together.',
  },
  {
    question: 'What happens when I tap Accept on a recommendation?',
    answer:
      'Accepting a slow-moving item hides it from Insights for 14 days and offers an Apply suggested price button to review and save in Edit Product. Accepting a product pair creates an active Bundle Offer.',
  },
  {
    question: 'How do bundle offers work at billing?',
    answer:
      'When a bill in Record sale includes at least 1 unit of both products in an active bundle offer, the discount is previewed automatically and applied by the server when you save. You can manage offers in Bundle Offers.',
  },
  {
    question: 'How do I change my avatar?',
    answer:
      'Open Profile or Settings and tap your avatar or Customize avatar. Pick a style and customize features, then tap Save.',
  },
  {
    question: 'How do I reset my password?',
    answer:
      'On the Login screen, tap Forgot password and enter your registered email and new password. If you are already signed in, open Profile and tap Change password.',
  },
  {
    question: 'How do I delete my account and my data?',
    answer:
      'Open Profile and tap Delete account. Enter your current password, type DELETE to confirm, and tap Delete permanently to remove your shop account and all store data.',
  },
  {
    question: 'How does shop location work?',
    answer:
      'Shop location is optional, asked only on request when you tap Use my current location, and only the area and city text is saved.',
  },
]

function detectBrowserName(): string {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : ''
  if (ua.includes('Edg/')) return 'Microsoft Edge'
  if (ua.includes('Chrome/') && !ua.includes('Edg/')) return 'Google Chrome'
  if (ua.includes('Firefox/')) return 'Mozilla Firefox'
  if (ua.includes('Safari/') && !ua.includes('Chrome/')) return 'Safari'
  return 'Web Browser'
}

export function HelpSupportPage() {
  const navigate = useNavigate()
  const [expandedIndex, setExpandedIndex] = useState<number | null>(null)
  const supportEmail = ENV.SUPPORT_EMAIL

  const openMailto = (subject?: string, body?: string) => {
    const params = new URLSearchParams()
    if (subject) params.set('subject', subject)
    if (body) params.set('body', body)
    const query = params.toString()
    window.location.href = `mailto:${encodeURIComponent(supportEmail)}${query ? `?${query}` : ''}`
  }

  const handleReportProblem = () => {
    const body = `Web app version: ${ENV.APP_VERSION}\nBrowser: ${detectBrowserName()}`
    openMailto('StockSense problem report', body)
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        title="Help & Support"
        subtitle="FAQs, AI help and contact options"
        backTo="/settings"
        backLabel="Settings"
      />

      {/* Ask Dukaan Mitra pastel card (always dark ink in both light & dark themes) */}
      <BoldCard tone="lavender" className="space-y-3 text-[#0B1230]">
        <div className="flex items-center gap-2.5 text-[#0B1230]">
          <Sparkles className="h-5 w-5 shrink-0" />
          <h3 className="text-base font-bold text-[#0B1230]">Ask Dukaan Mitra</h3>
        </div>
        <p className="text-xs leading-relaxed text-[#0B1230]/85 sm:text-sm">
          Get instant answers about your stock, sales, reorders and app features.
        </p>
        <BoldButton variant="primary" fullWidth onClick={() => navigate('/ai-chat')}>
          Open chat
        </BoldButton>
      </BoldCard>

      {/* FAQs */}
      <div className="space-y-3">
        <div className="text-xs font-bold uppercase tracking-wider text-[var(--ss-blue)]">
          Frequently Asked Questions
        </div>

        <div className="space-y-2.5">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = expandedIndex === idx
            return (
              <BoldCard key={item.question} className="p-4">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setExpandedIndex(isOpen ? null : idx)}
                  className="flex w-full cursor-pointer items-center justify-between gap-3 text-left"
                >
                  <span className="text-sm font-bold text-[var(--ss-ink)]">{item.question}</span>
                  {isOpen ? (
                    <ChevronUp className="h-4 w-4 shrink-0 text-[var(--ss-ink)]" />
                  ) : (
                    <ChevronDown className="h-4 w-4 shrink-0 text-[var(--ss-ink)]" />
                  )}
                </button>
                {isOpen && (
                  <p className="mt-3 border-t border-[var(--ss-border)]/15 pt-3 text-xs leading-relaxed text-[var(--ss-muted)] sm:text-sm">
                    {item.answer}
                  </p>
                )}
              </BoldCard>
            )
          })}
        </div>
      </div>

      {/* Contact Support (hidden when VITE_SUPPORT_EMAIL is empty) */}
      {supportEmail && (
        <div className="space-y-3">
          <div className="text-xs font-bold uppercase tracking-wider text-[var(--ss-blue)]">
            Contact Support
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <BoldButton
              variant="secondary"
              leftIcon={<Mail className="h-4 w-4" />}
              onClick={() => openMailto()}
            >
              Email support
            </BoldButton>
            <BoldButton
              variant="secondary"
              leftIcon={<Bug className="h-4 w-4" />}
              onClick={handleReportProblem}
            >
              Report a problem
            </BoldButton>
          </div>
        </div>
      )}

      <p className="pt-2 text-center text-xs font-medium text-[var(--ss-muted)]">
        App version {ENV.APP_VERSION}
      </p>
    </div>
  )
}

import { useCallback, useEffect, useState } from 'react'
import { RefreshCw, Tag } from 'lucide-react'
import { BoldButton, BoldCard, BoldChip, BoldDialog, SkeletonTable, StatusBadge, useToast } from '../../components'
import { offersService } from '../../services'
import { normalizeApiError } from '../../utils/apiError'
import { formatDateTime, formatINR } from '../../utils/formatters'

interface BundleOffer {
  id: number
  product_1_name: string
  product_2_name: string
  combined_price: number
  offer_price: number
  status: 'active' | 'ended' | string
  created_at: string
  ended_at?: string | null
}

export function OffersPage() {
  const { showToast } = useToast()
  const [statusTab, setStatusTab] = useState<'active' | 'ended'>('active')
  const [offers, setOffers] = useState<BundleOffer[]>([])
  const [loading, setLoading] = useState(true)
  const [offerToEnd, setOfferToEnd] = useState<BundleOffer | null>(null)
  const [ending, setEnding] = useState(false)

  const loadOffers = useCallback(async () => {
    setLoading(true)
    try {
      const res = await offersService.list(statusTab)
      const d = res.data as { offers?: BundleOffer[] } | undefined
      setOffers(d?.offers ?? [])
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Failed to load offers',
        message: normalizeApiError(err).message,
      })
    } finally {
      setLoading(false)
    }
  }, [statusTab, showToast])

  useEffect(() => {
    loadOffers()
  }, [loadOffers])

  const handleEndOffer = async () => {
    if (!offerToEnd) return
    setEnding(true)
    try {
      await offersService.endOffer(offerToEnd.id)
      showToast({ type: 'info', title: 'Offer ended' })
      setOfferToEnd(null)
      loadOffers()
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Could not end offer',
        message: normalizeApiError(err).message,
      })
    } finally {
      setEnding(false)
    }
  }

  return (
    <div className="space-y-5">
      <BoldCard className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight">Bundle Offers</h2>
          <p className="text-xs text-[var(--ss-muted)]">
            Active bundle offers automatically apply in Record Sale when both items are billed.
          </p>
        </div>
        <BoldButton size="sm" variant="secondary" leftIcon={<RefreshCw className="h-4 w-4" />} onClick={loadOffers}>
          Refresh
        </BoldButton>
      </BoldCard>

      <div className="flex gap-2">
        <BoldChip label="ACTIVE" selected={statusTab === 'active'} onClick={() => setStatusTab('active')} />
        <BoldChip label="ENDED" selected={statusTab === 'ended'} onClick={() => setStatusTab('ended')} />
      </div>

      {loading ? (
        <SkeletonTable rows={4} />
      ) : offers.length === 0 ? (
        <BoldCard className="py-10 text-center text-sm text-[var(--ss-muted)]">
          No {statusTab} bundle offers found.
        </BoldCard>
      ) : (
        <div className="space-y-3">
          {offers.map((offer) => {
            const savings = Math.max(0, Number(offer.combined_price) - Number(offer.offer_price))
            return (
              <BoldCard key={offer.id} className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Tag className="h-4 w-4 text-[var(--ss-blue)]" />
                    <span className="font-bold">
                      {offer.product_1_name} + {offer.product_2_name}
                    </span>
                    <StatusBadge label={offer.status} tone={offer.status === 'active' ? 'active' : 'ended'} />
                  </div>
                  <div className="text-xs text-[var(--ss-muted)]">
                    Offer: {formatINR(offer.offer_price)} (was {formatINR(offer.combined_price)}, save{' '}
                    {formatINR(savings)}) · Created {formatDateTime(offer.created_at)}
                  </div>
                </div>

                {offer.status === 'active' && (
                  <BoldButton size="sm" variant="danger" onClick={() => setOfferToEnd(offer)}>
                    End Offer
                  </BoldButton>
                )}
              </BoldCard>
            )
          })}
        </div>
      )}

      <BoldDialog
        open={Boolean(offerToEnd)}
        onClose={() => setOfferToEnd(null)}
        title="End Bundle Offer?"
        description={
          offerToEnd
            ? `End "${offerToEnd.product_1_name} + ${offerToEnd.product_2_name}"? It will no longer apply to new bills.`
            : undefined
        }
        footer={
          <>
            <BoldButton variant="secondary" size="sm" onClick={() => setOfferToEnd(null)}>
              Keep Active
            </BoldButton>
            <BoldButton variant="danger" size="sm" loading={ending} onClick={handleEndOffer}>
              End Offer
            </BoldButton>
          </>
        }
      />
    </div>
  )
}

import { useCallback, useEffect, useState } from 'react'
import { ChevronDown, ChevronUp, Info, RefreshCw, Tag } from 'lucide-react'
import { BoldButton, BoldCard, BoldDialog, EmptyState, PageHeader, SkeletonTable, StatusBadge, useToast } from '../../components'
import { ProductAvatar } from '../../components/ProductAvatar'
import { offersService } from '../../services'
import { normalizeApiError } from '../../utils/apiError'
import { formatDateTime, formatINR } from '../../utils/formatters'

interface OfferProductRef {
  product_id: number
  name: string
  sku?: string
  category?: string
  icon_key?: string | null
}

interface BundleOffer {
  id: number
  product_1: OfferProductRef
  product_2: OfferProductRef
  combined_price: number
  offer_price: number
  savings?: number
  status: 'active' | 'ended' | string
  created_at: string
  ended_at?: string | null
}

export function OffersPage() {
  const { showToast } = useToast()
  const [activeOffers, setActiveOffers] = useState<BundleOffer[]>([])
  const [endedOffers, setEndedOffers] = useState<BundleOffer[]>([])
  const [showEnded, setShowEnded] = useState(false)
  const [loading, setLoading] = useState(true)
  const [offerToEnd, setOfferToEnd] = useState<BundleOffer | null>(null)
  const [ending, setEnding] = useState(false)

  const loadOffers = useCallback(async () => {
    setLoading(true)
    try {
      const res = await offersService.list()
      const d = res.data as { offers?: BundleOffer[] } | undefined
      const all = d?.offers ?? []
      setActiveOffers(all.filter((o) => o.status === 'active'))
      setEndedOffers(all.filter((o) => o.status !== 'active'))
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Failed to load offers',
        message: normalizeApiError(err).message,
      })
    } finally {
      setLoading(false)
    }
  }, [showToast])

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
      await loadOffers()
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
      <PageHeader
        title="Bundle offers"
        subtitle={`${activeOffers.length} active`}
        actions={
          <BoldButton size="sm" variant="secondary" leftIcon={<RefreshCw className="h-4 w-4" />} onClick={loadOffers}>
            Refresh
          </BoldButton>
        }
      />

      <BoldCard tone="blue" className="flex items-start gap-2.5 p-3.5 text-xs text-[#0B1230]">
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
        <span className="font-semibold">
          When both products are in a bill, the offer is applied automatically. You can remove it on that bill.
        </span>
      </BoldCard>

      {loading ? (
        <SkeletonTable rows={4} />
      ) : activeOffers.length === 0 && endedOffers.length === 0 ? (
        <EmptyState
          icon={<Tag className="h-6 w-6" />}
          title="No bundle offers yet"
          description="No bundle offers yet. Accept a bundle recommendation to create one."
        />
      ) : (
        <div className="space-y-4">
          {activeOffers.length === 0 ? (
            <EmptyState
              icon={<Tag className="h-6 w-6" />}
              title="No active bundle offers"
              description="No bundle offers yet. Accept a bundle recommendation to create one."
            />
          ) : (
            <div className="space-y-3">
              {activeOffers.map((offer) => {
                const savings = offer.savings ?? Math.max(0, Number(offer.combined_price) - Number(offer.offer_price))
                return (
                  <BoldCard key={offer.id} className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div className="flex min-w-0 items-start gap-3">
                      <div className="flex shrink-0 -space-x-2">
                        <ProductAvatar
                          name={offer.product_1?.name}
                          category={offer.product_1?.category}
                          iconKey={offer.product_1?.icon_key}
                          size="sm"
                        />
                        <ProductAvatar
                          name={offer.product_2?.name}
                          category={offer.product_2?.category}
                          iconKey={offer.product_2?.icon_key}
                          size="sm"
                        />
                      </div>
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold">
                            {offer.product_1?.name} + {offer.product_2?.name}
                          </span>
                          <StatusBadge label="active" tone="active" />
                        </div>
                        <div className="text-xs text-[var(--ss-muted)]">
                          Offer price: <span className="font-bold text-[var(--ss-ink)]">{formatINR(offer.offer_price)}</span> · Savings:{' '}
                          <span className="font-bold text-[var(--ss-blue)]">{formatINR(savings)}</span> · Created{' '}
                          {formatDateTime(offer.created_at)}
                        </div>
                      </div>
                    </div>

                    <BoldButton size="sm" variant="danger" onClick={() => setOfferToEnd(offer)}>
                      End offer
                    </BoldButton>
                  </BoldCard>
                )
              })}
            </div>
          )}

          {endedOffers.length > 0 && (
            <div className="space-y-3 pt-2">
              <button
                type="button"
                onClick={() => setShowEnded((v) => !v)}
                className="flex w-full cursor-pointer items-center justify-between rounded-xl border-2 border-[var(--ss-border)] bg-[var(--ss-card)] px-4 py-2.5 text-sm font-bold"
              >
                <span>Ended offers ({endedOffers.length})</span>
                {showEnded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </button>

              {showEnded && (
                <div className="space-y-2.5">
                  {endedOffers.map((offer) => {
                    const savings = offer.savings ?? Math.max(0, Number(offer.combined_price) - Number(offer.offer_price))
                    return (
                      <BoldCard key={offer.id} className="opacity-75">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <div className="flex shrink-0 -space-x-2">
                              <ProductAvatar
                                name={offer.product_1?.name}
                                category={offer.product_1?.category}
                                iconKey={offer.product_1?.icon_key}
                                size="sm"
                              />
                              <ProductAvatar
                                name={offer.product_2?.name}
                                category={offer.product_2?.category}
                                iconKey={offer.product_2?.icon_key}
                                size="sm"
                              />
                            </div>
                            <span className="font-bold">
                              {offer.product_1?.name} + {offer.product_2?.name}
                            </span>
                          </div>
                          <StatusBadge label="ended" tone="ended" />
                        </div>
                        <div className="mt-1 text-xs text-[var(--ss-muted)]">
                          Offer price: {formatINR(offer.offer_price)} · Savings: {formatINR(savings)} · Ended{' '}
                          {formatDateTime(offer.ended_at || offer.created_at)}
                        </div>
                      </BoldCard>
                    )
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <BoldDialog
        open={Boolean(offerToEnd)}
        onClose={() => setOfferToEnd(null)}
        title="End offer?"
        description={
          offerToEnd
            ? `End "${offerToEnd.product_1?.name} + ${offerToEnd.product_2?.name}"? It will no longer apply to new bills.`
            : undefined
        }
        footer={
          <>
            <BoldButton variant="secondary" size="sm" onClick={() => setOfferToEnd(null)}>
              Keep Active
            </BoldButton>
            <BoldButton variant="danger" size="sm" loading={ending} onClick={handleEndOffer}>
              {ending ? 'Ending...' : 'End offer'}
            </BoldButton>
          </>
        }
      />
    </div>
  )
}

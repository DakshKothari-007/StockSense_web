import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, Layers, PackagePlus, Sparkles, Tag, TrendingDown } from 'lucide-react'
import { BoldCard, SkeletonCard, StatCard, StatusBadge } from '../../components'
import { insightsService, offersService, reorderService } from '../../services'
import { formatDateTime } from '../../utils/formatters'

interface HistoryItem {
  id: number
  recommendation_type: string
  action: string
  product_name_1?: string
  created_at: string
}

export function InsightsHubPage() {
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  const [counts, setCounts] = useState({ reorder: 0, slow: 0, pairs: 0, offers: 0 })
  const [history, setHistory] = useState<HistoryItem[]>([])

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    Promise.all([
      reorderService.listRecommendations({ limit: 1 }).catch(() => null),
      insightsService.getSlowMoving().catch(() => null),
      insightsService.getProductPairs({ limit: 'all' }).catch(() => null),
      offersService.list('active').catch(() => null),
      insightsService.getHistory({ limit: 8 }).catch(() => null),
    ])
      .then(([reRes, smRes, ppRes, ofRes, hiRes]) => {
        if (cancelled) return
        const reData = reRes?.data as { summary?: { total_reorder_items?: number }; items?: unknown[] } | undefined
        const smData = smRes?.data as { items?: unknown[]; total_count?: number } | undefined
        const ppData = ppRes?.data as { pairs?: unknown[]; items?: unknown[] } | undefined
        const ofData = ofRes?.data as { active_count?: number } | undefined
        const hiData = hiRes?.data as { items?: HistoryItem[] } | undefined

        setCounts({
          reorder: reData?.summary?.total_reorder_items ?? reData?.items?.length ?? 0,
          slow: smData?.total_count ?? smData?.items?.length ?? 0,
          pairs: ppData?.pairs?.length ?? ppData?.items?.length ?? 0,
          offers: ofData?.active_count ?? 0,
        })
        setHistory(hiData?.items ?? [])
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  if (loading) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
      </div>
    )
  }

  const totalOpportunities = counts.reorder + counts.slow + counts.pairs

  return (
    <div className="space-y-6">
      <BoldCard tone="lavender" className="flex flex-wrap items-center justify-between gap-4 text-[#0B1230]">
        <div>
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase">
            <Sparkles className="h-3.5 w-3.5" />
            <span>AI Store Intelligence</span>
          </div>
          <h2 className="mt-1 text-2xl font-bold tracking-tight">Insights Hub</h2>
          <p className="mt-0.5 text-xs opacity-85">
            Actionable recommendations computed from your shop sales and inventory.
          </p>
        </div>
        <StatusBadge label={`${totalOpportunities} opportunities`} tone="placed" />
      </BoldCard>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Reorder"
          value={counts.reorder}
          subtitle="Low-stock restock items"
          icon={<PackagePlus className="h-4 w-4" />}
          tone="blue"
          onClick={() => navigate('/insights/reorder')}
        />
        <StatCard
          label="Slow Moving"
          value={counts.slow}
          subtitle="Clearance candidates"
          icon={<TrendingDown className="h-4 w-4" />}
          tone="pink"
          onClick={() => navigate('/insights/slow-moving')}
        />
        <StatCard
          label="Product Pairs"
          value={counts.pairs}
          subtitle="Frequently bought together"
          icon={<Layers className="h-4 w-4" />}
          tone="yellow"
          onClick={() => navigate('/insights/pairs')}
        />
        <StatCard
          label="Active Offers"
          value={counts.offers}
          subtitle="Live bundle promotions"
          icon={<Tag className="h-4 w-4" />}
          tone="default"
          onClick={() => navigate('/offers')}
        />
      </div>

      <BoldCard className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold">Recent Recommendation Activity</h3>
          <button
            type="button"
            onClick={() => navigate('/offers')}
            className="inline-flex cursor-pointer items-center gap-1 text-xs font-bold text-[var(--ss-blue)] hover:underline"
          >
            <span>Manage Offers</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {history.length === 0 ? (
          <p className="py-6 text-center text-sm text-[var(--ss-muted)]">
            No accepted or dismissed recommendations yet.
          </p>
        ) : (
          <div className="divide-y divide-[var(--ss-border)]/15">
            {history.map((item) => (
              <div key={item.id} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                <div>
                  <div className="font-bold">
                    {item.product_name_1 || item.recommendation_type.replace('_', ' ')}
                  </div>
                  <div className="text-[var(--ss-muted)]">{formatDateTime(item.created_at)}</div>
                </div>
                <StatusBadge
                  label={item.action}
                  tone={item.action === 'accepted' ? 'in_stock' : 'ended'}
                />
              </div>
            ))}
          </div>
        )}
      </BoldCard>
    </div>
  )
}

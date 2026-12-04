import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AlertTriangle,
  BarChart3,
  Bot,
  Package,
  Plus,
  ShoppingBag,
  Sparkles,
} from 'lucide-react'
import {
  BoldButton,
  BoldCard,
  BoldChip,
  BoldDialog,
  BoldInput,
  BoldSelect,
  BoldTable,
  SkeletonCard,
  StatCard,
  StatusBadge,
  useToast,
  type TableColumn,
} from '../components'

interface SampleRow {
  id: number
  name: string
  sku: string
  stock: number
  price: string
  status: 'in_stock' | 'low_stock' | 'out_of_stock'
}

const SAMPLE_ROWS: SampleRow[] = [
  { id: 1, name: 'Tata Salt 1kg', sku: 'SKU-101', stock: 42, price: '₹28.00', status: 'in_stock' },
  { id: 2, name: 'Amul Butter 500g', sku: 'SKU-204', stock: 6, price: '₹275.00', status: 'low_stock' },
  { id: 3, name: 'Real Mango Juice 1L', sku: 'SKU-309', stock: 0, price: '₹110.00', status: 'out_of_stock' },
]

export function HomePage() {
  const navigate = useNavigate()
  const { showToast } = useToast()
  const [selectedChip, setSelectedChip] = useState('ALL')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [showSkeletons, setShowSkeletons] = useState(false)

  const columns: TableColumn<SampleRow>[] = [
    { key: 'name', header: 'Product', render: (r) => <span className="font-bold">{r.name}</span> },
    { key: 'sku', header: 'SKU', render: (r) => <span className="font-mono text-xs">{r.sku}</span> },
    { key: 'stock', header: 'Stock', align: 'right', render: (r) => `${r.stock} units` },
    { key: 'price', header: 'Selling Price', align: 'right', render: (r) => r.price },
    {
      key: 'status',
      header: 'Status',
      align: 'center',
      render: (r) => (
        <StatusBadge
          tone={r.status}
          label={
            r.status === 'in_stock'
              ? 'In Stock'
              : r.status === 'low_stock'
                ? 'Low Stock'
                : 'Out of Stock'
          }
        />
      ),
    },
  ]

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <BoldCard tone="yellow">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-[#0B1230]/75">
              Design System & Layout Ready
            </div>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-[#0B1230]">
              StockSense Bold Outline Web UI
            </h2>
            <p className="mt-1 text-sm font-medium text-[#0B1230]/80">
              Responsive shell, light/dark tokens, reusable components, and route map are ready for feature development.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <BoldButton
              variant="brand"
              leftIcon={<Plus className="h-4 w-4" />}
              onClick={() => navigate('/sales/record')}
            >
              Record Sale
            </BoldButton>
            <BoldButton
              variant="secondary"
              leftIcon={<Bot className="h-4 w-4" />}
              onClick={() => navigate('/ai-chat')}
            >
              Dukaan Mitra
            </BoldButton>
          </div>
        </div>
      </BoldCard>

      {/* KPI Grid */}
      {showSkeletons ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Today's Sales"
            value="₹14,820"
            subtitle="18 bills recorded"
            icon={<ShoppingBag className="h-4 w-4" />}
            tone="blue"
            onClick={() => navigate('/sales')}
          />
          <StatCard
            label="Active Products"
            value="248"
            subtitle="Total stock value ₹2.4L"
            icon={<Package className="h-4 w-4" />}
            tone="lavender"
            onClick={() => navigate('/inventory')}
          />
          <StatCard
            label="Low Stock Alerts"
            value="12"
            subtitle="Needs reorder review"
            icon={<AlertTriangle className="h-4 w-4" />}
            tone="peach"
            onClick={() => navigate('/insights/reorder')}
          />
          <StatCard
            label="AI Opportunities"
            value="5"
            subtitle="Clearance & bundle pairs"
            icon={<Sparkles className="h-4 w-4" />}
            tone="pink"
            onClick={() => navigate('/insights')}
          />
        </div>
      )}

      {/* Interactive Component Showcase */}
      <div className="grid gap-6 lg:grid-cols-3">
        <BoldCard className="space-y-4 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold">Component & Table Preview</h3>
              <p className="text-xs text-[var(--ss-muted)]">
                Desktop table automatically adapts to stacked cards on mobile.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {['ALL', 'FAST SELLING', 'LOW STOCK'].map((chip) => (
                <BoldChip
                  key={chip}
                  label={chip}
                  selected={selectedChip === chip}
                  onClick={() => setSelectedChip(chip)}
                />
              ))}
            </div>
          </div>

          <BoldTable
            columns={columns}
            data={SAMPLE_ROWS}
            keyExtractor={(r) => r.id}
            loading={showSkeletons}
            onRowClick={(r) =>
              showToast({
                type: 'info',
                title: r.name,
                message: `${r.stock} units · ${r.price}`,
              })
            }
          />
        </BoldCard>

        <BoldCard className="space-y-4">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-[var(--ss-blue)]" />
            <h3 className="text-base font-bold">Controls & Feedback</h3>
          </div>

          <BoldInput
            label="Quick Search"
            placeholder="Search name, SKU or barcode"
          />

          <BoldSelect label="Store Type" defaultValue="Neighbourhood supermarket">
            <option>Neighbourhood supermarket</option>
            <option>Medium supermarket</option>
            <option>Grocery / Kirana store</option>
            <option>Other</option>
          </BoldSelect>

          <div className="flex flex-wrap gap-2 pt-1">
            <BoldButton size="sm" onClick={() => setDialogOpen(true)}>
              Open Dialog
            </BoldButton>
            <BoldButton
              size="sm"
              variant="secondary"
              onClick={() => setShowSkeletons((v) => !v)}
            >
              {showSkeletons ? 'Hide Skeletons' : 'Show Skeletons'}
            </BoldButton>
            <BoldButton
              size="sm"
              variant="brand"
              onClick={() =>
                showToast({
                  type: 'success',
                  title: 'Design System Active',
                  message: 'Toast notifications are working cleanly.',
                })
              }
            >
              Trigger Toast
            </BoldButton>
          </div>
        </BoldCard>
      </div>

      <BoldDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title="Confirm Action"
        description="Reusable BoldDialog with keyboard Escape support and backdrop dismissal."
        footer={
          <>
            <BoldButton variant="secondary" size="sm" onClick={() => setDialogOpen(false)}>
              Cancel
            </BoldButton>
            <BoldButton
              variant="primary"
              size="sm"
              onClick={() => {
                setDialogOpen(false)
                showToast({ type: 'info', title: 'Confirmed' })
              }}
            >
              Confirm
            </BoldButton>
          </>
        }
      >
        <p className="text-sm text-[var(--ss-muted)]">
          All dialogs, buttons, inputs, tables, and themes follow the StockSense Bold Outline specification.
        </p>
      </BoldDialog>
    </div>
  )
}

import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertTriangle, Bell, CheckCheck, Clock, RefreshCw, ShoppingBag, Tag, Trash2, Upload } from 'lucide-react'
import { BoldButton, BoldCard, BoldChip, EmptyState, PageHeader, SkeletonTable, StatusBadge, useToast } from '../../components'
import { notificationService } from '../../services'
import { useAuth } from '../../store/AuthContext'
import { useDataRefresh } from '../../store/DataRefreshContext'
import { normalizeApiError } from '../../utils/apiError'

interface NotificationItem {
  key: string
  type: string
  title: string
  message?: string
  body?: string
  is_read?: boolean
  product_id?: number
  created_at?: string
}

const TYPES = ['all', 'low_stock', 'expiry', 'offer', 'slow_moving', 'sales', 'import']

function getNotificationIcon(type: string) {
  switch (type) {
    case 'offer':
      return <Tag className="h-4 w-4 shrink-0 text-[#059669] dark:text-[#34D399]" />
    case 'expiry':
      return <Clock className="h-4 w-4 shrink-0 text-[#B45309] dark:text-[#FBBF24]" />
    case 'low_stock':
      return <AlertTriangle className="h-4 w-4 shrink-0 text-[#E5484D]" />
    case 'sales':
      return <ShoppingBag className="h-4 w-4 shrink-0 text-[#3D52A0] dark:text-[#93C5FD]" />
    case 'import':
      return <Upload className="h-4 w-4 shrink-0 text-[#3D52A0] dark:text-[#93C5FD]" />
    default:
      return <Bell className="h-4 w-4 shrink-0 text-[var(--ss-ink-soft)]" />
  }
}

export function NotificationsPage() {
  const navigate = useNavigate()
  const { showToast } = useToast()
  const { isStaff } = useAuth()
  const { dataVersion } = useDataRefresh()

  const [typeFilter, setTypeFilter] = useState('all')
  const [unreadOnly, setUnreadOnly] = useState(false)
  const [items, setItems] = useState<NotificationItem[]>([])
  const [loading, setLoading] = useState(true)

  const loadNotifications = useCallback(async () => {
    setLoading(true)
    try {
      const res = await notificationService.list({
        type: typeFilter,
        unread_only: unreadOnly ? 1 : 0,
        limit: 50,
      })
      const d = res.data as { items?: NotificationItem[] } | undefined
      setItems(d?.items ?? [])
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Failed to load notifications',
        message: normalizeApiError(err).message,
      })
    } finally {
      setLoading(false)
    }
  }, [typeFilter, unreadOnly, showToast])

  useEffect(() => {
    loadNotifications()
  }, [loadNotifications, dataVersion])

  const handleMarkRead = async (item: NotificationItem) => {
    try {
      if (!item.is_read) {
        await notificationService.markRead(item.key).catch(() => { })
        setItems((prev) => prev.map((n) => (n.key === item.key ? { ...n, is_read: true } : n)))
        window.dispatchEvent(new Event('stocksense:notifications-updated'))
      }
      if (item.type === 'offer') {
        navigate(isStaff ? '/inventory' : '/inventory/expiry-plan')
      } else if (item.type === 'expiry') {
        navigate(isStaff ? '/inventory?expiry=at_risk' : '/inventory/expiry-plan')
      } else if (item.type === 'low_stock' && item.product_id) {
        navigate(`/inventory/${item.product_id}`)
      } else if (item.type === 'slow_moving') {
        navigate('/insights/slow-moving')
      } else if (item.type === 'sales') {
        navigate('/sales')
      } else if (item.type === 'import') {
        navigate('/inventory/import')
      }
    } catch {
      // Navigation fallback
    }
  }

  const handleMarkAllRead = async () => {
    try {
      await notificationService.markAllRead()
      setItems((prev) => prev.map((n) => ({ ...n, is_read: true })))
      window.dispatchEvent(new Event('stocksense:notifications-updated'))
      showToast({ type: 'success', title: 'All notifications marked read' })
    } catch (err) {
      showToast({ type: 'error', title: 'Failed', message: normalizeApiError(err).message })
    }
  }

  const handleDismiss = async (key: string) => {
    try {
      await notificationService.dismiss(key)
      setItems((prev) => prev.filter((n) => n.key !== key))
      window.dispatchEvent(new Event('stocksense:notifications-updated'))
    } catch (err) {
      showToast({ type: 'error', title: 'Dismiss failed', message: normalizeApiError(err).message })
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Notifications"
        subtitle="Low-stock, expiry, slow-moving, sales, and import alerts."
        actions={
          <>
            <BoldButton size="sm" variant="secondary" leftIcon={<RefreshCw className="h-4 w-4" />} onClick={loadNotifications}>
              Refresh
            </BoldButton>
            <BoldButton size="sm" leftIcon={<CheckCheck className="h-4 w-4" />} onClick={handleMarkAllRead}>
              Mark all read
            </BoldButton>
          </>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          {TYPES.map((t) => (
            <BoldChip
              key={t}
              label={t.replace('_', ' ').toUpperCase()}
              selected={typeFilter === t}
              onClick={() => setTypeFilter(t)}
            />
          ))}
        </div>
        <BoldChip
          label="Unread only"
          selected={unreadOnly}
          onClick={() => setUnreadOnly((v) => !v)}
        />
      </div>

      {loading ? (
        <SkeletonTable rows={4} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Bell className="h-6 w-6" />}
          title="You're all caught up"
          description="No notifications match the selected filter."
        />
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <BoldCard
              key={item.key}
              tone={item.is_read ? 'default' : 'blue'}
              className={`flex items-start justify-between gap-3 ${item.is_read ? 'opacity-75' : ''
                }`}
            >
              <button
                type="button"
                onClick={() => handleMarkRead(item)}
                className="min-w-0 flex-1 cursor-pointer text-left"
              >
                <div className="flex flex-wrap items-center gap-2">
                  {getNotificationIcon(item.type)}
                  <span className="text-sm font-bold">{item.title}</span>
                  {!item.is_read && <StatusBadge label="NEW" tone="placed" />}
                </div>
                <p className="mt-1 text-xs text-[var(--ss-muted)]">{item.message || item.body}</p>
              </button>

              <button
                type="button"
                onClick={() => handleDismiss(item.key)}
                aria-label="Dismiss notification"
                className="cursor-pointer rounded-lg p-1.5 text-[var(--ss-muted)] hover:bg-[#E5484D] hover:text-white"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </BoldCard>
          ))}
        </div>
      )}
    </div>
  )
}

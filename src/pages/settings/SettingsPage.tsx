import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Download, ExternalLink, HelpCircle, RotateCcw, Save } from 'lucide-react'
import { BoldButton, BoldCard, BoldChip, BoldInput, BoldSelect, SkeletonCard, useToast } from '../../components'
import { inventoryService, settingsService } from '../../services'
import { useTheme, type ThemeMode } from '../../store/ThemeContext'
import { normalizeApiError } from '../../utils/apiError'
import { ENV } from '../../utils/env'

export function SettingsPage() {
  const navigate = useNavigate()
  const { themeMode, setThemeMode } = useTheme()
  const { showToast } = useToast()

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [savingToggleKey, setSavingToggleKey] = useState<string | null>(null)

  const [lowStockAlerts, setLowStockAlerts] = useState(true)
  const [aiRecommendations, setAiRecommendations] = useState(true)
  const [dailySummary, setDailySummary] = useState(true)
  const [weeklyDigest, setWeeklyDigest] = useState(false)

  const [importMode, setImportMode] = useState<'ADD' | 'REPLACE'>('ADD')
  const [leadDays, setLeadDays] = useState('2')
  const [safetyDays, setSafetyDays] = useState('3')
  const [coverDays, setCoverDays] = useState('7')
  const [minHistoryDays, setMinHistoryDays] = useState('30')
  const [slowMovingDays, setSlowMovingDays] = useState('60')

  const loadSettings = useCallback(async () => {
    setLoading(true)
    try {
      const res = await settingsService.getSettings()
      const d = res.data as {
        appearance?: { theme_mode?: ThemeMode }
        notifications?: {
          low_stock_alerts?: boolean
          ai_recommendations?: boolean
          daily_sales_summary?: boolean
          weekly_email_digest?: boolean
        }
        inventory?: {
          import_mode?: 'ADD' | 'REPLACE'
          lead_time_days?: number
          safety_days?: number
          cover_days?: number
          min_history_days?: number
          slow_moving_threshold_days?: number
        }
      }
      const hasLocalTheme = (() => {
        const saved = localStorage.getItem('stocksense_theme_mode')
        return saved === 'LIGHT' || saved === 'DARK' || saved === 'SYSTEM'
      })()
      if (!hasLocalTheme && d.appearance?.theme_mode) {
        setThemeMode(d.appearance.theme_mode)
      }
      if (d.notifications) {
        setLowStockAlerts(Boolean(d.notifications.low_stock_alerts))
        setAiRecommendations(Boolean(d.notifications.ai_recommendations))
        setDailySummary(Boolean(d.notifications.daily_sales_summary))
        setWeeklyDigest(Boolean(d.notifications.weekly_email_digest))
      }
      if (d.inventory) {
        setImportMode(d.inventory.import_mode || 'ADD')
        setLeadDays(String(d.inventory.lead_time_days ?? 2))
        setSafetyDays(String(d.inventory.safety_days ?? 3))
        setCoverDays(String(d.inventory.cover_days ?? 7))
        setMinHistoryDays(String(d.inventory.min_history_days ?? 30))
        setSlowMovingDays(String(d.inventory.slow_moving_threshold_days ?? 60))
      }
    } catch (err) {
      showToast({ type: 'error', title: 'Failed to load settings', message: normalizeApiError(err).message })
    } finally {
      setLoading(false)
    }
  }, [setThemeMode, showToast])

  useEffect(() => {
    loadSettings()
  }, [loadSettings])

  const handleSave = async () => {
    setSaving(true)
    try {
      await settingsService.updateSettings({
        import_mode: importMode,
        lead_time_days: Number(leadDays),
        safety_days: Number(safetyDays),
        cover_days: Number(coverDays),
        min_history_days: Number(minHistoryDays),
        slow_moving_threshold_days: Number(slowMovingDays),
      })
      showToast({ type: 'success', title: 'Saved', message: 'Inventory & reorder settings updated.' })
    } catch (err) {
      showToast({ type: 'error', title: 'Save failed', message: normalizeApiError(err).message })
    } finally {
      setSaving(false)
    }
  }

  type ToggleFieldKey =
    | 'low_stock_alerts'
    | 'ai_recommendations'
    | 'daily_sales_summary'
    | 'weekly_email_digest'

  const handleToggleNotification = async (
    key: ToggleFieldKey,
    label: string,
    nextVal: boolean,
    prevVal: boolean,
    setter: (v: boolean) => void
  ) => {
    setter(nextVal)
    setSavingToggleKey(key)
    try {
      await settingsService.updateSettings({ [key]: nextVal })
      showToast({
        type: 'success',
        title: 'Saved',
        message: `${label} ${nextVal ? 'enabled' : 'disabled'}.`,
      })
    } catch (err) {
      setter(prevVal)
      showToast({
        type: 'error',
        title: 'Save failed',
        message: normalizeApiError(err, `Could not update ${label}.`).message,
      })
    } finally {
      setSavingToggleKey((curr) => (curr === key ? null : curr))
    }
  }

  const handleThemeSelect = (mode: ThemeMode) => {
    setThemeMode(mode)
    settingsService.updateSettings({ theme_mode: mode }).catch(() => {
      // Local storage preference already updated
    })
  }

  const handleReset = async () => {
    setSaving(true)
    try {
      const res = await settingsService.resetDefaults()
      const d = res.data as { appearance?: { theme_mode?: ThemeMode } } | undefined
      if (d?.appearance?.theme_mode) setThemeMode(d.appearance.theme_mode)
      await loadSettings()
      showToast({ type: 'info', title: 'Settings reset to defaults' })
    } catch (err) {
      showToast({ type: 'error', title: 'Reset failed', message: normalizeApiError(err).message })
    } finally {
      setSaving(false)
    }
  }

  const handleExportCsv = async () => {
    try {
      const blob = await inventoryService.exportProductsCsv()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `stocksense_products_${new Date().toISOString().slice(0, 10)}.csv`
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
    } catch (err) {
      showToast({ type: 'error', title: 'Export failed', message: normalizeApiError(err).message })
    }
  }

  if (loading) return <SkeletonCard />

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <BoldCard className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight">Settings</h2>
          <p className="text-xs text-[var(--ss-muted)]">Appearance, notifications, and inventory thresholds.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <BoldButton size="sm" variant="secondary" leftIcon={<Download className="h-4 w-4" />} onClick={handleExportCsv}>
            Export CSV
          </BoldButton>
          <BoldButton size="sm" variant="secondary" leftIcon={<RotateCcw className="h-4 w-4" />} onClick={handleReset}>
            Reset
          </BoldButton>
          <BoldButton size="sm" loading={saving} leftIcon={<Save className="h-4 w-4" />} onClick={handleSave}>
            Save
          </BoldButton>
        </div>
      </BoldCard>

      <BoldCard className="space-y-3">
        <h3 className="text-base font-bold">Appearance</h3>
        <div className="flex flex-wrap gap-2">
          {(['LIGHT', 'DARK', 'SYSTEM'] as const).map((m) => (
            <BoldChip key={m} label={m} selected={themeMode === m} onClick={() => handleThemeSelect(m)} />
          ))}
        </div>
      </BoldCard>

      <BoldCard className="space-y-3">
        <h3 className="text-base font-bold">Notifications</h3>
        <div className="grid gap-2.5 sm:grid-cols-2">
          {[
            { key: 'low_stock_alerts' as const, label: 'Low Stock Alerts', val: lowStockAlerts, set: setLowStockAlerts },
            { key: 'ai_recommendations' as const, label: 'AI Recommendations', val: aiRecommendations, set: setAiRecommendations },
            { key: 'daily_sales_summary' as const, label: 'Daily Sales Summary', val: dailySummary, set: setDailySummary },
            { key: 'weekly_email_digest' as const, label: 'Weekly Email Digest', val: weeklyDigest, set: setWeeklyDigest },
          ].map((item) => (
            <label
              key={item.key}
              className="flex cursor-pointer items-center justify-between rounded-xl border-2 border-[var(--ss-border)] bg-[var(--ss-raised)] px-3.5 py-2.5 text-sm font-semibold"
            >
              <span>{item.label}</span>
              <input
                type="checkbox"
                checked={item.val}
                disabled={savingToggleKey === item.key}
                onChange={(e) =>
                  handleToggleNotification(item.key, item.label, e.target.checked, item.val, item.set)
                }
                className="h-4 w-4 accent-[#2B49D8] disabled:opacity-50"
              />
            </label>
          ))}
        </div>
      </BoldCard>

      <BoldCard className="space-y-4">
        <h3 className="text-base font-bold">Inventory & Reorder Parameters</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <BoldSelect
            label="Bulk Import Mode"
            value={importMode}
            onChange={(e) => setImportMode(e.target.value as 'ADD' | 'REPLACE')}
          >
            <option value="ADD">ADD (Add to existing stock)</option>
            <option value="REPLACE">REPLACE (Overwrite stock)</option>
          </BoldSelect>
          <BoldInput label="Lead Time (days)" type="number" min="0" max="60" value={leadDays} onChange={(e) => setLeadDays(e.target.value)} />
          <BoldInput label="Safety Stock (days)" type="number" min="0" max="60" value={safetyDays} onChange={(e) => setSafetyDays(e.target.value)} />
          <BoldInput label="Target Cover (days)" type="number" min="1" max="90" value={coverDays} onChange={(e) => setCoverDays(e.target.value)} />
          <BoldInput label="Min History (days)" type="number" min="7" max="180" value={minHistoryDays} onChange={(e) => setMinHistoryDays(e.target.value)} />
          <BoldInput label="Slow-Moving Threshold (days)" type="number" min="14" max="365" value={slowMovingDays} onChange={(e) => setSlowMovingDays(e.target.value)} />
        </div>
      </BoldCard>

      <BoldCard className="space-y-3">
        <h3 className="text-base font-bold">About</h3>
        <div className="divide-y divide-[var(--ss-border)]/15">
          <button
            type="button"
            onClick={() => navigate('/help')}
            className="flex w-full cursor-pointer items-center justify-between gap-3 py-2.5 text-left hover:opacity-80"
          >
            <div className="flex items-center gap-2.5">
              <HelpCircle className="h-4 w-4 text-[var(--ss-blue)]" />
              <div>
                <div className="text-sm font-bold">Help &amp; Support</div>
                <div className="text-xs text-[var(--ss-muted)]">FAQs, Ask Dukaan Mitra and contact options</div>
              </div>
            </div>
            <span className="text-xs font-bold text-[var(--ss-blue)]">Open →</span>
          </button>

          <a
            href={`${ENV.BACKEND_URL}/privacy/index.html`}
            target="_blank"
            rel="noreferrer"
            className="flex w-full items-center justify-between gap-3 py-2.5 text-left hover:opacity-80"
          >
            <div className="flex items-center gap-2.5">
              <ExternalLink className="h-4 w-4 text-[var(--ss-blue)]" />
              <div>
                <div className="text-sm font-bold">Privacy policy</div>
                <div className="text-xs text-[var(--ss-muted)]">Read how your store data and privacy are protected</div>
              </div>
            </div>
            <span className="text-xs font-bold text-[var(--ss-blue)]">Open ↗</span>
          </a>

          <div className="flex items-center justify-between gap-3 py-2.5 text-xs text-[var(--ss-muted)]">
            <span className="font-semibold">Icons: Google Noto Emoji, Apache 2.0</span>
          </div>
        </div>
      </BoldCard>
    </div>
  )
}

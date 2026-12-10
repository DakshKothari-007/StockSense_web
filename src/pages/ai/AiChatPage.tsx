import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  Bot,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { BoldButton, BoldCard, BoldInput, BoldSelect, StatusBadge, type StatusTone } from '../../components'
import { ProductAvatar } from '../../components/ProductAvatar'
import { aiService } from '../../services'
import { useAuth } from '../../store/AuthContext'
import { normalizeApiError } from '../../utils/apiError'
import { fetchProductIconMap, type ProductIconMeta } from '../../utils/productIconLookup'

interface AiCard {
  product_id?: number
  name: string
  sku?: string
  units_left?: number
  avg_daily_sales?: number
  price?: number
  min_stock?: number
  status?: string
  badge?: string
  subtitle?: string
  value?: string
}

interface AiAction {
  label?: string
  target?: string
  product_id?: number
}

interface AiSuggestion {
  label: string
  message: string
}

interface ChatPlanRow {
  date: string
  days_left: number
  discount_pct: number
  price: number
}

interface ChatPlanCard {
  product_id: number
  product_name: string
  units: number
  days_left: number
  at_risk_units: number
  value_at_risk: number
  chosen_plan: string
  plans: Record<string, { rows: ChatPlanRow[] }>
  reason?: string
  tip?: string
  pair_product_name?: string | null
  margin_note?: string | null
  source?: string
}

interface ChatPlanSummaryItem {
  product_id: number
  name?: string
  chosen_plan: string
  today_discount_pct: number
  today_price: number
  days_left: number
}

interface ChatExpiredItem {
  product_id: number
  name: string
  units: number
  loss_at_cost: number
  action?: string
}

interface ChatExpiringListItem {
  product_id: number
  name: string
  days_to_expiry: number | null
  expiry_status: string
  units: number
  value_at_risk: number
}

interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  text: string
  cards?: AiCard[]
  actions?: AiAction[]
  suggestions?: AiSuggestion[]
  plan_card?: ChatPlanCard
  plan_summary_list?: ChatPlanSummaryItem[]
  expired_items?: ChatExpiredItem[]
  expiring_list?: ChatExpiringListItem[]
  isError?: boolean
  retryPrompt?: string
}

const HISTORY_KEY_PREFIX = 'stocksense_ai_chat_history_'
const LANGUAGE_STORAGE_KEY = 'stocksense_ai_language'

const LANGUAGES = [
  { label: 'English', value: 'en', speechLang: 'en-IN' },
  { label: 'Tamil', value: 'ta', speechLang: 'ta-IN' },
  { label: 'Hindi', value: 'hi', speechLang: 'hi-IN' },
]

const QUICK_QUESTIONS = [
  'What should I reorder this week?',
  'Which items are low on stock?',
  'How much did I sell today?',
  'Which products are not selling?',
]

function toSafeText(val: unknown): string {
  if (typeof val === 'string') return val
  if (typeof val === 'number' || typeof val === 'boolean') return String(val)
  if (val && typeof val === 'object') {
    const obj = val as Record<string, unknown>
    if (typeof obj.text === 'string') return obj.text
    if (typeof obj.message === 'string') return obj.message
    if (typeof obj.label === 'string') return obj.label
    if (typeof obj.name === 'string') return obj.name
    if (typeof obj.title === 'string') return obj.title
  }
  return ''
}

function normalizeSuggestions(raw: unknown): AiSuggestion[] {
  if (!Array.isArray(raw)) return []
  const out: AiSuggestion[] = []
  for (const item of raw) {
    if (typeof item === 'string') {
      const trimmed = item.trim()
      if (trimmed) out.push({ label: trimmed, message: trimmed })
    } else if (item && typeof item === 'object') {
      const obj = item as Record<string, unknown>
      const label = toSafeText(obj.label ?? obj.text ?? obj.message).trim()
      const message = toSafeText(obj.message ?? obj.text ?? obj.label).trim()
      if (label || message) {
        out.push({ label: label || message, message: message || label })
      }
    }
  }
  return out
}

function toOptionalNumber(val: unknown): number | undefined {
  if (typeof val === 'number' && Number.isFinite(val)) return val
  if (typeof val === 'string' && val.trim() !== '') {
    const parsed = Number(val)
    if (Number.isFinite(parsed)) return parsed
  }
  return undefined
}

function normalizeCards(raw: unknown): AiCard[] {
  if (!Array.isArray(raw)) return []
  const result: AiCard[] = []
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const c = item as Record<string, unknown>
    const name = toSafeText(c.name) || toSafeText(c.title)
    if (!name) continue
    result.push({
      product_id: toOptionalNumber(c.product_id ?? c.id),
      name,
      sku: toSafeText(c.sku) || undefined,
      units_left: toOptionalNumber(c.units_left ?? c.stock_qty),
      avg_daily_sales: toOptionalNumber(c.avg_daily_sales),
      price: toOptionalNumber(c.price),
      min_stock: toOptionalNumber(c.min_stock),
      status: toSafeText(c.status) || undefined,
      badge: toSafeText(c.badge) || undefined,
      subtitle: toSafeText(c.subtitle) || undefined,
      value: toSafeText(c.value) || undefined,
    })
  }
  return result
}

function getCardStatusDisplay(card: AiCard): { label: string; tone: StatusTone } | null {
  const raw = (card.badge || card.status || '').trim()
  if (!raw) return null
  const upper = raw.toUpperCase()
  if (upper.includes('OUT OF STOCK') || upper.includes('DEAD STOCK')) {
    return { label: upper, tone: 'out_of_stock' }
  }
  if (upper.includes('LOW STOCK') || upper.includes('SLOW MOVING') || upper.includes('REORDER')) {
    return { label: upper, tone: 'low_stock' }
  }
  if (upper.includes('TOP SELLER') || upper.includes('IN STOCK') || upper.includes('FAST MOVING')) {
    return { label: upper, tone: 'in_stock' }
  }
  return { label: upper, tone: 'info' }
}

function formatCardSubtitle(card: AiCard): string | undefined {
  if (card.units_left !== undefined) {
    const unitsText = `${card.units_left} ${card.units_left === 1 ? 'unit' : 'units'} left`
    if (card.avg_daily_sales !== undefined && card.avg_daily_sales > 0) {
      const rate =
        card.avg_daily_sales >= 1
          ? Math.trunc(card.avg_daily_sales)
          : Number(card.avg_daily_sales.toFixed(2))
      return `${unitsText} · sells ${rate} a day`
    }
    return unitsText
  }
  return card.subtitle
}

function normalizeActions(raw: unknown): AiAction[] {
  if (!Array.isArray(raw)) return []
  return raw
    .filter((a): a is Record<string, unknown> => Boolean(a && typeof a === 'object'))
    .map((a) => {
      const rawId = a.product_id ?? a.productId
      const pid = typeof rawId === 'number' ? rawId : Number(rawId)
      return {
        label: toSafeText(a.label) || 'Open',
        target: toSafeText(a.target) || undefined,
        product_id: Number.isFinite(pid) && pid > 0 ? pid : undefined,
      }
    })
}

function sanitizeStoredMessages(raw: unknown): ChatMessage[] {
  if (!Array.isArray(raw)) return []
  const out: ChatMessage[] = []
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const m = item as Record<string, unknown>
    const text = toSafeText(m.text)
    if (!text) continue
    out.push({
      id: toSafeText(m.id) || `m-${out.length}-${Date.now()}`,
      role: m.role === 'user' ? 'user' : 'assistant',
      text,
      cards: normalizeCards(m.cards),
      actions: normalizeActions(m.actions),
      suggestions: normalizeSuggestions(m.suggestions),
      isError: Boolean(m.isError),
      retryPrompt: toSafeText(m.retryPrompt) || undefined,
    })
  }
  return out
}

function loadUserHistory(userId: number | undefined): ChatMessage[] {
  if (!userId) return []
  try {
    const saved = sessionStorage.getItem(`${HISTORY_KEY_PREFIX}${userId}`)
    if (!saved) return []
    return sanitizeStoredMessages(JSON.parse(saved))
  } catch {
    return []
  }
}

function resolveActionRoute(target?: string, productId?: number): string {
  const t = (target || '').toLowerCase()
  if (t.includes('expiry_plan') || t === 'plan') {
    return productId ? `/inventory/expiry-plan?product=${productId}` : '/inventory/expiry-plan'
  }
  if (t.includes('product_detail') && productId) return `/inventory/${productId}`
  if (t.includes('inventory')) return '/inventory'
  if (t.includes('record_sale')) return '/sales/record'
  if (t.includes('sales')) return '/sales'
  if (t.includes('reorder')) return '/insights/reorder'
  if (t.includes('slow_moving') || t.includes('clearance')) return '/insights/slow-moving'
  if (t.includes('pair')) return '/insights/pairs'
  if (t.includes('offer')) return '/offers'
  if (t.includes('order')) return '/orders'
  if (t.includes('insight')) return '/insights'
  return '/'
}

function renderFormattedLine(line: string, keyPrefix: string): ReactNode {
  const parts = line.split(/(\*\*[^*]+\*\*)/g)
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={`${keyPrefix}-${idx}`} className="font-bold">
          {part.slice(2, -2)}
        </strong>
      )
    }
    return <span key={`${keyPrefix}-${idx}`}>{part}</span>
  })
}

function FormattedAnswer({ text }: { text: string }) {
  const safe = typeof text === 'string' ? text : toSafeText(text)
  const lines = safe.split('\n')
  return (
    <div className="space-y-1.5 text-sm leading-relaxed">
      {lines.map((line, idx) => {
        const trimmed = line.trim()
        if (!trimmed) return <div key={idx} className="h-1" />
        if (trimmed.startsWith('- ') || trimmed.startsWith('• ')) {
          return (
            <div key={idx} className="flex items-start gap-2">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-current" />
              <span>{renderFormattedLine(trimmed.slice(2), String(idx))}</span>
            </div>
          )
        }
        return <div key={idx}>{renderFormattedLine(line, String(idx))}</div>
      })}
    </div>
  )
}

export function AiChatPage() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const userId = user?.id
  const scrollEndRef = useRef<HTMLDivElement | null>(null)

  const [messages, setMessages] = useState<ChatMessage[]>(() => loadUserHistory(userId))
  const [input, setInput] = useState('')
  const [language, setLanguage] = useState<string>(() => {
    const saved = localStorage.getItem(LANGUAGE_STORAGE_KEY)
    return LANGUAGES.some((l) => l.value === saved) && saved ? saved : 'en'
  })
  const [ttsEnabled, setTtsEnabled] = useState(false)
  const [listening, setListening] = useState(false)
  const [sending, setSending] = useState(false)
  const [iconMap, setIconMap] = useState<Record<number, ProductIconMeta>>({})

  useEffect(() => {
    if (!userId) {
      setIconMap({})
      return
    }
    let cancelled = false
    fetchProductIconMap().then((map) => {
      if (!cancelled) setIconMap(map)
    })
    return () => {
      cancelled = true
    }
  }, [userId])

  // Reload user-scoped history whenever logged-in user changes
  useEffect(() => {
    setMessages(loadUserHistory(userId))
  }, [userId])

  useEffect(() => {
    if (userId) {
      try {
        sessionStorage.setItem(`${HISTORY_KEY_PREFIX}${userId}`, JSON.stringify(messages.slice(-30)))
      } catch {
        // Ignore storage quota errors
      }
    }
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, sending, userId])

  const handleLanguageChange = (nextLang: string) => {
    setLanguage(nextLang)
    localStorage.setItem(LANGUAGE_STORAGE_KEY, nextLang)
  }

  const speakText = (text: string) => {
    if (!ttsEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return
    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = LANGUAGES.find((l) => l.value === language)?.speechLang || 'en-IN'
    window.speechSynthesis.speak(utterance)
  }

  const sendMessage = async (textToSend: string, isRetry = false) => {
    const trimmed = toSafeText(textToSend).trim()
    if (!trimmed || sending) return

    const historyPayload = messages
      .filter((m) => !m.isError)
      .slice(-6)
      .map((m) => ({ role: m.role, text: m.text }))

    if (!isRetry) {
      setMessages((prev) => [...prev, { id: `u-${Date.now()}`, role: 'user', text: trimmed }])
      setInput('')
    } else {
      setMessages((prev) => prev.filter((m) => !(m.isError && m.retryPrompt === trimmed)))
    }

    setSending(true)
    try {
      const res = await aiService.chat({
        message: trimmed,
        language_hint: language,
        history: historyPayload,
      })

      if (res && ((res.status as unknown) === false || res.success === false)) {
        const errMsg = toSafeText(res.message) || 'Unable to generate a response right now.'
        setMessages((prev) => [
          ...prev,
          {
            id: `e-${Date.now()}`,
            role: 'assistant',
            text: errMsg,
            isError: true,
            retryPrompt: trimmed,
          },
        ])
        return
      }

      const d = (res?.data && typeof res.data === 'object' ? res.data : {}) as Record<string, unknown>
      const answer = toSafeText(d.answer ?? d.reply ?? d.message).trim()

      if (!answer) {
        setMessages((prev) => [
          ...prev,
          {
            id: `e-${Date.now()}`,
            role: 'assistant',
            text: 'Dukaan Mitra returned an empty reply. Please try again.',
            isError: true,
            retryPrompt: trimmed,
          },
        ])
        return
      }

      const cards = normalizeCards(d.cards)
      const actions = normalizeActions(d.actions)
      const suggestions = normalizeSuggestions(d.suggestions)
      const planCard = d.plan_card && typeof d.plan_card === 'object' ? (d.plan_card as ChatPlanCard) : undefined
      const planSummaryList = Array.isArray(d.plan_summary_list) ? (d.plan_summary_list as ChatPlanSummaryItem[]) : undefined
      const expiredItems = Array.isArray(d.expired_items) ? (d.expired_items as ChatExpiredItem[]) : undefined
      const expiringList = Array.isArray(d.expiring_list) ? (d.expiring_list as ChatExpiringListItem[]) : undefined

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: answer,
          cards,
          actions,
          suggestions,
          plan_card: planCard,
          plan_summary_list: planSummaryList,
          expired_items: expiredItems,
          expiring_list: expiringList,
        },
      ])
      speakText(answer)
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          text: normalizeApiError(err, 'Unable to reach Dukaan Mitra right now.').message,
          isError: true,
          retryPrompt: trimmed,
        },
      ])
    } finally {
      setSending(false)
    }
  }

  const handleVoiceInput = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string
        interimResults: boolean
        onresult: (e: { results: { [i: number]: { [j: number]: { transcript: string } } } }) => void
        onerror: () => void
        onend: () => void
        start: () => void
      }
      webkitSpeechRecognition?: new () => {
        lang: string
        interimResults: boolean
        onresult: (e: { results: { [i: number]: { [j: number]: { transcript: string } } } }) => void
        onerror: () => void
        onend: () => void
        start: () => void
      }
    }
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition
    if (!SpeechRec) return

    const rec = new SpeechRec()
    rec.lang = LANGUAGES.find((l) => l.value === language)?.speechLang || 'en-IN'
    rec.interimResults = false
    setListening(true)
    rec.onresult = (e) => {
      const transcript = e.results[0]?.[0]?.transcript
      if (transcript) setInput((prev) => (prev ? `${prev} ${transcript}` : transcript))
    }
    rec.onerror = () => setListening(false)
    rec.onend = () => setListening(false)
    rec.start()
  }

  const hasSpeechRec =
    typeof window !== 'undefined' &&
    ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window)

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    void sendMessage(input)
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4">
      <BoldCard className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-[var(--ss-border)] bg-[var(--ss-blue)] text-white">
            <Bot className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold">Dukaan Mitra AI</h2>
            <p className="text-xs text-[var(--ss-muted)]">
              Ask about your stock, sales, reorder priorities, or slow-moving items in any language.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="w-28">
            <BoldSelect value={language} onChange={(e) => handleLanguageChange(e.target.value)}>
              {LANGUAGES.map((l) => (
                <option key={l.value} value={l.value}>
                  {l.label}
                </option>
              ))}
            </BoldSelect>
          </div>
          <button
            type="button"
            onClick={() => setTtsEnabled((v) => !v)}
            title={ttsEnabled ? 'Disable voice playback' : 'Enable voice playback'}
            className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border-2 border-[var(--ss-border)] bg-[var(--ss-raised)]"
          >
            {ttsEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>
          {messages.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setMessages([])
                if (userId) sessionStorage.removeItem(`${HISTORY_KEY_PREFIX}${userId}`)
              }}
              title="Clear conversation"
              className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border-2 border-[var(--ss-border)] bg-[var(--ss-raised)] text-[#E5484D]"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>
      </BoldCard>

      <BoldCard className="flex min-h-[380px] flex-col justify-between gap-4">
        <div className="max-h-[460px] space-y-4 overflow-y-auto pr-1">
          {messages.length === 0 ? (
            <div className="space-y-4 py-8 text-center">
              <p className="text-sm font-medium text-[var(--ss-muted)]">
                Ask me about your stock and sales, in any language. I&apos;ll do the maths.
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                {QUICK_QUESTIONS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void sendMessage(prompt)}
                    className="cursor-pointer rounded-xl border-2 border-[var(--ss-border)] bg-[var(--ss-pale-blue)]/50 px-3 py-2 text-xs font-bold hover:bg-[#FFC93C] hover:text-[#0B1230]"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl border-2 border-[var(--ss-border)] px-4 py-3 ${m.role === 'user'
                    ? 'bg-[#FFC93C] font-medium text-[#0B1230]'
                    : m.isError
                      ? 'bg-[#E5484D]/15 text-[var(--ss-ink)]'
                      : 'bg-[var(--ss-raised)] text-[var(--ss-ink)]'
                    }`}
                >
                  <FormattedAnswer text={m.text} />

                  {m.plan_card && (
                    <div className="mt-3 space-y-2.5 rounded-xl border-2 border-[var(--ss-border)] bg-[var(--ss-card)] p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="text-sm font-extrabold text-[var(--ss-ink)]">
                            {m.plan_card.product_name}
                          </div>
                          <div className="text-[11px] font-semibold text-[var(--ss-muted)]">
                            {m.plan_card.days_left}d left · {m.plan_card.at_risk_units} at risk · Loss at cost ₹
                            {Math.round(Number(m.plan_card.value_at_risk ?? 0))}
                          </div>
                        </div>
                        <BoldButton
                          size="sm"
                          variant="primary"
                          onClick={() => navigate(`/inventory/expiry-plan?product=${m.plan_card!.product_id}`)}
                        >
                          View plan
                        </BoldButton>
                      </div>
                      {m.plan_card.margin_note && (
                        <div className="rounded-lg bg-[#FF9F5A]/20 px-2.5 py-1 text-[11px] font-bold text-[var(--ss-ink)]">
                          {m.plan_card.margin_note}
                        </div>
                      )}
                      {m.plan_card.plans?.[m.plan_card.chosen_plan]?.rows && (
                        <div className="overflow-x-auto rounded-lg border border-[var(--ss-border)]">
                          <table className="w-full border-collapse text-left text-[11px]">
                            <thead>
                              <tr className="border-b border-[var(--ss-border)] bg-[var(--ss-pale-blue)]/50">
                                <th className="px-2 py-1 font-bold">Date</th>
                                <th className="px-2 py-1 font-bold">Discount</th>
                                <th className="px-2 py-1 font-bold">Price</th>
                              </tr>
                            </thead>
                            <tbody>
                              {m.plan_card.plans[m.plan_card.chosen_plan].rows.map((r, rIdx) => (
                                <tr key={`${r.date}-${rIdx}`} className="border-b border-[var(--ss-border)]/20 last:border-b-0">
                                  <td className="px-2 py-1 font-semibold">{r.date}</td>
                                  <td className="px-2 py-1 font-bold">{Math.round(r.discount_pct)}%</td>
                                  <td className="px-2 py-1 font-extrabold">₹{Math.round(r.price)}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                      {m.plan_card.reason && <p className="text-xs text-[var(--ss-ink)]">{m.plan_card.reason}</p>}
                      {m.plan_card.tip && (
                        <p className="text-xs font-semibold text-[var(--ss-muted)]">Tip: {m.plan_card.tip}</p>
                      )}
                    </div>
                  )}

                  {m.plan_summary_list && m.plan_summary_list.length > 0 && (
                    <div className="mt-3 space-y-2">
                      {m.plan_summary_list.map((ps) => (
                        <div
                          key={`ps-${ps.product_id}`}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-[var(--ss-border)] bg-[var(--ss-card)] px-3 py-2"
                        >
                          <div className="min-w-0">
                            <div className="truncate text-xs font-extrabold text-[var(--ss-ink)]">
                              {ps.name || `Product #${ps.product_id}`}
                            </div>
                            <div className="text-[11px] font-semibold text-[var(--ss-muted)]">
                              {ps.days_left}d left · {ps.chosen_plan} · {Math.round(ps.today_discount_pct)}% off · ₹
                              {Math.round(ps.today_price)}
                            </div>
                          </div>
                          <BoldButton
                            size="sm"
                            variant="secondary"
                            onClick={() => navigate(`/inventory/expiry-plan?product=${ps.product_id}`)}
                          >
                            View plan
                          </BoldButton>
                        </div>
                      ))}
                    </div>
                  )}

                  {m.expired_items && m.expired_items.length > 0 && (
                    <div className="mt-3 space-y-1.5">
                      {m.expired_items.map((ex) => (
                        <div
                          key={`ex-${ex.product_id}`}
                          className="flex items-center justify-between gap-2 rounded-xl border-2 border-[#E5484D] bg-[#E5484D]/15 px-3 py-2 text-xs"
                        >
                          <span className="font-extrabold text-[var(--ss-ink)]">{ex.name}</span>
                          <span className="font-bold text-[#E5484D]">
                            Remove from shelf · Loss ₹{Math.round(ex.loss_at_cost)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {m.expiring_list && m.expiring_list.length > 0 && (
                    <div className="mt-3 space-y-1.5">
                      {m.expiring_list.map((el) => (
                        <button
                          key={`el-${el.product_id}`}
                          type="button"
                          onClick={() => navigate(`/inventory/expiry-plan?product=${el.product_id}`)}
                          className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border-2 border-[var(--ss-border)] bg-[var(--ss-card)] px-3 py-2 text-left text-xs hover:bg-[var(--ss-pale-blue)]/40"
                        >
                          <div className="min-w-0">
                            <div className="truncate font-extrabold text-[var(--ss-ink)]">{el.name}</div>
                            <div className="text-[11px] text-[var(--ss-muted)]">
                              {el.units} units · Value at risk ₹{Math.round(el.value_at_risk)}
                            </div>
                          </div>
                          <span
                            className={`shrink-0 rounded-lg border border-[var(--ss-border)] px-2 py-0.5 text-[11px] font-bold ${
                              el.expiry_status === 'expired'
                                ? 'bg-[#E5484D] text-white'
                                : 'bg-[#FFC93C] text-[#0B1230]'
                            }`}
                          >
                            {el.expiry_status === 'expired'
                              ? 'Expired'
                              : el.days_to_expiry === 0
                                ? 'Today'
                                : `${el.days_to_expiry}d left`}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}

                  {m.isError && m.retryPrompt && (
                    <div className="mt-2.5">
                      <BoldButton
                        size="sm"
                        variant="secondary"
                        leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                        onClick={() => void sendMessage(m.retryPrompt!, true)}
                      >
                        Retry
                      </BoldButton>
                    </div>
                  )}

                  {m.cards && m.cards.length > 0 && (
                    <div className="mt-3 overflow-hidden rounded-xl border-2 border-[var(--ss-border)] bg-[var(--ss-card)] divide-y divide-[var(--ss-border)]/15">
                      {m.cards.map((card, idx) => {
                        const statusInfo = getCardStatusDisplay(card)
                        const subtitle = formatCardSubtitle(card)
                        const iconMeta = card.product_id ? iconMap[card.product_id] : undefined
                        const isClickable = Boolean(card.product_id && card.product_id > 0)
                        const rowContent = (
                          <>
                            <ProductAvatar
                              name={card.name}
                              category={iconMeta?.category}
                              iconKey={iconMeta?.icon_key}
                              size="sm"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="truncate text-xs font-bold text-[var(--ss-ink)]">
                                {card.name}
                              </div>
                              {subtitle && (
                                <div className="mt-0.5 text-[11px] text-[var(--ss-muted)]">
                                  {subtitle}
                                </div>
                              )}
                              {card.value && (
                                <div className="mt-0.5 text-xs font-bold text-[var(--ss-blue)]">
                                  {card.value}
                                </div>
                              )}
                            </div>
                            {statusInfo && (
                              <div className="shrink-0">
                                <StatusBadge label={statusInfo.label} tone={statusInfo.tone} />
                              </div>
                            )}
                          </>
                        )

                        return isClickable ? (
                          <button
                            key={card.product_id ?? idx}
                            type="button"
                            onClick={() => navigate(`/inventory/${card.product_id}`)}
                            className="flex w-full cursor-pointer items-center gap-2.5 px-3 py-2.5 text-left transition-colors hover:bg-[var(--ss-pale-blue)]/40"
                          >
                            {rowContent}
                          </button>
                        ) : (
                          <div
                            key={idx}
                            className="flex items-center gap-2.5 px-3 py-2.5"
                          >
                            {rowContent}
                          </div>
                        )
                      })}
                    </div>
                  )}

                  {m.actions && m.actions.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {m.actions.map((act, idx) => (
                        <BoldButton
                          key={idx}
                          size="sm"
                          variant="brand"
                          rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
                          onClick={() =>
                            navigate(resolveActionRoute(act.target, act.product_id))
                          }
                        >
                          {act.label || 'Open'}
                        </BoldButton>
                      ))}
                    </div>
                  )}
                </div>

                {m.suggestions && m.suggestions.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {m.suggestions.map((s, idx) => (
                      <button
                        key={`${s.label}-${idx}`}
                        type="button"
                        onClick={() => void sendMessage(s.message)}
                        className="cursor-pointer rounded-lg border border-[var(--ss-border)] bg-[var(--ss-card)] px-2.5 py-1.5 text-xs font-bold hover:bg-[#DCE6FF] hover:text-[#0B1230]"
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))
          )}

          {sending && (
            <div className="flex items-start">
              <div className="rounded-2xl border-2 border-[var(--ss-border)] bg-[var(--ss-raised)] px-4 py-2.5 text-xs font-semibold text-[var(--ss-muted)]">
                Dukaan Mitra is thinking...
              </div>
            </div>
          )}
          <div ref={scrollEndRef} />
        </div>

        <form onSubmit={handleSubmit} className="flex items-end gap-2">
          <div className="min-w-0 flex-1">
            <BoldInput
              placeholder="Ask Dukaan Mitra..."
              value={input}
              maxLength={500}
              onChange={(e) => setInput(e.target.value)}
            />
          </div>
          {hasSpeechRec && (
            <button
              type="button"
              onClick={handleVoiceInput}
              aria-label="Voice input"
              className={`flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl border-2 border-[var(--ss-border)] ${listening ? 'bg-[#E5484D] text-white' : 'bg-[var(--ss-raised)]'
                }`}
            >
              {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </button>
          )}
          <BoldButton type="submit" loading={sending} leftIcon={<Send className="h-4 w-4" />}>
            Send
          </BoldButton>
        </form>
      </BoldCard>
    </div>
  )
}

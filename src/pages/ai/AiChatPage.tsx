import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  Bot,
  Mic,
  MicOff,
  RefreshCw,
  RotateCcw,
  Send,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { BoldButton, BoldCard, BoldInput, BoldSelect, StatusBadge } from '../../components'
import { aiService } from '../../services'
import { normalizeApiError } from '../../utils/apiError'

interface AiCard {
  title?: string
  subtitle?: string
  value?: string | number
  badge?: string
  status?: string
}

interface AiAction {
  label?: string
  target?: string
  product_id?: number
  productId?: number
}

interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  text: string
  cards?: AiCard[]
  actions?: AiAction[]
  suggestions?: string[]
  isError?: boolean
  retryPrompt?: string
}

const HISTORY_KEY = 'stocksense_ai_chat_history'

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

function resolveActionRoute(target?: string, productId?: number): string {
  const t = (target || '').toLowerCase()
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
  const lines = text.split('\n')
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
  const scrollEndRef = useRef<HTMLDivElement | null>(null)

  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    try {
      const saved = sessionStorage.getItem(HISTORY_KEY)
      return saved ? (JSON.parse(saved) as ChatMessage[]) : []
    } catch {
      return []
    }
  })

  const [input, setInput] = useState('')
  const [language, setLanguage] = useState('en')
  const [ttsEnabled, setTtsEnabled] = useState(false)
  const [listening, setListening] = useState(false)
  const [sending, setSending] = useState(false)
  const [dailySummary, setDailySummary] = useState<string | null>(null)
  const [summaryLoading, setSummaryLoading] = useState(false)

  useEffect(() => {
    try {
      sessionStorage.setItem(HISTORY_KEY, JSON.stringify(messages.slice(-30)))
    } catch {
      // Ignore storage quota errors
    }
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, sending])

  const loadDailySummary = useCallback(async () => {
    setSummaryLoading(true)
    try {
      const res = await aiService.getDailySummary()
      if (res.data?.summary) setDailySummary(res.data.summary)
    } catch {
      // Optional daily summary
    } finally {
      setSummaryLoading(false)
    }
  }, [])

  useEffect(() => {
    loadDailySummary()
  }, [loadDailySummary])

  const speakText = (text: string) => {
    if (!ttsEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return
    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = LANGUAGES.find((l) => l.value === language)?.speechLang || 'en-IN'
    window.speechSynthesis.speak(utterance)
  }

  const sendMessage = async (textToSend: string, isRetry = false) => {
    const trimmed = textToSend.trim()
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
      const d = res.data as {
        answer?: string
        cards?: AiCard[]
        actions?: AiAction[]
        suggestions?: string[]
      }
      const answer = d?.answer || 'I could not generate a response right now.'
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: answer,
          cards: d?.cards,
          actions: d?.actions,
          suggestions: d?.suggestions,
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
    sendMessage(input)
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4">
      <BoldCard className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-[var(--ss-border)] bg-[var(--ss-blue)] text-white">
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
            <BoldSelect value={language} onChange={(e) => setLanguage(e.target.value)}>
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
                sessionStorage.removeItem(HISTORY_KEY)
              }}
              title="Clear conversation"
              className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border-2 border-[var(--ss-border)] bg-[var(--ss-raised)] text-[#E5484D]"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>
      </BoldCard>

      {dailySummary && (
        <BoldCard tone="yellow" className="text-xs">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 font-bold text-[#0B1230]">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Daily Business Summary</span>
            </div>
            <button
              type="button"
              onClick={loadDailySummary}
              disabled={summaryLoading}
              aria-label="Refresh daily summary"
              className="cursor-pointer rounded p-1 text-[#0B1230] hover:bg-black/10"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${summaryLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>
          <p className="mt-1 whitespace-pre-line text-[#0B1230]/85">{dailySummary}</p>
        </BoldCard>
      )}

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
                    onClick={() => sendMessage(prompt)}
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
                  className={`max-w-[88%] rounded-2xl border-2 border-[var(--ss-border)] px-4 py-3 ${
                    m.role === 'user'
                      ? 'bg-[#FFC93C] font-medium text-[#0B1230]'
                      : m.isError
                        ? 'bg-[#E5484D]/15 text-[var(--ss-ink)]'
                        : 'bg-[var(--ss-raised)] text-[var(--ss-ink)]'
                  }`}
                >
                  <FormattedAnswer text={m.text} />

                  {m.isError && m.retryPrompt && (
                    <div className="mt-2.5">
                      <BoldButton
                        size="sm"
                        variant="secondary"
                        leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                        onClick={() => sendMessage(m.retryPrompt!, true)}
                      >
                        Retry
                      </BoldButton>
                    </div>
                  )}

                  {m.cards && m.cards.length > 0 && (
                    <div className="mt-3 grid gap-2 sm:grid-cols-2">
                      {m.cards.map((card, idx) => (
                        <div
                          key={idx}
                          className="rounded-xl border-2 border-[var(--ss-border)] bg-[var(--ss-card)] p-2.5 text-xs"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="font-bold">{card.title || 'Item'}</span>
                            {(card.badge || card.status) && (
                              <StatusBadge label={card.badge || card.status || ''} tone="info" />
                            )}
                          </div>
                          {card.value != null && (
                            <div className="mt-1 text-sm font-bold text-[var(--ss-blue)]">
                              {card.value}
                            </div>
                          )}
                          {card.subtitle && (
                            <div className="mt-0.5 text-[11px] text-[var(--ss-muted)]">
                              {card.subtitle}
                            </div>
                          )}
                        </div>
                      ))}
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
                            navigate(resolveActionRoute(act.target, act.product_id ?? act.productId))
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
                    {m.suggestions.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => sendMessage(s)}
                        className="cursor-pointer rounded-lg border border-[var(--ss-border)] bg-[var(--ss-card)] px-2.5 py-1 text-[11px] font-bold hover:bg-[#DCE6FF] hover:text-[#0B1230]"
                      >
                        {s}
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
          <div className="flex-1">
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
              className={`flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl border-2 border-[var(--ss-border)] ${
                listening ? 'bg-[#E5484D] text-white' : 'bg-[var(--ss-raised)]'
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
